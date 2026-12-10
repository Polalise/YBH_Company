import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readdir, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test, type TestContext } from 'node:test';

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

async function artifactFixture(t: TestContext) {
  const parent = await realpath(tmpdir());
  const root = await mkdtemp(path.join(parent, 'ybh-artifact-'));
  t.after(async () => {
    const resolved = await realpath(root);
    assert.equal(path.dirname(resolved), parent);
    assert.equal(resolved, root);
    await rm(root, { recursive: true });
  });
  return root;
}

for (const { script, args = [], targets } of blocked) {
  test(`${script} refuses direct writes and preserves existing artifacts`, async (t) => {
    const root = await artifactFixture(t);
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

async function ergonomicsFixture(t: TestContext) {
  const root = await artifactFixture(t);
  const entry = path.join(root, 'scripts/verify-room-ergonomics.mjs');
  const docs = path.join(root, 'docs/design/room-ergonomics');
  const playwright = path.join(root, 'node_modules/@playwright/test');
  for (const dir of ['scripts', 'server', 'src/office', docs, playwright]) {
    await mkdir(path.resolve(root, dir), { recursive: true });
  }
  await copyFile(new URL('../scripts/verify-room-ergonomics.mjs', import.meta.url), entry);
  await copyFile(new URL('../server/native-local-file.ts', import.meta.url), path.join(root, 'server/native-local-file.ts'));
  await writeFile(path.join(root, 'src/office/layout.ts'), 'export const stationsFor = () => [];');
  await writeFile(path.join(playwright, 'package.json'), '{"type":"module","main":"index.js"}');
  await writeFile(path.join(playwright, 'index.js'), `
    export const chromium = { launch: async () => ({
      newPage() { throw Error('synthetic browser failure'); },
      close() {},
    }) };
  `);
  const report = path.join(docs, 'verification.json');
  const original = Buffer.from([0, 5, 128, 255, 13, 10]);
  await writeFile(report, original);
  function run(destination?: string) {
    const env: NodeJS.ProcessEnv = { ...process.env, OFFICE_VERIFY_URL: 'http://127.0.0.1:4404' };
    for (const key of Object.keys(env)) {
      if (key.toUpperCase() === 'OFFICE_CAPTURE_DIR') delete env[key];
    }
    const result = spawnSync(process.execPath, [entry], {
      cwd: root, env: destination === undefined ? env : { ...env, OFFICE_CAPTURE_DIR: destination },
      encoding: 'utf8', windowsHide: true, timeout: 10_000,
    });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.notEqual(result.status, 0);
    return result;
  }
  return { docs, original, report, root, run };
}

test('room ergonomics refuses explicit document destinations before browser startup', async (t) => {
  const { docs, original, report, root, run } = await ergonomicsFixture(t);
  const before = (await readdir(root, { recursive: true })).sort();
  for (const destination of [path.relative(root, docs), docs]) {
    const result = run(destination);
    assert.match(result.stderr, /Direct artifact writes are disabled/);
    assert.deepEqual((await readdir(root, { recursive: true })).sort(), before);
    assert.deepEqual(await readFile(report), original);
  }
});

test('room ergonomics refuses an aliased default output ancestor', async (t) => {
  const { docs, original, report, root, run } = await ergonomicsFixture(t);
  await symlink(path.dirname(docs), path.join(root, 'output'), process.platform === 'win32' ? 'junction' : 'dir');
  const before = (await readdir(docs, { recursive: true })).sort();
  const result = run();
  assert.match(result.stderr, /NativeLocalPathError/);
  assert.deepEqual((await readdir(docs, { recursive: true })).sort(), before);
  assert.deepEqual(await readFile(report), original);
});

test('failed room ergonomics runs write only to fresh local directories', async (t) => {
  const { original, report, root, run } = await ergonomicsFixture(t);
  const output = path.join(root, 'output/room-ergonomics');
  await mkdir(output, { recursive: true });
  const previous = path.join(output, 'verification.json');
  await writeFile(previous, original);
  for (let count = 1; count <= 2; count++) {
    const result = run();
    assert.match(result.stderr, /synthetic browser failure/);
    const runs = (await readdir(output)).filter((entry) => entry.startsWith('run-'));
    assert.equal(runs.length, count);
    for (const entry of runs) {
      const bytes = await readFile(path.join(output, entry, 'verification.json'), 'utf8');
      assert.equal(JSON.parse(bytes).synthetic, true);
    }
    assert.deepEqual(await readFile(previous), original);
    assert.deepEqual(await readFile(report), original);
  }
});
