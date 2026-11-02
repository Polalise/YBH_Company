import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Store } from '../server/store.ts';
import { createBoardEditor, COLLABORATION_HISTORY_LIMIT } from '../server/board.ts';
import { createRequestHandler } from '../server/http.ts';
import type { OfficeConfig, OfficeTask, OfficeBoard, Collaboration, Observation, Session, Snapshot } from '../shared/contracts.ts';
type Case = {
    omitted: unknown;
    revision: unknown;
    length: number;
    expected?: number;
};
async function fixture() {
    const root = await mkdtemp(path.join(tmpdir(), 'office-history-omission-')), db = path.join(root, 'fixture.sqlite'), store = new Store(db), peer = new Store(db), clients = new Set<http.ServerResponse>();
    let notifications = 0;
    const at = '2026-11-02T00:00:00.000Z', projects = ['p', 'q'].map((id, i) => ({ id, name: id, root: path.join(root, id), floor: i + 1, enabled: true, exists: true, color: '#123456', sessionCount: id === 'p' ? 2 : 0 })), config: OfficeConfig = { workspaceRoot: root, projects, observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 15000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } }, sessions: Session[] = ['requester', 'reviewer'].map((id, i) => ({ id, projectId: 'p', provider: i ? 'claude' : 'codex', checkout: path.join(root, 'p'), version: 'fixture', phase: 'active', activity: 'reading', summary: '합성 관측', lastEventAt: at, lastObservedAt: at, activeTools: { call: 'reading' } }));
    const event: Observation = { key: 'kept', sessionId: sessions[0].id, projectId: 'p', occurredAt: at, observedAt: at, kind: 'tool.started', activity: 'reading', summary: '합성 관측', tool: 'Read', toolId: 'call', evidence: { source: 'rollout', file: 'fixture.jsonl', lineOffset: 0, historical: true } };
    store.append(event, sessions[0]);
    store.save(sessions[1]);
    const observations = store.after(0), directory = store.directory();
    const task = (id: string, projectId = 'p'): OfficeTask => ({ id, projectId, title: '합성 카드 ' + id, stage: 'planning', state: 'pending', dependsOn: [], acceptanceCriteria: [], completionNote: '', artifact: { id: 'artifact', name: '합성 표기', version: 'manual-v1' }, studioSeat: 'document', source: 'manual', updatedAt: at, revision: 1 }), focus = task('focus'), foreign = task('foreign', 'q');
    const original: Collaboration = { id: 'link', projectId: 'p', taskId: 'focus', kind: 'review-handoff', requesterSessionId: 'requester', reviewerSessionId: 'reviewer', artifactId: 'artifact', artifactVersion: 'manual-v1', state: 'closed', note: '기존 수동 기록', source: 'manual', updatedAt: at, revision: 61, history: [] };
    const seed = (c: Case) => { const link = { ...original, revision: c.revision as number, historyOmitted: c.omitted as number, history: Array.from({ length: c.length }, (_, i) => ({ state: 'delivered' as const, note: '보존 메모 ' + i, occurredAt: at })) }; store.saveBoard({ revision: 7, tasks: [focus, foreign], collaborations: [link] }); notifications = 0; return store.board(); };
    const edit = createBoardEditor(store, config, () => sessions, () => notifications++), snapshot = (): Snapshot => ({ workspaceRoot: root, projects, sessions: store.sessions(), events: store.after(0), lastSeq: store.seq, board: store.board(), directory: store.directory(), observer: { mode: 'rollout', status: 'watching', files: 0, parseErrors: 0, unsupported: 0, codexHome: 'synthetic', scope: 'isolated history omission' } }), server = http.createServer();
    await new Promise<void>(r => server.listen(0, '127.0.0.1', r));
    const port = (server.address() as {
        port: number;
    }).port;
    assert(![4310, 4311].includes(port));
    server.on('request', createRequestHandler({ port, distRoot: path.join(root, 'unused-dist'), snapshot, after: seq => store.after(seq), clients, editBoard: edit }));
    const request = (input: unknown) => new Promise<{
        status: number;
        body: any;
    }>((resolve, reject) => { const data = JSON.stringify(input), req = http.request({ hostname: '127.0.0.1', port, path: '/api/board', method: 'POST', agent: false, headers: { Origin: 'http://127.0.0.1:' + port, 'X-Office-Intent': 'manual', 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } }, res => { let raw = ''; res.setEncoding('utf8'); res.on('data', c => { raw += c; if (Buffer.byteLength(raw) > 128 * 1024)
        req.destroy(Error('Fixture response bound')); }); res.on('error', reject); res.on('aborted', () => reject(Error('Incomplete fixture response'))); res.on('end', () => { try {
        assert(res.complete);
        resolve({ status: res.statusCode!, body: JSON.parse(raw) });
    }
    catch (e) {
        reject(e);
    } }); }); req.setTimeout(5000, () => req.destroy(Error('Owned HTTP deadline'))); req.on('error', reject); req.end(data); });
    const update = () => request({ revision: 7, type: 'task.save', data: { ...foreign, title: '명시적 다른 카드 수정' } }), raw = () => store.db.prepare('SELECT data FROM office_board WHERE id=1').get()?.data, invariant = () => { assert.deepEqual(store.board().tasks.find(t => t.id === 'focus'), focus); assert.deepEqual(store.sessions(), sessions); assert.deepEqual(store.after(0), observations); assert.equal(store.seq, 1); assert.deepEqual(store.directory(), directory); assert.equal(store.db.isTransaction, false); assert.equal(clients.size, 0); }, reopen = () => { const r = new Store(db); try {
        assert.deepEqual(r.board(), store.board());
        assert.deepEqual(r.directory(), directory);
        assert.deepEqual(r.after(0), observations);
    }
    finally {
        r.close();
    } }, cleanup = async () => { server.closeAllConnections(); await new Promise<void>(r => server.close(() => r())); store.close(); peer.close(); await writeFile(path.join(root, 'cleanup.json'), JSON.stringify({ closed: !server.listening, ownedConnectionsClosed: true, filesPreserved: true }), { flag: 'wx' }); };
    return { root, store, peer, seed, update, request, raw, invariant, reopen, cleanup, notifications: () => notifications };
}
test('untrimmed unknown omission metadata is not coerced by another card save', async (t) => { const f = await fixture(), trace: unknown[] = []; t.diagnostic(JSON.stringify({ root: f.root, case: 'untrimmed', synthetic: true, preserved: true })); try {
    let i = 0;
    for (const c of [...[null, -1, '11', 0.5, Number.MAX_SAFE_INTEGER + 1].map(omitted => ({ omitted, revision: 2, length: 2 })), { omitted: undefined, revision: undefined, length: 2 }, { omitted: undefined, revision: 2.5, length: 2 }]) {
        const before = f.seed(c);
        await writeFile(path.join(f.root, 'before-' + i + '.json'), JSON.stringify({ c, before }, null, 2), { flag: 'wx' });
        const saved = await f.update();
        trace.push({ label: String(c.omitted), revision: String(c.revision), status: saved.status });
        assert.equal(saved.status, 200);
        assert.equal(saved.body.revision, 8);
        assert.deepEqual(saved.body.collaborations, before.collaborations, 'untrimmed unknown metadata must stay unchanged');
        assert.deepEqual(f.peer.board(), saved.body);
        assert.equal(f.notifications(), 1);
        f.invariant();
        i++;
    }
    f.reopen();
    await writeFile(path.join(f.root, 'passed.json'), JSON.stringify({ trace, cases: 7, untrimmedUnknownPreserved: true }), { flag: 'wx' });
}
catch (e) {
    await writeFile(path.join(f.root, 'failure.json'), JSON.stringify({ error: String(e), trace, board: f.store.board() }, null, 2), { flag: 'wx' });
    throw e;
}
finally {
    await f.cleanup();
} });
test('required trimming rejects unknown or overflowing omission counts without losing history', async (t) => { const f = await fixture(), trace: unknown[] = []; t.diagnostic(JSON.stringify({ root: f.root, case: 'reject-trim', synthetic: true, preserved: true })); try {
    let i = 0;
    for (const c of [...[null, -1, '11', 0.5, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER + 1].map(omitted => ({ omitted, revision: 52, length: 51 })), { omitted: undefined, revision: undefined, length: 51 }, { omitted: undefined, revision: 0, length: 51 }]) {
        const before = f.seed(c), raw = f.raw();
        await writeFile(path.join(f.root, 'before-' + i + '.json'), JSON.stringify({ c, raw, before }, null, 2), { flag: 'wx' });
        const saved = await f.update();
        trace.push({ label: String(c.omitted), revision: String(c.revision), status: saved.status });
        assert.equal(saved.status, 409);
        assert.deepEqual(Object.keys(saved.body), ['error']);
        assert.equal(typeof saved.body.error, 'string');
        assert(!saved.body.error.includes(path.basename(f.root)));
        assert.equal(f.raw(), raw);
        assert.deepEqual(f.store.board(), before);
        assert.deepEqual(f.peer.board(), before);
        assert.equal(f.notifications(), 0);
        f.invariant();
        const deleted = await f.request({ revision: 7, type: 'collaboration.delete', data: { id: 'link' } });
        assert.equal(deleted.status, 200);
        assert.equal(deleted.body.collaborations.length, 0);
        assert.equal(deleted.body.revision, 8);
        assert.equal(f.notifications(), 1);
        const created = await f.request({ revision: 8, type: 'collaboration.save', data: { taskId: 'focus', kind: 'review-handoff', requesterSessionId: 'requester', reviewerSessionId: 'reviewer', state: 'prepared', note: '' } });
        assert.equal(created.status, 200);
        assert.equal(created.body.revision, 9);
        assert.equal(created.body.collaborations[0].revision, 1);
        assert.equal(created.body.collaborations[0].history.length, 1);
        assert.equal(created.body.collaborations[0].historyOmitted, undefined);
        assert.equal(f.notifications(), 2);
        f.invariant();
        i++;
    }
    f.reopen();
    await writeFile(path.join(f.root, 'passed.json'), JSON.stringify({ trace, cases: 8, rejectedTrimPreservesRawAndFullHistory: true, explicitDeleteAndNewLink: true }), { flag: 'wx' });
}
catch (e) {
    await writeFile(path.join(f.root, 'failure.json'), JSON.stringify({ error: String(e), trace, board: f.store.board() }, null, 2), { flag: 'wx' });
    throw e;
}
finally {
    await f.cleanup();
} });
test('safe omission counters and legacy inference remain exact at history cap', async (t) => { const f = await fixture(), trace: unknown[] = []; t.diagnostic(JSON.stringify({ root: f.root, case: 'safe-trim', synthetic: true, preserved: true })); try {
    let i = 0;
    for (const c of [{ omitted: 0, revision: 61, length: 60, expected: 10 }, { omitted: 3, revision: 61, length: 60, expected: 13 }, { omitted: Number.MAX_SAFE_INTEGER - 10, revision: 61, length: 60, expected: Number.MAX_SAFE_INTEGER }, { omitted: undefined, revision: 61, length: 60, expected: 11 }, { omitted: undefined, revision: 61, length: 50, expected: 11 }]) {
        const before = f.seed(c);
        await writeFile(path.join(f.root, 'before-' + i + '.json'), JSON.stringify({ c, before }, null, 2), { flag: 'wx' });
        const saved = await f.update();
        assert.equal(saved.status, 200);
        assert.equal(saved.body.revision, 8);
        const link = saved.body.collaborations[0] as Collaboration;
        assert.equal(link.history.length, COLLABORATION_HISTORY_LIMIT);
        assert.deepEqual(link.history, before.collaborations[0].history.slice(-50));
        assert.equal(link.historyOmitted, c.expected);
        assert(Number.isSafeInteger(link.historyOmitted));
        const { history: _, historyOmitted: __, ...rest } = link, { history: ___, historyOmitted: ____, ...prior } = before.collaborations[0];
        assert.deepEqual(rest, prior);
        assert.equal(f.notifications(), 1);
        assert.deepEqual(f.peer.board(), saved.body);
        f.invariant();
        trace.push({ expected: c.expected, actual: link.historyOmitted, kept: link.history.length });
        i++;
    }
    f.reopen();
    await writeFile(path.join(f.root, 'passed.json'), JSON.stringify({ trace, cases: 5, safeCountsExact: true, legacyInferencePreserved: true }), { flag: 'wx' });
}
catch (e) {
    await writeFile(path.join(f.root, 'failure.json'), JSON.stringify({ error: String(e), trace, board: f.store.board() }, null, 2), { flag: 'wx' });
    throw e;
}
finally {
    await f.cleanup();
} });
