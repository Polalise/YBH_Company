import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, lstatSync, realpathSync, openSync, closeSync, fstatSync, readSync } from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { fileURLToPath } from 'node:url';

export const schema = 'ybh-artifact-provenance/v1';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const hex = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const uuid = value => typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
const date = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value) || !Number.isFinite(Date.parse(value))) return false;
  return new Date(value).toISOString() === value.replace(/(?<!\.\d{3})Z$/, '.000Z');
};
function fields(value, names, label) {
  requireValue(value !== null && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === names.length && names.every(name => Object.hasOwn(value, name)), `invalid ${label} fields`);
}
function requireValue(ok, message) { if (!ok) throw new Error(message); }
export function localFile(root, relative, allowMissingLeaf = false) {
  requireValue(typeof relative === 'string' && /^(docs|assets|public|output|scripts|tests|src|server|shared)\//.test(relative), 'file must use an allowed repository directory');
  const parts = relative.split('/');
  requireValue(parts.every(p => !/[. ]$|[<>"|?*\x7f]/.test(p) && !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(p)), 'ambiguous Windows path');
  requireValue(parts.every(p => p && p !== '.' && p !== '..' && !/[\\:\x00-\x1f]/.test(p)), 'invalid relative file path');
  requireValue(!parts.some(p => /^(\.git|\.codex-attachments|\.env(?:\..*)?)$/i.test(p)), 'private path');
  const base = realpathSync(root);
  let current = base;
  for (let index = 0; index < parts.length; index++) {
    current = path.join(current, parts[index]);
    if (allowMissingLeaf && index === parts.length - 1) {
      try { lstatSync(current); } catch (error) { if (error.code === 'ENOENT') return current; throw error; }
    }
    requireValue(!lstatSync(current).isSymbolicLink(), 'linked paths are not allowed');
  }
  const resolved = realpathSync(current);
  requireValue(resolved.startsWith(base + path.sep) && lstatSync(resolved).isFile(), 'file outside root or not regular');
  return resolved;
}
// Read only the requested bounded regular file, and reject replacement or growth.
export function readArtifactBytes(root, relative, maximum, {singleLink = false} = {}) {
  requireValue(Number.isSafeInteger(maximum) && maximum >= 0 && maximum <= 1024 * 1024 * 1024, 'invalid artifact read bound');
  const file = localFile(root, relative), descriptor = openSync(file, 'r');
  try {
    const before = fstatSync(descriptor);
    if (singleLink) requireValue(before.nlink === 1, 'artifact must have a single link');
    requireValue(before.isFile() && Number.isSafeInteger(before.size) && before.size <= maximum, 'artifact read bound exceeded');
    const bytes = Buffer.alloc(before.size + 1);
    let offset = 0;
    while (offset < bytes.length) {
      const count = readSync(descriptor, bytes, offset, bytes.length - offset, offset);
      if (!count) break;
      offset += count;
    }
    const after = fstatSync(descriptor), current = lstatSync(file);
    if (singleLink) requireValue(after.nlink === 1 && current.nlink === 1, 'artifact link count changed');
    requireValue(offset === before.size && !current.isSymbolicLink() && current.isFile()
      && localFile(root, relative) === file
      && ['dev', 'ino', 'size', 'mtimeMs', 'ctimeMs'].every(key => before[key] === after[key] && before[key] === current[key]), 'artifact changed during read');
    return bytes.subarray(0, offset);
  } finally { closeSync(descriptor); }
}
export function fileRecord(root, relative, role) {
  return { path: relative, role, sha256: hash(readFileSync(localFile(root, relative))) };
}
// Trusted consumers may supply a synchronous bounded, stable reader. It must
// enforce its own byte/aggregate limits; there is no fallback after refusal.
export function validate(record, root, ancestors = new Set(), readBytes = (base, relative) => readFileSync(localFile(base, relative))) {
  requireValue(typeof readBytes === 'function', 'invalid verification reader');
  const read = (relative, role) => {
    const bytes = readBytes(root, relative, role);
    requireValue(Buffer.isBuffer(bytes), 'verification reader must return bytes');
    return bytes;
  };
  requireValue(record?.schema === schema, 'unsupported schema');
  requireValue(Object.keys(record).every(key => ['schema', 'recordId', 'recordedAt', 'kind', 'assurance', 'rights', 'execution', 'parent', 'files'].includes(key)), 'unknown record field');
  fields(record, ['schema', 'recordId', 'recordedAt', 'kind', 'assurance', 'rights', 'execution', 'parent', 'files'], 'record');
  requireValue(uuid(record.recordId), 'invalid recordId');
  requireValue(date(record.recordedAt), 'invalid recordedAt');
  requireValue(['legacy-import', 'execution-record', 'reuse'].includes(record.kind), 'invalid kind');
  requireValue(record.assurance === 'file-integrity-only', 'unsupported assurance claim');
  fields(record.rights, ['status'], 'rights');
  requireValue(record.rights?.status === 'unknown', 'v1 does not certify rights');
  requireValue(Array.isArray(record.files) && record.files.length > 0, 'files required');
  const paths = new Set();
  for (const file of record.files) {
    fields(file, ['path', 'role', 'sha256'], 'file');
    requireValue(['input', 'output', 'reference', 'source-manifest', 'execution-evidence'].includes(file.role), 'invalid role');
    const identity = localFile(root, file.path).toLowerCase();
    requireValue(!paths.has(identity), 'duplicate file'); paths.add(identity);
    requireValue(hex(file.sha256), 'invalid hash');
    requireValue(hash(read(file.path, file.role)) === file.sha256, `hash mismatch: ${file.path}`);
  }
  if (record.kind === 'legacy-import') {
    requireValue(record.execution === null && record.parent === null, 'legacy execution must remain unknown');
  } else if (record.kind === 'execution-record') {
    const run = record.execution;
    fields(run, ['runId', 'startedAt', 'endedAt', 'command', 'reportedResult'], 'execution');
    requireValue(uuid(run.runId), 'runId required');
    requireValue(date(run.startedAt) && date(run.endedAt) && Date.parse(run.endedAt) >= Date.parse(run.startedAt), 'invalid execution interval');
    requireValue(typeof run.command === 'string' && run.command.trim().length > 0, 'reported command required');
    requireValue(['passed', 'failed', 'unknown'].includes(run.reportedResult), 'invalid reported result');
    requireValue(record.files.some(f => f.role === 'execution-evidence'), 'execution evidence required');
    requireValue(record.parent === null, 'new execution cannot have reuse parent');
  } else {
    fields(record.parent, ['path', 'role', 'sha256'], 'parent');
    requireValue(record.parent.role === 'reference', 'parent must be a reference');
    requireValue(record.parent && hex(record.parent.sha256), 'reuse parent required');
    requireValue(ancestors.size < 16 && !ancestors.has(record.parent.path), 'reuse cycle or depth limit');
    localFile(root, record.parent.path);
    const bytes = read(record.parent.path, record.parent.role);
    requireValue(hash(bytes) === record.parent.sha256, 'parent hash mismatch');
    const parent = JSON.parse(bytes);
    validate(parent, root, new Set([...ancestors, record.parent.path]), readBytes);
    requireValue(record.recordId !== parent.recordId, 'reuse needs a new recordId');
    requireValue(isDeepStrictEqual(record.execution, parent.execution), 'reuse cannot change execution');
    requireValue(isDeepStrictEqual(record.files, parent.files), 'reuse cannot change files');
  }
  return { status: 'valid', assurance: 'file-integrity-only', files: record.files.length, execution: record.kind === 'execution-record' ? 'operator-reported; not re-executed' : record.execution === null ? 'unknown' : 'inherited; not re-executed', rights: 'unknown' };
}
export function legacyRecord(root, files) {
  return { schema, recordId: randomUUID(), recordedAt: new Date().toISOString(), kind: 'legacy-import', assurance: 'file-integrity-only', rights: { status: 'unknown' }, execution: null, parent: null, files: files.map(f => fileRecord(root, f.path, f.role)) };
}
export function writeExclusive(destination, record, root, readBytes) {
  validate(record, root, new Set(), readBytes);
  const relative = path.relative(path.resolve(root), path.resolve(destination)).split(path.sep).join('/');
  const target = localFile(root, relative, true);
  writeFileSync(target, JSON.stringify(record, null, 2) + '\n', { flag: 'wx' });
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    requireValue(process.argv.length === 4 && process.argv[2] === '--check', 'usage: node scripts/artifact-provenance.mjs --check <repository-relative-sidecar>');
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const record = JSON.parse(readFileSync(localFile(root, process.argv[3]), 'utf8'));
    console.log(JSON.stringify(validate(record, root), null, 2));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
