import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import sharp from 'sharp';
import { portraitUrl } from '../src/mobile/state.ts';
import { startWhenVisible, LAZY_ROOT_MARGIN } from '../src/mobile/picture-visibility.ts';

const root = 'public/office-assets/mobile-v1/';
const files = [
  ...['reading', 'executing', 'editing', 'unknown'].map(n => `backgrounds/${n}`),
  ...['cat', 'dog', 'bear', 'rabbit'].flatMap(a => ['portrait', 'thumbnail'].map(k => `portraits/${a}-${k}`)),
];

test('every mobile WebP exists, is smaller than its PNG source and has identical pixel size', async () => {
  for (const file of files) {
    const [webp, png] = [await sharp(root + file + '.webp').metadata(), await sharp(root + file + '.png').metadata()];
    assert.equal(webp.format, 'webp', file);
    assert.deepEqual([webp.width, webp.height], [png.width, png.height], file);
    assert.ok((await fs.stat(root + file + '.webp')).size < (await fs.stat(root + file + '.png')).size, file);
  }
});

test('portraits for the four authored species point at WebP, the other species keep the full-v3 PNG', () => {
  for (const animal of ['cat', 'dog', 'bear', 'rabbit'] as const) {
    assert.equal(portraitUrl(animal), `/office-assets/mobile-v1/portraits/${animal}-portrait.webp`);
    assert.equal(portraitUrl(animal, true), `/office-assets/mobile-v1/portraits/${animal}-thumbnail.webp`);
  }
  assert.equal(portraitUrl('hamster'), '/office-assets/full-v3/characters/hamster/idle-front@2x.png');
});

test('mobile list backgrounds are requested as WebP for every background room', async () => {
  const source = await fs.readFile('src/mobile/MobileOffice.tsx', 'utf8');
  assert.ok(source.includes('backgrounds/${backgroundRoom(s)}.webp'));
  assert.ok(!source.includes('backgrounds/${backgroundRoom(s)}.png'));
});

class FakeObserver {
  static instances: FakeObserver[] = [];
  observed: Element[] = []; disconnected = 0; options?: { rootMargin?: string };
  constructor(public callback: (entries: { isIntersecting: boolean }[]) => void, options?: { rootMargin?: string }) { this.options = options; FakeObserver.instances.push(this); }
  observe(el: Element) { this.observed.push(el); }
  disconnect() { this.disconnected++; }
  emit(isIntersecting: boolean) { this.callback([{ isIntersecting }]); }
}
const el = {} as Element;

test('load timeout starts only after the image nears the viewport and cleanup releases both observer and timer', () => {
  FakeObserver.instances = [];
  let started = 0, stopped = 0;
  const cleanup = startWhenVisible(el, () => { started++; return () => { stopped++; }; }, FakeObserver);
  const observer = FakeObserver.instances[0];
  assert.equal(observer.options?.rootMargin, LAZY_ROOT_MARGIN);
  assert.deepEqual(observer.observed, [el]);
  observer.emit(false);
  assert.equal(started, 0, 'hidden or distant images must not start the timer');
  observer.emit(true); observer.emit(true);
  assert.equal(started, 1);
  assert.equal(observer.disconnected, 1);
  cleanup();
  assert.equal(stopped, 1);
});

test('unmounting before the image becomes visible never starts the timer', () => {
  FakeObserver.instances = [];
  let started = 0;
  const cleanup = startWhenVisible(el, () => { started++; return () => {}; }, FakeObserver);
  cleanup();
  FakeObserver.instances[0].emit(true);
  assert.equal(started, 0);
  assert.ok(FakeObserver.instances[0].disconnected >= 1);
});

test('without IntersectionObserver or an element the timer starts immediately as before', () => {
  let started = 0, stopped = 0;
  const cleanup = startWhenVisible(el, () => { started++; return () => { stopped++; }; }, undefined);
  assert.equal(started, 1);
  startWhenVisible(null, () => { started++; return () => {}; }, FakeObserver);
  assert.equal(started, 2);
  cleanup();
  assert.equal(stopped, 1);
});

test('Picture lazy-loads, orders loading before src and gates the timeout on visibility', async () => {
  const source = await fs.readFile('src/mobile/picture.tsx', 'utf8');
  assert.ok(source.indexOf('loading="lazy"') > 0 && source.indexOf('loading="lazy"') < source.indexOf('src={retry'));
  assert.match(source, /startWhenVisible\(/);
  assert.match(source, /onError=\{fail\}/);
});
