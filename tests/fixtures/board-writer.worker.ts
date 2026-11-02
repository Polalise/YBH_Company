import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { Store } from '../../server/store.ts';
import { createBoardEditor } from '../../server/board.ts';
const [jobPath, writer, token] = process.argv.slice(2), root = path.dirname(path.resolve(jobPath));
if (!process.send || !root.startsWith(path.resolve(os.tmpdir()) + path.sep) || !path.basename(root).startsWith('office-board-writers-') || !['a', 'b'].includes(writer))
    throw Error('Owned fixture required');
const job = JSON.parse(fs.readFileSync(jobPath, 'utf8'));
if (job.token !== token || path.resolve(job.db) !== path.join(root, 'fixture.sqlite') || job.parentPid !== process.ppid)
    throw Error('Fixture ownership mismatch');
const store = new Store(job.db);
let notifications = 0, first = true;
const save = store.saveBoard.bind(store);
store.saveBoard = (board, expected) => {
    if (first) {
        first = false;
        const pending=path.join(root,'prepared-'+writer+'.pending.json'),published=path.join(root,'prepared-'+writer+'.json');
        fs.writeFileSync(pending,JSON.stringify({writer,pid:process.pid,parentPid:process.ppid,token,expected,candidate:board}),{flag:'wx'});
        fs.renameSync(pending,published);
        const until = Date.now() + 10000, wait = new Int32Array(new SharedArrayBuffer(4));
        while (!fs.existsSync(path.join(root, 'release.json'))) {
            if (Date.now() > until)
                throw Error('Owned barrier timeout');
            Atomics.wait(wait, 0, 0, 10);
        }
    }
    const release=JSON.parse(fs.readFileSync(path.join(root,'release.json'),'utf8'));
    if(release.token!==token||!release.preparedPids.includes(process.pid))throw Error('Owned release mismatch');
    return save(board, expected);
};
const edit = createBoardEditor(store, job.config, () => [], () => notifications++), request = job.requests[writer];
const send = (v: unknown) => process.send?.(v);
process.on('message', (message: any) => {
    if (message?.token !== token)
        return;
    if (message.type === 'stop') {
        store.close();
        send({ type: 'stopped', writer, pid: process.pid, notifications });
        process.disconnect();
        return;
    }
    if (message.type !== 'run' && message.type !== 'retry')
        return;
    const input = { ...request, revision: message.type === 'retry' ? message.revision : request.revision };
    try {
        const result = edit(input);
        send({ type: 'result', writer, pid: process.pid, input, status: 200, board: result, notifications });
    }
    catch (error) {
        send({ type: 'result', writer, pid: process.pid, input, status: (error as any).status || 500, error: (error as Error).message, notifications });
    }
});
send({ type: 'ready', writer, pid: process.pid, parentPid: process.ppid, token, board: store.board() });
