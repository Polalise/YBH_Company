import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, appendFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { normalize, reduce } from '../server/normalize.ts';
import { Collector } from '../server/collector.ts';
import { Store } from '../server/store.ts';
import { HistoryReader } from '../server/history.ts';
import { makeHandoff, emptyHandoffNotes } from '../shared/history.ts';
import { snapshotObservationBoundary } from '../shared/observation-boundary.mjs';
import type { Session, OfficeConfig } from '../shared/contracts.ts';
const at = '2026-11-02T00:00:00.000Z', session: Session = { id: 's', provider: 'codex', projectId: 'p', checkout: 'F:/synthetic', version: 'fixture', phase: 'active', activity: 'neutral', summary: '', lastEventAt: at, lastObservedAt: at, activeTools: {}, turnId: 'turn', turnStartedAt: at };
const context = { session, key: 'record-fallback', file: 'synthetic.jsonl', offset: 0, historical: true };
const shapes = [
    (id: unknown) => ({ type: 'event_msg', timestamp: '2026-11-02T00:00:01.000Z', payload: { type: 'item_started', item: { type: 'CommandExecution', id, command: 'echo fixture' } } }),
    (id: unknown) => ({ type: 'event_msg', timestamp: '2026-11-02T00:00:01.000Z', payload: { type: 'item_completed', item: { type: 'CommandExecution', id, command: 'echo fixture', exit_code: 0, status: 'completed' } } }),
    ...['function_call', 'custom_tool_call'].map(type => (id: unknown) => ({ type: 'response_item', timestamp: '2026-11-02T00:00:01.000Z', payload: { type, name: 'read_file', call_id: id, arguments: '{}' } })),
    (id: unknown) => ({ type: 'response_item', timestamp: '2026-11-02T00:00:01.000Z', payload: { type: 'custom_tool_call', name: 'exec', call_id: id, input: 'await tools.exec_command({cmd:"Get-Content fixture.txt"})' } }),
    ...['function_call_output', 'custom_tool_call_output'].map(type => (id: unknown) => ({ type: 'response_item', timestamp: '2026-11-02T00:00:01.000Z', payload: { type, call_id: id, output: 'PRIVATE_OUTPUT_CANARY' } })),
];
test('U020 chosen truthy non-string IDs never become invented strings across Codex shapes', () => { for (const build of shapes)
    for (const id of [{ a: 1 }, { b: 2 }, [], ['PRIVATE_ID_ARRAY_CANARY'], 42, true]) {
        const row = build(id), before = JSON.stringify(row), event = normalize(row, context)!;
        assert.ok(event);
        assert.equal(event.toolId, undefined);
        assert.doesNotMatch(JSON.stringify(event), /\[object Object\]|PRIVATE_ID_ARRAY_CANARY|PRIVATE_OUTPUT_CANARY/);
        assert.equal(JSON.stringify(row), before);
    } });
test('U020 opaque string IDs keep exact contents and native aliases retain precedence', () => { for (const build of shapes)
    for (const id of ['call-a', 'call:Case/α', ' call exact '])
        assert.equal(normalize(build(id), context)!.toolId, id); const row: any = shapes[2](undefined); row.payload.id = 'legacy-id'; assert.equal(normalize(row, context)!.toolId, 'legacy-id'); row.payload.call_id = 'primary'; assert.equal(normalize(row, context)!.toolId, 'primary'); });
test('U020 missing and falsey legacy ID fallback is preserved rather than reinterpreted', () => { for (const build of shapes)
    for (const id of [undefined, null, '', 0, false])
        assert.equal(normalize(build(id), context)!.toolId, context.key); });
test('U020 invalid chosen primary ID never silently switches to an alternate identity', () => { for (const id of [{ private: 'PRIVATE_PRIMARY' }, ['PRIVATE_ID_ARRAY_CANARY'], 1, true]) {
    const row: any = shapes[2](id);
    row.payload.id = 'alternate';
    assert.equal(normalize(row, context)!.toolId, undefined);
} });
test('U020 malformed IDs cannot collapse pending map entries or delete a legitimate tool', () => { const good = normalize(shapes[2]('good'), context)!; let current = reduce(session, good); const baseline = structuredClone(current.activeTools); for (const id of [{ a: 1 }, { b: 2 }, ['PRIVATE_ID_ARRAY_CANARY']])
    current = reduce(current, normalize(shapes[2](id), context)!); assert.deepEqual(current.activeTools, baseline); assert.deepEqual(Object.keys(current.activeTools), ['good']); const completed = normalize(shapes[1]({ a: 1 }), context)!; const next = reduce(current, completed); assert.deepEqual(next.activeTools, baseline); assert.equal(next.phase, 'active'); assert.equal(next.turnId, 'turn'); assert.equal(next.lastOutcome, 'succeeded'); /* Explicit item outcome is retained; no whole task completion is inferred. */ });
for (const [read, edit, run] of [['10', '2', '3'], ['2', '10', '3'], ['read', 'edit', 'run']]) {
    test(`parallel tool completion does not infer activity from ID order (${read}, ${edit}, ${run})`, () => {
        let current = session;
        const observe = (id: string, name?: string) => {
            const payload = { type: name ? 'function_call' : 'function_call_output', call_id: id, name };
            current = reduce(current, normalize({ type: 'response_item', timestamp: at, payload }, context)!);
        };
        observe(read, 'read_file');
        observe(edit, 'edit_file');
        observe(run, 'exec_command');
        observe(run);
        assert.deepEqual(current.activeTools, { [read]: 'reading', [edit]: 'editing' });
        assert.equal(current.activity, 'neutral');
        observe(read);
        assert.equal(current.activity, 'editing');
        observe(read, 'edit_file');
        observe(run, 'exec_command');
        observe(run);
        assert.equal(current.activity, 'editing');
        observe(read);
        observe(edit);
        assert.deepEqual(current.activeTools, {});
        assert.equal(current.activity, 'editing');
    });
}
test('U020 actual collector History handoff and restart keep malformed IDs unknown without canary disclosure', async (t) => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'office-tool-identity-')), home = path.join(root, 'codex'), checkout = path.join(root, 'project'), file = path.join(home, 'sessions', 'rollout-identity.jsonl');
    let store: Store | undefined, collector: Collector | undefined;
    const trace: any[] = [];
    t.diagnostic(JSON.stringify({ root, syntheticProviderRows: true, externalProviderCalls: false, preserved: true }));
    try {
        await mkdir(path.dirname(file), { recursive: true });
        await mkdir(checkout);
        const config: OfficeConfig = { workspaceRoot: root, projects: [{ id: 'p', name: 'fixture', root: checkout, floor: 1, enabled: true, color: '#123456' }], observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 15000, maxSessionsPerProject: 12, maxInitialBytes: 1024 * 1024 } };
        const row = (second: number, type: string, payload: unknown) => JSON.stringify({ type, timestamp: '2026-11-02T00:00:0' + second + '.000Z', payload }) + '\n';
        await writeFile(file, JSON.stringify({ type: 'session_meta', payload: { id: 'tool-id-fixture', cwd: checkout, timestamp: at } }) + '\n' + row(1, 'event_msg', { type: 'task_started', turn_id: 'turn' }) + row(2, 'response_item', { type: 'function_call', name: 'read_file', call_id: { secret: 'PRIVATE_OBJECT_ID_CANARY' }, arguments: '{}' }) + row(3, 'response_item', { type: 'function_call', name: 'read_file', call_id: ['PRIVATE_ID_ARRAY_CANARY'], arguments: '{}' }) + row(4, 'response_item', { type: 'function_call', name: 'read_file', call_id: 'good', arguments: '{}' }));
        const db = path.join(root, 'fixture.sqlite');
        store = new Store(db);
        collector = new Collector(config, store, () => { }, home, path.join(root, 'claude'));
        await collector.poll();
        const active = collector.snapshot().sessions.find(s => s.id === 'tool-id-fixture')!;
        assert.ok(active);
        assert.deepEqual(Object.keys(active.activeTools), ['good']);
        const badStarts = store.after(0).filter(e => e.kind === 'tool.started' && e.toolId !== 'good');
        assert.equal(badStarts.length, 2);
        assert.ok(badStarts.every(e => e.toolId === undefined));
        trace.push({ active, seq: store.seq });
        const seq = store.seq;
        await appendFile(file, row(5, 'response_item', { type: 'function_call_output', call_id: { secret: 'PRIVATE_OBJECT_ID_CANARY' }, output: 'PRIVATE_OUTPUT_CANARY' }));
        await collector.poll();
        assert.equal(store.seq, seq);
        assert.deepEqual(collector.snapshot().sessions.find(s => s.id === active.id), active); /* Existing unmatched wrapper result policy remains unchanged. */
        await appendFile(file, row(6, 'response_item', { type: 'function_call_output', call_id: 'good', output: 'PRIVATE_OUTPUT_CANARY' }));
        await collector.poll();
        const final = collector.snapshot().sessions.find(s => s.id === active.id)!;
        assert.deepEqual(final.activeTools, {});
        assert.equal(final.phase, 'active');
        assert.equal(final.lastOutcome, 'unknown');
        const page = new HistoryReader(store, config, () => Date.parse('2026-11-02T00:01:00.000Z')).read(new URLSearchParams({ projectId: 'p', sessionId: active.id, from: '2026-11-01T00:00:00.000Z', to: '2026-11-02T00:01:00.000Z' }));
        assert.ok(page.records.some(e => e.toolId === 'good'));
        assert.ok(page.records.filter(e => e.kind === 'tool.started' && e.toolId !== 'good').every(e => e.toolId === undefined));
        const bundle = makeHandoff(page, page.records, page.records.map(e => e.seq + ':' + e.key), emptyHandoffNotes(), '2026-11-02T00:01:00.000Z'), boundary = snapshotObservationBoundary(collector.snapshot());
        assert.doesNotMatch(JSON.stringify({ page, bundle, boundary }), /PRIVATE_OBJECT_ID_CANARY|PRIVATE_ID_ARRAY_CANARY|PRIVATE_OUTPUT_CANARY|\[object Object\]/);
        trace.push({ final, page, bundle, boundary });
        await writeFile(path.join(root, 'before-restart.json'), JSON.stringify({ final, seq: store.seq }, null, 2), { flag: 'wx' });
        const finalSeq = store.seq;
        await collector.stop();
        store.close();
        store = new Store(db);
        collector = new Collector(config, store, () => { }, home, path.join(root, 'claude'));
        await collector.poll();
        assert.equal(store.seq, finalSeq);
        assert.deepEqual(collector.snapshot().sessions.find(s => s.id === active.id), JSON.parse(JSON.stringify(final)));
        trace.push({ restartSeq: store.seq, restart: collector.snapshot().sessions });
    }
    finally {
        try {
            await collector?.stop();
        }
        finally {
            store?.close();
            await writeFile(path.join(root, 'trace.json'), JSON.stringify(trace, null, 2), { flag: 'wx' });
        }
    }
});
