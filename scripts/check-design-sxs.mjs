import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir, mkdtemp, readFile, realpath, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {assertNativeLocalAbsolute, nativeLocalDirectory, openNativeLocalFile, sameNativeStat} from '../server/native-local-file.ts';

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const exec = promisify(execFile);
const programs = {
  blender: {exe: 'blender-4.5.10/blender-4.5.10-windows-x64/blender.exe', version: '4.5.10'},
  krita: {exe: 'krita-5.3.4.1/krita-x64-5.3.4.1/bin/krita.exe', version: '5.3.4.1'},
  tiled: {exe: 'tiled-1.12.2/SourceDir/PFiles/Tiled/tiled.exe', version: '1.12.2'},
  chromium: {exe: 'ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-win64/chrome-headless-shell.exe'},
  firefox: {exe: 'ms-playwright/firefox-1555/firefox/firefox.exe'},
  webkit: {exe: 'ms-playwright/webkit-2370/Playwright.exe'},
};
const probe = fileURLToPath(new URL('./design-render-probe.py', import.meta.url));
const packer = fileURLToPath(new URL('./pack-design-probe.mjs', import.meta.url));

// These are selected files from the Windows x64 distributions, not a trust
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
  krita: {
    'krita.exe': 'c6964d155beaf2522bab81e9e4ebbbcc63c70f9e83f0abfc98b610596e691341',
    'libkritaui.dll': '7ec270fdd64c59400804a6fe1bce1a99555e001ed4a3819b21b463a3c4a26b08',
  },
  tiled: {
    'tiled.exe': 'f6da55b3f236b600a46f522eeffcac8281251c8eda21255e401d6b186461a97a',
    'libtiled.dll': 'b3b49fff9bcfe3aa44ef1578c17853d4abd471b095761325f076273e3e3a0132',
  },
  chromium: {
    'chrome-headless-shell.exe': 'f77d8e27c8db1e4ac0399459a00e0c97bb9417adc393474cabaffebe2314ecb0',
  },
  webkit: {
    'Playwright.exe': '5c2f7bf3592d67bf74a32b01d08ad3b156fd4fff0fea0fabe8dbf99bd37d48f3',
    'WebKit2.dll': 'c4ee7b56f6b85245cdb9dadbf605d60490d30abd3a53253398292001261cebbc',
    'WebCore.dll': '130fe75798c03899e103144192fa469182aae74784101b505ed98d5965bf1ef3',
    'JavaScriptCore.dll': '4e9cac42081fed25a2e0e861154a71c0fda116229e88e8cf065200d3ab07cf2d',
  },
};

// The headless shell exceeds 200 MiB. Hash the bounded, validated handle in chunks.
async function fileHash(filename) {
  const {file, stat} = await openNativeLocalFile(filename, 256 * 1024 * 1024, 1);
  try {
    const hash = createHash('sha256');
    const stream = file.createReadStream({autoClose: false, end: Number(stat.size) - 1});
    for await (const chunk of stream) hash.update(chunk);
    assert.equal(stream.bytesRead, Number(stat.size));
    assert(sameNativeStat(stat, await file.stat({bigint: true})));
    return hash.digest('hex');
  } finally {
    await file.close();
  }
}

async function verifyBundle(directory, files) {
  for (const [name, expected] of Object.entries(files)) {
    const actual = await fileHash(path.join(directory, name)).catch(() => null);
    if (actual !== expected) return name;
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
  const {stdout, stderr} = await exec(exe, [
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

function probeImage(sharp) {
  return sharp({create: {width: 16, height: 16, channels: 4, background: '#00000000'}})
    .composite([{input: {create: {width: 8, height: 8, channels: 4, background: '#cc5533'}}, left: 4, top: 4}])
    .png().toBuffer();
}

async function convertImages(out, sharp) {
  const input = path.join(out, 'input', 'probe{tps}');
  await mkdir(input, {recursive: true});
  const png = await probeImage(sharp);
  await writeFile(path.join(input, 'probe-01.png'), png, {flag: 'wx'});
  await sharp(png).flop().toFile(path.join(input, 'probe-02.png'));
  const webp = await sharp(png).resize(32, 32).webp({lossless: true}).toBuffer();
  const {width, height, hasAlpha, format} = await sharp(webp).metadata();
  assert.deepEqual([width, height, hasAlpha, format], [32, 32, true, 'webp']);
  await writeFile(path.join(out, 'probe.webp'), webp, {flag: 'wx'});
  return {version: sharp.versions.sharp, width, height, hasAlpha, pngSha256: sha256(png), webpSha256: sha256(webp)};
}

async function packAtlas(out, env, sharp) {
  const target = path.join(out, 'atlas');
  // AssetPack loads its own libvips, so keep it in a separate process.
  await exec(process.execPath, [packer, path.join(out, 'input'), target], {cwd: out, env, timeout: 30000, windowsHide: true});
  const json = await readFile(path.join(target, 'probe.json'));
  const atlas = JSON.parse(json);
  const frames = Object.values(atlas.frames);
  assert.equal(frames.length, 2);
  for (const frame of frames) assert.equal(frame.rotated, false);
  assert.equal(atlas.meta.image, 'probe.png');
  const png = await readFile(path.join(target, 'probe.png'));
  await sharp(png).raw().toBuffer();
  return {frames: frames.length, rotated: false, jsonSha256: sha256(json), pngSha256: sha256(png)};
}

async function startKrita(exe, out, env) {
  const {stdout, stderr} = await exec(exe, ['--version'], {cwd: out, env, windowsHide: true, timeout: 30000});
  const version = /\bkrita\s+([\d.]+)/i.exec(stdout + stderr)?.[1];
  assert.equal(version, programs.krita.version);
  return {version, exitCode: 0};
}

async function exportMap(exe, out, env) {
  const input = path.join(out, 'probe.tmx'), output = path.join(out, 'probe-map.json');
  await writeFile(input, `<?xml version="1.0" encoding="UTF-8"?>
    <map version="1.10" tiledversion="1.12.2" orientation="isometric" renderorder="right-down"
         width="2" height="2" tilewidth="64" tileheight="37" infinite="0" nextlayerid="2" nextobjectid="2">
      <objectgroup id="1" name="interaction"><object id="1" name="seat-01" type="interaction" x="32" y="18">
        <point/><properties><property name="role" value="seat"/></properties>
      </object></objectgroup>
    </map>`, {flag: 'wx'});
  await exec(exe, ['--export-map', 'json', input, output], {cwd: out, env, windowsHide: true, timeout: 30000});
  const json = await readFile(output);
  const seat = JSON.parse(json).layers[0].objects[0];
  assert.equal(seat.name, 'seat-01');
  assert.equal(seat.point, true);
  assert(seat.properties.some(p => p.name === 'role' && p.value === 'seat'));
  return {interactionPoint: true, object: seat.name, role: 'seat', sha256: sha256(json)};
}

async function capture(engine, exe, out, env, sharp) {
  const browser = (await import('@playwright/test'))[engine];
  const context = await browser.launchPersistentContext(path.join(out, engine + '-profile'), {
    executablePath: exe, headless: true, env, artifactsDir: path.join(out, engine + '-artifacts'),
    viewport: {width: 320, height: 240}, reducedMotion: 'reduce', offline: true,
    // A fresh Firefox profile took 33 seconds to reach its first tab on Windows.
    timeout: engine === 'firefox' ? 60000 : 30000,
  });
  try {
    // The persistent profile's startup tab may still navigate to about:blank.
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    await page.goto('data:text/html,<canvas width="64" height="64"></canvas>', {waitUntil: 'domcontentloaded'});
    const image = await probeImage(sharp);
    const pixels = await page.evaluate(async source => {
      const img = new Image();
      img.src = source;
      await img.decode();
      const ctx = document.querySelector('canvas').getContext('2d');
      ctx.drawImage(img, 0, 0);
      return {middle: [...ctx.getImageData(8, 8, 1, 1).data], edge: [...ctx.getImageData(0, 0, 1, 1).data]};
    }, 'data:image/png;base64,' + image.toString('base64'));
    assert.deepEqual(pixels, {middle: [204, 85, 51, 255], edge: [0, 0, 0, 0]});
    const screenshot = engine + '.png';
    const png = await page.locator('canvas').screenshot({path: path.join(out, screenshot)});
    const {info, data} = await sharp(png).ensureAlpha().raw().toBuffer({resolveWithObject: true});
    assert.deepEqual([info.width, info.height], [64, 64]);
    const offset = (8 * info.width + 8) * 4;
    assert.deepEqual([...data.subarray(offset, offset + 4)], pixels.middle);
    return {version: context.browser().version(), ...pixels, image: screenshot, sha256: sha256(png)};
  } finally {
    await context.close();
  }
}

function assertSeparateDirectories(a, b) {
  for (const relative of [path.relative(a, b), path.relative(b, a)]) {
    assert(path.isAbsolute(relative) || relative.split(path.sep)[0] === '..');
  }
}

export async function checkDesignSxs(tools, output, scope = 'sxs') {
  assert(process.platform === 'win32' && process.arch === 'x64');
  assert(scope === 'sxs' || scope === 'full');
  const full = scope === 'full';
  // Validate both arguments before probing either directory.
  assertNativeLocalAbsolute(tools);
  assertNativeLocalAbsolute(output);
  const base = await realpath(await nativeLocalDirectory(tools));
  const repository = await realpath(new URL('../', import.meta.url));
  assertSeparateDirectories(repository, base);
  const parent = await realpath(await nativeLocalDirectory(output));
  assertSeparateDirectories(base, parent);
  const out = await mkdtemp(path.join(parent, 'design-' + scope + '-'));
  const report = {
    scope: full ? 'full' : 'blender-firefox', fullToolchain: false, run: path.basename(out), checkedAt: new Date().toISOString(),
    checks: [], errors: [], notRun: [],
  };
  const selected = tool => full || tool === 'blender' || tool === 'firefox';
  const executables = {};
  for (const [tool, {exe, version}] of Object.entries(programs)) {
    if (!selected(tool)) {
      if (version) report.notRun.push(tool + ' executable');
      continue;
    }
    const filename = path.join(base, exe);
    assert(Object.hasOwn(pins[tool], path.basename(filename)));
    const invalid = await verifyBundle(path.dirname(filename), pins[tool]);
    if (invalid) {
      report.errors.push(tool + ': missing, unsafe or changed ' + invalid + '. Use the complete pinned portable distribution.');
      continue;
    }
    executables[tool] = filename;
    if (version) report.checks.push({name: tool + ' executable', version});
  }

  let env, sharp;
  const actions = [
    ['sharp PNG and WebP', null, () => convertImages(out, sharp)],
    ['AssetPack two-frame atlas', null, () => packAtlas(out, env, sharp)],
    ['Krita CLI startup', 'krita', () => startKrita(executables.krita, out, env)],
    ['Tiled object map export', 'tiled', () => exportMap(executables.tiled, out, env)],
    ['Blender CPU orthographic RGBA render', 'blender', () => render(executables.blender, out, env, sharp)],
    ...['chromium', 'firefox', 'webkit'].map(engine => [
      'Playwright ' + engine + ' Canvas image', engine, () => capture(engine, executables[engine], out, env, sharp),
    ]),
  ];
  const incomplete = full && report.errors.length > 0;
  for (const [name, tool, action] of actions) {
    if (incomplete || !selected(tool)) {
      report.notRun.push(name);
      continue;
    }
    if (tool && !executables[tool]) continue;
    try {
      env ??= await isolatedEnvironment(out);
      sharp ??= (await import('sharp')).default;
      const result = await action();
      report.checks.push({name, ...result, files: pins[tool]});
    } catch (error) {
      const reason = error.code === 'ERR_ASSERTION' ? 'output mismatch' :
        error.name === 'TimeoutError' ? 'timed out' : 'execution failed';
      report.errors.push(name + ': ' + reason);
    }
  }
  report.fullToolchain = full && report.errors.length === 0 && report.notRun.length === 0 &&
    report.checks.length === 11 && new Set(report.checks.map(check => check.name)).size === 11;
  await writeFile(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n', {flag: 'wx'});
  return report;
}
