import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Store } from '../server/store.ts';
import { createBoardEditor } from '../server/board.ts';
import { createRequestHandler } from '../server/http.ts';
import type { OfficeBoard, OfficeTask, Collaboration, OfficeConfig } from '../shared/contracts.ts';
const at = '2026-11-02T00:00:00Z', task: OfficeTask = { id: 'focus', projectId: 'p', title: 'PRIVATE_TASK_TITLE', stage: 'planning', state: 'pending', dependsOn: [], acceptanceCriteria: [], completionNote: '', studioSeat: 'document', source: 'manual', updatedAt: at, revision: 1, artifact: { id: 'artifact', name: 'fixture', version: 'v1' } }, link: Collaboration = { id: 'link', projectId: 'p', taskId: 'focus', kind: 'review-handoff', requesterSessionId: 'requester', reviewerSessionId: 'reviewer', artifactId: 'artifact', artifactVersion: 'v1', state: 'prepared', note: '', source: 'manual', updatedAt: at, revision: 1, history: [{ state: 'prepared', note: '', occurredAt: at }], historyOmitted: 0 };
for (const field of ['projectId', 'artifactId', 'artifactVersion'] as const)
    test('U009 existing review preserves uncertain ' + field, async (t) => {
        const root = await mkdtemp(path.join(tmpdir(), 'office-review-identity-')), db = path.join(root, 'fixture.sqlite'), store = new Store(db), clients = new Set<http.ServerResponse>();
        let changed = 0, port = 0;
        const config: OfficeConfig = { workspaceRoot: root, projects: ['p', 'q'].map((id, i) => ({ id, name: id, root: path.join(root, id), floor: i + 1, enabled: true, color: '#123456' })), observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 15000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } }, directory = store.directory(), edit = createBoardEditor(store, config, () => [], () => changed++);
        let handler: ReturnType<typeof createRequestHandler>;
        const server = http.createServer((req, res) => handler(req, res));
        await new Promise<void>(r => server.listen(0, '127.0.0.1', r));
        port = (server.address() as any).port;
        assert(![4310, 4311].includes(port));
        handler = createRequestHandler({ port, distRoot: root, snapshot: () => ({} as any), after: () => [], clients, editBoard: edit });
        const trace: unknown[] = [];
        t.diagnostic(JSON.stringify({ root, field, synthetic: true, preserved: true }));
        try {
            const cases: unknown[] = field === 'projectId' ? ['q', undefined, null, 4] : ['', undefined, null, 0, 7];
            for (const value of cases)
                for (const action of (field === 'projectId' ? ['advance', 'close', 'noop'] : ['close'])) {
                    const old = { ...structuredClone(link), [field]: value } as unknown as Collaboration, board: OfficeBoard = { revision: 7, tasks: [structuredClone(task)], collaborations: [old] };
                    store.saveBoard(board);
                    const before = store.board(), raw = store.db.prepare('SELECT data FROM office_board WHERE id=1').get()?.data;
                    await writeFile(path.join(root, 'before-' + trace.length + '.json'), String(raw), { flag: 'wx' });
                    const data = { ...link, state: action === 'close' ? 'closed' : action === 'noop' ? 'prepared' : 'delivered', note: action === 'noop' ? '' : 'explicit manual note' };
                    const response = await fetch('http://127.0.0.1:' + port + '/api/board', { method: 'POST', headers: { Origin: 'http://127.0.0.1:' + port, 'X-Office-Intent': 'manual', 'Content-Type': 'application/json' }, body: JSON.stringify({ revision: 7, type: 'collaboration.save', data }) }), body = await response.text();
                    trace.push({ value: value ?? 'missing/null', action, status: response.status, body });
                    assert.equal(response.status, 409, 'unknown provenance must not be reassigned or falsely acknowledged');
                    assert.doesNotMatch(body, /PRIVATE|artifact|requester|reviewer|focus/);
                    assert.equal(store.db.prepare('SELECT data FROM office_board WHERE id=1').get()?.data, raw);
                    assert.deepEqual(store.board(), before);
                    assert.deepEqual(store.directory(), directory);
                    assert.equal(changed, 0);
                    assert.equal(store.seq, 0);
                    const peer = new Store(db);
                    try {
                        assert.deepEqual(peer.board(), before);
                    }
                    finally {
                        peer.close();
                    }
                }
            await writeFile(path.join(root, 'passed.json'), JSON.stringify({ field, trace, rawPreserved: true, changed }), { flag: 'wx' });
        }
        catch (error) {
            await writeFile(path.join(root, 'failure.json'), JSON.stringify({ field, error: String(error), trace }), { flag: 'wx' });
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
test('U009 normal no-op and changed/removed artifact closure retain original manual identity', async (t) => {
    const root = await mkdtemp(path.join(tmpdir(), 'office-review-identity-valid-')), store = new Store(path.join(root, 'fixture.sqlite'));
    t.diagnostic(JSON.stringify({ root, preserved: true }));
    try {
        const config: OfficeConfig = { workspaceRoot: root, projects: [{ id: 'p', name: 'p', root, floor: 1, enabled: true, color: '#123456' }], observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 15000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } };
        let changed = 0;
        const edit = createBoardEditor(store, config, () => [], () => changed++);
        store.saveBoard({ revision: 7, tasks: [task], collaborations: [link] });
        const raw = store.db.prepare('SELECT data FROM office_board WHERE id=1').get()?.data;
        edit({ revision: 7, type: 'collaboration.save', data: link });
        assert.equal(changed, 0);
        assert.equal(store.db.prepare('SELECT data FROM office_board WHERE id=1').get()?.data, raw);
        for (const artifact of [{ id: 'new', name: 'fixture', version: 'v2' }, undefined]) {
            store.saveBoard({ revision: 7, tasks: [{ ...task, artifact }], collaborations: [link] });
            const saved = edit({ revision: 7, type: 'collaboration.save', data: { ...link, state: 'closed', note: 'explicit close' } });
            assert.equal(saved.collaborations[0].artifactId, link.artifactId);
            assert.equal(saved.collaborations[0].artifactVersion, link.artifactVersion);
            assert.equal(saved.collaborations[0].projectId, 'p');
            assert.equal(saved.collaborations[0].revision, 2);
        }
        assert.equal(changed, 2);
        store.saveBoard({ revision: 7, tasks: [task], collaborations: [{ ...link, projectId: 'q', artifactId: '' }] });
        const deleted = edit({ revision: 7, type: 'collaboration.delete', data: { id: 'link' } });
        assert.equal(deleted.collaborations.length, 0);
        assert.equal(changed, 3);
        await writeFile(path.join(root, 'passed.json'), JSON.stringify({ normalNoop: true, changedRemovedArtifactClose: true, explicitUniqueDelete: true }), { flag: 'wx' });
    }
    finally {
        store.close();
    }
});
