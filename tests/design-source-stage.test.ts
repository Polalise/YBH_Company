import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs, { copyFileSync, existsSync, linkSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { registerHooks, syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { validate, type ArtifactRecord } from '../scripts/artifact-provenance.mjs';
import { stageDesignSource as otherCheckout } from '../scripts/stage-design-source.ts';

const sha = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
const json = (value: object, prefix = '') => Buffer.from('{' + prefix + JSON.stringify(value).slice(1));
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
  writeFileSync(path.join(root, 'package.json'), '{"type":"module"}');
  const producer = path.join(root, 'scripts/stage-design-source.ts');
  // Load the actual checkout under test. Only Sharp comes from the installed project dependencies.
  const sharpUrl = import.meta.resolve('sharp');
  const hook = registerHooks({
    resolve(specifier, context, next) {
      return specifier === 'sharp' && context.parentURL === pathToFileURL(producer).href
        ? { url: sharpUrl, shortCircuit: true } : next(specifier, context);
    },
  });
  let stageDesignSource: typeof otherCheckout;
  try {
    ({ stageDesignSource } = await import(pathToFileURL(producer).href));
  } finally {
    hook.deregister();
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
  const commit = () => git('-c', 'user.name=Fixture', '-c', 'user.email=test@example.invalid', 'commit', '-m', 'fixture');
  commit();
  const native = await png(0);
  const defaultRef = await png(1);
  function bundle(changes: {
    origin?: object; reuse?: object; review?: object; source?: Buffer; proof?: string; grant?: string;
    name?: string; ref?: Buffer; prompt?: string;
    ids?: { generationId: string; grantId: string };
    prefix?: { generation?: string; reuse?: string; review?: string };
  } = {}) {
    const source = changes.source ?? native;
    const sourceName = changes.name ?? 'original.png';
    const ref = changes.ref ?? defaultRef;
    const prompt = Buffer.from(changes.prompt ?? 'Synthetic transparent PNG');
    const { generationId, grantId } = changes.ids ?? { generationId: 'run-1', grantId: 'fixture-only' };
    const proof = Buffer.from(generationId + '\n' + (changes.proof ?? 'Synthetic generation evidence'));
    const grant = Buffer.from(grantId + '\n' + (changes.grant ?? 'Synthetic permission covering isolated copies of this bundle'));
    const generation = json({
      native: sourceName, sha256: sha(source), promptSha256: sha(prompt), references: [sha(ref)],
      tool: 'fixture', version: '1.2', platform: 'test', generationId, evidenceSha256: sha(proof),
      ...changes.origin,
    }, changes.prefix?.generation);
    const reuse = json({
      decision: 'granted', scope: 'isolated-staging-only', grantId,
      generationSha256: sha(generation), evidenceSha256: sha(grant), ...changes.reuse,
    }, changes.prefix?.reuse);
    const review = json({
      schema: 'ybh-design-source-review/v1', family, revision: 1,
      asset: family === 'full-v3' ? 'rooms/planning' : 'characters/cat/idle-se-v1',
      generationSha256: sha(generation), reuseSha256: sha(reuse), ...changes.review,
    }, changes.prefix?.review);
    const inbox = path.join(root, 'output/design-inbox', family, sha(review));
    mkdirSync(inbox, { recursive: true });
    for (const [name, bytes] of Object.entries({
      'review.json': review, 'generation.json': generation, 'reuse.json': reuse,
      'generation.txt': proof, 'reuse.txt': grant, 'prompt.txt': prompt, [sourceName]: source, 'ref-0.png': ref,
    })) writeFileSync(path.join(inbox, name), bytes);
    return { inbox, args: ['--family', family, '--reviewed-sha256', sha(review)] };
  }
  return { root, originals, native, bundle, staging: path.join(root, 'output/design-staging'), stageDesignSource, producer, git, commit };
}

for (const family of ['full-v3', 'runtime-v1']) {
  test(`${family} records only a fresh isolated copy with the reviewed evidence`, async t => {
    const { root, originals, native, bundle, stageDesignSource } = await fixture(t, family);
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
  const { root, bundle, staging, stageDesignSource } = await fixture(t);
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
  const { root, bundle, staging, stageDesignSource } = await fixture(t);
  const { args, inbox } = bundle();
  writeFileSync(path.join(root, 'scripts/stage-design-source.ts'), 'changed');
  await assert.rejects(stageDesignSource(root, args), /clean committed producer/);
  const otherPin = '0'.repeat(64);
  symlinkSync(inbox, path.join(path.dirname(inbox), otherPin), process.platform === 'win32' ? 'junction' : 'dir');
  await assert.rejects(stageDesignSource(root, [...args.slice(0, 3), otherPin]), /linked paths are not allowed/);
  assert.equal(existsSync(staging), false);
});

test('missing or changed proof, prompt, image and review bytes fail before staging', async t => {
  const { root, bundle, staging, stageDesignSource } = await fixture(t);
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
  const { root, bundle, staging, stageDesignSource } = await fixture(t, 'runtime-v1');
  await assert.rejects(stageDesignSource(root, bundle({ source: await png(0.5) }).args), /transparent/);
  await assert.rejects(stageDesignSource(root, bundle({ review: { asset: 'characters/fox/idle-se-v1' } }).args), /identity/);
  const { args } = bundle();
  const target = path.join(root, 'assets');
  symlinkSync(target, staging, process.platform === 'win32' ? 'junction' : 'dir');
  await assert.rejects(stageDesignSource(root, args), /Aliased staging/);
});

test('P1-1 requires an explanation beyond labels, IDs and punctuation', async t => {
  const { root, bundle, staging, stageDesignSource } = await fixture(t);
  const ids = { generationId: 'run-601', grantId: 'grant-601' };
  const cases = {
    ids: 'Description: run-601 grant-601',
    separator: 'Description: run-601 - grant-601',
    labels: 'Generation ID run-601\nGrant ID grant-601',
    labelled: 'Description: Generation ID run-601, Grant ID grant-601',
    punctuation: '설명: (run-601), (grant-601)',
    identifiers: 'Description: job-42 - export123 - 2026',
    joined: 'Description: run-601 and grant-601',
    empty: 'Filename: original.png\nDescription:\nThis line cannot fill an empty field.',
  };
  for (const [label, body] of Object.entries(cases)) {
    for (const field of ['proof', 'grant']) {
      await t.test(field + ' ' + label, async () => {
        await assert.rejects(stageDesignSource(root, bundle({ ids, [field]: body }).args), /supporting record/);
      });
    }
  }
  await t.test('both records contain only separated IDs', async () => {
    const { args } = bundle({ ids, proof: cases.separator, grant: cases.separator });
    await assert.rejects(stageDesignSource(root, args), /supporting record/);
  });
  await t.test('both records contain only their own ID field', async () => {
    const { args } = bundle({ ids, proof: 'Generation ID run-601', grant: 'Grant ID grant-601' });
    await assert.rejects(stageDesignSource(root, args), /supporting record/);
  });
  await t.test('alphabetic IDs and a separator are not an explanation', async () => {
    const { args } = bundle({
      ids: { generationId: 'orchid', grantId: 'violet' },
      grant: 'Permission: ORCHID - (violet)',
    });
    await assert.rejects(stageDesignSource(root, args), /supporting record/);
  });
  assert.equal(existsSync(staging), false);
});

test('P1-1 rejects filenames and digests in either supporting record even when pinned', async t => {
  const { root, bundle, staging, stageDesignSource } = await fixture(t);
  for (const field of ['proof', 'grant']) {
    for (const body of ['original.png', '실행 근거.PDF', 'A'.repeat(64), '0Ab1'.repeat(16)]) {
      await t.test(field + ' ' + body.slice(0, 16), async () => {
        await assert.rejects(stageDesignSource(root, bundle({ [field]: body }).args), /supporting record/);
      });
    }
  }
  assert.equal(existsSync(staging), false);
});

test('P1-1 rejects checksum listings and identifiers without an explanation', async t => {
  const { root, bundle, native, staging, stageDesignSource } = await fixture(t);
  const hash = sha(native);
  const listings = {
    labelled: `SHA256 ${hash}`,
    filenameFirst: `original.png ${hash}`,
    digestFirst: `${hash.toUpperCase()}  *original.png`,
    parenthesized: `SHA-256 (original.png) = ${hash}`,
    metadata: `run-1 | fixture-only | original.png | sha256: ${hash}`,
    multiline: `"실행 근거.PDF"\nSHA256 ${hash}\noriginal.png.`,
  };
  for (const field of ['proof', 'grant']) {
    for (const [name, body] of Object.entries(listings)) {
      await t.test(field + ' ' + name, async () => {
        await assert.rejects(stageDesignSource(root, bundle({ [field]: body }).args), /supporting record/);
      });
    }
    await t.test(field + ' alphabetic IDs and quoted filename', async () => {
      const ids = { generationId: 'record', grantId: 'permit' };
      const body = `Generation ID: record | Grant ID: permit | "실행 근거 자료.PDF" | SHA256 ${hash}`;
      await assert.rejects(stageDesignSource(root, bundle({ ids, [field]: body }).args), /supporting record/);
    });
  }
  assert.equal(existsSync(staging), false);
});

test('P1-1 rejects a bare filename and separate filename and digest fields in either record', async t => {
  const { root, bundle, native, staging, stageDesignSource } = await fixture(t);
  for (const field of ['proof', 'grant']) {
    for (const quote of ['', '"']) {
      const name = quote + (field === 'proof' ? 'Image Generation Record.txt' : 'Reuse Permission Record.txt') + quote;
      const rows = {
        bare: name,
        split: `Filename: ${name}\r\nSHA256: ${sha(native)}`,
        unlabelled: `${name}\n${sha(native)}`,
        disguised: `Description: ${name}`,
        localized: `파일명: ${quote}격리 반입 검토 근거.PDF${quote}\n해시: ${sha(native)}`,
      };
      for (const [format, body] of Object.entries(rows)) {
        await t.test([field, format, quote ? 'quoted' : 'unquoted'].join(' '), async () => {
          await assert.rejects(stageDesignSource(root, bundle({ [field]: body }).args), /supporting record/);
        });
      }
    }
  }
  assert.equal(existsSync(staging), false);
});

test('P1-1 keeps metadata out of the statement even when it names the reviewed image', async t => {
  const { root, bundle, native, staging, stageDesignSource } = await fixture(t);
  for (const field of ['proof', 'grant']) {
    for (const body of [
      'Image Generation original.png', 'Description: Reuse Permission original.png',
      'Filename: The creator permits isolated reuse of original.png',
      'Filename: original.png\nDescription: \nSHA256: ' + sha(native),
      'Description: ' + sha(native), 'Description: run-1 fixture-only',
    ]) {
      await t.test(field + ' ' + body.split('\n')[0].slice(0, 38), async () => {
        await assert.rejects(stageDesignSource(root, bundle({ [field]: body }).args), /supporting record/);
      });
    }
  }
  assert.equal(existsSync(staging), false);
});

test('P1-1 accepts a statement alongside separate filename and digest fields', async t => {
  const { root, bundle, native, stageDesignSource } = await fixture(t);
  const proof = `Filename: Image Generation Record.txt\nSHA256: ${sha(native)}\nDescription: The generator created an image for isolated testing.`;
  const grant = `설명: 생성자가 격리 복사를 허가했습니다.\r\n파일명: "재사용 허가 기록.txt"\r\n해시: ${sha(native)}`;
  const result = await stageDesignSource(root, bundle({ proof, grant }).args);
  const record = JSON.parse(readFileSync(path.join(root, result.sidecarPath), 'utf8'));
  assert.equal(validate(record, root).rights, 'unknown');
  assert.equal(result.publicAdoption, false);
});

test('P1-1 rejects checksum rows with spaces in the filename', async t => {
  const { root, bundle, native, staging, stageDesignSource } = await fixture(t);
  const hash = sha(native);
  for (const field of ['proof', 'grant']) {
    for (const quote of ['', '"']) {
      const generation = quote + 'Image Generation Record.txt' + quote;
      const permission = quote + 'Reuse Permission Record.txt' + quote;
      const rows = {
        parenthesized: `SHA256 (${generation}) = ${hash}`,
        digestFirst: `${hash}  ${permission}`,
        filenameFirst: `${permission} ${hash}`,
        withIds: `run-1 | fixture-only | ${hash.toUpperCase()}  *${permission}`,
      };
      for (const [format, body] of Object.entries(rows)) {
        await t.test([field, format, quote ? 'quoted' : 'unquoted'].join(' '), async () => {
          await assert.rejects(stageDesignSource(root, bundle({ [field]: body }).args), /supporting record/);
        });
      }
    }
  }
  assert.equal(existsSync(staging), false);
});

test('P1-1 accepts a separate explanation and prose citing a digest', async t => {
  const { root, bundle, native, stageDesignSource } = await fixture(t);
  const hash = sha(native);
  const proof = `SHA256 (Image Generation Record.txt) = ${hash}\nSynthetic generator produced original.png`;
  const grant = `${hash}  Reuse Permission Record.txt\nThe creator permits isolated reuse of the image with SHA256 ${hash}`;
  const result = await stageDesignSource(root, bundle({ proof, grant }).args);
  assert.equal(result.publicAdoption, false);
});

async function reviewedSample() {
  const sample = (alpha: number) => sharp({
    create: { width: 7, height: 8, channels: 4, background: { r: 20, g: 40, b: 60, alpha } },
  }).png().toBuffer();
  return {
    source: await sample(0), ref: await sample(1), name: 'reviewed.png', prompt: 'Simple transparent test image',
    ids: { generationId: 'run-601', grantId: 'grant-601' },
    origin: { version: '1.0', platform: 'fixture' },
  };
}

test('P3-1 restores both pinned Permission records with and without a final period', async t => {
  const { root, bundle, stageDesignSource } = await fixture(t);
  const sample = await reviewedSample();
  for (const [ending, pin] of [
    ['', '708f2e72e6e7101f8c227676076145eab4f48729502075fc0ce90cfd9b08b9c7'],
    ['.', '5dfe514deb551bcd118db73f2cf851c92822eb831e406c1c52485608cdee5393'],
  ]) {
    await t.test(pin.slice(0, 8), async () => {
      const { args } = bundle({
        ...sample,
        proof: 'Synthetic image rendered for test run 601.',
        grant: 'Permission: I grant isolated staging of reviewed.png' + ending,
      });
      assert.equal(args[3], pin);
      const result = await stageDesignSource(root, args);
      const record = JSON.parse(readFileSync(path.join(root, result.sidecarPath), 'utf8'));
      const verified = validate(record, root);
      assert.equal(verified.status, 'valid');
      assert.equal(verified.files, 12);
      assert.equal(verified.rights, 'unknown');
      assert.equal(result.publicAdoption, false);
    });
  }
});

test('P1-2 rejects conflicting statements before staging, regardless of field order', async t => {
  const { root, bundle, staging, stageDesignSource } = await fixture(t);
  const sample = await reviewedSample();
  const proof = 'Description: The fixture generated reviewed.png.';
  const description = 'Description: Synthetic reference image for review.';
  const permission = 'Permission: I grant isolated staging of reviewed.png';
  const otherName = 'Permission: I grant isolated staging of another.png';
  const otherHash = 'Permission: I grant isolated staging of the image with SHA256 ' + sha(sample.ref);
  const cases = [
    ['grant', 'permission filename', description, otherName],
    ['grant', 'permission hash', description, otherHash],
    ['grant', 'description filename', permission, 'Description: The creator permits reuse of another.png.'],
    ['grant', 'description hash', permission, '설명: The creator permits reuse with SHA256 ' + sha(sample.ref)],
    ['grant', 'second permission', permission, otherName],
    ['grant', 'empty permission', description, 'Permission:'],
    ['grant', 'truncated hash', description, otherHash.slice(0, -1)],
    ['grant', 'legacy filename', 'Synthetic reference image for review.', 'I grant isolated staging of another.png'],
    ['grant', 'legacy hash', 'Synthetic reference image for review.', 'I grant reuse with SHA256 ' + sha(sample.ref)],
    ['proof', 'generation filename', proof, 'Description: The fixture generated another.png.'],
    ['proof', 'generation hash', proof, '설명: The fixture generated the image with SHA256 ' + sha(sample.ref)],
    ['proof', 'permission in generation', proof, 'Permission: The fixture generated reviewed.png.'],
  ] as const;
  for (const [field, label, good, bad] of cases) {
    for (const first of [false, true]) {
      await t.test(label + (first ? ' first' : ' last'), async () => {
        const rows = first ? [bad, good] : [good, bad];
        const { args } = bundle({ ...sample, proof, grant: permission, [field]: rows.join('\n') });
        if (good === description && bad === otherName && !first) {
          assert.equal(args[3], 'f315500e1b4ca074d81f37ea7827f7d321c7136d434b05428219ab2731baf465');
        }
        if (bad === otherHash && first) {
          assert.equal(args[3], 'adf1c806905fa2c3bf0a530bad26606b1d1552d8eb2c6372128a51369a7c5a0d');
        }
        await assert.rejects(stageDesignSource(root, args), /supporting record/);
      });
    }
  }
  assert.equal(existsSync(staging), false);
});

test('P1-2 accepts matching filename and hash references in both orders', async t => {
  const { root, bundle, stageDesignSource } = await fixture(t);
  const sample = await reviewedSample();
  const hash = sha(sample.source);
  const proof = 'Description: The fixture generated reviewed.png.\n설명: The fixture generated the image with SHA256 ' + hash;
  const filename = 'I grant isolated staging of reviewed.png.';
  const digest = 'I grant isolated staging of the image with SHA256 ' + hash;
  for (const [label, reference, other] of [['filename', filename, digest], ['hash', digest, filename]]) {
    const permission = 'Permission: ' + reference;
    const description = 'Description: ' + other;
    for (const first of [false, true]) {
      await t.test(label + (first ? ' first' : ' last'), async () => {
        const rows = first ? [permission, description] : [description, permission];
        const { args } = bundle({ ...sample, proof, grant: rows.join('\n') });
        const result = await stageDesignSource(root, args);
        const record = JSON.parse(readFileSync(path.join(root, result.sidecarPath), 'utf8'));
        const verified = validate(record, root);
        assert.equal(verified.status, 'valid');
        assert.equal(verified.rights, 'unknown');
        assert.equal(result.publicAdoption, false);
      });
    }
  }
});

test('P3-1 binds Permission to reuse and the reviewed image', async t => {
  const { root, bundle, staging, stageDesignSource } = await fixture(t);
  for (const changes of [
    { proof: 'Permission: The generator created original.png' },
    { grant: 'Permission: I grant isolated staging of another.png.' },
    { grant: 'Permission: I grant isolated staging of the image with SHA256 ' + 'a'.repeat(64) },
    { grant: 'Permission: run-1 - fixture-only' },
    { grant: 'Permission: run-1 - fixture-only staging of original.png' },
    { proof: 'Description: run-1 - fixture-only generated original.png' },
  ]) await assert.rejects(stageDesignSource(root, bundle(changes).args), /supporting record/);
  assert.equal(existsSync(staging), false);
});

test('P3-2 accepts the generation and reuse examples in the toolchain guide', async t => {
  const { root, bundle, stageDesignSource } = await fixture(t);
  const guide = readFileSync(path.resolve('docs/design/TOOLCHAIN.md'), 'utf8');
  const proof = guide.match(/`(Description: [^`\r\n]+reviewed\.png\.?)`/)?.[1];
  const grant = guide.match(/`(Permission: [^`\r\n]+reviewed\.png\.?)`/)?.[1];
  assert.ok(proof && grant);
  const result = await stageDesignSource(root, bundle({ name: 'reviewed.png', proof, grant }).args);
  assert.equal(result.publicAdoption, false);
});

test('P3-1 punctuation after a filename does not decide whether there is a grant explanation', async t => {
  const { root, bundle, native, stageDesignSource } = await fixture(t);
  for (const ending of ['', '.']) {
    await t.test('filename alone' + ending, async () => {
      await assert.rejects(stageDesignSource(root, bundle({ grant: 'original.png' + ending }).args), /supporting record/);
    });
    await t.test('permission sentence' + ending, async () => {
      const grant = 'The creator permits isolated reuse of original.png' + ending;
      const proof = 'SHA256 ' + sha(native) + '\nSynthetic test generator produced original.png' + ending;
      const result = await stageDesignSource(root, bundle({ proof, grant }).args);
      const record = JSON.parse(readFileSync(path.join(root, result.sidecarPath), 'utf8'));
      assert.equal(validate(record, root).rights, 'unknown');
      assert.equal(result.publicAdoption, false);
    });
  }
});

test('P2-1 refuses duplicate keys in each pinned JSON, including escaped equivalent keys', async t => {
  const { root, bundle, staging, stageDesignSource } = await fixture(t);
  for (const prefix of [
    { review: '"revision":2,' }, { generation: '"version":"unknown",' },
    { reuse: '"decision":"denied",' }, { reuse: '"deci\\u0073ion" : "denied",\n' },
  ]) {
    await t.test(JSON.stringify(prefix), async () => {
      await assert.rejects(stageDesignSource(root, bundle({ prefix }).args), /duplicate/i);
    });
  }
  assert.equal(existsSync(staging), false);
});

test('P2-2 refuses a Git-ignored untracked producer', async t => {
  const { root, bundle, staging, git, commit, stageDesignSource } = await fixture(t);
  git('rm', '--cached', 'scripts/stage-design-source.ts');
  writeFileSync(path.join(root, '.gitignore'), 'scripts/stage-design-source.ts\n');
  git('add', '.gitignore');
  commit();
  await assert.rejects(stageDesignSource(root, bundle().args), /committed producer/);
  assert.equal(existsSync(staging), false);
});

test('P2-2 refuses another checkout and a newly committed substitute for the loaded module', async t => {
  const { root, bundle, staging, git, commit, stageDesignSource, producer } = await fixture(t);
  const { args } = bundle();
  writeFileSync(producer, Buffer.alloc(62, 32));
  git('add', 'scripts/stage-design-source.ts');
  commit();
  for (const run of [otherCheckout, stageDesignSource]) {
    await t.test(run === otherCheckout ? 'different checkout' : 'replaced after import', async () => {
      await assert.rejects(run(root, args), /producer/);
    });
  }
  assert.equal(existsSync(staging), false);
});

test('P2-3 refuses a hard-linked producer', async t => {
  const { root, bundle, staging, stageDesignSource, producer } = await fixture(t);
  linkSync(producer, path.join(root, 'second.ts'));
  await assert.rejects(stageDesignSource(root, bundle().args), /link/i);
  assert.equal(existsSync(staging), false);
});

function assertNoSidecar(staging: string) {
  if (!existsSync(staging)) return;
  const files = readdirSync(staging, { recursive: true, encoding: 'utf8' });
  assert.equal(files.some(file => file.endsWith('stage.provenance.json')), false);
}

for (const change of ['add hard link', 'replace with identical bytes']) {
  test('P2-3 rechecks file identity after first read: ' + change, async t => {
    const { root, bundle, staging, stageDesignSource } = await fixture(t);
    const { inbox, args } = bundle();
    const grant = path.join(inbox, 'reuse.txt');
    // The runner has read the grant when it yields for PNG decoding.
    const pending = stageDesignSource(root, args);
    const sibling = path.join(inbox, 'second.txt');
    if (change === 'add hard link') linkSync(grant, sibling);
    else {
      renameSync(grant, sibling);
      copyFileSync(sibling, grant);
    }
    await assert.rejects(pending, /link|identity/i);
    assertNoSidecar(staging);
  });
}

test('P2-3 does not finalize a sidecar if a grant acquires a second link during staging', async t => {
  const { root, bundle, staging, stageDesignSource } = await fixture(t);
  const { inbox, args } = bundle();
  const sibling = path.join(inbox, 'second.txt');
  const originalWrite = fs.writeFileSync;
  const writer = t.mock.method(fs, 'writeFileSync', (...params: Parameters<typeof originalWrite>) => {
    originalWrite(...params);
    const [file] = params;
    if (typeof file === 'string' && file.startsWith(staging + path.sep) && path.basename(file) === 'reuse.txt') {
      linkSync(path.join(inbox, 'reuse.txt'), sibling);
    }
  });
  syncBuiltinESMExports();
  try {
    await assert.rejects(stageDesignSource(root, args), /link/i);
    assert.ok(existsSync(sibling));
    assert.ok(existsSync(staging));
    assertNoSidecar(staging);
  } finally {
    writer.mock.restore();
    syncBuiltinESMExports();
  }
});
