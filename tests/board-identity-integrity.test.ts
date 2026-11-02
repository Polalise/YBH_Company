import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Store } from '../server/store.ts';
import { createBoardEditor } from '../server/board.ts';
import { createRequestHandler } from '../server/http.ts';
import type { OfficeConfig, OfficeTask, Collaboration, OfficeBoard } from '../shared/contracts.ts';
const at = '2026-11-02T00:00:00Z';
const task = (id: string, projectId = 'p'): OfficeTask => ({ id, projectId, title: 'SYNTHETIC_PRIVATE_TITLE', stage: 'planning', state: 'pending', dependsOn: [], acceptanceCriteria: [], completionNote: '', studioSeat: 'document', source: 'manual', updatedAt: at, revision: 1, artifact: { id: 'artifact', name: 'fixture', version: 'v1' } });
const link = (id: string, projectId = 'p'): Collaboration => ({ id, projectId, taskId: 'focus', kind: 'review-handoff', requesterSessionId: 'a', reviewerSessionId: 'b', artifactId: 'artifact', artifactVersion: 'v1', state: 'prepared', note: '', updatedAt: at, source: 'manual', revision: 1, history: [{ state: 'prepared', note: '', occurredAt: at }], historyOmitted: 0 });
for (const type of ['task.save', 'task.delete', 'collaboration.save', 'collaboration.delete'] as const)
    test('U009 ambiguous stored identity rejects ' + type, async (t) => {
        const root = await mkdtemp(path.join(tmpdir(), 'office-board-identity-')), db = path.join(root, 'fixture.sqlite');
        let store = new Store(db), port = 0, changed = 0;
        const config: OfficeConfig = { workspaceRoot: root, projects: ['p', 'q'].map((id, i) => ({ id, name: id, root: path.join(root, id), floor: i + 1, enabled: true, color: '#123456' })), observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 15000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } };
        const clients = new Set<http.ServerResponse>(), edit = createBoardEditor(store, config, () => [], () => changed++), server = http.createServer((req, res) => handler(req, res));
        let handler: ReturnType<typeof createRequestHandler>;
        await new Promise<void>(r => server.listen(0, '127.0.0.1', r));
        port = (server.address() as any).port;
        assert(![4310, 4311].includes(port));
        handler = createRequestHandler({ port, distRoot: root, snapshot: () => ({} as any), after: () => [], clients, editBoard: edit });
        const trace: unknown[] = [];
        t.diagnostic(JSON.stringify({ root, type, synthetic: true, preserved: true }));
        try {
            const directory = store.directory();
            for (const projectId of ['p', 'q']) {
                const board: OfficeBoard = { revision: 7, tasks: [task('focus'), task('control', 'q')], collaborations: [] };
                if (type.startsWith('task.'))
                    board.tasks.push({ ...task('focus', projectId), title: 'SECOND_PRIVATE_TITLE', revision: 3 });
                else
                    board.collaborations = [link('link'), { ...link('link', projectId), note: 'SECOND_PRIVATE_NOTE', revision: 3 }];
                store.saveBoard(board);
                const raw = store.db.prepare('SELECT data FROM office_board WHERE id=1').get()?.data;
                await writeFile(path.join(root, 'before-' + projectId + '.json'), String(raw), { flag: 'wx' });
                const data = type === 'task.save' ? { ...board.tasks[0], title: 'new title' } : type === 'task.delete' ? { id: 'focus' } : type === 'collaboration.save' ? { ...board.collaborations[0], state: 'delivered', note: 'manual delivery' } : { id: 'link' };
                const response = await fetch('http://127.0.0.1:' + port + '/api/board', { method: 'POST', headers: { 'content-type': 'application/json', Origin: 'http://127.0.0.1:' + port, 'X-Office-Intent': 'manual' }, body: JSON.stringify({ revision: 7, type, data }) }), body = await response.text();
                trace.push({ projectId, status: response.status, body });
                assert.equal(response.status, 409, 'ambiguous identities must not select first or collapse records');
                assert.doesNotMatch(body, /PRIVATE|focus|SECOND|artifact/);
                assert.equal(store.db.prepare('SELECT data FROM office_board WHERE id=1').get()?.data, raw);
                assert.deepEqual(store.board(), board);
                assert.equal(changed, 0);
                assert.equal(store.seq, 0);
                assert.deepEqual(store.directory(), directory);
                const peer = new Store(db);
                try {
                    assert.deepEqual(peer.board(), board);
                }
                finally {
                    peer.close();
                }
            }
            await writeFile(path.join(root, 'passed.json'), JSON.stringify({ type, trace, rawPreserved: true, changed, synthetic: true }, null, 2), { flag: 'wx' });
        }
        catch (error) {
            await writeFile(path.join(root, 'failure.json'), JSON.stringify({ type, error: String(error), trace }, null, 2), { flag: 'wx' });
            throw error;
        }
        finally {
            for (const c of clients)
                c.end();
            server.closeAllConnections();
            await new Promise<void>((resolve, reject) => server.close(e => e ? reject(e) : resolve()));
            store.close();
        }
    });
test('U009 valid task and link IDs use separate namespaces', async (t) => {
    const root = await mkdtemp(path.join(tmpdir(), 'office-board-identity-valid-')), store = new Store(path.join(root, 'fixture.sqlite'));
    t.diagnostic(JSON.stringify({ root, preserved: true }));
    try {
        const board: OfficeBoard = { revision: 7, tasks: [task('focus')], collaborations: [link('focus')] };
        store.saveBoard(board);
        const config: OfficeConfig = { workspaceRoot: root, projects: [{ id: 'p', name: 'p', root, floor: 1, enabled: true, color: '#123456' }], observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 15000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } };
        let changed = 0;
        const edit = createBoardEditor(store, config, () => [], () => changed++), saved = edit({ revision: 7, type: 'task.save', data: { ...board.tasks[0], title: 'explicit normal edit' } });
        assert.equal(saved.revision, 8);
        assert.equal(saved.tasks[0].revision, 2);
        assert.equal(changed, 1);
        assert.deepEqual(saved.collaborations, board.collaborations);
        await writeFile(path.join(root, 'passed.json'), JSON.stringify({ separateNamespaces: true, explicitSave: true }), { flag: 'wx' });
    }
    finally {
        store.close();
    }
});
test('U009 invalid stored identity shapes stay raw and never initialize records', async (t) => {
    const root = await mkdtemp(path.join(tmpdir(), 'office-board-identity-shape-')), store = new Store(path.join(root, 'fixture.sqlite'));
    t.diagnostic(JSON.stringify({ root, preserved: true, synthetic: true }));
    let changed = 0;
    try {
        const base: OfficeBoard = { revision: 7, tasks: [task('focus')], collaborations: [] }, config: OfficeConfig = { workspaceRoot: root, projects: [{ id: 'p', name: 'p', root, floor: 1, enabled: true, color: '#123456' }], observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 15000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } }, edit = createBoardEditor(store, config, () => [], () => changed++);
        const cases = [{ tasks: null }, { collaborations: {} }, { tasks: [null] }, { tasks: [{ ...task('focus'), id: undefined }] }, { tasks: [{ ...task('focus'), id: 3 }] }, { collaborations: [{ ...link('link'), id: '' }] }, { collaborations: [[]] }];
        for (let i = 0; i < cases.length; i++) {
            store.saveBoard({ ...base, ...cases[i] } as unknown as OfficeBoard);
            const before = store.board(), raw = store.db.prepare('SELECT data FROM office_board WHERE id=1').get()?.data;
            await writeFile(path.join(root, 'before-' + i + '.json'), String(raw), { flag: 'wx' });
            assert.throws(() => edit({ revision: 7, type: 'task.save', data: { ...base.tasks[0], title: 'new title' } }), e => e instanceof Error && 'status' in e && e.status === 409);
            assert.equal(store.db.prepare('SELECT data FROM office_board WHERE id=1').get()?.data, raw);
            assert.deepEqual(store.board(), before);
            assert.equal(changed, 0);
            assert.equal(store.seq, 0);
        }
        await writeFile(path.join(root, 'passed.json'), JSON.stringify({ cases: cases.length, rawPreserved: true, changed }), { flag: 'wx' });
    }
    finally {
        store.close();
    }
});
