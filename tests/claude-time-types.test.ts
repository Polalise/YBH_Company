import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, appendFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { ClaudeSource, normalizeClaude } from '../server/claude.ts';
import { Collector } from '../server/collector.ts';
import { Store } from '../server/store.ts';
import { HistoryReader } from '../server/history.ts';
import { makeHandoff, emptyHandoffNotes } from '../shared/history.ts';
import { snapshotObservationBoundary } from '../shared/observation-boundary.mjs';
import { AttentionLedger } from '../src/attention-state.ts';
import type { Session, OfficeConfig } from '../shared/contracts.ts';
const at = '2026-11-02T00:00:00.000Z', session: Session = { id: 'claude:s', provider: 'claude', projectId: 'p', checkout: 'F:/synthetic', version: 'fixture', phase: 'active', activity: 'editing', summary: '', lastEventAt: at, lastObservedAt: at, activeTools: { call: 'editing' } };
const context = { session, key: 'fixture', file: 'synthetic.jsonl', offset: 0, historical: false };
const shapes = [{ type: 'user', message: { content: 'PRIVATE_TIME_CANARY' } }, { type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Read', id: 'call', input: { file_path: 'F:/PRIVATE_TIME_PATH_CANARY/fixture.ts', privateText: 'PRIVATE_TIME_CANARY' } }], stop_reason: 'tool_use' } }, { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'call', is_error: true, content: 'PRIVATE_TIME_CANARY' }] } }, { type: 'assistant', message: { content: [{ type: 'text', text: 'PRIVATE_TIME_CANARY' }], stop_reason: 'end_turn' } }];
test('U020 Claude non-string timestamp never invents request, tool result or turn return', () => { for (const timestamp of [[at], [[at]], [], 0, 1, 2026, null, true, false, {}, undefined, NaN, Infinity])
    for (const shape of shapes) {
        const record = { ...structuredClone(shape), timestamp }, before = structuredClone(record);
        assert.deepEqual(normalizeClaude(record, context), []);
        assert.deepEqual(record, before);
    } let coerced = 0; const hostile = { toString() { coerced++; return at; } }; assert.deepEqual(normalizeClaude({ ...shapes[3], timestamp: hostile }, context), []); assert.equal(coerced, 0); });
test('U020 valid Claude string dates retain existing parsing and historical provenance', () => { for (const timestamp of [at, '2026-11-02T09:00:00+09:00', 'Mon, 02 Nov 2026 00:00:00 GMT'])
    for (const historical of [false, true]) {
        const record = { ...structuredClone(shapes[2]), timestamp }, before = structuredClone(record), events = normalizeClaude(record, { ...context, historical });
        assert.equal(events.length, 1);
        assert.equal(events[0].kind, 'tool.completed');
        assert.equal(events[0].outcome, 'failed');
        assert.equal(events[0].toolId, 'call');
        assert.equal(events[0].occurredAt, at);
        assert.equal(events[0].evidence.historical, historical);
        assert.doesNotMatch(JSON.stringify(events), /PRIVATE_TIME_CANARY/);
        assert.deepEqual(record, before);
    } for (const timestamp of ['', 'not a date'])
    assert.deepEqual(normalizeClaude({ ...shapes[3], timestamp }, context), []); });
test('U020 Claude routing ignores coerced timestamps but still follows later explicit string metadata', async (t) => { const root = await mkdtemp(path.join(os.tmpdir(), 'office-claude-time-routing-')), dir = path.join(root, 'projects', 'fixture'); await mkdir(dir, { recursive: true }); const file = path.join(dir, 's.jsonl'), bad = path.join(dir, 'bad.jsonl'); const line = (timestamp: unknown, cwd: string) => JSON.stringify({ sessionId: 's', cwd, timestamp, version: 'fixture', type: 'user', message: { content: 'PRIVATE_TIME_METADATA_CANARY' } }) + '\n'; const initial = line(at, '/synthetic/p') + line(['2026-11-02T00:00:10Z'], '/synthetic/q'); await writeFile(file, initial, { flag: 'wx' }); await writeFile(bad, line([at], '/synthetic/q'), { flag: 'wx' }); t.diagnostic(JSON.stringify({ root, synthetic: true, preserved: true })); const source = new ClaudeSource(root, 100000), first = await source.discover(); assert.equal(first.length, 1); assert.equal(first[0].meta.cwd, '/synthetic/p'); assert.equal(first[0].meta.timestamp, at); assert.doesNotMatch(JSON.stringify(first), /PRIVATE_TIME_METADATA_CANARY/); assert.deepEqual(await source.discover(), first); assert.equal(await readFile(file, 'utf8'), initial); await appendFile(file, line('2026-11-02T00:00:20Z', '/synthetic/q')); const next = await source.discover(); assert.equal(next.length, 1); assert.equal(next[0].meta.cwd, '/synthetic/q'); assert.equal(next[0].meta.timestamp, at); });
test('U009/U020 actual Claude collector excludes malformed-time effects through History handoff attention and restart', async (t) => { const root = await mkdtemp(path.join(os.tmpdir(), 'office-claude-time-flow-')), claude = path.join(root, 'claude'), codex = path.join(root, 'codex'), inbox = path.join(root, 'inbox'), p = path.join(root, 'p'), q = path.join(root, 'q'), folder = path.join(claude, 'projects', 'fixture'), file = path.join(folder, 's.jsonl'), db = path.join(root, 'state.sqlite'); for (const dir of [p, q, folder, codex, inbox])
    await mkdir(dir, { recursive: true }); const now = Date.now() - 60000, time = (n: number) => new Date(now + n * 1000).toISOString(), row = (n: number, shape: unknown, broken = false) => JSON.stringify({ sessionId: 's', cwd: broken ? q : p, version: 'fixture', timestamp: broken ? [time(n)] : time(n), ...shape as object }) + '\n'; let store: Store | undefined, collector: Collector | undefined; const trace: unknown[] = []; const config: OfficeConfig = { workspaceRoot: root, projects: [p, q].map((root, i) => ({ id: i ? 'q' : 'p', name: i ? 'Q' : 'P', root, floor: i + 1, enabled: true, color: '#123456' })), observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 0, maxSessionsPerProject: 12, maxInitialBytes: 200000 } }; const boot = () => { collector = new Collector(config, store!, () => { }, codex, claude, inbox); collector.workCatalog = async () => ({ sessions: [], state: { status: 'watching', sessions: 0 } }); return collector; }; t.diagnostic(JSON.stringify({ root, syntheticProviderRows: true, externalProviderCalls: false, preserved: true })); try {
    await writeFile(file, row(0, shapes[0]) + row(1, shapes[1]), { flag: 'wx' });
    store = new Store(db);
    boot();
    await collector!.poll();
    const before = structuredClone(collector!.snapshot().sessions.find(s => s.id === 'claude:s')!);
    assert.equal(before.projectId, 'p');
    assert.equal(before.phase, 'active');
    assert.equal(before.activeTools.call, 'reading');
    const board = JSON.stringify(store.board()), initialEvents = structuredClone(store.after(0)), ledger = new AttentionLedger();
    ledger.snapshot(collector!.snapshot(), false);
    const broken = shapes.map((shape, i) => row(i + 2, shape, true)).join('');
    await appendFile(file, broken);
    const original = await readFile(file, 'utf8');
    await collector!.poll();
    const rejected = collector!.snapshot();
    assert.deepEqual(rejected.sessions.find(s => s.id === 'claude:s'), before);
    assert.deepEqual(store.after(0), initialEvents);
    assert.equal(ledger.snapshot(rejected, true).length, 0);
    assert.equal(ledger.saved.incidents.length, 0);
    assert.equal(JSON.stringify(store.board()), board);
    trace.push({ case: 'invalid-time-no-state-change', snapshot: snapshotObservationBoundary(rejected), events: initialEvents });
    await appendFile(file, row(10, { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'call', is_error: false, content: 'PRIVATE_TIME_CANARY' }] } }) + row(11, shapes[3]) + row(12, shapes[0]) + row(13, shapes[1]) + row(14, shapes[2]));
    await collector!.poll();
    const snapshot = collector!.snapshot(), s = snapshot.sessions.find(s => s.id === 'claude:s')!, events = store.after(0);
    assert.equal(s.projectId, 'p');
    assert.equal(s.phase, 'active');
    assert.equal(s.lastOutcome, 'failed');
    assert.deepEqual(s.activeTools, {});
    assert.equal(events.length, 7);
    assert.equal(events.filter(e => e.kind === 'tool.completed').length, 2);
    assert.deepEqual(events.filter(e => e.kind === 'tool.completed').map(e => e.outcome), ['succeeded', 'failed']);
    assert.deepEqual(events.slice(0, 2), initialEvents);
    assert.ok(events.slice(0, 2).every(e => e.evidence.historical));
    assert.ok(events.slice(2).every(e => !e.evidence.historical));
    const alerts = ledger.snapshot(snapshot, true);
    assert.equal(alerts.filter(i => i.kind === 'failure').length, 1);
    assert.equal(ledger.saved.incidents.filter(i => i.kind === 'failure').length, 1);
    assert.deepEqual(ledger.snapshot(snapshot, true), []);
    const reader = new HistoryReader(store, config, () => now + 120000), params = { projectId: 'p', sessionId: s.id, from: time(-3600), to: time(120) }, page = reader.read(new URLSearchParams(params)), foreign = reader.read(new URLSearchParams({ ...params, projectId: 'q' })), failures = reader.read(new URLSearchParams({ ...params, failuresOnly: 'true' }));
    assert.equal(page.records.length, 7);
    assert.equal(foreign.records.length, 0);
    assert.equal(failures.records.length, 1);
    assert.equal(failures.records[0].outcome, 'failed');
    const bundle = makeHandoff(page, page.records, page.records.map(e => e.seq + ':' + e.key), emptyHandoffNotes(), time(120));
    assert.doesNotMatch(JSON.stringify({ snapshot: snapshotObservationBoundary(snapshot), page, bundle, alerts }), /PRIVATE_TIME_CANARY|PRIVATE_TIME_METADATA_CANARY|PRIVATE_TIME_PATH_CANARY/);
    assert.equal((await readFile(file, 'utf8')).slice(0, original.length), original);
    assert.equal(JSON.stringify(store.board()), board);
    trace.push({ case: 'valid-recovery', snapshot: snapshotObservationBoundary(snapshot), page, foreign, failures, bundle, alerts });
    const count = store.seq;
    await collector!.poll();
    assert.equal(store.seq, count);
    await collector!.stop();
    store.close();
    store = new Store(db);
    boot();
    await collector!.poll();
    assert.equal(store.seq, count);
    assert.deepEqual(collector!.snapshot().sessions.find(n => n.id === s.id), JSON.parse(JSON.stringify(s)));
    assert.deepEqual(store.after(0), JSON.parse(JSON.stringify(events)));
    const restartLedger = new AttentionLedger(ledger.saved);
    assert.deepEqual(restartLedger.snapshot(collector!.snapshot(), false), []);
    assert.equal(JSON.stringify(store.board()), board);
    assert.equal(store.db.prepare('PRAGMA integrity_check').get()?.integrity_check, 'ok');
    trace.push({ case: 'restart', seq: store.seq, boardUnchanged: true, eventsUnchanged: true, replaySilent: true });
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
