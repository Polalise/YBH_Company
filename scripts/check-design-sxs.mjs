import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir, mkdtemp, readFile, realpath, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {assertNativeLocalAbsolute, nativeLocalDirectory, readNativeLocalFile} from '../server/native-local-file.ts';

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const blenderDir = 'blender-4.5.10/blender-4.5.10-windows-x64';
const firefoxDir = 'ms-playwright/firefox-1555/firefox';
const probe = fileURLToPath(new URL('./design-render-probe.py', import.meta.url));

// These are selected files from the two Windows x64 distributions, not a trust
// check for all DLLs. The caller must supply an intact, trusted distribution.
const pins = {
  blender: {
    'blender.exe': '8b15ef73f352173d7836c5adc266fc45b94d729712d5ddbbb38557e1f326313c',
    'blender.crt/blender.crt.manifest': '43bdfdc2028539332fed3dc487474407d63e79f67394145397322dda58e455ee',
    'blender.shared/blender.shared.manifest': '2d596e4648a744a20c2d8eaeb24104e6462548050da28b393e6133492656f290',
  },
  firefox: {
    'firefox.exe': 'c949e57fba9a65ab6c434a76e32d2c72eb43f8b99a7c48ee7e927a4fad4b2a36',
    'mozglue.dll': '552ebda93b13633e3382382ffebf4d37adbc0138df94ee85ac1dd6240b4fb470',
  },
};

async function verifyBundle(directory, files) {
  for (const [name, expected] of Object.entries(files)) {
    const bytes = await readNativeLocalFile(path.join(directory, name), 128 * 1024 * 1024).catch(() => null);
    if (!bytes || sha256(bytes) !== expected) return name;
  }
}

async function isolatedEnvironment(home) {
  const {SystemRoot, WINDIR, SystemDrive, ComSpec, PATHEXT, TEMP, TMP, NUMBER_OF_PROCESSORS, PROCESSOR_ARCHITECTURE} = process.env;
  const env = {
    SystemRoot, WINDIR, SystemDrive, ComSpec, PATHEXT, TEMP, TMP, NUMBER_OF_PROCESSORS, PROCESSOR_ARCHITECTURE,
    PATH: [path.join(SystemRoot, 'System32'), SystemRoot].join(path.delimiter),
    HOME: home, USERPROFILE: home, APPDATA: path.join(home, 'roaming'), LOCALAPPDATA: path.join(home, 'local'),
    BLENDER_USER_RESOURCES: path.join(home, 'blender'), PYTHONDONTWRITEBYTECODE: '1', MOZ_CRASHREPORTER_DISABLE: '1',
  };
  for (const dir of [env.APPDATA, env.LOCALAPPDATA, env.BLENDER_USER_RESOURCES]) await mkdir(dir);
  return env;
}

async function render(exe, out, env, sharp) {
  const file = path.join(out, 'blender.png');
  const {stdout, stderr} = await promisify(execFile)(exe, [
    '--background', '--factory-startup', '--disable-autoexec', '--offline-mode', '--python-exit-code', '1',
    '--python', probe, '--python-expr',
    'import bpy; s=bpy.context.scene; print(s.render.engine,s.cycles.device,s.camera.data.type,s.render.image_settings.color_mode)',
    '--', file,
  ], {cwd: out, env, timeout: 120000, windowsHide: true, maxBuffer: 2 * 1024 * 1024});
  await writeFile(path.join(out, 'blender.log'), stdout + stderr, {flag: 'wx'});
  assert.match(stdout, /CYCLES CPU ORTHO RGBA/);
  const png = await readFile(file);
  const {info, data} = await sharp(png).raw().toBuffer({resolveWithObject: true});
  assert.deepEqual([info.width, info.height, info.channels], [64, 64, 4]);
  const alpha = data.filter((_, i) => i % 4 === 3);
  const clear = alpha.filter(a => a === 0).length, opaque = alpha.filter(a => a === 255).length;
  assert(clear && opaque);
  return {mode: 'CYCLES CPU ORTHO RGBA', clear, opaque, image: 'blender.png', sha256: sha256(png)};
}

async function capture(exe, out, env, sharp) {
  const {firefox} = await import('@playwright/test');
  const context = await firefox.launchPersistentContext(path.join(out, 'profile'), {
    executablePath: exe, headless: true, env, artifactsDir: path.join(out, 'artifacts'),
    viewport: {width: 320, height: 240}, reducedMotion: 'reduce', timeout: 30000, offline: true,
  });
  try {
    // The persistent profile's startup tab may still navigate to about:blank.
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    await page.goto('data:text/html,<canvas width="64" height="64"></canvas>', {waitUntil: 'domcontentloaded'});
    const image = await sharp({create: {width: 16, height: 16, channels: 4, background: '#00000000'}})
      .composite([{input: {create: {width: 8, height: 8, channels: 4, background: '#cc5533'}}, left: 4, top: 4}])
      .png().toBuffer();
    const pixels = await page.evaluate(async source => {
      const img = new Image();
      img.src = source;
      await img.decode();
      const ctx = document.querySelector('canvas').getContext('2d');
      ctx.drawImage(img, 0, 0);
      return {middle: [...ctx.getImageData(8, 8, 1, 1).data], edge: [...ctx.getImageData(0, 0, 1, 1).data]};
    }, 'data:image/png;base64,' + image.toString('base64'));
    assert.deepEqual(pixels, {middle: [204, 85, 51, 255], edge: [0, 0, 0, 0]});
    const png = await page.locator('canvas').screenshot({path: path.join(out, 'firefox.png')});
    const {info, data} = await sharp(png).ensureAlpha().raw().toBuffer({resolveWithObject: true});
    assert.deepEqual([info.width, info.height], [64, 64]);
    const offset = (8 * info.width + 8) * 4;
    assert.deepEqual([...data.subarray(offset, offset + 4)], pixels.middle);
    return {version: context.browser().version(), ...pixels, image: 'firefox.png', sha256: sha256(png)};
  } finally {
    await context.close();
  }
}

function assertSeparateDirectories(a, b) {
  for (const relative of [path.relative(a, b), path.relative(b, a)]) {
    assert(path.isAbsolute(relative) || relative.split(path.sep)[0] === '..');
  }
}

export async function checkDesignSxs(tools, output) {
  assert(process.platform === 'win32' && process.arch === 'x64');
  // Validate both arguments before probing either directory.
  assertNativeLocalAbsolute(tools);
  assertNativeLocalAbsolute(output);
  const base = await realpath(await nativeLocalDirectory(tools));
  const repository = await realpath(new URL('../', import.meta.url));
  assertSeparateDirectories(repository, base);
  const parent = await realpath(await nativeLocalDirectory(output));
  assertSeparateDirectories(base, parent);
  const out = await mkdtemp(path.join(parent, 'design-sxs-'));
  const report = {
    scope: 'blender-firefox', fullToolchain: false, run: path.basename(out), checkedAt: new Date().toISOString(),
    checks: [], errors: [],
    notRun: ['krita executable', 'tiled executable', 'sharp PNG and WebP', 'AssetPack two-frame atlas',
      'Krita CLI startup', 'Tiled object map export', 'Playwright chromium Canvas image', 'Playwright webkit Canvas image'],
  };
  let env;
  for (const [tool, dir, name, action] of [
    ['blender', blenderDir, 'Blender CPU orthographic RGBA render', render],
    ['firefox', firefoxDir, 'Playwright firefox Canvas image', capture],
  ]) {
    const folder = path.join(base, dir);
    const invalid = await verifyBundle(folder, pins[tool]);
    if (invalid) {
      report.errors.push(tool + ': missing, unsafe or changed ' + invalid + '. Use the complete pinned portable distribution.');
      continue;
    }
    if (tool === 'blender') report.checks.push({name: 'blender executable', version: '4.5.10'});
    try {
      env ??= await isolatedEnvironment(out);
      const {default: sharp} = await import('sharp');
      const result = await action(path.join(folder, tool + '.exe'), out, env, sharp);
      report.checks.push({name, ...result, files: pins[tool]});
    } catch (error) {
      report.errors.push(name + ': ' + (error.code === 'ERR_ASSERTION' ? 'output mismatch' : 'execution failed'));
    }
  }
  await writeFile(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n', {flag: 'wx'});
  return report;
}
