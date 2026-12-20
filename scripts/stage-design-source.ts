import { createHash, randomUUID } from 'node:crypto';
import { lstatSync, mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { localFile, readArtifactBytes, schema, writeExclusive, type ArtifactFile } from './artifact-provenance.mjs';
import { visualSourceFingerprint } from './visual-build-source.mjs';

const entry = 'scripts/stage-design-source.ts';
const sha = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
const digest = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const textLimit = 64 * 1024;
const pngLimit = 16 * 1024 * 1024;

function check(ok: unknown, reason: string): asserts ok {
  if (!ok) throw new Error(reason);
}

function fields(value: unknown, names: string[]): asserts value is Record<string, unknown> {
  check(value && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).length === names.length && names.every(key => Object.hasOwn(value, key)), 'Invalid review fields');
}

function identifier(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9._+-]{0,95}$/.test(value)
    && !/^(unknown|unverified|missing|none|null|tbd|na|latest)$/i.test(value);
}

function decode(bytes: Buffer) {
  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  check(text.trim() && !text.includes('\0'), 'Empty or invalid text input');
  return text;
}

// Redacted supporting records must identify the specific run/grant being reviewed.
// The operator remains responsible for checking their contents and scope.
function checkEvidence(bytes: Buffer, id: string) {
  const lines = decode(bytes).split(/\r?\n/);
  const body = lines.slice(1).join('\n').trim();
  check(lines[0] === id && body && !digest(body) && !/^(unknown|missing|unverified|none|tbd)$/i.test(body),
    'Missing or unrelated supporting record');
}

function reviewedManifest(bytes: Buffer, family: string) {
  const review: unknown = JSON.parse(decode(bytes));
  fields(review, ['schema', 'family', 'asset', 'revision', 'generationSha256', 'reuseSha256']);
  const { asset, revision, generationSha256, reuseSha256 } = review;
  check(review.schema === 'ybh-design-source-review/v1' && review.family === family
    && typeof asset === 'string' && typeof revision === 'number' && Number.isSafeInteger(revision) && revision > 0
    && (family === 'full-v3' ? /^(characters|rooms)\/[a-z][a-z-]{0,63}$/.test(asset)
      : /^characters\/(cat|dog)\/idle-se-v1$/.test(asset) && revision === 1), 'Invalid asset identity');
  check(digest(generationSha256) && digest(reuseSha256), 'Missing reviewed records');
  return { asset, revision, generationSha256, reuseSha256 };
}

function generationRecord(bytes: Buffer) {
  const record: unknown = JSON.parse(decode(bytes));
  fields(record, ['native', 'sha256', 'promptSha256', 'references', 'tool', 'version', 'platform', 'generationId', 'evidenceSha256']);
  const { native, sha256, promptSha256, references, tool, version, platform, generationId, evidenceSha256 } = record;
  check(typeof native === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}\.png$/.test(native)
    && !/^(ref-|(?:com|lpt)0\.)/i.test(native) && digest(sha256) && digest(promptSha256), 'Invalid native or prompt');
  check(Array.isArray(references) && references.length <= 8 && references.every(digest)
    && new Set([sha256, ...references]).size === 1 + references.length, 'Invalid reference set');
  check(identifier(tool) && identifier(version) && /\d/.test(version)
    && identifier(platform) && identifier(generationId) && digest(evidenceSha256), 'Missing generation evidence');
  return { native, sha256, promptSha256, references, tool, version, platform, generationId, evidenceSha256 };
}

function reuseRecord(bytes: Buffer, generationSha256: string) {
  const grant: unknown = JSON.parse(decode(bytes));
  fields(grant, ['decision', 'scope', 'grantId', 'generationSha256', 'evidenceSha256']);
  const { decision, scope, grantId, evidenceSha256 } = grant;
  check(decision === 'granted' && scope === 'isolated-staging-only' && identifier(grantId)
    && grant.generationSha256 === generationSha256 && digest(evidenceSha256), 'Missing or unrelated reuse grant');
  return { grantId, evidenceSha256 };
}

async function inspectPng(bytes: Buffer, family?: string) {
  check(bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')), 'Expected PNG');
  const image = sharp(bytes, { limitInputPixels: 4096 * 4096, failOn: 'warning' });
  const metadata = await image.metadata();
  check(metadata.format === 'png' && (metadata.pages ?? 1) === 1 && (!family || metadata.hasAlpha), 'Invalid PNG or alpha');
  const { data, info } = await image.toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (family === 'runtime-v1') {
    let clear = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] === 0) clear++;
    check(clear >= info.width * info.height * 0.1, 'Expected transparent runtime source');
  }
  return { width: info.width, height: info.height };
}

// The operator reviews the generation record and grant independently before supplying the pin.
// This runner checks the reviewed bytes and stages a copy. It cannot authenticate the issuer.
export async function stageDesignSource(root: string, args: string[]) {
  const [familyFlag, family, reviewFlag, pin] = args;
  check(args.length === 4 && familyFlag === '--family' && ['full-v3', 'runtime-v1'].includes(family)
    && reviewFlag === '--reviewed-sha256' && digest(pin), 'Expected family and independently reviewed digest');
  const base = realpathSync(root);
  const startedAt = new Date().toISOString();
  const inbox = `output/design-inbox/${family}/${pin}`;
  const inputs = new Map<string, Buffer>();
  let remaining = 64 * 1024 * 1024;
  function input(name: string, expected: string, maximum = textLimit) {
    const relative = `${inbox}/${name}`;
    check(lstatSync(localFile(base, relative)).nlink === 1, 'Linked input');
    const bytes = readArtifactBytes(base, relative, Math.min(maximum, remaining));
    check(sha(bytes) === expected, 'Reviewed bytes changed');
    remaining -= bytes.length;
    inputs.set(relative, bytes);
    return bytes;
  }
  const review = reviewedManifest(input('review.json', pin), family);
  const origin = generationRecord(input('generation.json', review.generationSha256));
  const reuse = reuseRecord(input('reuse.json', review.reuseSha256), review.generationSha256);
  check(new Set([origin.evidenceSha256, reuse.evidenceSha256, origin.promptSha256]).size === 3, 'Duplicate evidence');
  checkEvidence(input('generation.txt', origin.evidenceSha256), origin.generationId);
  checkEvidence(input('reuse.txt', reuse.evidenceSha256), reuse.grantId);
  decode(input('prompt.txt', origin.promptSha256));
  const dimensions = await inspectPng(input(origin.native, origin.sha256, pngLimit), family);
  for (const [i, expected] of origin.references.entries()) {
    await inspectPng(input(`ref-${i}.png`, expected, pngLimit));
  }
  const source = visualSourceFingerprint(base);
  check(source.sourceClean && source.sourceCommit !== 'unknown', 'Expected clean committed producer');
  for (const script of [entry, 'scripts/artifact-provenance.mjs', 'scripts/visual-build-source.mjs']) {
    inputs.set(script, readArtifactBytes(base, script, 1024 * 1024));
  }

  const runId = randomUUID();
  const run = `output/design-staging/run-${runId}`;
  check(lstatSync(path.join(base, 'output')).isDirectory() && realpathSync(path.join(base, 'output')) === path.join(base, 'output'),
    'Aliased output directory');
  for (const relative of ['output/design-staging', run]) {
    const dir = path.join(base, relative);
    try { mkdirSync(dir); } catch (error) {
      if (relative === run || (error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    }
    check(lstatSync(dir).isDirectory() && realpathSync(dir) === dir, 'Aliased staging path');
  }
  const files: ArtifactFile[] = [];
  const sizes = new Map<string, number>();
  function save(name: string, bytes: Buffer, role: ArtifactFile['role']) {
    const relative = `${run}/${name}`;
    writeFileSync(localFile(base, relative, true), bytes, { flag: 'wx' });
    files.push({ path: relative, role, sha256: sha(bytes) });
    sizes.set(relative, bytes.length);
  }
  for (const [original, bytes] of inputs) {
    const name = path.posix.basename(original);
    save(name, bytes, name === 'review.json' ? 'source-manifest' : name === origin.native ? 'output' : 'input');
  }
  const after = visualSourceFingerprint(base);
  check(after.sourceClean && source.sourceCommit === after.sourceCommit && source.inputDigest === after.inputDigest,
    'Producer changed during staging');
  for (const [original, bytes] of inputs) {
    check(readArtifactBytes(base, original, bytes.length).equals(bytes), 'Original changed during staging');
  }
  const endedAt = new Date().toISOString();
  const command = JSON.stringify(['node', '--import', 'tsx', entry, ...args]);
  const report = {
    schema: 'ybh-design-source-stage/v1', runId, startedAt, endedAt, command, family, inbox, reviewSha256: pin,
    sourceCommit: source.sourceCommit, inputDigest: source.inputDigest, asset: review.asset, revision: review.revision,
    original: `${inbox}/${origin.native}`, originalSha256: origin.sha256, ...dimensions,
    environment: { node: process.version, platform: process.platform, arch: process.arch, sharp: sharp.versions },
    operation: 'copy-reviewed-inputs', originalGeneration: 'operator-reported', generationExecuted: false,
    rights: 'operator-reviewed-for-isolated-staging-only', publicAdoption: false,
  };
  save('report.json', Buffer.from(JSON.stringify(report, null, 2) + '\n'), 'execution-evidence');
  const sidecarPath = `${run}/stage.provenance.json`;
  writeExclusive(path.join(base, sidecarPath), {
    schema, recordId: randomUUID(), recordedAt: endedAt, kind: 'execution-record', assurance: 'file-integrity-only',
    rights: { status: 'unknown' }, execution: { runId, startedAt, endedAt, command, reportedResult: 'passed' },
    parent: null, files,
  }, base, (_, file) => readArtifactBytes(base, file, sizes.get(file)!));
  return { runId, sidecarPath, publicAdoption: false };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const root = fileURLToPath(new URL('../', import.meta.url));
    console.log(JSON.stringify(await stageDesignSource(root, process.argv.slice(2))));
  } catch {
    console.error('Design source staging refused. Check the reviewed evidence and preserve any partial run.');
    process.exitCode = 2;
  }
}
