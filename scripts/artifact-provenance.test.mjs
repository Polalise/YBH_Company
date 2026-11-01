import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, symlinkSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { legacyRecord, validate, writeExclusive, fileRecord } from './artifact-provenance.mjs';

// Fixtures remain under ignored output; never touch historic reports or shared DBs.
const output = path.resolve('output');
mkdirSync(output, { recursive: true });
function fixture() {
  const root = mkdtempSync(path.join(output, 'provenance-test-'));
  mkdirSync(path.join(root, 'docs'));
  writeFileSync(path.join(root, 'docs/input.txt'), 'original');
  return { root, record: legacyRecord(root, [{ path: 'docs/input.txt', role: 'reference' }]) };
}
test('legacy imports preserve unknown execution and rights', () => {
  const { root, record } = fixture();
  assert.deepEqual(validate(record, root), { status: 'valid', assurance: 'file-integrity-only', files: 1, execution: 'unknown', rights: 'unknown' });
});
test('changed bytes and missing files fail', () => {
  const { root, record } = fixture();
  writeFileSync(path.join(root, 'docs/input.txt'), 'changed');
  assert.throws(() => validate(record, root), /hash mismatch/);
  record.files[0].path = 'docs/missing.txt';
  assert.throws(() => validate(record, root));
});
test('exclusive writing never replaces an existing record', () => {
  const { root, record } = fixture(); const target = path.join(root, 'docs/record.json');
  writeExclusive(target, record, root); const original = readFileSync(target, 'utf8');
  assert.throws(() => writeExclusive(target, { ...record, recordId: randomUUID() }, root), /EEXIST/);
  assert.equal(readFileSync(target, 'utf8'), original);
});
test('traversal, absolute, alternate streams and private paths fail', () => {
  const { root, record } = fixture();
  for (const name of ['docs/../input.txt', 'C:/private.txt', 'docs/input.txt:stream', 'docs/\\escape', 'docs/.env', 'docs//input.txt']) {
    assert.throws(() => validate({ ...record, files: [{ ...record.files[0], path: name }] }, root));
  }
});
test('directory junction cannot escape root', () => {
  const { root, record } = fixture(); const other = fixture();
  symlinkSync(path.join(other.root, 'docs'), path.join(root, 'docs/link'), 'junction');
  assert.throws(() => validate({ ...record, files: [{ ...record.files[0], path: 'docs/link/input.txt' }] }, root), /linked paths/);
});
test('unsupported assurance, rights and legacy execution claims fail', () => {
  const { root, record } = fixture();
  for (const patch of [{ assurance: 'runtime-verified' }, { rights: { status: 'licensed' } }, { schema: 'v999' }, { execution: { reportedResult: 'passed' } }, { files: [...record.files, ...record.files] }]) {
    assert.throws(() => validate({ ...record, ...patch }, root));
  }
});
test('reported execution requires evidence and never executes the recorded command', () => {
  const { root, record } = fixture();
  const run = { ...record, kind: 'execution-record', execution: { runId: randomUUID(), startedAt: '2026-10-31T00:00:00Z', endedAt: '2026-10-31T00:00:01Z', command: 'THIS IS SYNTHETIC; NEVER EXECUTE', reportedResult: 'passed' } };
  assert.throws(() => validate(run, root), /evidence required/);
  run.files[0].role = 'execution-evidence';
  assert.equal(validate(run, root).execution, 'operator-reported; not re-executed');
  run.execution.endedAt = '2026-10-30T00:00:00Z';
  assert.throws(() => validate(run, root), /interval/);
});
test('reuse inherits the same execution and detects parent or file changes', () => {
  const { root, record } = fixture();
  const target = path.join(root, 'docs/parent.json'); writeExclusive(target, record, root);
  const reuse = { ...record, recordId: randomUUID(), kind: 'reuse', parent: fileRecord(root, 'docs/parent.json', 'reference') };
  assert.equal(validate(reuse, root).execution, 'unknown');
  assert.throws(() => validate({ ...reuse, execution: { runId: randomUUID() } }, root), /change execution/);
  assert.throws(() => validate({ ...reuse, files: [{ ...record.files[0], role: 'output' }] }, root), /change files/);
  writeFileSync(target, readFileSync(target, 'utf8') + ' ');
  assert.throws(() => validate(reuse, root), /parent hash mismatch/);
});
test('reuse preserves a reported runId without recording another execution', () => {
  const { root, record } = fixture();
  record.kind = 'execution-record'; record.files[0].role = 'execution-evidence';
  record.execution = { runId: randomUUID(), startedAt: '2026-10-31T00:00:00Z', endedAt: '2026-10-31T00:00:01Z', command: 'synthetic fixture only', reportedResult: 'unknown' };
  writeExclusive(path.join(root, 'docs/run.json'), record, root);
  const reuse = { ...record, recordId: randomUUID(), kind: 'reuse', parent: fileRecord(root, 'docs/run.json', 'reference') };
  assert.equal(validate(reuse, root).execution, 'inherited; not re-executed');
  assert.equal(reuse.execution.runId, record.execution.runId);
  assert.throws(() => validate({ ...reuse, runtimeReady: true }, root), /unknown record field/);
});
test('nested claims, malformed identifiers and impossible dates are rejected', () => {
  const { root, record } = fixture();
  for (const patch of [
    { rights: { status: 'unknown', licensed: true } },
    { files: [{ ...record.files[0], runtimeReady: true }] },
    { recordId: '-'.repeat(36) },
    { recordedAt: '2026-02-30T00:00:00Z' },
    { recordedAt: '2026-10-31T00:00:00' },
  ]) assert.throws(() => validate({ ...record, ...patch }, root));
});
test('Windows aliases and duplicate physical paths are rejected', () => {
  const { root, record } = fixture();
  for (const name of ['docs/sub./input.txt', 'docs/input.txt ', 'docs/input.txt.', 'docs/NUL', 'docs/CON.txt', 'docs/a?b']) {
    assert.throws(() => validate({ ...record, files: [{ ...record.files[0], path: name }] }, root), /ambiguous Windows path/);
  }
  if (process.platform === 'win32') assert.throws(() => validate({ ...record, files: [...record.files, { ...record.files[0], path: 'docs/INPUT.txt' }] }, root), /duplicate file/);
});
test('writer rejects destinations outside the root and through a junction', () => {
  const { root, record } = fixture(); const other = fixture();
  assert.throws(() => writeExclusive(path.join(other.root, 'docs/new.json'), record, root));
  symlinkSync(path.join(other.root, 'docs'), path.join(root, 'docs/link'), 'junction');
  assert.throws(() => writeExclusive(path.join(root, 'docs/link/new.json'), record, root), /linked paths/);
});
test('reuse compares execution fields independently of JSON property order', () => {
  const { root, record } = fixture();
  record.kind = 'execution-record'; record.files[0].role = 'execution-evidence';
  record.execution = { runId: randomUUID(), startedAt: '2026-10-31T00:00:00Z', endedAt: '2026-10-31T00:00:01Z', command: 'synthetic', reportedResult: 'unknown' };
  writeExclusive(path.join(root, 'docs/run.json'), record, root);
  const execution = Object.fromEntries(Object.entries(record.execution).reverse());
  const reuse = { ...record, recordId: randomUUID(), kind: 'reuse', execution, parent: fileRecord(root, 'docs/run.json', 'reference') };
  assert.equal(validate(reuse, root).status, 'valid');
  assert.throws(() => validate({ ...reuse, execution: { ...execution, independentVerification: true } }, root), /change execution/);
});
test('reuse chains beyond the declared depth fail', () => {
  const { root, record } = fixture();
  let current = record;
  for (let index = 0; index < 17; index++) {
    const name = `docs/parent-${index}.json`;
    writeExclusive(path.join(root, name), current, root);
    current = { ...record, kind: 'reuse', recordId: randomUUID(), parent: fileRecord(root, name, 'reference') };
  }
  assert.throws(() => validate(current, root), /depth limit/);
});
