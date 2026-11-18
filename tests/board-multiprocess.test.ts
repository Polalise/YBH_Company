import {rename} from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fork, type ChildProcess } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, readFile, access } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { randomUUID } from 'node:crypto';
import { Store } from '../server/store.ts';
const worker = path.resolve('tests/fixtures/board-writer.worker.ts');
function message(child: ChildProcess, type: string, diagnostic:()=>string=()=>'') { return new Promise<any>((resolve, reject) => { const timer = setTimeout(() => done(Error('Owned worker message timeout: ' + type)), 15000); const got = (v: any) => { if (v?.type === type)
    done(undefined, v); }, exited = () => done(Error('Owned worker exited before ' + type + ': ' + diagnostic())), failed = (e: Error) => done(e); function done(error?: Error, value?: any) { clearTimeout(timer); child.off('message', got); child.off('exit', exited); child.off('error', failed); error ? reject(error) : resolve(value); } child.on('message', got); child.once('exit', exited); child.once('error', failed); }); }
const delay = (ms: number) => new Promise(r => setTimeout(r, ms));
async function prepared(root: string, children: ChildProcess[]) { const until = Date.now() + 10000; while (true) {
    if (children.some(c => c.exitCode !== null || c.signalCode !== null))
        throw Error('Owned writer exited before barrier');
    try {
        await Promise.all(['a', 'b'].map(id => access(path.join(root, 'prepared-' + id + '.json'))));
        return;
    }
    catch { }
    if (Date.now() > until)
        throw Error('Owned prepared barrier timeout');
    await delay(10);
} }
async function stop(child: ChildProcess, token: string) { if (child.exitCode !== null || child.signalCode !== null)
    return; const ended = new Promise<void>(resolve => child.once('exit', () => resolve())); child.send({ type: 'stop', token }); let timer: ReturnType<typeof setTimeout>; const timeout = new Promise<boolean>(resolve => { timer = setTimeout(() => resolve(false), 5000); }); const clean = await Promise.race([ended.then(() => true), timeout]); clearTimeout(timer!); if (clean)
    return; /* Only this test's actual ChildProcess can be terminated. */ /* Only this test's actual ChildProcess can be terminated. */ child.kill(); await Promise.race([ended, delay(2000).then(() => { throw Error('Owned worker did not exit; preserve PID and files'); })]); }
const task = (id: string, projectId: string, title: string) => ({ id, projectId, title, dependsOn: [], stage: 'implementation', state: 'pending', acceptanceCriteria: [], completionNote: '', studioSeat: 'document', source: 'manual', updatedAt: '2026-11-02T00:00:00Z', revision: 1 });
for (const mode of ['create', 'edit', 'delete'] as const)
    test('U009 two owned writer processes preserve board CAS and explicit retry: ' + mode, { timeout: 45000 }, async (t) => {
        const root = await mkdtemp(path.join(os.tmpdir(), 'office-board-writers-')), db = path.join(root, 'fixture.sqlite'), token = randomUUID(), store = new Store(db), children: ChildProcess[] = [], trace: any[] = [];
        t.diagnostic(JSON.stringify({ root, mode, twoOwnedProcesses: true, barrierScheduling: true, actualTemporarySQLite: true, preserved: true }));
        try {
            await mkdir(path.join(root, 'p'));
            await mkdir(path.join(root, 'q'));
            const config = { workspaceRoot: root, projects: ['p', 'q'].map((id, i) => ({ id, name: id, root: path.join(root, id), floor: i + 1, enabled: true, color: '#123456' })), observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 15000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } };
            const initial: any = mode === 'create' ? { revision: 0, tasks: [], collaborations: [] } : { revision: 7, tasks: [task('a', 'p', 'original-a'), task('b', 'p', 'original-b'), task('untouched', 'q', 'unchanged-q')], collaborations: [] };
            if (mode !== 'create')
                store.saveBoard(initial);
            const directory = JSON.stringify(store.directory()), sessions = JSON.stringify(store.sessions()), seq = store.seq;
            const requests = Object.fromEntries(['a', 'b'].map(id => [id, { type: mode === 'delete' ? 'task.delete' : 'task.save', revision: initial.revision, data: mode === 'delete' ? { id } : mode === 'create' ? { ...task('ignored', 'p', 'intent-' + id), id: undefined } : { ...task(id, 'p', 'intent-' + id) } }]));
            const jobPath = path.join(root, 'job.json');
            await writeFile(jobPath, JSON.stringify({ token, parentPid: process.pid, db, config, requests }), { flag: 'wx' });
            const ready = [];
            for (const id of ['a', 'b']) {
                const child = fork(worker, [jobPath, id, token], { execArgv: ['--import', 'tsx'], stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
                children.push(child);
                let output = '';
                child.stdout?.on('data', c => output += c);
                child.stderr?.on('data', c => output += c);
                child.once('exit', () => { void writeFile(path.join(root, 'worker-' + id + '-output.txt'), output, { flag: 'wx' }); });
                ready.push(message(child, 'ready',()=>output));
            }
            const starts = await Promise.all(ready);
            for (let i = 0; i < 2; i++) {
                assert.equal(starts[i].pid, children[i].pid);
                assert.equal(starts[i].parentPid, process.pid);
                assert.equal(starts[i].token, token);
                assert.deepEqual(starts[i].board, initial);
            }
            trace.push({ starts });
            const replies = children.map(c => message(c, 'result'));
            for (const c of children)
                c.send({ type: 'run', token });
            await prepared(root, children);
            const staged = await Promise.all(['a', 'b'].map(async (id) => JSON.parse(await readFile(path.join(root, 'prepared-' + id + '.json'), 'utf8'))));
            for (let i = 0; i < 2; i++) {
                assert.equal(staged[i].pid, children[i].pid);
                assert.equal(staged[i].expected, initial.revision);
                assert.equal(staged[i].candidate.revision, initial.revision + 1);
            }
            trace.push({ staged });
            await writeFile(path.join(root,'release.pending.json'),JSON.stringify({token,preparedPids:staged.map(s=>s.pid)}),{flag:'wx'});
            await rename(path.join(root,'release.pending.json'),path.join(root,'release.json'));
            const outcomes = await Promise.all(replies);
            trace.push({ outcomes });
            assert.deepEqual(outcomes.map(r => r.status).sort(), [200, 409]);
            const winner = outcomes.find(r => r.status === 200)!, loser = outcomes.find(r => r.status === 409)!;
            assert.equal(winner.notifications, 1);
            assert.equal(loser.notifications, 0);
            const first = store.board();
            assert.equal(first.revision, initial.revision + 1);
        assert.equal(first.tasks.length,mode==='create'?1:mode==='edit'?3:2);
        assert.equal(new Set(first.tasks.map(t=>t.id)).size,first.tasks.length);
            const ids = first.tasks.map(t => t.id), titles = first.tasks.map(t => t.title);
            if (mode === 'create') {
                assert.equal(first.tasks.length, 1);
                assert.deepEqual(titles, ['intent-' + winner.writer]);
            }
            else {
                assert.deepEqual(first.tasks.find(t => t.id === 'untouched'), initial.tasks[2]);
                if (mode === 'edit') {
                    assert.equal(first.tasks.find(t => t.id === winner.writer)?.title, 'intent-' + winner.writer);
                    assert.equal(first.tasks.find(t => t.id === loser.writer)?.title, 'original-' + loser.writer);
                }
                else {
                    assert.ok(!ids.includes(winner.writer));
                    assert.ok(ids.includes(loser.writer));
                }
            }
            await writeFile(path.join(root, 'after-first.json'), JSON.stringify(first, null, 2), { flag: 'wx' });
            const losingChild = children[loser.writer === 'a' ? 0 : 1], retried = message(losingChild, 'result');
            losingChild.send({ type: 'retry', token, revision: first.revision });
            const retry = await retried;
            trace.push({ explicitRetry: retry });
            assert.equal(retry.status, 200);
            assert.equal(retry.notifications, 1);
            const final = store.board();
            assert.equal(final.revision, initial.revision + 2);
        assert.equal(final.tasks.length,mode==='create'?2:mode==='edit'?3:1);
        assert.equal(new Set(final.tasks.map(t=>t.id)).size,final.tasks.length);
            assert.deepEqual(final.collaborations, []);
            if (mode === 'create') {
                assert.equal(final.tasks.length, 2);
                assert.equal(new Set(final.tasks.map(t => t.id)).size, 2);
                assert.deepEqual(final.tasks.map(t => t.title).sort(), ['intent-a', 'intent-b']);
            }
            else {
                assert.deepEqual(final.tasks.find(t => t.id === 'untouched'), initial.tasks[2]);
                if (mode === 'edit') {
                    for (const id of ['a', 'b']) {
                        assert.equal(final.tasks.find(t => t.id === id)?.title, 'intent-' + id);
                        assert.equal(final.tasks.find(t => t.id === id)?.revision, 2);
                    }
                }
                else
                    assert.deepEqual(final.tasks, [initial.tasks[2]]);
            }
            assert.equal(JSON.stringify(store.directory()), directory);
            assert.equal(JSON.stringify(store.sessions()), sessions);
            assert.equal(store.seq, seq);
            await writeFile(path.join(root, 'final.json'), JSON.stringify(final, null, 2), { flag: 'wx' });
        }
        finally {
            await Promise.all(children.map(c => stop(c, token)));
            trace.push({ children: children.map(c => ({ pid: c.pid, exitCode: c.exitCode, signalCode: c.signalCode })), dbPreserved: true });
            await writeFile(path.join(root, 'trace.json'), JSON.stringify(trace, null, 2), { flag: 'wx' });
            store.close();
        }
    });
