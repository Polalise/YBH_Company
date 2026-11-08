import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createDatasetWriter } from '../src/office/dataset-cache.ts';

function target() {
  const writes: string[] = [], store: Record<string, string> = {};
  const dataset = new Proxy(store, { set(o, k: string, v: string) { writes.push(k); o[k] = v; return true; } });
  return { dataset, store, writes };
}

test('put writes only when the serialized value changes and keeps the latest value readable', () => {
  const t = target(), w = createDatasetWriter(t);
  assert.equal(w.put('actors', '[]'), true);
  assert.equal(w.put('actors', '[]'), false);
  assert.equal(w.put('actors', '[1]'), true);
  assert.equal(w.put('overlays', '[]'), true);
  assert.deepEqual(t.writes, ['actors', 'actors', 'overlays']);
  assert.equal(t.store.actors, '[1]');
});

test('putKeyed skips serialization until a key entry changes by identity', () => {
  const t = target(), w = createDatasetWriter(t);
  const layout = {}, studies = [] as unknown[];
  let made = 0;
  const make = (v: string) => () => { made++; return v; };
  assert.equal(w.putKeyed('furniture', [layout, studies], make('a')), true);
  assert.equal(w.putKeyed('furniture', [layout, studies], make('b')), false);
  assert.equal(made, 1);
  assert.equal(t.store.furniture, 'a');
  assert.equal(w.putKeyed('furniture', [layout, []], make('c')), true);
  assert.equal(w.putKeyed('furniture', [{}, studies], make('d')), true);
  assert.equal(t.store.furniture, 'd');
  assert.equal(made, 3);
});

test('Office keeps the dataset key names and caches static outputs by layout and active studies', async () => {
  const source = await fs.readFile('src/Office.tsx', 'utf8');
  for (const name of ['actors', 'overlays', 'layout', 'furniture', 'rooms', 'workProps']) assert.ok(source.includes(`dataset.put('${name}'`) || source.includes(`dataset.putKeyed('${name}'`), name);
  assert.match(source, /putKeyed\('furniture',\[layout,studies\]/);
  assert.match(source, /putKeyed\('rooms',\[layout\]/);
  assert.ok(!/canvas\.dataset\.\w+=/.test(source), 'direct unconditional dataset writes remain');
});
