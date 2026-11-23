// Runs only inside the disposable microVM assembled by verify-power-cut.py.
import assert from 'node:assert/strict';
import { readFileSync, statSync, writeSync } from 'node:fs';
import { Store } from '../server/store.ts';

assert.equal(process.pid, 1);
const mode = readFileSync('/proc/cmdline', 'utf8').match(/\bybh_fixture=(write|recover)\b/)[1];
const file = '/fixture.sqlite';
const store = new Store(file);
const at = '2026-11-01T00:00:00.000Z';
const session = { id: 's', provider: 'codex', projectId: 'p', checkout: '/fixture', version: 'fixture', phase: 'active',
  activity: 'reading', summary: 'committed', activeTools: {}, lastEventAt: at, lastObservedAt: at };
const event = { key: 'first', projectId: 'p', sessionId: 's', summary: 'committed', kind: 'tool.started', activity: 'reading',
  occurredAt: at, observedAt: at, evidence: { source: 'rollout', file: 'fixture.jsonl', lineOffset: 0, historical: true } };
const board = { revision: 7, tasks: [], collaborations: [] };
if (mode === 'write') {
  store.db.exec('PRAGMA wal_autocheckpoint=0; PRAGMA cache_size=16');
  store.saveBoard(board);
  store.append(event, session);
  const committed = statSync(file + '-wal').size;
  store.db.exec('BEGIN IMMEDIATE; DELETE FROM events; DELETE FROM sessions; DELETE FROM office_board; CREATE TABLE pending(data BLOB); INSERT INTO pending VALUES(zeroblob(1048576))');
  assert(store.db.isTransaction);
  const pending = statSync(file + '-wal').size;
  assert(pending > committed);
  writeSync(1, 'WAL bytes committed=' + committed + ' pending=' + pending + '\nYBH_CUT_READY\n');
} else {
  assert.equal(store.db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  assert.deepEqual(store.after(0), [{ ...event, seq: 1 }]);
  assert.deepEqual(store.sessions(), [session]);
  assert.deepEqual(store.board(), board);
  assert.equal(store.db.prepare("SELECT name FROM sqlite_master WHERE name='pending'").get(), undefined);
  const next = { ...event, key: 'next', kind: 'tool.completed' };
  store.append(next, session);
  store.append(next, session);
  store.close();
  const reopened = new Store(file);
  assert.deepEqual(reopened.after(0).map(e => e.key), ['first', 'next']);
  reopened.close();
  writeSync(1, 'YBH_RECOVERED\n');
}
setInterval(() => {}, 60000);
