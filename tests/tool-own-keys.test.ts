import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, appendFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { reduce } from '../server/normalize.ts';
import { Store } from '../server/store.ts';
import { Collector } from '../server/collector.ts';
import { HistoryReader } from '../server/history.ts';
import { makeHandoff, emptyHandoffNotes } from '../shared/history.ts';
import { snapshotObservationBoundary } from '../shared/observation-boundary.mjs';
import type { Session, Observation, OfficeConfig } from '../shared/contracts.ts';
const at = '2026-11-02T00:00:00.000Z', ids = ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf', 'isPrototypeOf', 'toLocaleString', 'propertyIsEnumerable'];
const session: Session = { id: 's', provider: 'codex', projectId: 'p', checkout: 'F:/synthetic', version: 'fixture', phase: 'active', activity: 'neutral', summary: '', lastEventAt: at, lastObservedAt: at, activeTools: {}, turnId: 'turn', turnStartedAt: at };
const event = (kind: 'tool.started' | 'tool.completed', toolId: string): Observation => ({ key: 'event-' + kind + '-' + toolId, sessionId: 's', projectId: 'p', occurredAt: '2026-11-02T00:00:01.000Z', observedAt: '2026-11-02T00:00:01.000Z', kind, toolId, tool: 'read_file', activity: 'reading', summary: 'synthetic request/result', outcome: 'unknown', evidence: { source: 'rollout', file: 'synthetic.jsonl', lineOffset: 0, historical: true } });
const workProjection=(s:Session)=>{const {observation,...work}=s;return JSON.parse(JSON.stringify(work));};
test('U020 literal inherited-name IDs are own enumerable pending entries without prototype mutation', () => { const before = Object.getOwnPropertyDescriptor(Object.prototype, '__proto__'); let current = session; for (const id of ids)
    current = reduce(current, event('tool.started', id)); assert.deepEqual(Object.keys(current.activeTools), ids); for (const id of ids) {
    assert.equal(Object.hasOwn(current.activeTools, id), true);
    assert.equal(current.activeTools[id], 'reading');
    assert.equal(Object.getOwnPropertyDescriptor(current.activeTools, id)?.enumerable, true);
} assert.equal(Object.getPrototypeOf(current.activeTools), Object.prototype); assert.deepEqual(Object.getOwnPropertyDescriptor(Object.prototype, '__proto__'), before); const restored = JSON.parse(JSON.stringify(current)); assert.deepEqual(Object.keys(restored.activeTools), ids); assert.ok(ids.every(id => Object.hasOwn(restored.activeTools, id))); assert.deepEqual(session.activeTools, {}); });
test('U020 unmatched inherited-name completions cannot become non-string activity values', () => { for (const id of ids) {
    const input = structuredClone(session), before = JSON.stringify(input), next = reduce(input, event('tool.completed', id));
    assert.equal(next.activity, 'reading');
    assert.equal(typeof next.activity, 'string');
    assert.equal(JSON.parse(JSON.stringify(next)).activity, 'reading');
    assert.deepEqual(next.activeTools, {});
    assert.equal(next.phase, 'active');
    assert.equal(next.turnId, 'turn');
    assert.equal(JSON.stringify(input), before);
} });
test('U020 matched literal keys resolve exactly themselves while preserving other tools', () => { let current = reduce(session, event('tool.started', 'ordinary')); for (const id of ids)
    current = reduce(current, event('tool.started', id)); for (const id of ids) {
    const next = reduce(current, event('tool.completed', id));
    assert.equal(Object.hasOwn(next.activeTools, id), false);
    assert.equal(next.activeTools.ordinary, 'reading');
    assert.equal(typeof next.activity, 'string');
    assert.equal(next.phase, 'active');
    current = next;
} assert.deepEqual(Object.keys(current.activeTools), ['ordinary']); });
test('U020 copied pending maps do not adopt inherited custom entries', () => { const activeTools = Object.create({ phantom: 'editing' }); Object.defineProperty(activeTools, 'ordinary', { value: 'reading', enumerable: true }); const input = { ...session, activeTools }; const next = reduce(input, event('tool.completed', 'phantom')); assert.deepEqual(Object.keys(next.activeTools), ['ordinary']); assert.equal(next.activity, 'reading'); assert.equal(Object.hasOwn(next.activeTools, 'phantom'), false); assert.equal(Object.getPrototypeOf(input.activeTools).phantom, 'editing'); });
test('U020 actual collector ignores unmatched inherited names and preserves matching IDs through History handoff and restart', async (t) => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'office-tool-own-keys-')), home = path.join(root, 'codex'), checkout = path.join(root, 'project'), file = path.join(home, 'sessions', 'rollout-keys.jsonl'), chosen = ids.slice(0, 3);
    let collector: Collector | undefined, store: Store | undefined;
    const trace: any[] = [];
    t.diagnostic(JSON.stringify({ root, syntheticProviderRows: true, externalProviderCalls: false, preserved: true }));
    try {
        await mkdir(path.dirname(file), { recursive: true });
        await mkdir(checkout);
        const config: OfficeConfig = { workspaceRoot: root, projects: [{ id: 'p', name: 'fixture', root: checkout, floor: 1, enabled: true, color: '#123456' }], observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 15000, maxSessionsPerProject: 12, maxInitialBytes: 1024 * 1024 } };
        const time = (s: number) => new Date(Date.UTC(2026, 10, 2, 0, 0, s)).toISOString(), row = (s: number, payload: unknown, type = 'response_item') => JSON.stringify({ type, timestamp: time(s), payload }) + '\n';
        await writeFile(file, JSON.stringify({ type: 'session_meta', payload: { id: 'own-key-fixture', cwd: checkout, timestamp: at } }) + '\n' + row(1, { type: 'task_started', turn_id: 'turn' }, 'event_msg'));
        const db = path.join(root, 'fixture.sqlite');
        store = new Store(db);
        collector = new Collector(config, store, () => { }, home, path.join(root, 'claude'));
        await collector.poll();
        const initial = collector.snapshot().sessions.find(s => s.id === 'own-key-fixture')!, seq = store.seq;
        assert.ok(initial);
        assert.deepEqual(initial.activeTools, {});
        await appendFile(file, chosen.map((id, i) => row(i + 2, { type: 'function_call_output', call_id: id, output: 'PRIVATE_RESULT_CANARY' })).join(''));
        await collector.poll();
        assert.equal(store.seq, seq);
        assert.deepEqual(collector.snapshot().sessions.find(s => s.id === initial.id), initial);
        trace.push({ unmatchedIgnored: true, seq, initial });
        await appendFile(file, chosen.map((id, i) => row(i + 5, { type: 'function_call', name: 'read_file', call_id: id, arguments: '{}' })).join(''));
        await collector.poll();
        const pending = collector.snapshot().sessions.find(s => s.id === initial.id)!;
        assert.deepEqual(Object.keys(pending.activeTools), chosen);
        assert.ok(chosen.every(id => Object.hasOwn(pending.activeTools, id) && pending.activeTools[id] === 'reading'));
        const wire = JSON.parse(JSON.stringify(snapshotObservationBoundary(collector.snapshot())));
        assert.deepEqual(Object.keys(wire.sessions.find((s: any) => s.id === initial.id).activeTools), chosen);
        trace.push({ pending, wire });
        const pendingSeq = store.seq;
        await collector.stop();
        store.close();
        store = new Store(db);
        collector = new Collector(config, store, () => { }, home, path.join(root, 'claude'));
        await collector.poll();
        assert.equal(store.seq,pendingSeq+chosen.length);
        const backfilled=store.after(pendingSeq);
        assert.equal(backfilled.length,chosen.length);
        assert.ok(backfilled.every(e=>e.kind==='tool.completed'&&chosen.includes(e.toolId!)&&e.evidence.historical&&e.outcome==='unknown'&&e.occurredAt<time(5)));
        trace.push({backfilledUnknownPastResults:backfilled});
        const pendingRestored=collector.snapshot().sessions.find(s=>s.id===initial.id)!;
        assert.deepEqual(workProjection(pendingRestored),workProjection(pending));
        const beforeMeta=pending.observation?.find(x=>x.signal==='tool'),afterMeta=pendingRestored.observation?.find(x=>x.signal==='tool');
        assert.ok(beforeMeta&&afterMeta);
        assert.equal(afterMeta.lastLiveObservedAt,beforeMeta.lastLiveObservedAt);
        assert.equal(afterMeta.lastOccurredAt,beforeMeta.lastOccurredAt);
        assert.ok(Date.parse(afterMeta.lastObservedAt!)>=Date.parse(beforeMeta.lastObservedAt!));
        trace.push({ pendingRestart: collector.snapshot().sessions });
        await appendFile(file, chosen.map((id, i) => row(i + 8, { type: 'function_call_output', call_id: id, output: 'PRIVATE_RESULT_CANARY' })).join(''));
        await collector.poll();
        const final = collector.snapshot().sessions.find(s => s.id === initial.id)!;
        assert.deepEqual(final.activeTools, {});
        assert.equal(final.phase, 'active');
        assert.equal(final.lastOutcome, 'unknown');
        assert.equal(typeof final.activity, 'string');
        const completedSeq = store.seq;
        await appendFile(file, chosen.map((id, i) => row(i + 11, { type: 'function_call_output', call_id: id, output: 'PRIVATE_RESULT_CANARY' })).join(''));
        await collector.poll();
        assert.equal(store.seq, completedSeq);
        assert.deepEqual(collector.snapshot().sessions.find(s => s.id === initial.id), final);
        const page = new HistoryReader(store, config, () => Date.parse(time(20))).read(new URLSearchParams({ projectId: 'p', sessionId: initial.id, from: '2026-11-01T00:00:00.000Z', to: time(20) }));
        for (const id of chosen) {
            const matches = page.records.filter(e => e.toolId === id);
            assert.equal(matches.filter(e => e.kind === 'tool.started').length, 1);
            assert.equal(matches.filter(e=>e.kind==='tool.completed').length,2);
            assert.equal(matches.filter(e=>e.kind==='tool.completed'&&e.occurredAt<time(5)&&e.source.historical).length,1);
            assert.equal(matches.filter(e=>e.kind==='tool.completed'&&e.occurredAt>=time(8)&&!e.source.historical).length,1);
        }
        const finalWire=JSON.parse(JSON.stringify(snapshotObservationBoundary(collector.snapshot())));
        assert.equal(typeof finalWire.sessions.find((s:any)=>s.id===initial.id).activity,'string');
        const bundle = makeHandoff(page, page.records, page.records.map(e => e.seq + ':' + e.key), emptyHandoffNotes(), time(20));
        assert.doesNotMatch(JSON.stringify({ page, bundle, wire, finalWire }), /PRIVATE_RESULT_CANARY/);
        trace.push({ final, page, bundle });
        const finalSeq = store.seq;
        await collector.stop();
        store.close();
        store = new Store(db);
        collector = new Collector(config, store, () => { }, home, path.join(root, 'claude'));
        await collector.poll();
        assert.equal(store.seq, finalSeq);
        assert.deepEqual(workProjection(collector.snapshot().sessions.find(s=>s.id===initial.id)!),workProjection(final));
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
