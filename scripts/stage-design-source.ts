import { execFileSync } from 'node:child_process';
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

function parseRecord(bytes: Buffer, names: string[]) {
  const text = decode(bytes);
  const value: unknown = JSON.parse(text);
  check(value && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).length === names.length && names.every(key => Object.hasOwn(value, key)), 'Invalid review fields');
  // All three schemas are flat (references is an array of strings). Outside strings,
  // each colon denotes one member, even if JSON.parse collapsed an escaped duplicate.
  const members = text.replace(/"(?:[^"\\]|\\.)*"/g, '').split(':').length - 1;
  check(members === names.length, 'Duplicate or nested JSON member');
  return value as Record<string, unknown>;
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

// A field-based record must supply its own explanation. Only legacy records
// without named fields may use a standalone statement.
function statementRows(rows: string[]) {
  const statements: { field: 'description' | '설명' | 'permission' | 'legacy'; text: string }[] = [];
  let hasFields = false;
  let hasNamedStatement = false;
  for (const row of rows) {
    const line = row.normalize('NFKC').trim().toLowerCase();
    const field = /^(\p{L}[\p{L}\p{M}\p{N}_\s-]*)[:=](.*)$/u.exec(line);
    if (!field) {
      // Bare checksum listings are metadata, not inline references in prose.
      if (!line || /^(?:[a-f0-9]{64}(?:\s|$)|sha-?256\s*(?:\(|[a-f0-9]{64}))/u.test(line)
        || /\.[\p{L}\p{N}_-]+["'`]?\s+[a-f0-9]{64}$/u.test(line)) continue;
      statements.push({ field: 'legacy', text: line });
      continue;
    }
    hasFields = true;
    const label = field[1].trim();
    if (label === 'description' || label === '설명' || label === 'permission') {
      hasNamedStatement = true;
      statements.push({ field: label, text: field[2].trim() });
    }
  }
  return hasFields && !hasNamedStatement ? [] : statements;
}

const metadataWords = new Set([
  'id', 'ids', 'identifier', 'generation', 'generationid', 'run', 'runid', 'grant', 'grantid', 'reuse',
  'description', 'permission', 'file', 'filename', 'name', 'sha', 'hash', 'checksum', 'digest',
  'and', 'or', 'of', 'with', 'for', 'record', 'label',
  '생성', '실행', '기록', '허가', '재사용', '설명', '식별자', '아이디', '파일', '이름', '파일명', '해시', '체크섬', '및', '또는',
]);

function checkEvidence(
  bytes: Buffer, kind: 'generation' | 'reuse', source: ReturnType<typeof generationRecord>, grantId: string,
) {
  const [header, ...rows] = decode(bytes).split(/\r\n?|\n/u);
  const id = kind === 'generation' ? source.generationId : grantId;
  const ids = new Set([source.generationId.toLowerCase(), grantId.toLowerCase()]);
  // Inline image and digest references must match the reviewed image.
  const image = ' ' + source.native.toLowerCase();
  const checksum = ' sha256 ' + source.sha256;
  const relation = kind === 'generation'
    ? /(?:^|\s)(?:produced|generated|created)$/
    : /(?:^|\s)(?:use|reuse|staging) of$/;
  const statements = statementRows(rows);
  // A valid sibling must never override an invalid permission or reference.
  const consistent = statements.every(({ field, text }) => {
    if (field === 'permission' && kind !== 'reuse') return false;
    let body = text.replace(/[.!?。]$/u, '').trimEnd();
    if (/^[\p{L}\p{M}\p{N}_-]+$/u.test(body)) return false;
    if (body.endsWith(image)) {
      body = body.slice(0, -image.length).trimEnd();
      const link = relation.exec(body);
      if (!link) return false;
      body = body.slice(0, link.index).trimEnd();
    } else if (body.endsWith(checksum)) {
      body = body.slice(0, -checksum.length).trimEnd();
    }
    // Match the complete clause. Paths, extensions, field separators, quoted
    // filenames and checksum listings cannot contribute fragments of prose.
    if (!/^[\p{L}\p{M}\p{N}\s,'’()-]+$/u.test(body)) return false;
    // Any remaining digest or SHA256 marker is an unbound or malformed reference.
    if (/[a-f0-9]{64}|\bsha-?256\b/.test(body)) return false;
    // Keep identifiers intact: neither a separator nor the alphabetic part
    // of a code such as job-42 supplies an explanatory word.
    return body.split(/[\s,()]+/u).some(token =>
      /^\p{L}[\p{L}\p{M}]*$/u.test(token) && !ids.has(token) && !metadataWords.has(token));
  });
  // The operator remains responsible for the truth and scope of the statement.
  check(header === id && statements.length > 0 && consistent, 'Missing or unrelated supporting record');
}

function reviewedManifest(bytes: Buffer, family: string) {
  const review = parseRecord(bytes, ['schema', 'family', 'asset', 'revision', 'generationSha256', 'reuseSha256']);
  const { asset, revision, generationSha256, reuseSha256 } = review;
  check(review.schema === 'ybh-design-source-review/v1' && review.family === family
    && typeof asset === 'string' && typeof revision === 'number' && Number.isSafeInteger(revision) && revision > 0
    && (family === 'full-v3' ? /^(characters|rooms)\/[a-z][a-z-]{0,63}$/.test(asset)
      : /^characters\/(cat|dog)\/idle-se-v1$/.test(asset) && revision === 1), 'Invalid asset identity');
  check(digest(generationSha256) && digest(reuseSha256), 'Missing reviewed records');
  return { asset, revision, generationSha256, reuseSha256 };
}

function generationRecord(bytes: Buffer) {
  const record = parseRecord(bytes, ['native', 'sha256', 'promptSha256', 'references', 'tool', 'version', 'platform', 'generationId', 'evidenceSha256']);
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
  const grant = parseRecord(bytes, ['decision', 'scope', 'grantId', 'generationSha256', 'evidenceSha256']);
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

function identity(base: string, relative: string) {
  const stat = lstatSync(localFile(base, relative), { bigint: true });
  check(stat.isFile() && stat.nlink === 1n, 'Linked input or producer');
  return [stat.dev, stat.ino, stat.birthtimeNs, stat.size, stat.mtimeNs, stat.ctimeNs].join(':');
}

function snapshot(base: string, relative: string, maximum: number) {
  const before = identity(base, relative);
  const bytes = readArtifactBytes(base, relative, maximum);
  check(identity(base, relative) === before, 'File identity changed during read');
  return { bytes, identity: before };
}

// Capture the actual module paths and bytes at import, before callers can select
// a different checkout or replace the scripts with another committed version.
const producerRoot = realpathSync(fileURLToPath(new URL('../', import.meta.url)));
const modules = new Map([
  [entry, import.meta.url],
  ['scripts/artifact-provenance.mjs', import.meta.resolve('./artifact-provenance.mjs')],
  ['scripts/visual-build-source.mjs', import.meta.resolve('./visual-build-source.mjs')],
]);
function loadedProducers() {
  const sources = new Map<string, ReturnType<typeof snapshot>>();
  for (const [relative, url] of modules) {
    check(localFile(producerRoot, relative) === fileURLToPath(url), 'Unexpected producer path');
    sources.set(relative, snapshot(producerRoot, relative, 1024 * 1024));
  }
  return sources;
}
// Keep invalid or linked modules on the same sanitized refusal path as invalid inputs.
const producers = (() => {
  try { return loadedProducers(); } catch { return undefined; }
})();

function checkProducer(base: string) {
  const source = visualSourceFingerprint(base);
  check(source.sourceClean && source.sourceCommit !== 'unknown', 'Expected clean committed producer');
  // The fingerprint verifies tracked bytes against HEAD, but omits ignored files.
  const tracked = execFileSync('git', [
    '--no-replace-objects', '-c', 'core.fsmonitor=false', '-c', 'protocol.allow=never',
    'ls-tree', '-z', '--name-only', source.sourceCommit, '--', ...modules.keys(),
  ], {
    cwd: base, windowsHide: true, timeout: 10_000, maxBuffer: 4096, encoding: 'utf8',
    env: {
      ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.toUpperCase().startsWith('GIT_'))),
      GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: process.platform === 'win32' ? 'NUL' : '/dev/null',
      GIT_NO_LAZY_FETCH: '1', GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0',
    },
  }).split('\0');
  check([...modules.keys()].every(file => tracked.includes(file)), 'Missing committed producer');
  return source;
}

// The operator reviews the generation record and grant independently before supplying the pin.
// This runner checks the reviewed bytes and stages a copy. It cannot authenticate the issuer.
export async function stageDesignSource(root: string, args: string[]) {
  const [familyFlag, family, reviewFlag, pin] = args;
  check(args.length === 4 && familyFlag === '--family' && ['full-v3', 'runtime-v1'].includes(family)
    && reviewFlag === '--reviewed-sha256' && digest(pin), 'Expected family and independently reviewed digest');
  const base = realpathSync(root);
  check(producers && base === producerRoot, 'Unavailable, linked or different checkout producer');
  const startedAt = new Date().toISOString();
  const inbox = `output/design-inbox/${family}/${pin}`;
  const inputs = new Map(producers);
  let remaining = 64 * 1024 * 1024;
  function input(name: string, expected: string, maximum = textLimit) {
    const relative = `${inbox}/${name}`;
    const file = snapshot(base, relative, Math.min(maximum, remaining));
    check(sha(file.bytes) === expected, 'Reviewed bytes changed');
    remaining -= file.bytes.length;
    inputs.set(relative, file);
    return file.bytes;
  }
  const review = reviewedManifest(input('review.json', pin), family);
  const origin = generationRecord(input('generation.json', review.generationSha256));
  const reuse = reuseRecord(input('reuse.json', review.reuseSha256), review.generationSha256);
  check(new Set([origin.evidenceSha256, reuse.evidenceSha256, origin.promptSha256]).size === 3, 'Duplicate evidence');
  checkEvidence(input('generation.txt', origin.evidenceSha256), 'generation', origin, reuse.grantId);
  checkEvidence(input('reuse.txt', reuse.evidenceSha256), 'reuse', origin, reuse.grantId);
  decode(input('prompt.txt', origin.promptSha256));
  const dimensions = await inspectPng(input(origin.native, origin.sha256, pngLimit), family);
  for (const [i, expected] of origin.references.entries()) {
    await inspectPng(input(`ref-${i}.png`, expected, pngLimit));
  }
  const source = checkProducer(base);
  function verifyInputs() {
    for (const [relative, original] of inputs) {
      const current = snapshot(base, relative, original.bytes.length);
      check(current.identity === original.identity && current.bytes.equals(original.bytes),
        'Input or producer identity changed');
    }
  }
  verifyInputs();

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
  for (const [original, { bytes }] of inputs) {
    const name = path.posix.basename(original);
    save(name, bytes, name === 'review.json' ? 'source-manifest' : name === origin.native ? 'output' : 'input');
  }
  const after = checkProducer(base);
  check(source.sourceCommit === after.sourceCommit && source.inputDigest === after.inputDigest,
    'Producer changed during staging');
  verifyInputs();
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
  }, base, (_, file) => snapshot(base, file, sizes.get(file)!).bytes);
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
