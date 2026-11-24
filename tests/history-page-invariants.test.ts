import '../scripts/history-test-storage.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { Store } from '../server/store.ts';
import { HistoryReader } from '../server/history.ts';
import { emptyHandoffNotes, makeHandoff, handoffText, type HistoryPage, type HistoryEvidence } from '../shared/history.ts';
import type { OfficeConfig, OfficeBoard, Session, Observation } from '../shared/contracts.ts';
const NOW = Date.parse('2026-11-02T06:00:00.000Z'), iso = (n: number) => new Date(n).toISOString(), CAP = 512 * 1024;
const hash = (s: string) => createHash('sha256').update(s).digest('hex');
const projectName = '프'.repeat(200), sessionId = '세'.repeat(998) + '-s';
const config: OfficeConfig = { workspaceRoot: 'F:/synthetic-only', projects: [{ id: 'p', name: projectName, root: 'F:/synthetic-only/p', enabled: true, floor: 1, color: '#123456' }, { id: 'q', name: 'Other fixture', root: 'F:/synthetic-only/q', enabled: true, floor: 2, color: '#123456' }], observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 0, maxSessionsPerProject: 4, maxInitialBytes: 200000 } };
const session = (id = sessionId, projectId = 'p'): Session => ({ id, projectId, provider: 'codex', checkout: 'F:/synthetic-only/' + projectId, version: 'fixture', title: '직'.repeat(200), phase: 'active', activity: 'editing', summary: '합성 상태', lastEventAt: iso(NOW - 7200000), lastObservedAt: iso(NOW - 7200000), activeTools: { unchanged: 'editing' }, historyLimited: true });
const board: OfficeBoard = { revision: 7, tasks: [], collaborations: [] };
type Layout = 'tied' | 'staggered' | 'reverse-insert';
const heavy = (n: number, layout: Layout): Observation => ({ key: '근'.repeat(996) + String(n).padStart(4, '0'), sessionId, projectId: 'p', kind: 'tool.completed', tool: 'Bash', toolId: '도'.repeat(996) + String(n).padStart(4, '0'), activity: 'editing', outcome: n % 2 ? 'succeeded' : 'failed', occurredAt: iso(NOW - 7200000 + (layout === 'staggered' ? (n * 17) % 80 * 1000 : 0)), observedAt: iso(NOW - 3600000), summary: 'HISTORY_PRIVATE_CANARY raw output', detail: { label: 'HISTORY_PRIVATE_CANARY raw label', targets: Array.from({ length: 3 }, (_, i) => ({ kind: 'web' as const, name: '참'.repeat(100), url: 'https://fixture.invalid/' + i + '/' + 'a'.repeat(1750) + '?token=HISTORY_PRIVATE_CANARY#private' })) }, evidence: { source: 'rollout', file: 'F:/HISTORY_PRIVATE_CANARY/' + '원'.repeat(200) + '.jsonl', lineOffset: n, historical: n % 2 === 0 } });
const params = (failuresOnly = false) => new URLSearchParams({ projectId: 'p', from: iso(NOW - 10800000), to: iso(NOW), failuresOnly: String(failuresOnly) });
const oracle = (rows: {
    event: Observation;
    seq: number;
}[], failuresOnly = false) => rows.filter(x => !failuresOnly || x.event.outcome === 'failed').toSorted((a, b) => b.event.occurredAt.localeCompare(a.event.occurredAt) || b.seq - a.seq);
const ids = (records: HistoryEvidence[]) => records.map(e => e.seq + ':' + e.key);
const stable = (store: Store) => ({ seq: store.seq, events: hash(JSON.stringify(store.after(0))), sessions: JSON.stringify(store.sessions()), board: store.board() });
function drain(reader: HistoryReader, first: HistoryPage) {
    const pages = [first], tokens = new Set<string>();
    while (pages.at(-1)!.nextCursor) {
        const token = pages.at(-1)!.nextCursor!;
        assert(!tokens.has(token), 'cursor loop');
        tokens.add(token);
        assert(pages.length < 10, 'fixture must fit existing ten-page client bound');
        pages.push(reader.read(new URLSearchParams({ cursor: token })));
    }
    return pages;
}
function bounded(page: HistoryPage) { assert(page.records.length <= 50); assert(page.coverage.scanned <= 5000); assert.equal(page.coverage.scanLimit, 5000); assert(Buffer.byteLength(JSON.stringify(page.records)) <= CAP); assert.doesNotMatch(JSON.stringify(page), /HISTORY_PRIVATE_CANARY|F:\/|token=|#private/); }
for (const layout of ['tied', 'staggered', 'reverse-insert'] as const)
    for (const failuresOnly of [false, true])
        test('selected U009/U023 byte-capped History continuity ' + layout + ' failuresOnly=' + failuresOnly, async (t) => {
            const root = await mkdtemp(path.join(tmpdir(), 'office-history-cap-')), db = path.join(root, 'fixture.sqlite');
            t.diagnostic(JSON.stringify({ root, layout, failuresOnly, synthetic: true, preserved: true }));
            let store: Store | undefined;
            const rows: {
                event: Observation;
                seq: number;
            }[] = [];
            try {
                store = new Store(db);
                store.save(session());
                store.save(session('noise', 'p'));
                store.saveBoard(board);
                const insert = store.db.prepare('INSERT INTO events(event_key,session_id,data) VALUES(?,?,?)');
                store.db.exec('BEGIN');
                try {
                    const order = Array.from({ length: 80 }, (_, i) => i + 1);
                    if (layout === 'reverse-insert')
                        order.reverse();
                    for (const n of order) {
                        const e = heavy(n, layout), r = insert.run(e.key, e.sessionId, JSON.stringify(e));
                        const expectedSeq = rows.length + 1;
                        assert.equal(Number(r.lastInsertRowid), expectedSeq);
                        rows.push({ event: e, seq: expectedSeq });
                    }
                    for (let i = 0; i < 5001; i++) {
                        const e: Observation = { key: 'noise-' + i, sessionId: 'noise', projectId: 'p', kind: 'agent.progress', outcome: 'failed', activity: 'neutral', occurredAt: iso(NOW - 1800000), observedAt: iso(NOW - 1800000), summary: 'HISTORY_PRIVATE_CANARY outside project', evidence: { source: 'rollout', file: 'noise.jsonl', lineOffset: i, historical: true } };
                        insert.run(e.key, e.sessionId, JSON.stringify(e));
                    }
                    store.db.exec('COMMIT');
                }
                catch (error) {
                    store.db.exec('ROLLBACK');
                    throw error;
                }
                const expected = oracle(rows, failuresOnly), reader = new HistoryReader(store, config, () => NOW), before = stable(store), first = reader.read(params(failuresOnly));
                bounded(first);
                assert.equal(first.records.length, 0);
                assert.equal(first.anchor, 5081, 'fixed initial dataset anchor');
                assert.equal(first.coverage.scanned, 5000);
                assert(first.nextCursor, 'empty matching window is not completion');
                assert.deepEqual(stable(store), before);
                const dense = reader.read(new URLSearchParams({ cursor: first.nextCursor }));
                bounded(dense);
                assert(dense.records.length > 0 && dense.records.length < expected.length);
                assert(dense.coverage.byteLimited, 'fixture must exercise real byte trimming, not merely row count');
                assert(dense.nextCursor);
                assert(dense.records.every(e => e.partialSession));
                const denseCopy = JSON.stringify(dense), anchor = dense.anchor;
                const selected = ids(dense.records.slice(0, 2)), bundle = makeHandoff(dense, dense.records, selected, emptyHandoffNotes(), iso(NOW)), bundleCopy = JSON.stringify(bundle);
                assert(bundle.limitations.some(s => s.includes('다음 조회')));
                assert(bundle.limitations.some(s => s.includes('크기 제한')));
                assert.doesNotMatch(handoffText(bundle), /HISTORY_PRIVATE_CANARY/);
                // Backfilled and tied-time receipts after the anchor cannot enter an existing cursor chain.
                const newer = heavy(9000, layout), backfill = heavy(9001, layout);
                newer.occurredAt = expected[0].event.occurredAt;
                backfill.occurredAt = iso(NOW - 7201000);
                store.append(newer, session());
                store.append(backfill, session());
                const afterAppend = stable(store);
                assert.equal(afterAppend.seq, anchor + 2);
                const replay = reader.read(new URLSearchParams({ cursor: first.nextCursor }));
                assert.equal(JSON.stringify(replay), denseCopy);
                const pages = [first, ...drain(reader, dense)];
                for (const page of pages) {
                    bounded(page);
                    assert.equal(page.anchor, anchor);
                }
                const all = pages.flatMap(p => p.records);
                assert.deepEqual(all.map(e => ({ key: e.key, seq: e.seq })), expected.map(e => ({ key: e.event.key, seq: e.seq })));
                assert.equal(new Set(ids(all)).size, expected.length);
                assert.deepEqual(all.map(e => ({ kind: e.kind, outcome: e.outcome, occurredAt: e.occurredAt, observedAt: e.observedAt, source: e.source })), expected.map(e => ({ kind: e.event.kind, outcome: e.event.outcome, occurredAt: e.event.occurredAt, observedAt: e.event.observedAt, source: { kind: 'rollout', file: '원'.repeat(200), byteOffset: e.event.evidence.lineOffset, historical: e.event.evidence.historical } })));
                assert(pages.some(p => Buffer.byteLength(JSON.stringify(p.records)) > JSON.stringify(p.records).length), 'multibyte metadata must exercise byte rather than character size');
                assert(all.every(e => e.seq <= anchor));
                assert.deepEqual(stable(store), afterAppend);
                assert.equal(JSON.stringify(bundle), bundleCopy);
                const fresh = drain(reader, reader.read(params(failuresOnly))).flatMap(p => p.records);
                const additional = [{ event: newer, seq: anchor + 1 }, { event: backfill, seq: anchor + 2 }], freshExpected = oracle([...rows, ...additional], failuresOnly);
                assert.deepEqual(fresh.map(e => ({ key: e.key, seq: e.seq })), freshExpected.map(e => ({ key: e.event.key, seq: e.seq })));
                assert.deepEqual(store.board(), board);
                // Controlled close/reopen invalidates old signed cursors; a fresh query recovers durable records.
                store.close();
                store = new Store(db);
                const reopened = new HistoryReader(store, config, () => NOW);
                assert.throws(() => reopened.read(new URLSearchParams({ cursor: dense.nextCursor! })), /바뀌었습니다/);
                const restarted = drain(reopened, reopened.read(params(failuresOnly))).flatMap(p => p.records);
                assert.deepEqual(restarted, fresh);
                assert.equal(JSON.stringify(bundle), bundleCopy);
                assert.deepEqual(store.board(), board);
                assert.deepEqual(store.sessions(), JSON.parse(afterAppend.sessions));
                await writeFile(path.join(root, 'passed.json'), JSON.stringify({ layout, failuresOnly, anchor, originalCount: expected.length, freshCount: freshExpected.length, pages: pages.map(p => ({ count: p.records.length, recordBytes: Buffer.byteLength(JSON.stringify(p.records)), scanned: p.coverage.scanned, byteLimited: p.coverage.byteLimited, next: !!p.nextCursor })), expectedKeyHash: hash(JSON.stringify(expected.map(e => ({ key: e.event.key, seq: e.seq })))), bundleUnchanged: true, boardUnchanged: true, controlledReopen: true }, null, 2), { flag: 'wx' });
            }
            catch (error) {
                await writeFile(path.join(root, 'failure.json'), JSON.stringify({ layout, failuresOnly, db, error: String(error), cause: error instanceof Error ? String(error.cause) : undefined }, null, 2), { flag: 'wx' });
                throw error;
            }
            finally {
                store?.close();
            }
        });
test('selected U023 fresh History reads observe durable corrections/deletions without rewriting captured evidence', async (t) => {
    const root = await mkdtemp(path.join(tmpdir(), 'office-history-mutation-')), db = path.join(root, 'fixture.sqlite');
    t.diagnostic(JSON.stringify({ root, synthetic: true, preserved: true, scenario: 'fresh-read-correction-delete' }));
    let store: Store | undefined;
    try {
        store = new Store(db);
        const s = session('small');
        store.save(s);
        store.saveBoard(board);
        const events = Array.from({ length: 6 }, (_, i): Observation => ({ key: 'mutation-' + i, sessionId: 'small', projectId: 'p', kind: 'tool.completed', activity: 'editing', outcome: 'failed', occurredAt: iso(NOW - 7200000 + i * 1000), observedAt: iso(NOW - 3600000), summary: 'HISTORY_PRIVATE_CANARY', evidence: { source: 'rollout', file: 'fixture.jsonl', lineOffset: i, historical: false } }));
        for (const e of events)
            store.append(e, s);
        let reader = new HistoryReader(store, config, () => NOW);
        const captured = reader.read(params(true)), bundle = makeHandoff(captured, captured.records, ids(captured.records), emptyHandoffNotes(), iso(NOW)), capturedCopy = JSON.stringify(captured), bundleCopy = JSON.stringify(bundle);
        assert.equal(captured.records.length, 6);
        const original = store.after(0).find(e => e.key === events[2].key)!;
        store.append({ ...events[2], outcome: 'succeeded', observedAt: iso(NOW), evidence: { ...events[2].evidence, historical: true } }, s);
        assert.equal(store.seq, 6);
        const corrected = reader.read(params()).records.find(e => e.key === events[2].key)!;
        assert.equal(corrected.seq, original.seq);
        assert.equal(corrected.outcome, 'succeeded');
        assert.equal(corrected.observedAt, original.observedAt);
        assert.equal(corrected.source.historical, false);
        assert.equal(reader.read(params(true)).records.length, 5);
        store.db.prepare('DELETE FROM events WHERE event_key=?').run(events[1].key);
        assert.equal(reader.read(params()).records.length, 5);
        assert.equal(reader.read(params(true)).records.length, 4);
        assert(!reader.read(params()).records.some(e => e.key === events[1].key));
        assert.equal(JSON.stringify(captured), capturedCopy);
        assert.equal(JSON.stringify(bundle), bundleCopy);
        const durable = store.after(0);
        store.close();
        store = new Store(db);
        reader = new HistoryReader(store, config, () => NOW);
        assert.deepEqual(store.after(0), durable);
        assert.equal(reader.read(params()).records.length, 5);
        assert.equal(reader.read(params(true)).records.length, 4);
        assert.deepEqual(store.board(), board);
        assert.deepEqual(store.sessions(), [s]);
        await writeFile(path.join(root, 'passed.json'), JSON.stringify({ original: 6, afterCorrectionFailures: 5, afterDeletion: 5, afterDeletionFailures: 4, firstReceiptPreserved: true, capturedCopyUnchanged: true, physicalDeletionNotClaimed: true }, null, 2), { flag: 'wx' });
    }
    catch (error) {
        await writeFile(path.join(root, 'failure.json'), JSON.stringify({ db, error: String(error) }, null, 2), { flag: 'wx' });
        throw error;
    }
    finally {
        store?.close();
    }
});
