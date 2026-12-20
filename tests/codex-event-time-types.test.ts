import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, appendFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { normalize, reduce } from '../server/normalize.ts';
import { Collector } from '../server/collector.ts';
import { Store } from '../server/store.ts';
import { HistoryReader } from '../server/history.ts';
import { makeHandoff, emptyHandoffNotes } from '../shared/history.ts';
import { AttentionLedger } from '../src/attention-state.ts';
import { snapshotObservationBoundary } from '../shared/observation-boundary.mjs';
import type { Session, OfficeConfig, OfficeBoard } from '../shared/contracts.ts';
const PRIVATE = 'CODEX_EVENT_CLOCK_PRIVATE_CANARY', at = '2020-01-01T00:00:00.000Z';
const session: Session = { id: 'target', provider: 'codex', projectId: 'p', checkout: 'F:/synthetic', version: 'fixture', phase: 'active', activity: 'reading', summary: '', lastEventAt: at, lastObservedAt: at, activeTools: { first: 'reading' }, turnId: 'turn', turnStartedAt: at }, context = { session, key: 'fixture', file: 'synthetic.jsonl', offset: 0, historical: true };
const shapes = [
    { type: 'event_msg', payload: { type: 'task_started', turn_id: 'turn' }, kind: 'turn.started' },
    { type: 'event_msg', payload: { type: 'task_complete', turn_id: 'turn' }, kind: 'turn.returned' },
    { type: 'event_msg', payload: { type: 'turn_aborted', turn_id: 'turn' }, kind: 'turn.interrupted' },
    { type: 'event_msg', payload: { type: 'item_started', item: { type: 'McpToolCall', id: 'call', server: 'fixture', tool: 'read_file', arguments: {} } }, kind: 'tool.started' },
    { type: 'event_msg', payload: { type: 'item_completed', item: { type: 'McpToolCall', id: 'call', tool: 'read_file', exit_code: 1 } }, kind: 'tool.completed' },
    { type: 'response_item', payload: { type: 'function_call', name: 'read_file', call_id: 'call', arguments: '{}' }, kind: 'tool.started' },
    { type: 'response_item', payload: { type: 'function_call_output', call_id: 'call', output: PRIVATE }, kind: 'tool.completed' },
    { type: 'response_item', payload: { type: 'message', role: 'assistant', phase: 'commentary', content: [{ type: 'output_text', text: 'public fixture progress' }] }, kind: 'agent.progress' }
];
const nonStrings: unknown[] = [[at], [[at]], [], 0, 1, 2026, null, true, false, {}, { toString: null, valueOf: null }, undefined, NaN, Infinity];
test('U020 ordinary Codex non-string clocks use existing arrival fallback without losing explicit events', () => {
    for (const timestamp of nonStrings) for (const { kind, ...shape } of shapes) {
        const record = { ...structuredClone(shape), timestamp, private_text: PRIVATE }, before = structuredClone(record);
        const e = normalize(record, context)!;
        assert(e); assert.equal(e.kind, kind); assert.equal(e.occurredAt, e.observedAt); assert.equal(e.sessionId, 'target'); assert.equal(e.projectId, 'p'); assert.equal(e.evidence.historical, true); assert.deepEqual(record, before); assert.doesNotMatch(JSON.stringify(e), new RegExp(PRIVATE));
    }
});
test('U020 valid Codex string clocks and invalid-string fallback retain compatibility; metadata has no fallback', () => {
    for (const timestamp of [at, '2020-01-01T09:00:00+09:00', 'Wed, 01 Jan 2020 00:00:00 GMT']) for (const { kind, ...shape } of shapes) { const e = normalize({ ...shape, timestamp }, context)!; assert.equal(e.kind, kind); assert.equal(e.occurredAt, at); }
    for (const timestamp of ['', 'not-a-date']) for (const { kind, ...shape } of shapes) { const e = normalize({ ...shape, timestamp }, context)!; assert.equal(e.kind, kind); assert.equal(e.occurredAt, e.observedAt); }
    for (const timestamp of nonStrings) for (const payload of [{ type: 'token_count' }, { type: 'error', codex_error_info: 'usage_limit_exceeded' }]) assert.equal(normalize({ type: 'event_msg', timestamp, payload }, context), undefined);
});
test('U020 ordinary Codex clock objects are never coerced or invoked', () => {
    let calls = 0; const timestamp = { toString() { calls++; return '2999-01-01T00:00:00Z'; } };
    for (const { kind, ...shape } of shapes) { const e = normalize({ ...shape, timestamp }, context)!; assert.equal(e.kind, kind); assert.equal(e.occurredAt, e.observedAt); }
    assert.equal(calls, 0);
});
test('U020 a coerced future array cannot pin ordinary Codex state beyond later explicit evidence', () => {
    const request = normalize({ type: 'response_item', timestamp: ['2999-01-01T00:00:00Z'], payload: { type: 'function_call', name: 'read_file', call_id: 'next', arguments: '{}' } }, context)!;
    const active = reduce(session, request), returned = normalize({ type: 'event_msg', timestamp: new Date(Date.now() + 60000).toISOString(), payload: { type: 'task_complete', turn_id: 'turn' } }, { ...context, session: active, key: 'later' })!;
    assert.equal(reduce(active, returned).phase, 'returned'); assert.deepEqual(session.activeTools, { first: 'reading' });
});
const wire = <T>(v: T): T => JSON.parse(JSON.stringify(v)), line = (v: unknown) => JSON.stringify(v) + '\n';
for (const mode of ['future-array', 'uncoercible-json-object'] as const)
    test('U020 Codex ordinary clock recovery through Collector and History ' + mode, async (t) => {
        const root = await mkdtemp(path.join(tmpdir(), 'office-codex-event-time-')), codex = path.join(root, 'codex'), claude = path.join(root, 'claude'), inbox = path.join(root, 'inbox'), db = path.join(root, 'fixture.sqlite'), origin = Date.now() - 60000, time = (n: number) => new Date(origin + n * 1000).toISOString(), file = path.join(codex, 'sessions', 'rollout-target.jsonl');
        for (const p of [path.dirname(file), path.join(claude, 'projects'), inbox, path.join(root, 'p'), path.join(root, 'q')]) await mkdir(p, { recursive: true });
        const config: OfficeConfig = { workspaceRoot: root, projects: ['p', 'q'].map((id, i) => ({ id, name: id, root: path.join(root, id), floor: i + 1, enabled: true, color: '#123456' })), observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 86400000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } }, row = (timestamp: unknown, payload: unknown) => ({ type: 'event_msg', timestamp, payload }), item = (id: string) => ({ type: 'McpToolCall', id, server: 'fixture', tool: 'read_file', arguments: { path: 'SAFE.md' } }), prefix = (id: string, project: string) => line({ type: 'session_meta', payload: { id, cwd: path.join(root, project), timestamp: time(0) } }) + line(row(time(0), { type: 'task_started', turn_id: 'turn-' + id })) + line(row(time(1), { type: 'item_started', turn_id: 'turn-' + id, item: item('first') }));
        let store: Store | undefined, collector: Collector | undefined; const trace: unknown[] = [], logs: string[] = [];
        t.mock.method(console, 'error', (...args: unknown[]) => logs.push(args.map(String).join(' ')));
        const boot = () => { collector = new Collector(config, store!, () => {}, codex, claude, inbox); collector.workCatalog = async () => ({ sessions: [], state: { status: 'watching', sessions: 0 } }); }, poll = async (label: string) => { await collector!.poll(); const s = collector!.snapshot(); trace.push({ label, snapshot: snapshotObservationBoundary(s), count: store!.after(0).length }); assert.equal(s.observer.parseErrors, 0); assert.equal(s.observer.status, 'watching'); assert.doesNotMatch(JSON.stringify(s), new RegExp(PRIVATE)); };
        t.diagnostic(JSON.stringify({ root, mode, synthetic: true, preserved: true, externalProviderCalls: false }));
        try {
            await writeFile(file, prefix('target', 'p'), { flag: 'wx' }); await writeFile(path.join(codex, 'sessions', 'rollout-control.jsonl'), prefix('control', 'q'), { flag: 'wx' }); const original = await readFile(file); await writeFile(path.join(root, 'original-prefix.jsonl'), original, { flag: 'wx' });
            store = new Store(db); const board: OfficeBoard = { revision: 7, tasks: [{ id: 'manual', projectId: 'p', title: 'manual fixture', studioSeat: 'document', stage: 'implementation', state: 'active', dependsOn: [], acceptanceCriteria: [], completionNote: '', updatedAt: time(0), source: 'manual', revision: 1 }], collaborations: [] }; store.saveBoard(board); boot(); await poll('initial');
            const initial = wire(store.after(0)), control = wire(store.sessions().find(s => s.id === 'control')), directory = wire(store.directory()), ledger = new AttentionLedger(); ledger.snapshot(collector!.snapshot(), false); assert.equal(initial.length, 4);
            const malformedTime = mode === 'future-array' ? ['2999-01-01T00:00:00Z'] : { toString: null, valueOf: null };
            await appendFile(file, line({ ...row(malformedTime, { type: 'item_started', turn_id: 'turn-target', item: item('next') }), private_text: PRIVATE })); const raw = await readFile(file); await writeFile(path.join(root, 'malformed-source.jsonl'), raw, { flag: 'wx' }); await poll('malformed-clock-explicit-request');
            assert.equal(store.after(0).length, 5); const request = store.after(0).find(e => e.toolId === 'next')!; assert(request); assert.equal(request.occurredAt, request.observedAt); assert.deepEqual(collector!.snapshot().sessions.find(s => s.id === 'target')?.activeTools, { first: 'reading', next: 'reading' });
            await collector!.stop(); store.close(); store = new Store(db); boot(); await poll('restart-after-fallback-request'); assert.equal(store.after(0).length, 5); assert.deepEqual(wire(store.after(0).find(e => e.key === request.key)), wire(request));
            await appendFile(file, line(row(time(120), { type: 'item_completed', turn_id: 'turn-target', item: { ...item('first'), exit_code: 1, result: PRIVATE } })) + line(row(time(121), { type: 'item_completed', turn_id: 'turn-target', item: { ...item('next'), exit_code: 0, result: PRIVATE } }))); await poll('later-valid-results'); let current = collector!.snapshot().sessions.find(s => s.id === 'target')!; assert.equal(current.phase, 'active'); assert.deepEqual(current.activeTools, {}); assert.equal(store.after(0).length, 7);
            await appendFile(file, line(row(time(122), { type: 'task_complete', turn_id: 'turn-target', private_text: PRIVATE }))); await poll('explicit-return'); assert.equal(collector!.snapshot().sessions.find(s => s.id === 'target')?.phase, 'returned'); const events = wire(store.after(0)); assert.equal(events.length, 8); assert.deepEqual(events.slice(0, 4), initial); assert.deepEqual(wire(store.sessions().find(s => s.id === 'control')), control); assert.deepEqual(store.board(), board); assert.deepEqual(wire(store.directory()), directory);
            const page = new HistoryReader(store, config, () => origin + 200000).read(new URLSearchParams({ projectId: 'p', sessionId: 'target', from: time(-60), to: time(200) })); assert.equal(page.records.length, 6); assert.equal(page.records.filter(e => e.kind === 'tool.completed').length, 2); const bundle = makeHandoff(page, page.records, page.records.map(e => e.seq + ':' + e.key), emptyHandoffNotes(), time(200)); assert.doesNotMatch(JSON.stringify(bundle), new RegExp(PRIVATE));
            ledger.snapshot(collector!.snapshot(), false); await collector!.stop(); store.close(); store = new Store(db); boot(); await poll('final-restart'); assert.deepEqual(wire(store.after(0)), events); assert.deepEqual(ledger.snapshot(collector!.snapshot(), true), []); assert.deepEqual((await readFile(file)).subarray(0, raw.length), raw); assert.doesNotMatch(logs.join('\n'), new RegExp(PRIVATE)); await writeFile(path.join(root, 'final-source.jsonl'), await readFile(file), { flag: 'wx' });
            await writeFile(path.join(root, 'passed.json'), JSON.stringify({ mode, initial: 4, afterFallback: 5, final: 8, historyTarget: 6, firstFallbackReceipt: request, trace, logs }, null, 2), { flag: 'wx' });
        } catch (error) { await writeFile(path.join(root, 'failure.json'), JSON.stringify({ mode, error: String(error), trace, logs }, null, 2), { flag: 'wx' }); throw error; }
        finally { const errors: string[] = []; await collector?.stop().catch(e => errors.push(String(e))); try { store?.close(); } catch (e) { errors.push(String(e)); } await writeFile(path.join(root, 'cleanup.json'), JSON.stringify({ errors, noServersOrWorkers: true }, null, 2), { flag: 'wx' }); assert.deepEqual(errors, []); }
    });
