// Only the owned temporary note recovery test starts this worker.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { Store } from '../../server/store.ts';
import { createDirectoryEditor } from '../../server/directory.ts';
const [root, nonce] = process.argv.slice(2);
if (!process.send || !path.resolve(root).startsWith(path.resolve(os.tmpdir()) + path.sep + 'office-directory-owned-') || fs.lstatSync(root).isSymbolicLink())
    throw Error('Owned temporary directory required');
const owner = JSON.parse(fs.readFileSync(path.join(root, 'owner.json'), 'utf8'));
if (owner.root !== root || owner.nonce !== nonce || owner.parentPid !== process.ppid || owner.execPath !== process.execPath || owner.worktree !== process.cwd() || owner.workerPath !== fileURLToPath(import.meta.url) || !['pre-commit', 'post-commit'].includes(owner.phase))
    throw Error('Owned worker identity mismatch');
const store = new Store(path.join(root, 'fixture.sqlite'));
let notifications = 0, stopping = false;
const identity = () => ({ pid: process.pid, parentPid: process.ppid, root, nonce, execPath: process.execPath, worktree: process.cwd(), workerPath: fileURLToPath(import.meta.url), phase: owner.phase, operation: owner.operation });
function pause() {
    const marker = { ...identity(), transaction: store.db.isTransaction, directory: store.directory(), notifications };
    fs.writeFileSync(path.join(root, 'checkpoint.pending.json'), JSON.stringify(marker, null, 2), { flag: 'wx' });
    fs.renameSync(path.join(root, 'checkpoint.pending.json'), path.join(root, 'checkpoint.json'));
    const until = Date.now() + 15000, wait = new Int32Array(new SharedArrayBuffer(4));
    while (Date.now() < until)
        Atomics.wait(wait, 0, 0, 10);
    throw Error('Owned checkpoint deadline elapsed');
}
function close() { if (stopping)
    return; stopping = true; try {
    if (store.db.isTransaction)
        store.db.exec('ROLLBACK');
    store.close();
}
finally {
    process.exitCode = 75;
    if (process.connected)
        process.disconnect();
} }
if (owner.phase === 'pre-commit') {
    const save = store.saveDirectory.bind(store);
    store.saveDirectory = value => { save(value); pause(); };
}
const edit = createDirectoryEditor(store, owner.config, () => [], () => notifications++);
process.on('message', (message: any) => { if (message?.nonce !== nonce || message.type !== 'run')
    return; try {
    edit(owner.request);
    pause();
}
catch (error) {
    process.send?.({ type: 'unexpected-return', ...identity(), error: (error as Error).message });
    close();
} });
process.once('disconnect', close);
setTimeout(close, 30000).unref();
process.send({ type: 'ready', ...identity(), directory: store.directory() });
