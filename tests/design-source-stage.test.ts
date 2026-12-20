import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import sharp from 'sharp';
import { validate, type ArtifactRecord } from '../scripts/artifact-provenance.mjs';
import { stageDesignSource } from '../scripts/stage-design-source.ts';

const sha = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
const json = (value: unknown) => Buffer.from(JSON.stringify(value));
const png = (alpha: number) => sharp({
  create: { width: 8, height: 6, channels: 4, background: { r: 40, g: 100, b: 80, alpha } },
}).png().toBuffer();

async function fixture(t: TestContext, family = 'full-v3') {
  const parent = realpathSync(tmpdir());
  const root = mkdtempSync(path.join(parent, 'admit-'));
  t.after(() => {
    assert.equal(realpathSync(root), root);
    assert.equal(path.dirname(root), parent);
    rmSync(root, { recursive: true });
  });
  mkdirSync(path.join(root, 'scripts'));
  for (const file of ['stage-design-source.ts', 'artifact-provenance.mjs', 'visual-build-source.mjs']) {
    copyFileSync(path.resolve('scripts', file), path.join(root, 'scripts', file));
  }
  const originals = ['assets/design-source', 'public/office-assets'].map(dir => {
    const target = path.join(root, dir, family);
    mkdirSync(target, { recursive: true });
    const file = path.join(target, 'manifest.json');
    writeFileSync(file, 'preserve');
    return file;
  });
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, windowsHide: true, stdio: 'pipe' });
  git('init');
  git('config', 'core.autocrlf', 'false');
  git('add', '.');
  git('-c', 'user.name=Fixture', '-c', 'user.email=test@example.invalid', 'commit', '-m', 'fixture');
  const native = await png(0);
  const ref = await png(1);
  const proof = Buffer.from('run-1\nSynthetic generation evidence');
  const grant = Buffer.from('fixture-only\nSynthetic permission covering isolated copies of this bundle');
  const prompt = Buffer.from('Synthetic transparent PNG');
  function bundle(changes: { origin?: object; reuse?: object; review?: object; source?: Buffer } = {}) {
    const source = changes.source ?? native;
    const generation = json({
      native: 'original.png', sha256: sha(source), promptSha256: sha(prompt), references: [sha(ref)],
      tool: 'fixture', version: '1.2', platform: 'test', generationId: 'run-1', evidenceSha256: sha(proof),
      ...changes.origin,
    });
    const reuse = json({
      decision: 'granted', scope: 'isolated-staging-only', grantId: 'fixture-only',
      generationSha256: sha(generation), evidenceSha256: sha(grant), ...changes.reuse,
    });
    const review = json({
      schema: 'ybh-design-source-review/v1', family, revision: 1,
      asset: family === 'full-v3' ? 'rooms/planning' : 'characters/cat/idle-se-v1',
      generationSha256: sha(generation), reuseSha256: sha(reuse), ...changes.review,
    });
    const inbox = path.join(root, 'output/design-inbox', family, sha(review));
    mkdirSync(inbox, { recursive: true });
    for (const [name, bytes] of Object.entries({
      'review.json': review, 'generation.json': generation, 'reuse.json': reuse,
      'generation.txt': proof, 'reuse.txt': grant, 'prompt.txt': prompt, 'original.png': source, 'ref-0.png': ref,
    })) writeFileSync(path.join(inbox, name), bytes);
    return { inbox, args: ['--family', family, '--reviewed-sha256', sha(review)] };
  }
  return { root, originals, native, bundle, staging: path.join(root, 'output/design-staging') };
}

for (const family of ['full-v3', 'runtime-v1']) {
  test(`${family} records only a fresh isolated copy with the reviewed evidence`, async t => {
    const { root, originals, native, bundle } = await fixture(t, family);
    const { inbox, args } = bundle();
    const first = await stageDesignSource(root, args);
    const run = path.join(root, path.dirname(first.sidecarPath));
    const record: ArtifactRecord = JSON.parse(readFileSync(path.join(root, first.sidecarPath), 'utf8'));
    const report = JSON.parse(readFileSync(path.join(run, 'report.json'), 'utf8'));
    assert.equal(validate(record, root).rights, 'unknown');
    assert.equal(record.execution?.runId, first.runId);
    assert.equal(record.execution?.command, JSON.stringify(['node', '--import', 'tsx', 'scripts/stage-design-source.ts', ...args]));
    assert.equal(report.family, family);
    assert.equal(report.generationExecuted, false);
    assert.equal(report.publicAdoption, false);
    assert.equal(report.originalSha256, sha(native));
    assert.equal(report.reviewSha256, args[3]);
    assert.equal(report.environment.sharp.sharp, sharp.versions.sharp);
    assert.match(report.sourceCommit, /^[a-f0-9]{40}$/);
    assert.deepEqual(record.files.filter(f => f.role === 'output').map(f => f.sha256), [sha(native)]);
    for (const name of ['original.png', 'prompt.txt', 'ref-0.png', 'generation.json', 'reuse.json', 'generation.txt', 'reuse.txt', 'review.json']) {
      assert.ok(record.files.some(f => f.path.endsWith('/' + name)));
      assert.deepEqual(readFileSync(path.join(run, name)), readFileSync(path.join(inbox, name)));
    }
    assert.notEqual((await stageDesignSource(root, args)).runId, first.runId);
    assert.equal(validate(record, root).status, 'valid');
    for (const file of originals) assert.equal(readFileSync(file, 'utf8'), 'preserve');
    writeFileSync(path.join(run, 'reuse.txt'), 'tampered');
    assert.throws(() => validate(record, root), /hash mismatch/);
  });
}

test('a digest alone, unrelated grants and unverified generation data cannot admit a source', async t => {
  const { root, bundle, staging } = await fixture(t);
  for (const changes of [
    { origin: { tool: 'unknown' } }, { origin: { version: 'latest' } }, { origin: { generationId: '' } },
    { origin: { platform: 'unknown' } }, { origin: { native: '../original.png' } }, { origin: { generationId: 'run-2' } },
    { origin: { native: 'NUL.png' } }, { origin: { references: ['0'.repeat(64)] } },
    { reuse: { decision: 'denied' } }, { reuse: { grantId: 'unknown' } }, { reuse: { scope: 'public' } },
    { reuse: { grantId: 'different-grant' } },
    { reuse: { generationSha256: 'a'.repeat(64) } }, { review: { asset: 'characters/cat/idle-se-v1' } },
    { review: { extra: true } }, { source: Buffer.from('fake PNG') },
  ]) await assert.rejects(stageDesignSource(root, bundle(changes).args));
  const { args } = bundle();
  await assert.rejects(stageDesignSource(root, [...args, '--output', 'public']));
  await assert.rejects(stageDesignSource(root, ['--family', '../assets', ...args.slice(2)]));
  assert.equal(existsSync(staging), false);
});

test('refuses dirty producer code and a linked inbox without creating a run', async t => {
  const { root, bundle, staging } = await fixture(t);
  const { args, inbox } = bundle();
  writeFileSync(path.join(root, 'scripts/stage-design-source.ts'), 'changed');
  await assert.rejects(stageDesignSource(root, args), /clean committed producer/);
  const otherPin = '0'.repeat(64);
  symlinkSync(inbox, path.join(path.dirname(inbox), otherPin), process.platform === 'win32' ? 'junction' : 'dir');
  await assert.rejects(stageDesignSource(root, [...args.slice(0, 3), otherPin]), /linked paths are not allowed/);
  assert.equal(existsSync(staging), false);
});

test('missing or changed proof, prompt, image and review bytes fail before staging', async t => {
  const { root, bundle, staging } = await fixture(t);
  for (const name of ['generation.txt', 'reuse.txt', 'reuse.json', 'generation.json', 'prompt.txt', 'ref-0.png', 'original.png', 'review.json']) {
    const { inbox, args } = bundle();
    const file = path.join(inbox, name);
    rmSync(file);
    await assert.rejects(stageDesignSource(root, args), /ENOENT/);
    writeFileSync(file, 'tampered');
    await assert.rejects(stageDesignSource(root, args), /Reviewed bytes changed/);
  }
  assert.equal(existsSync(staging), false);
});

test('runtime keeps its transparency and species checks and refuses aliased staging', async t => {
  const { root, bundle, staging } = await fixture(t, 'runtime-v1');
  await assert.rejects(stageDesignSource(root, bundle({ source: await png(0.5) }).args), /transparent/);
  await assert.rejects(stageDesignSource(root, bundle({ review: { asset: 'characters/fox/idle-se-v1' } }).args), /identity/);
  const { args } = bundle();
  const target = path.join(root, 'assets');
  symlinkSync(target, staging, process.platform === 'win32' ? 'junction' : 'dir');
  await assert.rejects(stageDesignSource(root, args), /Aliased staging/);
});
