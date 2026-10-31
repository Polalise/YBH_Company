import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, lstatSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const schema = 'ybh-artifact-provenance/v1';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const hex = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const date = value => typeof value === 'string' && /^\d{4}-\d\d-\d\dT/.test(value) && Number.isFinite(Date.parse(value));
function requireValue(ok, message) { if (!ok) throw new Error(message); }
export function localFile(root, relative) {
  requireValue(typeof relative === 'string' && /^(docs|assets|public|output|scripts|tests|src|server|shared)\//.test(relative), 'file must use an allowed repository directory');
  const parts = relative.split('/');
  requireValue(parts.every(p => p && p !== '.' && p !== '..' && !/[\\:\x00-\x1f]/.test(p)), 'invalid relative file path');
  requireValue(!parts.some(p => /^(\.git|\.codex-attachments|\.env(?:\..*)?)$/i.test(p)), 'private path');
  const base = realpathSync(root);
  let current = base;
  for (const part of parts) {
    current = path.join(current, part);
    requireValue(!lstatSync(current).isSymbolicLink(), 'linked paths are not allowed');
  }
  const resolved = realpathSync(current);
  requireValue(resolved.startsWith(base + path.sep) && lstatSync(resolved).isFile(), 'file outside root or not regular');
  return resolved;
}
export function fileRecord(root, relative, role) {
  return { path: relative, role, sha256: hash(readFileSync(localFile(root, relative))) };
}
export function validate(record, root, ancestors = new Set()) {
  requireValue(record?.schema === schema, 'unsupported schema');
  requireValue(Object.keys(record).every(key => ['schema', 'recordId', 'recordedAt', 'kind', 'assurance', 'rights', 'execution', 'parent', 'files'].includes(key)), 'unknown record field');
  requireValue(typeof record.recordId === 'string' && /^[a-f0-9-]{36}$/.test(record.recordId), 'invalid recordId');
  requireValue(date(record.recordedAt), 'invalid recordedAt');
  requireValue(['legacy-import', 'execution-record', 'reuse'].includes(record.kind), 'invalid kind');
  requireValue(record.assurance === 'file-integrity-only', 'unsupported assurance claim');
  requireValue(record.rights?.status === 'unknown', 'v1 does not certify rights');
  requireValue(Array.isArray(record.files) && record.files.length > 0, 'files required');
  const paths = new Set();
  for (const file of record.files) {
    requireValue(['input', 'output', 'reference', 'source-manifest', 'execution-evidence'].includes(file.role), 'invalid role');
    requireValue(!paths.has(file.path), 'duplicate file'); paths.add(file.path);
    requireValue(hex(file.sha256), 'invalid hash');
    requireValue(fileRecord(root, file.path, file.role).sha256 === file.sha256, `hash mismatch: ${file.path}`);
  }
  if (record.kind === 'legacy-import') {
    requireValue(record.execution === null && record.parent === null, 'legacy execution must remain unknown');
  } else if (record.kind === 'execution-record') {
    const run = record.execution;
    requireValue(run && typeof run.runId === 'string' && /^[a-f0-9-]{36}$/.test(run.runId), 'runId required');
    requireValue(date(run.startedAt) && date(run.endedAt) && Date.parse(run.endedAt) >= Date.parse(run.startedAt), 'invalid execution interval');
    requireValue(typeof run.command === 'string' && run.command.trim().length > 0, 'reported command required');
    requireValue(['passed', 'failed', 'unknown'].includes(run.reportedResult), 'invalid reported result');
    requireValue(record.files.some(f => f.role === 'execution-evidence'), 'execution evidence required');
    requireValue(record.parent === null, 'new execution cannot have reuse parent');
  } else {
    requireValue(record.parent && hex(record.parent.sha256), 'reuse parent required');
    requireValue(ancestors.size < 16 && !ancestors.has(record.parent.path), 'reuse cycle or depth limit');
    const bytes = readFileSync(localFile(root, record.parent.path));
    requireValue(hash(bytes) === record.parent.sha256, 'parent hash mismatch');
    const parent = JSON.parse(bytes);
    validate(parent, root, new Set([...ancestors, record.parent.path]));
    requireValue(record.recordId !== parent.recordId, 'reuse needs a new recordId');
    requireValue(JSON.stringify(record.execution) === JSON.stringify(parent.execution), 'reuse cannot change execution');
    requireValue(JSON.stringify(record.files) === JSON.stringify(parent.files), 'reuse cannot change files');
  }
  return { status: 'valid', assurance: 'file-integrity-only', files: record.files.length, execution: record.kind === 'execution-record' ? 'operator-reported; not re-executed' : record.execution === null ? 'unknown' : 'inherited; not re-executed', rights: 'unknown' };
}
export function legacyRecord(root, files) {
  return { schema, recordId: randomUUID(), recordedAt: new Date().toISOString(), kind: 'legacy-import', assurance: 'file-integrity-only', rights: { status: 'unknown' }, execution: null, parent: null, files: files.map(f => fileRecord(root, f.path, f.role)) };
}
export function writeExclusive(destination, record, root) {
  validate(record, root);
  writeFileSync(destination, JSON.stringify(record, null, 2) + '\n', { flag: 'wx' });
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    requireValue(process.argv.length === 4 && process.argv[2] === '--check', 'usage: node scripts/artifact-provenance.mjs --check <repository-relative-sidecar>');
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const record = JSON.parse(readFileSync(localFile(root, process.argv[3]), 'utf8'));
    console.log(JSON.stringify(validate(record, root), null, 2));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
