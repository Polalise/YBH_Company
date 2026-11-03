import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, appendFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { normalize, reduce } from '../server/normalize.ts';
import { Collector } from '../server/collector.ts';
import { Store } from '../server/store.ts';
import { HistoryReader } from '../server/history.ts';
import { makeHandoff, emptyHandoffNotes } from '../shared/history.ts';
import { snapshotObservationBoundary } from '../shared/observation-boundary.mjs';
import { AttentionLedger } from '../src/attention-state.ts';
import type { Session, OfficeConfig } from '../shared/contracts.ts';
const at = '2026-11-03T00:00:00.000Z';
const session: Session = { id: 's', provider: 'codex', projectId: 'p', checkout: 'F:/synthetic', version: 'fixture', phase: 'returned', activity: 'neutral', activeTools: {}, summary: 'returned', lastEventAt: at, lastObservedAt: at, lastOutcome: 'failed', turnId: 'turn' };
const context = { session, key: 'usage-time', file: 'synthetic.jsonl', offset: 10, historical: true };
const usage = (total = 120) => ({ type: 'token_count', info: { total_token_usage: { total_tokens: total } }, rate_limits: { primary: { used_percent: 25 }, account_id: 'USAGE_TIME_PRIVATE_CANARY' } });
const quota = (code = 'usage_limit_exceeded') => ({ type: 'error', codex_error_info: code, turn_id: 'turn', message: 'USAGE_TIME_PRIVATE_CANARY' });
const metadata = [usage(), quota(), quota('UsageLimitExceeded')];
const record = (timestamp: unknown, payload: unknown) => ({ type: 'event_msg', timestamp, payload });
const wire = <T>(v: T): T => JSON.parse(JSON.stringify(v));
test('U024 metadata never derives provider time from non-string timestamps or calls their coercion', () => { const values: unknown[] = [[at], [[at]], [], 0, 1, 2026, null, undefined, true, false, {}, NaN, Infinity]; for (const timestamp of values)
    for (const payload of metadata) {
        const input = record(timestamp, payload), before = structuredClone(input);
        assert.equal(normalize(input, context), undefined);
        assert.deepEqual(input, before);
    } let coerced = 0; const timestamp = { toString() { coerced++; return at; } }; for (const payload of metadata)
    assert.equal(normalize(record(timestamp, payload), context), undefined); assert.equal(coerced, 0); });
test('U024 explicit string timestamps retain offset RFC zero-value and historical metadata contracts', () => { for (const timestamp of [at, '2026-11-03T09:00:00+09:00', 'Tue, 03 Nov 2026 00:00:00 GMT'])
    for (const historical of [true, false])
        for (const payload of [usage(0), quota(), quota('UsageLimitExceeded')]) {
            const input = record(timestamp, payload), before = structuredClone(input), event = normalize(input, { ...context, historical })!;
            assert(event);
            assert.equal(event.occurredAt, at);
            assert.equal(event.evidence.historical, historical);
            const next = reduce(session, event);
            assert.deepEqual({ ...next, usage: undefined, quotaError: undefined }, { ...session, usage: undefined, quotaError: undefined });
            if (payload.type === 'token_count') {
                assert.equal(event.kind, 'usage.observed');
                assert.equal(event.usage?.tokens?.total, 0);
            }
            else
                assert.equal(event.kind, 'quota.exceeded');
            assert.doesNotMatch(JSON.stringify(event), /USAGE_TIME_PRIVATE_CANARY/);
            assert.deepEqual(input, before);
        } for (const timestamp of ['', 'invalid'])
    for (const payload of metadata)
        assert.equal(normalize(record(timestamp, payload), context), undefined); });
test('U024 guard leaves native tool records and their existing missing-time fallback unchanged', () => { for (const timestamp of [at, undefined, 'invalid']) {
    const input = record(timestamp, { type: 'item_started', turn_id: 'turn', item: { type: 'McpToolCall', id: 'call', tool: 'read_file', server: 'fixture', arguments: { file_path: 'SAFE.ts', private: 'USAGE_TIME_PRIVATE_CANARY' } } }), before = structuredClone(input), event = normalize(input, context)!;
    assert.equal(event.kind, 'tool.started');
    assert.equal(event.toolId, 'call');
    assert.equal(event.occurredAt, timestamp === at ? at : event.observedAt);
    assert.doesNotMatch(JSON.stringify(event), /USAGE_TIME_PRIVATE_CANARY/);
    assert.deepEqual(input, before);
} });
test('U009/U024 malformed metadata preserves prior usage quota and activity across collector restart', async (t) => { const root = await mkdtemp(path.join(os.tmpdir(), 'office-usage-time-collector-')), home = path.join(root, 'codex'), claude = path.join(root, 'claude'), checkout = path.join(root, 'p'), db = path.join(root, 'fixture.sqlite'), now = Date.now(), time = (n: number) => new Date(now - 3600000 + n * 1000).toISOString(); let store: Store | undefined, collector: Collector | undefined; const trace: any[] = []; t.diagnostic(JSON.stringify({ root, synthetic: true, preserved: true, externalCalls: false })); try {
    await mkdir(path.join(home, 'sessions'), { recursive: true });
    await mkdir(checkout);
    const file = path.join(home, 'sessions', 'rollout-s.jsonl'), rows = [{ type: 'session_meta', payload: { id: 's', cwd: checkout, timestamp: time(0) } }, record(time(1), { type: 'task_started', turn_id: 'turn' }), record(time(2), usage()), record(time(3), quota())], encode = (r: unknown) => JSON.stringify(r) + '\n', initial = rows.map(encode).join('');
    await writeFile(file, initial, { flag: 'wx' });
    await writeFile(path.join(root, 'source-original.jsonl'), initial, { flag: 'wx' });
    const config: OfficeConfig = { workspaceRoot: root, projects: [{ id: 'p', name: 'fixture', root: checkout, floor: 1, enabled: true, color: '#123456' }], observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 86400000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } }, boot = () => { collector = new Collector(config, store!, () => { }, home, claude); collector.workCatalog = async () => ({ sessions: [], state: { status: 'watching', sessions: 0 } }); };
    store = new Store(db);
    store.saveBoard({ revision: 7, tasks: [], collaborations: [] });
    boot();
    await collector!.poll();
    const before = wire({ sessions: store.sessions(), board: store.board(), directory: store.directory(), events: store.after(0) }), seq = store.seq, ledger = new AttentionLedger();
    assert.equal(before.sessions[0].usage?.tokens?.total, 120);
    assert.equal(before.sessions[0].quotaError?.occurredAt, time(3));
    assert.deepEqual(ledger.snapshot(collector!.snapshot(), false, now), []);
    const values: unknown[] = [[time(9999)], [[time(9999)]], 0, 2026, null, true, {}, undefined], bad = values.flatMap(timestamp => [record(timestamp, usage(999)), record(timestamp, quota())]).map(encode).join('');
    await appendFile(file, bad);
    await collector!.poll();
    assert.equal(store.seq, seq);
    assert.deepEqual(wire({ sessions: store.sessions(), board: store.board(), directory: store.directory(), events: store.after(0) }), before);
    assert.equal(collector!.observer.parseErrors, 0);
    assert.deepEqual(ledger.snapshot(collector!.snapshot(), false, now), []);
    trace.push({ stage: 'malformed-ignored', state: before });
    const good = [record(time(30), usage(150)), record(time(31), quota())].map(encode).join('');
    await appendFile(file, good);
    await collector!.poll();
    assert.equal(store.seq, seq);
    const changed = wire(store.sessions());
    assert.equal(changed[0].usage?.tokens?.total, 150);
    assert.equal(changed[0].usage?.occurredAt, time(30));
    assert.equal(changed[0].quotaError?.occurredAt, time(31));
    assert.deepEqual({ ...changed[0], usage: undefined, quotaError: undefined }, { ...before.sessions[0], usage: undefined, quotaError: undefined });
    assert.deepEqual(wire({ board: store.board(), directory: store.directory(), events: store.after(0) }), { board: before.board, directory: before.directory, events: before.events });
    const params = new URLSearchParams({ projectId: 'p', sessionId: 's', from: time(0), to: new Date(now + 1000).toISOString() }), history = new HistoryReader(store, config, () => now + 1000).read(params), handoff = makeHandoff(history, history.records, history.records.map(e => e.seq + ':' + e.key), emptyHandoffNotes(), new Date(now).toISOString());
    assert.equal(history.records.length, 1);
    assert.doesNotMatch(JSON.stringify({ history, handoff, boundary: snapshotObservationBoundary(collector!.snapshot()) }), /USAGE_TIME_PRIVATE_CANARY/);
    assert.deepEqual(ledger.snapshot(collector!.snapshot(), false, now), []);
    await collector!.poll();
    assert.deepEqual(wire(store.sessions()), changed);
    await collector!.stop();
    store.close();
    store = new Store(db);
    boot();
    await collector!.poll();
    assert.equal(store.seq, seq);
    assert.deepEqual(wire(store.sessions()), changed);
    assert.deepEqual(new HistoryReader(store, config, () => now + 1000).read(params), history);
    assert.deepEqual(ledger.snapshot(collector!.snapshot(), false, now), []);
    assert.equal(await readFile(file, 'utf8'), initial + bad + good);
    assert.equal(await readFile(path.join(root, 'source-original.jsonl'), 'utf8'), initial);
    await writeFile(path.join(root, 'source-final.jsonl'), initial + bad + good, { flag: 'wx' });
    trace.push({ stage: 'valid-and-restarted', sessions: changed, history, handoff, seq });
}
finally {
    try {
        await collector?.stop();
    }
    finally {
        store?.close();
        await writeFile(path.join(root, 'trace.json'), JSON.stringify(trace, null, 2), { flag: 'wx' });
    }
} });
