import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { chromium, firefox, webkit } from '@playwright/test';

const exec = promisify(execFile);
const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = path.join(repo, 'output', 'design-toolchain');
await fs.mkdir(base, { recursive: true });
const output = await fs.mkdtemp(path.join(base, 'check-'));
const toolRoot = process.env.YBH_DESIGN_TOOLS || path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'YBH-DesignTools');
const report = { checkedAt: new Date().toISOString(), node: process.version, output, checks: [], errors: [] };
const tools = {};
for (const id of ['blender', 'krita', 'tiled']) {
  try {
    const receipt = JSON.parse((await fs.readFile(path.join(toolRoot, id + '.json'), 'utf8')).replace(/^\uFEFF/, ''));
    await fs.access(receipt.executable);
    tools[id] = receipt;
    report.checks.push({ name: id + ' executable', version: receipt.version, executable: receipt.executable });
  } catch (error) { report.errors.push(id + ': ' + error.message); }
}
async function check(name, action) {
  try { report.checks.push({ name, ...(await action()) }); }
  catch (error) { report.errors.push(name + ': ' + error.message); }
}
const source = path.join(output, 'input', 'probe{tps}');
await fs.mkdir(source, { recursive: true });
const probe = await sharp({ create: { width: 16, height: 16, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite([{ input: await sharp({ create: { width: 8, height: 8, channels: 4, background: '#cc5533' } }).png().toBuffer(), left: 4, top: 4 }]).png().toBuffer();
await check('sharp PNG and WebP', async () => {
  await fs.writeFile(path.join(source, 'probe-01.png'), probe);
  await sharp(probe).flop().toFile(path.join(source, 'probe-02.png'));
  const webp = await sharp(probe).resize(32, 32).webp({ lossless: true }).toBuffer();
  const info = await sharp(webp).metadata();
  assert.equal(info.width, 32); assert.equal(info.hasAlpha, true);
  return { version: sharp.versions.sharp, alpha: true, width: info.width };
});
await check('AssetPack two-frame atlas', async () => {
  const target = path.join(output, 'atlas');
  // AssetPack currently brings a different sharp/libvips version. Keep native libraries in separate processes.
  await exec(process.execPath, [path.join(repo, 'scripts', 'pack-design-probe.mjs'), path.join(output, 'input'), target],
    { timeout: 30000, windowsHide: true });
  const names = await fs.readdir(target, { recursive: true });
  const jsonName = names.find(n => n.endsWith('.json'));
  assert.ok(jsonName, 'Atlas JSON missing');
  const atlasFile = path.join(target, jsonName);
  const atlas = JSON.parse(await fs.readFile(atlasFile, 'utf8'));
  assert.equal(Object.keys(atlas.frames).length, 2);
  for (const frame of Object.values(atlas.frames)) assert.notEqual(frame.rotated, true);
  await sharp(path.join(path.dirname(atlasFile), atlas.meta.image)).raw().toBuffer();
  return { frames: 2, rotated: false, atlas: path.relative(repo, atlasFile) };
});
if (tools.krita) await check('Krita CLI startup', async () => {
  const result = await exec(tools.krita.executable, ['--version'], { timeout: 30000, windowsHide: true });
  return { versionOutput: (result.stdout + result.stderr).trim().slice(0, 300), exitCode: 0 };
});
if (tools.tiled) await check('Tiled object map export', async () => {
  const mapFile = path.join(output, 'probe.tmx'), exported = path.join(output, 'probe-map.json');
  await fs.writeFile(mapFile, '<?xml version="1.0" encoding="UTF-8"?><map version="1.10" tiledversion="1.12.2" orientation="isometric" renderorder="right-down" width="2" height="2" tilewidth="64" tileheight="37" infinite="0" nextlayerid="2" nextobjectid="2"><objectgroup id="1" name="interaction"><object id="1" name="seat-01" type="interaction" x="32" y="18"><point/><properties><property name="role" value="seat"/></properties></object></objectgroup></map>');
  await exec(tools.tiled.executable, ['--export-map', 'json', mapFile, exported], { timeout: 30000, windowsHide: true });
  const data = JSON.parse(await fs.readFile(exported, 'utf8'));
  assert.equal(data.layers[0].objects[0].name, 'seat-01');
  assert.equal(data.layers[0].objects[0].point, true);
  assert.ok(data.layers[0].objects[0].properties.some(p => p.name === 'role' && p.value === 'seat'));
  return { exported: path.relative(repo, exported), interactionPoint: true };
});
if (tools.blender) await check('Blender CPU orthographic RGBA render', async () => {
  const imageFile = path.join(output, 'blender-probe.png');
  const result = await exec(tools.blender.executable, ['--background', '--factory-startup', '--python', path.join(repo, 'scripts', 'design-render-probe.py'), '--', imageFile],
    { timeout: 120000, windowsHide: true, maxBuffer: 2 * 1024 * 1024 });
  await fs.writeFile(path.join(output, 'blender.log'), result.stdout + result.stderr);
  const meta = await sharp(imageFile).metadata();
  assert.equal(meta.hasAlpha, true);
  const raw = await sharp(imageFile).ensureAlpha().raw().toBuffer();
  let clear = false, solid = false;
  for (let i = 3; i < raw.length; i += 4) { if (raw[i] === 0) clear = true; if (raw[i] > 0) solid = true; }
  assert.ok(clear && solid, 'Expected visible object plus transparent background');
  return { rendered: path.relative(repo, imageFile), alpha: true, size: [meta.width, meta.height] };
});
for (const [name, browserType] of Object.entries({ chromium, firefox, webkit })) {
  await check('Playwright ' + name + ' Canvas image', async () => {
    const browser = await browserType.launch({ headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 320, height: 240 }, reducedMotion: 'reduce' });
      await page.setContent('<!doctype html><html><body><canvas width="64" height="64" aria-label="toolchain probe"></canvas></body></html>');
      const pixels = await page.evaluate(async data => {
        const image = new Image(); image.src = data; await image.decode();
        const ctx = document.querySelector('canvas').getContext('2d');
        ctx.drawImage(image, 0, 0);
        return { middle: [...ctx.getImageData(8, 8, 1, 1).data], edge: [...ctx.getImageData(0, 0, 1, 1).data] };
      }, 'data:image/png;base64,' + probe.toString('base64'));
      assert.deepEqual(pixels.middle, [204, 85, 51, 255]); assert.equal(pixels.edge[3], 0);
      await page.locator('canvas').screenshot({ path: path.join(output, name + '.png') });
      return { browserVersion: browser.version(), alphaDrawing: true, screenshot: path.relative(repo, path.join(output, name + '.png')) };
    } finally { await browser.close(); }
  });
}
const reportPath = path.join(base, 'latest.json');
await fs.writeFile(reportPath, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
if (report.errors.length) process.exitCode = 1;

