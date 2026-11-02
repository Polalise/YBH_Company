// Directly spawned only by owned-process-recovery.test.ts, never a server/provider entry point.
import { readFile, lstat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { Store } from '../../server/store.ts';
import type { Session, Observation } from '../../shared/contracts.ts';
const [root, nonce, mode] = process.argv.slice(2);
if (!root || !nonce || !['committed', 'open-transaction'].includes(mode) || !process.send || !path.resolve(root).startsWith(path.resolve(tmpdir()) + path.sep + 'office-u009-owned-main-'))
    throw Error('Owned temporary fixture and IPC required');
if ((await lstat(root)).isSymbolicLink())
    throw Error('No linked fixture');
const owner = JSON.parse(await readFile(path.join(root, 'owner.json'), 'utf8'));
if (owner.parentPid !== process.ppid || owner.nonce !== nonce || owner.root !== root || owner.mode !== mode || owner.execPath !== process.execPath || owner.worktree !== process.cwd() || owner.workerPath !== fileURLToPath(import.meta.url))
    throw Error('Owner mismatch');
const session = owner.session as Session, event = owner.event as Observation, store = new Store(path.join(root, 'state.sqlite'));
store.append(event, session);
if (mode === 'open-transaction') {
    store.db.exec('BEGIN IMMEDIATE');
    store.save({ ...session, phase: 'returned', lastOutcome: 'succeeded', activeTools: {}, summary: 'UNCOMMITTED_CANARY' });
    store.db.prepare('INSERT INTO events(event_key,session_id,data) VALUES(?,?,?)').run('uncommitted:' + nonce, session.id, JSON.stringify({ ...event, key: 'uncommitted:' + nonce, kind: 'turn.completed', summary: 'UNCOMMITTED_CANARY' }));
}
const identity = () => ({ type: 'identity', pid: process.pid, parentPid: process.ppid, root, nonce, mode, execPath: process.execPath, worktree: process.cwd(), committedKey: event.key, uncommitted: mode === 'open-transaction' });
process.on('message', message => { if (message && typeof message === 'object' && 'type' in message && message.type === 'identify' && 'nonce' in message && message.nonce === nonce)
    process.send?.(identity()); });
process.send({ ...identity(), type: 'ready' });
let stopping = false;
const abort = () => { if (stopping)
    return; stopping = true; try {
    if (mode === 'open-transaction')
        store.db.exec('ROLLBACK');
    store.close();
}
finally {
    process.exitCode = 75;
    if (process.connected)
        process.disconnect();
} };
process.once('disconnect', abort);
// A startup/test timeout cannot leave a worker running indefinitely. This is not the asserted kill path.
setTimeout(abort, 30000).unref();
