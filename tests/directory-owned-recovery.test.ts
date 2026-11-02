import test from 'node:test';
import assert from 'node:assert/strict';
import { fork, type ChildProcess } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, readFile, copyFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { randomUUID, createHash } from 'node:crypto';
import { Store } from '../server/store.ts';
import { createDirectoryEditor } from '../server/directory.ts';
const worker = path.resolve('tests/fixtures/directory-owned-worker.ts');
function bounded<T>(promise: Promise<T>, ms: number, label: string) { return new Promise<T>((resolve, reject) => { const timer = setTimeout(() => reject(Error(label)), ms); promise.then(v => { clearTimeout(timer); resolve(v); }, e => { clearTimeout(timer); reject(e); }); }); }
function message(child: ChildProcess) { return bounded(new Promise<any>((resolve, reject) => { const got = (v: any) => { if (v?.type === 'ready') {
    clean();
    resolve(v);
} }, exited = () => { clean(); reject(Error('Owned worker exited before ready')); }, failed = (e: Error) => { clean(); reject(e); }; function clean() { child.off('message', got); child.off('exit', exited); child.off('error', failed); } child.on('message', got); child.once('exit', exited); child.once('error', failed); }), 10000, 'Owned ready timeout'); }
async function checkpoint(root: string, child: ChildProcess) { const until = Date.now() + 10000; while (Date.now() < until) {
    if (child.exitCode !== null || child.signalCode !== null)
        throw Error('Owned worker exited before checkpoint');
    try {
        return JSON.parse(await readFile(path.join(root, 'checkpoint.json'), 'utf8'));
    }
    catch (error) {
        if ((error as any).code !== 'ENOENT')
            throw error;
    }
    await new Promise(r => setTimeout(r, 10));
} throw Error('Owned checkpoint timeout'); }
async function snapshot(root: string, name: string) { const out = path.join(root, name); await mkdir(out); const files = []; for (const suffix of ['', '-wal', '-shm']) {
    const file = 'fixture.sqlite' + suffix, target = path.join(out, file);
    try {
        await copyFile(path.join(root, file), target, constants.COPYFILE_EXCL);
        const bytes = await readFile(target);
        files.push({ file, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') });
    }
    catch (error) {
        if ((error as any).code === 'EBUSY') {
            files.push({ file, unavailable: 'EBUSY', noLockBypass: true });
            continue;
        }
        if ((error as any).code !== 'ENOENT')
            throw error;
        files.push({ file, missing: true });
    }
} await writeFile(path.join(out, 'files.json'), JSON.stringify(files, null, 2), { flag: 'wx' }); return files; }
const noteFields = (n: any) => ({ id: n.id, projectId: n.projectId, employeeId: n.employeeId, title: n.title, text: n.text, provenance: n.provenance, source: n.source });
for (const operation of ['create', 'edit'] as const)
    for (const phase of ['pre-commit', 'post-commit'] as const)
        test('U009 owned note writer termination ' + operation + ' ' + phase, { timeout: 45000 }, async (t) => {
            const root = await mkdtemp(path.join(os.tmpdir(), 'office-directory-owned-')), nonce = randomUUID(), db = path.join(root, 'fixture.sqlite'), trace: any[] = [];
            let store: Store | undefined = new Store(db), child: ChildProcess | undefined, owned = false, output = '', ended: Promise<{
                code: number | null;
                signal: NodeJS.Signals | null;
            }> | undefined;
            t.diagnostic(JSON.stringify({ root, operation, phase, actualOwnedChildTermination: true, temporarySQLite: true, preserved: true }));
            try {
                await mkdir(path.join(root, 'p'));
                await mkdir(path.join(root, 'q'));
                const config: any = { workspaceRoot: root, projects: ['p', 'q'].map((id, i) => ({ id, name: id, root: path.join(root, id), floor: i + 1, enabled: true, color: '#123456' })), observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 15000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } };
                const at = '2026-11-02T00:00:00Z', observed: any = { id: 'untouched-session', provider: 'codex', projectId: 'q', checkout: path.join(root, 'q'), version: 'synthetic', phase: 'unknown', activity: 'neutral', summary: 'preserve observed fixture', lastEventAt: at, lastObservedAt: at, activeTools: {} };
                store.saveBoard({ revision: 7, tasks: [{ id: 'untouched-task', projectId: 'q', title: 'preserve manual fixture', dependsOn: [], stage: 'implementation', state: 'pending', acceptanceCriteria: [], completionNote: '', studioSeat: 'document', source: 'manual', updatedAt: at, revision: 1 }], collaborations: [] } as any);
                store.append({ key: 'baseline-' + nonce, sessionId: observed.id, projectId: 'q', occurredAt: at, observedAt: at, kind: 'session.observed', activity: 'neutral', summary: 'preserve event fixture', evidence: { source: 'rollout', file: path.join(root, 'synthetic.jsonl'), lineOffset: 0, historical: true } } as any, observed);
                const seed = createDirectoryEditor(store, config, () => [], () => { }), send = (type: string, data: unknown) => seed({ type, data, generation: store!.directory().generation, revision: store!.directory().revision });
                const employee = send('employee.save', { name: 'synthetic staff', role: 'fixture', species: 'cat' }).employees[0];
                const target = send('note.save', { projectId: 'p', employeeId: employee.id, title: 'original target', text: 'original body', provenance: 'synthetic fixture' }).notes[0];
                const otherId = send('note.save', { projectId: 'q', title: 'unrelated q note', text: 'preserve q body', provenance: 'synthetic fixture' }).notes.find(n => n.projectId === 'q')!.id;
                const before = store.directory(), other = before.notes.find(n => n.id === otherId)!, board = store.board(), sessions = store.sessions(), seq = store.seq, events = store.after(0);
                const data = { id: operation === 'edit' ? target.id : undefined, projectId: 'p', employeeId: employee.id, title: 'intent ' + operation, text: 'intent body ' + phase, provenance: 'synthetic intent' }, request = { type: 'note.save', data, generation: before.generation, revision: before.revision };
                const owner = { root, nonce, parentPid: process.pid, execPath: process.execPath, worktree: process.cwd(), workerPath: worker, operation, phase, config, request };
                await writeFile(path.join(root, 'before.json'), JSON.stringify({ before, board, sessions, seq, events }, null, 2), { flag: 'wx' });
                await writeFile(path.join(root, 'owner.json'), JSON.stringify(owner, null, 2), { flag: 'wx' });
                store.close();
                store = undefined;
                child = fork(worker, [root, nonce], { execArgv: ['--import', 'tsx'], stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
                const actualChild = child;
                ended = new Promise(resolve => actualChild.once('exit', (code, signal) => resolve({ code, signal })));
                child.stdout?.on('data', c => output += c);
                child.stderr?.on('data', c => output += c);
                const ready = await message(child);
                const verify = (v: any) => { assert.equal(v.pid, actualChild.pid); assert.equal(v.parentPid, process.pid); assert.equal(v.root, root); assert.equal(v.nonce, nonce); assert.equal(v.execPath, process.execPath); assert.equal(v.worktree, process.cwd()); assert.equal(v.workerPath, worker); assert.equal(v.phase, phase); assert.equal(v.operation, operation); assert.equal(actualChild.exitCode, null); assert.equal(actualChild.signalCode, null); };
                verify(ready);
                assert.deepEqual(ready.directory, before);
                owned = true;
                trace.push({ ready });
                child.send({ type: 'run', nonce });
                const staged = await checkpoint(root, child);
                verify(staged);
                assert.equal(staged.transaction, phase === 'pre-commit');
                assert.equal(staged.directory.revision, before.revision + 1);
                assert.equal(staged.notifications, phase === 'pre-commit' ? 0 : 1);
                trace.push({ staged });
                await snapshot(root, 'before-kill');
                assert.equal(child.kill('SIGKILL'), true);
                const exit = await bounded(ended, 8000, 'Owned child termination timeout');
                assert.equal(exit.signal, 'SIGKILL');
                trace.push({ intentionalTermination: { pid: child.pid, exit, owned: true } });
                await snapshot(root, 'before-recovery');
                store = new Store(db);
                const recovered = store.directory();
                assert.equal(store.db.isTransaction, false);
                assert.equal(store.db.prepare('PRAGMA integrity_check').get()?.integrity_check, 'ok');
                assert.equal(recovered.generation, before.generation);
                assert.deepEqual(recovered.employees, before.employees);
                assert.deepEqual(recovered.links, before.links);
                assert.deepEqual(recovered.notes.find(n => n.id === other.id), other);
                assert.deepEqual(store.board(), board);
                assert.deepEqual(store.sessions(), sessions);
                assert.equal(store.seq, seq);
                assert.deepEqual(store.after(0), events);
                if (phase === 'pre-commit')
                    assert.deepEqual(recovered, before);
                else {
                    assert.equal(recovered.revision, before.revision + 1);
                    const changed = recovered.notes.filter(n => n.title === data.title);
                    assert.equal(changed.length, 1);
                    const expectedId = operation === 'edit' ? target.id : staged.directory.notes.find((n: any) => n.title === data.title).id;
                    assert.deepEqual(noteFields(changed[0]), { id: expectedId, projectId: 'p', employeeId: employee.id, title: data.title, text: data.text, provenance: data.provenance, source: 'manual' });
                    assert.equal(recovered.notes.length, before.notes.length + (operation === 'create' ? 1 : 0));
                    if (operation === 'create')
                        assert.deepEqual(recovered.notes.find(n => n.id === target.id), target);
                }
                await writeFile(path.join(root, 'recovered.json'), JSON.stringify(recovered, null, 2), { flag: 'wx' });
                let notifications = 0;
                const edit = createDirectoryEditor(store, config, () => [], () => notifications++);
                if (phase === 'pre-commit') {
                    const saved = edit(request);
                    assert.equal(saved.revision, before.revision + 1);
                    assert.equal(notifications, 1);
                }
                else {
                    assert.throws(() => edit(request), (e: any) => e.status === 409);
                    assert.equal(notifications, 0);
                    assert.deepEqual(store.directory(), recovered);
                }
                assert.throws(() => edit(request), (e: any) => e.status === 409);
                assert.equal(notifications, phase === 'pre-commit' ? 1 : 0);
                const final = store.directory();
                assert.equal(final.revision, before.revision + 1);
                assert.equal(final.notes.filter(n => n.title === data.title).length, 1);
                assert.equal(final.notes.length, before.notes.length + (operation === 'create' ? 1 : 0));
                assert.equal(new Set(final.notes.map(n => n.id)).size, final.notes.length);
                assert.deepEqual(final.notes.find(n => n.id === other.id), other);
                assert.deepEqual(store.board(), board);
                assert.deepEqual(store.sessions(), sessions);
                assert.equal(store.seq, seq);
                assert.deepEqual(store.after(0), events);
                await writeFile(path.join(root, 'final.json'), JSON.stringify({ final, notifications }, null, 2), { flag: 'wx' });
                store.close();
                store = new Store(db);
                assert.deepEqual(store.directory(), final);
                assert.equal(store.db.isTransaction, false);
            }
            finally {
                let cleanupError:unknown;
                try {
                    if (child && child.exitCode === null && child.signalCode === null) {
                        if (owned) child.kill('SIGKILL');
                        else if (child.connected) child.disconnect();
                        if (ended) trace.push({cleanupExit:await bounded(ended,25000,'Owned cleanup incomplete; preserve PID and files')});
                    }
                } catch(error) {cleanupError=error;trace.push({cleanupFailure:String(error),pid:child?.pid,owned});}
                store?.close();
                await writeFile(path.join(root,'worker-output.txt'),output,{flag:'wx'});
                trace.push({worker:child?{pid:child.pid,exitCode:child.exitCode,signalCode:child.signalCode,owned}:null,filesPreserved:true});
                await writeFile(path.join(root,'trace.json'),JSON.stringify(trace,null,2),{flag:'wx'});
                if(cleanupError)throw cleanupError;
            }
        });
