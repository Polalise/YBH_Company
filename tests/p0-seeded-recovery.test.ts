import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, appendFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { Store } from '../server/store.ts';
import { JsonlTailer, RecordHandlerError } from '../server/tailer.ts';
import { reduce } from '../server/normalize.ts';
import { HistoryReader } from '../server/history.ts';
import { emptyHandoffNotes, makeHandoff, handoffText } from '../shared/history.ts';
import { snapshotObservationBoundary } from '../shared/observation-boundary.mjs';
import { AttentionLedger, parseAttention } from '../src/attention-state.ts';
import type { Observation, Session, OfficeBoard, OfficeConfig, Snapshot } from '../shared/contracts.ts';
// Test-only common-ingress records, not provider schema/registration acceptance.
const NOW = Date.parse('2026-11-02T06:00:00.000Z'), iso = (n: number) => new Date(n).toISOString();
const seeds = [1, 2, 3, 7, 11, 42, 97, 255, 1024, 65535, 0x12345678, 0x31415926, 0x7fffffff, 0x80000000, 0xfffffffe, 0xffffffff];
type Mode = 'before-commit' | 'after-commit-before-ack';
type Planned = Omit<Observation, 'observedAt' | 'evidence'>;
type Entry = {
    event?: Planned;
    offset: number;
    end: number;
    bytes: Buffer;
};
const initial = (n: number): Session => ({ id: 'seed-s' + n, projectId: 'p', provider: 'claude', checkout: 'F:/synthetic-only', version: 'fixture', phase: 'unknown', activity: 'neutral', summary: '합성 기록', lastEventAt: iso(NOW - 7200000), lastObservedAt: iso(NOW - 7200000), activeTools: {}, historyLimited: true });
const board: OfficeBoard = { revision: 7, collaborations: [], tasks: [{ id: 'manual', projectId: 'p', title: '수동 기록 유지', stage: 'implementation', state: 'active', dependsOn: [], acceptanceCriteria: [], completionNote: '', studioSeat: 'document', updatedAt: iso(NOW - 7200000), source: 'manual', revision: 1 }] };
function rng(seed: number) { let x = seed >>> 0; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; }
function plan(seed: number) {
    const random = rng(seed), queues: Planned[][] = [[], [], []];
    for (let n = 0; n < 2; n++) {
        const s = initial(n), turnA = 'turn-' + n + '-a', turnB = 'turn-' + n + '-b';
        const kinds: Observation['kind'][] = ['turn.started', 'tool.started', 'tool.completed', 'turn.returned', 'turn.started', 'tool.started', 'tool.completed', 'tool.completed', 'turn.returned'];
        kinds.forEach((kind, i) => queues[n].push({ key: 'seed-' + seed + '-' + n + '-' + i, sessionId: s.id, projectId: 'p', kind, activity: kind === 'tool.started' ? 'executing' : 'neutral', turnId: i < 4 || i === 6 ? turnA : turnB, toolId: kind.startsWith('tool.') ? 'call-' + n + '-' + (i < 4 || i === 6 ? 'a' : 'b') : undefined, tool: kind.startsWith('tool.') ? 'Bash' : undefined, outcome: kind === 'tool.completed' ? (i === 2 || i === 6 ? 'failed' : 'succeeded') : undefined, occurredAt: iso(NOW - 3600000 + i * 1000), summary: '합성 관측' }));
        for (let k = 0; k < 2; k++)
            queues[2].push({ key: 'hook:' + seed.toString(16).padStart(8, '0') + '-0000-4000-8000-' + String(n * 2 + k + 1).padStart(12, '0'), sessionId: s.id, projectId: 'p', kind: k ? 'session.ended' : 'permission.requested', toolId: k ? undefined : 'permission-' + n, activity: 'neutral', occurredAt: iso(NOW - 3600000 + (10 + n * 2 + k) * 1000), summary: '합성 Hook' });
    }
    const physical: (Planned | undefined)[] = [], seen: Planned[] = [];
    while (queues.some(q => q.length)) {
        const available = queues.filter(q => q.length), q = available[Math.floor(random() * available.length)], e = q.shift()!;
        physical.push(e);
        seen.push(e);
        if (random() < .5)
            physical.push(seen[Math.floor(random() * seen.length)]);
    }
    physical.splice(5 + Math.floor(random() * 10), 0, undefined);
    let offset = 0;
    const entries: Entry[] = physical.map(event => { const bytes = Buffer.from(event ? JSON.stringify({ event, body: 'U009_PRIVATE_CANARY 한글🐱' }) + '\n' : '{U009_PRIVATE_CANARY malformed}\n'), e = { event, offset, end: offset + bytes.length, bytes }; offset = e.end; return e; });
    const keys = new Set<string>(), firstIndexes: number[] = [];
    entries.forEach((e, i) => { if (e.event && !keys.has(e.event.key)) {
        keys.add(e.event.key);
        firstIndexes.push(i);
    } });
    const faultIndex = firstIndexes[3 + Math.floor(random() * (firstIndexes.length - 3))], restartIndexes = [firstIndexes[2 + Math.floor(random() * 3)], firstIndexes[12 + Math.floor(random() * 4)]];
    return { entries, faultIndex, restartIndexes };
}
const canonical = (row: Observation & {
    seq: number;
}) => ({ seq: row.seq, key: row.key, sessionId: row.sessionId, kind: row.kind, turnId: row.turnId, observedAt: row.observedAt, historical: row.evidence.historical, source: row.evidence.source, file: row.evidence.file, offset: row.evidence.lineOffset });
test('seed plans are deterministic, bounded, interleaved and preserve each session causal skeleton', () => {
    for (const seed of seeds) {
        const p = plan(seed), same = plan(seed);
        assert.deepEqual(p, same);
        assert(p.entries.length <= 45);
        assert(p.entries[p.faultIndex].event);
        for (const n of [0, 1]) {
            const unique = new Set<string>(), steps = p.entries.filter(e => e.event?.sessionId === 'seed-s' + n && e.event.key.startsWith('seed-')).flatMap(e => { if (unique.has(e.event!.key))
                return []; unique.add(e.event!.key); return [Number(e.event!.key.split('-').at(-1))]; });
            assert.deepEqual(steps, [0, 1, 2, 3, 4, 5, 6, 7, 8]);
        }
    }
    assert.notDeepEqual(plan(1), plan(2));
});
test('turn transitions are not assumed commutative: a later turn start and return have different authority', () => {
    const s = initial(0), e = (kind: Observation['kind']): Observation => ({ key: kind, sessionId: s.id, projectId: 'p', kind, turnId: 'a', activity: 'neutral', summary: '合成', occurredAt: iso(NOW - 3600000), observedAt: iso(NOW), evidence: { source: 'claude', file: 'fixture.jsonl', lineOffset: 0, historical: false } });
    assert.equal(reduce(reduce(s, e('turn.started')), e('turn.returned')).phase, 'returned');
    assert.equal(reduce(reduce(s, e('turn.returned')), e('turn.started')).phase, 'active');
});
for (const seed of seeds)
    for (const mode of ['before-commit', 'after-commit-before-ack'] as const)
        test('selected U009 seeded common-ingress recovery ' + seed + ' ' + mode, async (t) => {
            const root = await mkdtemp(path.join(tmpdir(), 'office-u009-seed-' + seed + '-')), file = path.join(root, 'stream.jsonl'), db = path.join(root, 'state.sqlite'), p = plan(seed);
            // Successful and failed fixtures are preserved; no automatic deletion or process termination.
            t.diagnostic(JSON.stringify({ seed, mode, root, synthetic: true, preserved: true }));
            await writeFile(path.join(root, 'plan.json'), JSON.stringify({ seed, mode, faultIndex: p.faultIndex, restartIndexes: p.restartIndexes, entries: p.entries.map(e => ({ event: e.event, offset: e.offset, end: e.end })) }, null, 2), { flag: 'wx' });
            await writeFile(file, '', { flag: 'wx' });
            let store: Store | undefined = new Store(db);
            store.saveBoard(board);
            for (const n of [0, 1])
                store.save(initial(n));
            const config: OfficeConfig = { workspaceRoot: root, projects: [{ id: 'p', name: 'Fixture', root, floor: 1, enabled: true, color: '#123456' }], observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 0, maxSessionsPerProject: 4, maxInitialBytes: 200000 } };
            const expected = new Map<string, ReturnType<typeof canonical>>(), byOffset = new Map(p.entries.map((e, i) => [e.offset, i]));
            let bytes = 0, oracleCursor = 0, historicalUntil = 0, oracleFailed = false, injected = false, actualErrors = 0, expectedErrors = 0, pollNumber = 0, pollAt = iso(NOW), tailer: JsonlTailer;
            let ledger = new AttentionLedger(), restartCount = 0;
            const operations: unknown[] = [];
            const snapshot = (): Snapshot => ({ workspaceRoot: root, projects: config.projects.map(q => ({ ...q, exists: true, sessionCount: 2 })), sessions: store!.sessions(), events: store!.after(0), lastSeq: store!.seq, observer: { mode: 'rollout', status: 'watching', files: 1, parseErrors: actualErrors, unsupported: 0, codexHome: 'synthetic', scope: 'seeded-common-ingress' }, board: store!.board() });
            const createTailer = () => new JsonlTailer(file, 200000, (record, offset, _generation, historical) => {
                const item = record as {
                    event: Planned;
                    body: string;
                }, index = byOffset.get(offset);
                assert.notEqual(index, undefined);
                assert.deepEqual(item.event, JSON.parse(JSON.stringify(p.entries[index!].event)));
                assert.equal(item.body, 'U009_PRIVATE_CANARY 한글🐱');
                const hook = item.event.kind === 'permission.requested' || item.event.kind === 'session.ended', event: Observation = { ...item.event, detail: { label: 'U009_PRIVATE_CANARY', targets: [] }, observedAt: pollAt, evidence: { source: hook ? 'hook' : 'claude', file: hook ? 'hook.json' : 'stream.jsonl', lineOffset: hook ? 0 : offset, historical } };
                const session = store!.sessions().find(s => s.id === event.sessionId)!, next = reduce(session, event);
                if (hook || event.key.endsWith('-6'))
                    assert.deepEqual(next, session, 'metadata/late other-turn result must not change authority');
                if (index === p.faultIndex && !injected) {
                    injected = true;
                    if (mode === 'after-commit-before-ack')
                        store!.append(event, next);
                    throw Error('synthetic persistence response failure');
                }
                store!.append(event, next);
            }, () => { actualErrors++; });
            const modelCommit = (e: Entry) => { const v = e.event!; if (expected.has(v.key))
                return; const hook = v.kind === 'permission.requested' || v.kind === 'session.ended'; expected.set(v.key, { seq: expected.size + 1, key: v.key, sessionId: v.sessionId, kind: v.kind, turnId: v.turnId, observedAt: pollAt, historical: e.offset < historicalUntil, source: hook ? 'hook' : 'claude', file: hook ? 'hook.json' : 'stream.jsonl', offset: hook ? 0 : e.offset }); };
            const oraclePoll = () => { for (; oracleCursor < p.entries.length && p.entries[oracleCursor].end <= bytes; oracleCursor++) {
                const e = p.entries[oracleCursor];
                if (!e.event) {
                    expectedErrors++;
                    continue;
                }
                if (oracleCursor === p.faultIndex && !oracleFailed) {
                    oracleFailed = true;
                    if (mode === 'after-commit-before-ack')
                        modelCommit(e);
                    return true;
                }
                modelCommit(e);
            } return false; };
            const compare = () => { assert.deepEqual(store!.after(0).map(canonical), [...expected.values()]); assert.equal(store!.seq, expected.size); assert.equal(actualErrors, expectedErrors); assert.deepEqual(store!.board(), board); const before = JSON.stringify(snapshot()); assert.deepEqual(ledger.snapshot(snapshotObservationBoundary(snapshot()), false, NOW), []); assert.deepEqual(ledger.snapshot(snapshotObservationBoundary(snapshot()), true, NOW), []); assert.equal(JSON.stringify(snapshot()), before); assert(ledger.saved.incidents.every(i => i.past)); };
            const poll = async () => { pollAt = iso(NOW + (++pollNumber) * 100); const fails = oraclePoll(); operations.push({ pollNumber, bytes, historicalUntil, oracleCursor, fails, expectedCount: expected.size }); if (fails)
                await assert.rejects(tailer.poll(), RecordHandlerError);
            else
                await tailer.poll(); compare(); return fails; };
            const restart = async () => { store!.close(); store = new Store(db); tailer = createTailer(); historicalUntil = bytes; oracleCursor = 0; ledger = new AttentionLedger(parseAttention(JSON.stringify(ledger.saved))); restartCount++; if (await poll())
                await poll(); };
            try {
                tailer = createTailer();
                await poll();
                for (let index = 0; index < p.entries.length; index++) {
                    const e = p.entries[index], unicode = e.bytes.indexOf(Buffer.from('한')), split = unicode >= 0 ? unicode + 1 : Math.max(1, Math.floor(e.bytes.length / 2));
                    await appendFile(file, e.bytes.subarray(0, split));
                    bytes += split;
                    if (await poll())
                        await poll();
                    if (p.restartIndexes.includes(index))
                        await restart();
                    const middle = e.bytes.length - 1;
                    await appendFile(file, e.bytes.subarray(split, middle));
                    bytes += middle - split;
                    if (await poll())
                        await poll();
                    await appendFile(file, e.bytes.subarray(middle));
                    bytes++;
                    if (await poll())
                        await poll();
                }
                await restart();
                compare();
                assert(injected && oracleFailed);
                assert.equal(expected.size, 22);
                assert.equal(restartCount, 3);
                assert([...expected.values()].some(e => e.historical));
                assert([...expected.values()].some(e => !e.historical));
                assert.match(JSON.stringify(store!.after(0)), /U009_PRIVATE_CANARY/);
                const sessions = store!.sessions();
                for (const n of [0, 1]) {
                    const s = sessions.find(s => s.id === 'seed-s' + n)!;
                    assert.equal(s.phase, 'returned');
                    assert.equal(s.turnId, 'turn-' + n + '-b');
                    assert.equal(s.lastOutcome, 'succeeded');
                    assert.deepEqual(s.activeTools, {});
                    assert.equal(s.lastEventAt, iso(NOW - 3600000 + 8000));
                }
                const frozenBefore = JSON.stringify(snapshot()), reader = new HistoryReader(store!, config, () => NOW), page = reader.read(new URLSearchParams({ projectId: 'p', from: iso(NOW - 7200000), to: iso(NOW) }));
                const eventByKey = new Map(p.entries.flatMap(e => e.event ? [[e.event.key, e.event] as const] : []));
                const ordered = [...expected.values()].toSorted((a, b) => eventByKey.get(b.key)!.occurredAt.localeCompare(eventByKey.get(a.key)!.occurredAt) || b.seq - a.seq);
                assert.deepEqual(page.records.map(e => ({ key: e.key, seq: e.seq, kind: e.kind, observedAt: e.observedAt, historical: e.source.historical, source: e.source.kind })), ordered.map(e => ({ key: e.key, seq: e.seq, kind: e.kind, observedAt: e.observedAt, historical: e.historical, source: e.source })));
                assert.equal(page.records.length, 22);
                assert.equal(page.nextCursor, undefined);
                assert(page.records.every(e => e.partialSession));
                const bundle = makeHandoff(page, page.records, page.records.map(e => e.seq + ':' + e.key), emptyHandoffNotes(), iso(NOW));
                assert.equal(bundle.version, 2);
                assert.equal(bundle.selectedCount, 22);
                assert.deepEqual(new Set(bundle.evidence.map(e => e.key)), new Set(expected.keys()));
                assert.doesNotMatch(JSON.stringify(bundle), /U009_PRIVATE_CANARY|body/);
                assert.match(handoffText(bundle), /승인·실행 여부 미확인/);
                assert.match(handoffText(bundle), /업무 완료와 별도/);
                assert.equal(JSON.stringify(snapshot()), frozenBefore);
                // Fresh baselines and persisted acknowledgement survive replay without new alerts or resurrection.
                const fresh = new AttentionLedger();
                assert.deepEqual(fresh.snapshot(snapshot(), false, NOW), []);
                assert(fresh.saved.incidents.length > 0);
                const incident = fresh.saved.incidents[0];
                fresh.acknowledge(incident.id, true);
                const saved = structuredClone(fresh.saved), restored = new AttentionLedger(parseAttention(JSON.stringify(saved)));
                assert.deepEqual(restored.snapshot(snapshot(), true, NOW), []);
                assert.deepEqual(restored.saved, saved);
                assert.deepEqual(store!.board(), board);
                await writeFile(path.join(root, 'passed.json'), JSON.stringify({ seed, mode, uniqueEvents: expected.size, polls: pollNumber, restarts: restartCount, parseErrors: actualErrors, independentExpected: [...expected.values()], sha256: createHash('sha256').update(await readFile(file)).digest('hex'), operations }, null, 2), { flag: 'wx' });
            }
            catch (error) {
                await writeFile(path.join(root, 'failure.json'), JSON.stringify({ seed, mode, db, file, bytes, pollNumber, oracleCursor, historicalUntil, expected: [...expected.values()], operations, error: String(error) }, null, 2), { flag: 'wx' });
                throw error;
            }
            finally {
                store?.close();
            }
        });
