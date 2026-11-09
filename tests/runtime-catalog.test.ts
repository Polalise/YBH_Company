import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { OfficeAssets } from '../src/office/assets.ts';
// @ts-expect-error plain .mjs build script without type declarations
import { project, RUNTIME_FIELDS } from '../scripts/build-runtime-catalog.mjs';

const dir = 'public/office-assets/full-v3/';

test('catalog.runtime.json is exactly the compact projection of catalog.json (rerun scripts/build-runtime-catalog.mjs when it differs)', async () => {
  const raw = await fs.readFile(dir + 'catalog.runtime.json', 'utf8');
  const full = JSON.parse(await fs.readFile(dir + 'catalog.json', 'utf8')), runtime = JSON.parse(raw);
  assert.deepEqual(Object.keys(runtime), ['assets']);
  assert.deepEqual(runtime.assets.map((a: { key: string }) => a.key), full.assets.map((a: { key: string }) => a.key));
  assert.deepEqual(runtime, project(full));
  assert.equal(raw, JSON.stringify(project(full)), 'runtime catalog must be compact JSON');
  const allowed = new Set<string>(RUNTIME_FIELDS);
  for (const asset of runtime.assets) for (const key of Object.keys(asset)) assert.ok(allowed.has(key), `${asset.key} carries ${key}`);
  for (const asset of runtime.assets) for (const key of ['key', 'frame', 'pivot', 'bounds', 'kind']) assert.ok(asset[key] !== undefined, `${asset.key} lacks ${key}`);
});

test('OfficeAssets loads the runtime catalog file and defaults to catalog.json', async () => {
  const runtime = JSON.parse(await fs.readFile(dir + 'catalog.runtime.json', 'utf8'));
  const urls: string[] = [], deps = { json: async (url: string) => { urls.push(url); return url.endsWith('catalog.runtime.json') ? runtime : { assets: [] }; }, image: async () => ({}) as HTMLImageElement };
  const assets = await new OfficeAssets(deps, '/office-assets/full-v3', 'catalog.runtime.json').catalog();
  assert.equal(assets.length, runtime.assets.length);
  assert.deepEqual(urls, ['/office-assets/full-v3/catalog.runtime.json']);
  await new OfficeAssets({ ...deps, json: async url => { urls.push(url); return { assets: [] }; } }, '/office-assets/full-v3').catalog();
  assert.equal(urls.at(-1), '/office-assets/full-v3/catalog.json');
});

test('the main app is the only runtime caller using the trimmed catalog', async () => {
  assert.match(await fs.readFile('src/office/use-full-assets.ts', 'utf8'), /new OfficeAssets\(undefined,'\/office-assets\/full-v3','catalog\.runtime\.json'\)/);
});
