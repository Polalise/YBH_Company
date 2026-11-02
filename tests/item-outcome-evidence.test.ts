import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, appendFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { normalize } from '../server/normalize.ts';
import { Store } from '../server/store.ts';
import { Collector } from '../server/collector.ts';
import { HistoryReader } from '../server/history.ts';
import { makeHandoff, emptyHandoffNotes, historyResult } from '../shared/history.ts';
import { snapshotObservationBoundary } from '../shared/observation-boundary.mjs';
import { AttentionLedger } from '../src/attention-state.ts';
import type { Session, OfficeConfig } from '../shared/contracts.ts';
const at = '2026-11-02T00:00:00.000Z', session: Session = { id: 's', provider: 'codex', projectId: 'p', checkout: 'F:/synthetic', version: 'fixture', phase: 'active', activity: 'neutral', summary: '', lastEventAt: at, lastObservedAt: at, activeTools: {}, turnId: 'turn', turnStartedAt: at };
const context = { session, key: 'record', file: 'synthetic.jsonl', offset: 0, historical: true };
const kinds = [{ type: 'CommandExecution', command: 'echo fixture' }, { type: 'FileChange', changes: {} }, { type: 'McpToolCall', server: 'fixture', tool: 'read_file', arguments: {} }, { type: 'Extension', kind: 'web_search', query: 'fixture' }];
const record = (fields: Record<string, unknown>, native = kinds[0], started = false) => ({ type: 'event_msg', timestamp: '2026-11-02T00:00:01.000Z', payload: { type: started ? 'item_started' : 'item_completed', turn_id: 'turn', item: { ...native, id: 'call', ...fields } } });
test('U020 unsupported or coerced status tokens never invent item success/failure', () => { for (const native of kinds)
    for (const status of ['unsuccessful', 'not_completed', 'completed_with_errors', 'no_error', 'failedish', 'successfully', ' completed ', ['completed'], { status: 'success' }, true, 0, null, undefined]) {
        const e = normalize(record({ status }, native), context)!;
        assert.equal(e.outcome, 'unknown');
        assert.doesNotMatch(e.summary, /실패/);
    } });
test('U020 only safe integer exit codes count, without coercion or fallback from malformed present codes', () => { for (const code of [0, -0, 1, -1, 255, 4294967295, Number.MAX_SAFE_INTEGER])
    assert.equal(normalize(record({ exit_code: code, status: 'completed' }), context)!.outcome, code === 0 ? 'succeeded' : 'failed'); for (const code of ['0', '1', '', true, false, [], {}, .5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])
    assert.equal(normalize(record({ exit_code: code, status: 'completed', result: { isError: true } }), context)!.outcome, 'unknown'); });
test('U020 exact case-insensitive statuses and explicit boolean MCP error keep existing support', () => { for (const status of ['completed', 'COMPLETED', 'success', 'Success'])
    assert.equal(normalize(record({ status }), context)!.outcome, 'succeeded'); for (const status of ['failed', 'FAILED', 'error', 'Error'])
    assert.equal(normalize(record({ status }), context)!.outcome, 'failed'); assert.equal(normalize(record({ status: 'completed', result: { isError: true } }, kinds[2]), context)!.outcome, 'failed'); for (const isError of [false, 'true', 1, undefined])
    assert.equal(normalize(record({ result: { isError } }, kinds[2]), context)!.outcome, 'unknown'); });
test('U020 start records never claim an outcome regardless of result-shaped fields', () => { for (const native of kinds)
    for (const fields of [{ status: 'failed' }, { status: 'completed', exit_code: 0 }, { result: { isError: true } }]) {
        const e = normalize(record(fields, native, true), context)!;
        assert.equal(e.kind, 'tool.started');
        assert.equal(e.outcome, undefined);
        assert.match(e.summary, /시작/);
    } });
test('U020 legacy numeric priority and missing/null fallback stay explicit without mutating records', () => { for (const fields of [{ exit_code: 0, status: 'failed', result: { isError: true } }, { exit_code: 1, status: 'completed' }, { exit_code: null, status: 'completed' }, { status: 'unknown' }]) {
    const input = record(fields), before = structuredClone(input), e = normalize(input, context)!;
    assert.equal(e.outcome, fields.exit_code === 0 || fields.exit_code === null ? 'succeeded' : fields.exit_code === 1 ? 'failed' : 'unknown');
    assert.deepEqual(input, before);
    assert.equal(e.toolId, 'call');
    assert.equal(e.evidence.historical, true);
} });
test('U020 actual collector keeps unsupported outcomes unknown across history failures handoff attention and restart', async (t) => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'office-item-outcome-')), home = path.join(root, 'codex'), checkout = path.join(root, 'project'), file = path.join(home, 'sessions', 'rollout-outcomes.jsonl');
    let collector: Collector | undefined, store: Store | undefined;
    const trace: any[] = [];
    t.diagnostic(JSON.stringify({ root, syntheticProviderRows: true, externalProviderCalls: false, preserved: true }));
    try {
        await mkdir(path.dirname(file), { recursive: true });
        await mkdir(checkout);
        const config: OfficeConfig = { workspaceRoot: root, projects: [{ id: 'p', name: 'fixture', root: checkout, floor: 1, enabled: true, color: '#123456' }], observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 15000, maxSessionsPerProject: 12, maxInitialBytes: 1024 * 1024 } }, origin = Date.now() - 30000, time = (n: number) => new Date(origin + n * 1000).toISOString(), row = (n: number, payload: unknown) => JSON.stringify({ type: 'event_msg', timestamp: time(n), payload }) + '\n';
        await writeFile(file, JSON.stringify({ type: 'session_meta', payload: { id: 'outcome-fixture', cwd: checkout, timestamp: time(0) } }) + '\n' + row(1, { type: 'task_started', turn_id: 'turn' }));
        const db = path.join(root, 'fixture.sqlite');
        store = new Store(db);
        collector = new Collector(config, store, () => { }, home, path.join(root, 'claude'));
        await collector.poll();
        const ledger = new AttentionLedger();
        ledger.snapshot(collector.snapshot(), false);
        const unsupported = [{ status: 'unsuccessful' }, { status: 'not_completed' }, { status: ['completed'] }, { status: 'no_error' }, { status: 'completed', exit_code: '0' }, { exit_code: .5 }];
        const cases = [...unsupported, { status: 'completed', exit_code: 0 }, { status: 'completed', exit_code: 2 }];
        await appendFile(file, cases.map((fields, i) => row(i + 2, { type: 'item_completed', turn_id: 'turn', item: { type: 'CommandExecution', id: 'call-' + i, command: 'echo fixture', aggregated_output: 'PRIVATE_OUTCOME_CANARY', ...fields } })).join(''));
        await collector.poll();
        const snapshot = collector.snapshot(), s = snapshot.sessions.find(s => s.id === 'outcome-fixture')!;
        assert.equal(s.phase, 'active');
        assert.equal(s.lastOutcome, 'failed');
        const events = store.after(0).filter(e => e.kind === 'tool.completed');
        assert.equal(events.length, 8);
        assert.deepEqual(events.map(e => e.outcome), ['unknown', 'unknown', 'unknown', 'unknown', 'unknown', 'unknown', 'succeeded', 'failed']);
        const alerts = ledger.snapshot(snapshot, true);
        assert.equal(ledger.saved.incidents.filter(i => i.kind === 'failure').length, 1);
        assert.equal(alerts.filter(i => i.kind === 'failure').length, 1);
        assert.deepEqual(ledger.snapshot(snapshot, true), []);
        const reader = new HistoryReader(store, config, () => origin + 60000), params = { projectId: 'p', sessionId: s.id, from: new Date(origin - 86400000).toISOString(), to: time(60) }, page = reader.read(new URLSearchParams(params)), failed = reader.read(new URLSearchParams({ ...params, failuresOnly: 'true' }));
        assert.equal(failed.records.length, 1);
        assert.equal(failed.records[0].toolId, 'call-7');
        const unknown = page.records.filter(e => e.kind === 'tool.completed' && e.outcome === 'unknown');
        assert.equal(unknown.length, 6);
        assert.ok(unknown.every(e => historyResult(e) === '도구 결과 미확인'));
        const bundle = makeHandoff(page, page.records, page.records.map(e => e.seq + ':' + e.key), emptyHandoffNotes(), time(60)), boundary = snapshotObservationBoundary(snapshot);
        assert.doesNotMatch(JSON.stringify({ page, bundle, boundary, alerts }), /PRIVATE_OUTCOME_CANARY/);
        trace.push({ snapshot, page, failed, bundle, boundary, alerts, ledger: ledger.saved });
        const seq = store.seq;
        await collector.stop();
        store.close();
        store = new Store(db);
        collector = new Collector(config, store, () => { }, home, path.join(root, 'claude'));
        await collector.poll();
        assert.equal(store.seq, seq);
        assert.deepEqual(collector.snapshot().sessions.find(n => n.id === s.id), JSON.parse(JSON.stringify(s)));
        assert.deepEqual(store.after(0).filter(e => e.kind === 'tool.completed').map(e => e.outcome), events.map(e => e.outcome));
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
