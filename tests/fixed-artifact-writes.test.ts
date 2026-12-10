import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

const blocked = [
  { script: 'build-mobile-room-evidence.ts', targets: [
    'docs/design/mobile-room-interactions/before/editing.png',
    'docs/design/mobile-room-interactions/after/editing.png',
    'docs/design/mobile-room-interactions/contacts/editing-dev-1.webp',
    'docs/design/mobile-room-interactions/gallery.html',
    'output/playwright/mobile-rooms/index.html',
  ] },
  { script: 'collect-mobile-room-verification.mjs', targets: [
    'docs/design/mobile-room-interactions/verification.json',
    'docs/design/mobile-room-interactions/clips/typing.webm',
    'docs/design/mobile-room-interactions/gallery.html',
  ] },
  { script: 'verify-room-studies.mjs', targets: ['docs/design/room-studies/gallery-verification.json'] },
  { script: 'verify-contact-loading.mjs', targets: [
    'docs/design/interactions/loading.json',
    'docs/design/interactions/regression.json',
  ] },
  { script: 'verify-office-interactions.mjs', targets: [
    'docs/design/interactions/desktop.png',
    'docs/design/interactions/verification.json',
    'docs/design/interactions/contacts.html',
  ] },
  { script: 'verify-layout-phase1.mjs', targets: [
    'docs/design/layout-phase1/rooms/editing.png',
    'docs/design/layout-phase1/verification.json',
  ] },
  { script: 'save-contact-surfaces.mjs', targets: [
    'docs/design/contact-surfaces/after/board.png',
    'docs/design/contact-surfaces/verification-summary.json',
  ] },
  { script: 'record-full-art.mjs', args: ['spec.json', 'source.png'], targets: [
    'assets/design-source/full-v3/rooms/editing/source.json',
  ] },
  { script: 'record-runtime-source.mjs', args: ['spec.json', 'source.png'], targets: [
    'assets/design-source/runtime-v1/manifest.json',
  ] },
  { script: 'audit-docs.mjs', args: ['--probe-history', '--publish'], targets: [
    'docs/DOCS_AUDIT_EVIDENCE.json',
    'docs/DOCS_AUDIT_PLAN.md',
  ] },
];

for (const { script, args = [], targets } of blocked) {
  test(`${script} refuses direct writes and preserves existing artifacts`, async (t) => {
    const parent = await realpath(tmpdir());
    const root = await mkdtemp(path.join(parent, 'ybh-artifact-'));
    t.after(async () => {
      const resolved = await realpath(root);
      assert.equal(path.dirname(resolved), parent);
      assert.equal(resolved, root);
      await rm(root, { recursive: true });
    });
    const scriptDir = path.join(root, 'scripts');
    await mkdir(scriptDir);
    // Keep even repository-relative script paths inside the disposable fixture.
    const entry = path.join(scriptDir, script);
    await copyFile(new URL(`../scripts/${script}`, import.meta.url), entry);
    const original = Buffer.from([0, 5, 128, 255, 13, 10]);
    for (const target of targets) {
      const file = path.join(root, target);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, original);
    }
    const before = (await readdir(root, { recursive: true })).sort();

    const result = spawnSync(process.execPath, [entry, ...args], {
      cwd: root, encoding: 'utf8', windowsHide: true, timeout: 10_000,
    });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Direct artifact writes are disabled/);
    assert.deepEqual((await readdir(root, { recursive: true })).sort(), before);
    for (const target of targets) {
      assert.deepEqual(await readFile(path.join(root, target)), original, target);
    }
  });
}
