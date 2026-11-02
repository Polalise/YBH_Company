import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Store, BoardRevisionConflict } from '../server/store.ts';
import { DatabaseSync } from 'node:sqlite';
import { createBoardEditor } from '../server/board.ts';
import { createRequestHandler } from '../server/http.ts';
import type { OfficeConfig, OfficeBoard, Snapshot } from '../shared/contracts.ts';
const at = '2026-11-02T00:00:00.000Z', task = (id: string, p: string, title: string) => ({ id, projectId: p, title, stage: 'implementation' as const, state: 'pending' as const, dependsOn: [], acceptanceCriteria: [], completionNote: '', studioSeat: 'document' as const, updatedAt: at, source: 'manual' as const, revision: 1 });
function request(port: number, input?: unknown) {
    return new Promise<{
        status: number;
        body: any;
    }>((resolve, reject) => {
        const req = http.request({ hostname: '127.0.0.1', port, path: input === undefined ? '/api/snapshot' : '/api/board', method: input === undefined ? 'GET' : 'POST', agent: false, headers: { Origin: 'http://127.0.0.1:' + port, 'X-Office-Intent': 'manual', 'Content-Type': 'application/json' } }, res => {
            let b = '';
            res.setEncoding('utf8');
            res.on('data', c => b += c);
            res.on('error', reject);
            res.on('end', () => {
                try {
                    resolve({ status: res.statusCode!, body: JSON.parse(b) });
                }
                catch (e) {
                    reject(e);
                }
            });
        });
        req.setTimeout(5000, () => req.destroy(Error('owned HTTP deadline')));
        req.on('error', reject);
        req.end(input === undefined ? undefined : JSON.stringify(input));
    });
}
for (const mode of ['existing-row', 'initial-create', 'deleted-row'] as const)
    test('selected U009 native board optimistic revision interleaving ' + mode, async (t) => {
        const root = await mkdtemp(path.join(tmpdir(), 'office-board-interleave-')), db = path.join(root, 'fixture.sqlite'), primary = new Store(db), peer = new Store(db), clients = new Set<http.ServerResponse>(), trace: unknown[] = [];
        let server: http.Server | undefined, primaryNotifications = 0, peerNotifications = 0;
        t.diagnostic(JSON.stringify({ root, mode, syntheticScheduling: true, twoNativeConnections: true, preserved: true }));
        try {
            for (const id of ['p', 'q'])
                await mkdir(path.join(root, id));
            const config: OfficeConfig = { workspaceRoot: root, projects: ['p', 'q'].map((id, i) => ({ id, name: id, root: path.join(root, id), floor: i + 1, enabled: true, color: '#123456' })), observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 15000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } };
            const initial: OfficeBoard = mode === 'initial-create' ? { revision: 0, tasks: [], collaborations: [] } : { revision: 7, tasks: [task('p-task', 'p', 'p original'), task('q-task', 'q', 'q original')], collaborations: [] };
            if (mode !== 'initial-create')
                primary.saveBoard(initial);
            assert.deepEqual(primary.board(), initial);
            assert.deepEqual(peer.board(), initial);
            const primaryEdit = createBoardEditor(primary, config, () => [], () => primaryNotifications++), peerEdit = createBoardEditor(peer, config, () => [], () => peerNotifications++), payload = (who: 'p' | 'q', revision: number) => ({ type: 'task.save', revision, data: { ...(mode === 'initial-create' ? {} : { id: who + '-task' }), projectId: who, title: who + ' explicit edit', stage: 'implementation', state: 'pending', studioSeat: 'document', dependsOn: [], acceptanceCriteria: [], completionNote: '' } });
            let interleaved = false;
            const save = primary.saveBoard.bind(primary);
            t.mock.method(primary, 'saveBoard', (...args: Parameters<Store['saveBoard']>) => {
                if (!interleaved) {
                    interleaved = true;
                    if (mode === 'deleted-row') {
                        peer.db.prepare('DELETE FROM office_board WHERE id=1').run();
                        trace.push({ stage: 'peer-row-deleted' });
                    }
                    else {
                        const saved = peerEdit(payload('q', initial.revision));
                        trace.push({ stage: 'peer-committed', board: saved });
                    }
                }
                return save(...args);
            });
            const snapshot = (): Snapshot => ({ workspaceRoot: root, projects: config.projects.map(p => ({ ...p, exists: true, sessionCount: 0 })), sessions: [], events: [], lastSeq: 0, board: primary.board(), observer: { mode: 'rollout', status: 'watching', files: 0, parseErrors: 0, unsupported: 0, codexHome: root, scope: 'fixture' } });
            server = http.createServer();
            await new Promise<void>(r => server!.listen(0, '127.0.0.1', r));
            const port = (server.address() as AddressInfo).port;
            server.on('request', createRequestHandler({ port, distRoot: path.join(root, 'unused-dist'), snapshot, after: () => [], clients, editBoard: primaryEdit }));
            const reply = await request(port, payload('p', initial.revision));
            trace.push({ stage: 'primary-response', reply, board: primary.board() });
            assert.equal(reply.status, 409, 'a peer commit after validation must reject the losing edit');
            assert.deepEqual(Object.keys(reply.body), ['error']);
            assert.equal(primaryNotifications, 0);
            const current = primary.board();
            const visible = await request(port);
            assert.equal(visible.status, 200);
            assert.deepEqual(visible.body.board, current);
            if (mode === 'deleted-row')
                assert.equal(peer.db.prepare('SELECT count(*) AS n FROM office_board').get()?.n, 0);
            else
                assert.deepEqual(current, peer.board());
            if (mode === 'deleted-row') {
                assert.deepEqual(current, { revision: 0, tasks: [], collaborations: [] });
                assert.equal(peerNotifications, 0);
            }
            else {
                assert.equal(current.revision, initial.revision + 1);
                assert.equal(current.tasks.find(t => t.projectId === 'q')?.title, 'q explicit edit');
                assert(!current.tasks.some(t => t.title === 'p explicit edit'));
                assert.equal(peerNotifications, 1);
            }
            const stale = await request(port, payload('p', initial.revision));
            assert.equal(stale.status, 409);
            assert.deepEqual(primary.board(), current);
            assert.equal(primaryNotifications, 0);
            const retry = await request(port, payload('p', current.revision));
            assert.equal(retry.status, mode === 'deleted-row' ? 404 : 200);
            if (mode !== 'deleted-row') {
                const after = primary.board();
                assert.equal(after.revision, current.revision + 1);
                assert.equal(after.tasks.find(t => t.projectId === 'q')?.title, 'q explicit edit');
                assert.equal(after.tasks.find(t => t.projectId === 'p')?.title, 'p explicit edit');
                assert.equal(primaryNotifications, 1);
                assert.deepEqual(after, peer.board());
            }
            assert.equal(primary.seq, 0);
            assert.equal(peer.seq, 0);
            assert.deepEqual(primary.sessions(), []);
            assert.deepEqual(peer.sessions(), []);
            await writeFile(path.join(root, 'passed.json'), JSON.stringify({ root, mode, syntheticScheduling: true, peerPreserved: true, conflictStatus: 409, primaryNotifications, peerNotifications, trace, board: primary.board() }, null, 2), { flag: 'wx' });
        }
        catch (error) {
            await writeFile(path.join(root, 'failure.json'), JSON.stringify({ root, mode, error: String(error), trace, board: primary.board() }, null, 2), { flag: 'wx' });
            throw error;
        }
        finally {
            server?.closeAllConnections();
            if (server)
                await new Promise<void>(r => server!.close(() => r()));
            primary.close();
            peer.close();
        }
    });
test('guarded board writes preserve native storage errors and the cache until success', async (t) => {
    const root = await mkdtemp(path.join(tmpdir(), 'office-board-interleave-errors-')), db = path.join(root, 'fixture.sqlite'), store = new Store(db), locker = new DatabaseSync(db);
    let held = false;
    t.diagnostic(JSON.stringify({ root, synthetic: true, preserved: true, case: 'native-errors' }));
    try {
        const initial: OfficeBoard = { revision: 7, tasks: [task('p-task', 'p', 'original')], collaborations: [] };
        store.saveBoard(initial);
        const next = (title: string) => ({ ...initial, revision: 8, tasks: [{ ...initial.tasks[0], title, revision: 2 }] });
        locker.exec('BEGIN IMMEDIATE');
        held = true;
        assert.throws(() => store.saveBoard(next('healthy'), 7), e => !(e instanceof BoardRevisionConflict) && Number((e as {
            errcode?: number;
        }).errcode) % 256 === 5);
        assert.deepEqual(store.board(), initial);
        locker.exec('ROLLBACK');
        held = false;
        store.db.exec("CREATE TRIGGER fixture_board_reject BEFORE UPDATE ON office_board WHEN json_extract(NEW.data,'$.tasks[0].title')='reject' BEGIN SELECT RAISE(ABORT,'SYNTHETIC_PRIVATE_BOARD_ERROR'); END");
        assert.throws(() => store.saveBoard(next('reject'), 7), e => !(e instanceof BoardRevisionConflict) && Number((e as {
            errcode?: number;
        }).errcode) % 256 === 19);
        assert.deepEqual(store.board(), initial);
        assert.equal(store.db.isTransaction, false);
        store.saveBoard(next('healthy'), 7);
        assert.deepEqual(store.board(), next('healthy'));
        assert.throws(() => store.saveBoard(next('overwrite'), 7), BoardRevisionConflict);
        assert.deepEqual(store.board(), next('healthy'));
        await writeFile(path.join(root, 'passed.json'), JSON.stringify({ nativeBusyPreserved: true, nativeConstraintPreserved: true, cacheUnchangedOnFailure: true, nextWriteSucceeded: true, staleGuardConflicts: true }, null, 2), { flag: 'wx' });
    }
    finally {
        if (held)
            locker.exec('ROLLBACK');
        locker.close();
        store.close();
    }
});
test('manual board endpoint refuses missing and unsafe revisions without initializing legacy data', async (t) => {
    const root = await mkdtemp(path.join(tmpdir(), 'office-board-interleave-legacy-')), store = new Store(path.join(root, 'fixture.sqlite')), clients = new Set<http.ServerResponse>();
    let server: http.Server | undefined, notified = 0;
    const trace: unknown[] = [];
    t.diagnostic(JSON.stringify({ root, synthetic: true, preserved: true, case: 'legacy-revision' }));
    try {
        await mkdir(path.join(root, 'p'));
        const config: OfficeConfig = { workspaceRoot: root, projects: [{ id: 'p', name: 'p', root: path.join(root, 'p'), floor: 1, enabled: true, color: '#123456' }], observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 15000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } };
        server = http.createServer();
        await new Promise<void>(r => server!.listen(0, '127.0.0.1', r));
        const port = (server.address() as AddressInfo).port, snapshot = (): Snapshot => ({ workspaceRoot: root, projects: [], sessions: [], events: [], lastSeq: 0, board: store.board(), observer: { mode: 'rollout', status: 'watching', files: 0, parseErrors: 0, unsupported: 0, codexHome: root, scope: 'fixture' } });
        server.on('request', createRequestHandler({ port, distRoot: path.join(root, 'unused-dist'), snapshot, after: () => [], clients, editBoard: createBoardEditor(store, config, () => [], () => notified++) }));
        for (const revision of [undefined, null, -1, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER + 1]) {
            store.saveBoard({ tasks: [], collaborations: [], revision } as unknown as OfficeBoard);
            const before = store.board();
            const reply = await request(port, { type: 'task.save', revision, data: { title: 'manual', projectId: 'p', stage: 'implementation', state: 'pending', dependsOn: [], acceptanceCriteria: [], completionNote: '', studioSeat: 'document' } });
            trace.push({ revision: revision ?? 'missing-or-null', before, reply, after: store.board() });
            assert.equal(reply.status, 409);
            assert.deepEqual(store.board(), before);
            assert.equal(notified, 0);
        }
        await writeFile(path.join(root, 'passed.json'), JSON.stringify({ invalidRevisionCases: 5, noWrites: true, noNotifications: true, trace }, null, 2), { flag: 'wx' });
    }
    catch (error) {
        await writeFile(path.join(root, 'failure.json'), JSON.stringify({ error: String(error), trace, board: store.board() }, null, 2), { flag: 'wx' });
        throw error;
    }
    finally {
        server?.closeAllConnections();
        if (server)
            await new Promise<void>(r => server!.close(() => r()));
        store.close();
    }
});
