import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, appendFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Collector, RECORD_FAILURE_LIMIT } from '../server/collector.ts';
import { Store } from '../server/store.ts';
import { HistoryReader } from '../server/history.ts';
import { makeHandoff, emptyHandoffNotes, handoffText } from '../shared/history.ts';
import { AttentionLedger } from '../src/attention-state.ts';
import type { OfficeConfig, OfficeBoard } from '../shared/contracts.ts';
const PRIVATE = 'SQLITE_CAPACITY_PRIVATE_CANARY', wire = <T>(v: T): T => JSON.parse(JSON.stringify(v)), line = (v: unknown) => JSON.stringify(v) + '\n';
for (const provider of ['codex', 'claude'] as const)
    for (const reopen of [false, true])
        test('selected U009 native SQLite page quota ' + provider + ' reopen=' + reopen, async (t) => {
            const root = await mkdtemp(path.join(tmpdir(), 'office-sqlite-capacity-')), db = path.join(root, 'fixture.sqlite'), codex = path.join(root, 'codex'), claude = path.join(root, 'claude'), inbox = path.join(root, 'inbox'), now = Date.now(), at = (n: number) => new Date(now - 3600000 + n * 1000).toISOString(), calls = Array.from({ length: 24 }, (_, i) => 'call-' + i.toString().padStart(2, '0'));
            t.diagnostic(JSON.stringify({ root, provider, reopen, syntheticInput: true, nativePageQuota: true, physicalDiskFull: false, preserved: true }));
            let store: Store | undefined, collector: Collector | undefined;
            const errors: {
                code?: string;
                errcode?: number;
                message: string;
            }[] = [], steps: unknown[] = [], logs: string[] = [];
            t.mock.method(console, 'error', (...a: unknown[]) => logs.push(a.map(String).join(' ')));
            try {
                for (const p of [path.join(codex, 'sessions'), path.join(claude, 'projects', 'fixture'), inbox, path.join(root, 'p'), path.join(root, 'q')])
                    await mkdir(p, { recursive: true });
                const config: OfficeConfig = { workspaceRoot: root, projects: ['p', 'q'].map((id, i) => ({ id, name: id, root: path.join(root, id), floor: i + 1, enabled: true, color: '#123456' })), observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 86400000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } }, board: OfficeBoard = { revision: 7, tasks: [{ id: 'manual', projectId: 'p', title: '수동 기록 유지', stage: 'implementation', state: 'active', dependsOn: [], acceptanceCriteria: [], completionNote: '', studioSeat: 'document', updatedAt: at(0), source: 'manual', revision: 1 }], collaborations: [] };
                const cx = (n: number, payload: unknown) => ({ type: 'event_msg', timestamp: at(n), payload }), cl = (id: string, p: string, type: string, n: number, content: unknown) => ({ type, sessionId: id, cwd: path.join(root, p), timestamp: at(n), version: 'fixture-only', message: { content } }), fileOf = (id: string) => provider === 'codex' ? path.join(codex, 'sessions', 'rollout-' + id + '.jsonl') : path.join(claude, 'projects', 'fixture', id + '.jsonl');
                for (const [id, p] of [['target', 'p'], ['control', 'q']]) {
                    const rows = provider === 'codex' ? [{ type: 'session_meta', payload: { id, cwd: path.join(root, p), timestamp: at(0) } }, cx(1, { type: 'task_started', turn_id: 'turn-' + id }), ...calls.map((tool, i) => cx(i + 2, { type: 'item_started', turn_id: 'turn-' + id, item: { type: 'CommandExecution', id: tool, command: 'Get-Content SAFE.md' } }))] : [cl(id, p, 'user', 1, PRIVATE), cl(id, p, 'assistant', 2, calls.map(tool => ({ type: 'tool_use', id: tool, name: 'Read', input: { file_path: path.join(root, p, 'SAFE.md'), private_input: PRIVATE } })))];
                    await writeFile(fileOf(id), rows.map(line).join(''), { flag: 'wx' });
                }
                store = new Store(db);
                store.saveBoard(board);
                const boot = () => { const c = new Collector(config, store!, () => { }, codex, claude, inbox); c.workCatalog = async () => ({ sessions: [], state: { status: 'watching', sessions: 0 } }); collector = c; };
                boot();
                await collector!.poll();
                const target = provider === 'codex' ? 'target' : 'claude:target', control = provider === 'codex' ? 'control' : 'claude:control', initial = store.after(0), other = wire(collector!.snapshot().sessions.find(s => s.id === control)), lastSuccess = collector!.snapshot().observer.health?.local.lastSuccessfulCheckAt;
                assert.equal(initial.length, 50);
                assert.deepEqual(collector!.snapshot().sessions.find(s => s.id === target)?.activeTools, Object.fromEntries(calls.map(id => [id, 'reading'])));
                await writeFile(path.join(root, 'initial.json'), JSON.stringify({ events: initial, sessions: collector!.snapshot().sessions, board }, null, 2), { flag: 'wx' });
                assert(lastSuccess);
                const append = store.append.bind(store);
                t.mock.method(store, 'append', (...a: Parameters<Store['append']>) => {
                    try {
                        return append(...a);
                    }
                    catch (e) {
                        const v = e as {
                            code?: string;
                            errcode?: number;
                        };
                        errors.push({ code: v.code, errcode: v.errcode, message: String(e) });
                        throw e;
                    }
                });
                // Bounded native page quota on only this temporary DB. Never fill the host filesystem.
                store.db.exec('CREATE TABLE fixture_page_quota(id INTEGER PRIMARY KEY,payload BLOB)');
                const number = (pragma: string) => Number(Object.values(store!.db.prepare('PRAGMA ' + pragma).get()!)[0]), pageSize = number('page_size'), pages = number('page_count');
                assert(pageSize * pages < 1024 * 1024);
                assert.equal(Number(Object.values(store.db.prepare('PRAGMA max_page_count=' + pages).get()!)[0]), pages);
                let quotaCode: number | undefined;
                for (let n = 0; n < 256; n++) {
                    try {
                        store.db.prepare('INSERT INTO fixture_page_quota(payload) VALUES(zeroblob(4096))').run();
                    }
                    catch (e) {
                        quotaCode = (e as {
                            errcode?: number;
                        }).errcode;
                        break;
                    }
                }
                assert.equal(quotaCode, 13);
                assert.equal(number('page_count'), pages);
                const pending = provider === 'codex' ? calls.map((tool, i) => cx(30 + i, { type: 'item_completed', turn_id: 'turn-target', item: { type: 'CommandExecution', id: tool, command: 'Get-Content SAFE.md', status: 'completed', exit_code: i % 2 ? 0 : 5, aggregated_output: PRIVATE } })) : [cl('target', 'p', 'user', 30, calls.map((tool, i) => ({ type: 'tool_result', tool_use_id: tool, is_error: i % 2 === 0, content: PRIVATE })))];
                await appendFile(fileOf('target'), pending.map(line).join(''));
                let parked: ReturnType<Store['after']> | undefined, parkedSession: unknown;
                for (let n = 0; n <= RECORD_FAILURE_LIMIT; n++) {
                    await collector!.poll();
                    const s = collector!.snapshot(), events = store.after(0);
                    steps.push({ stage: 'quota', attempt: n, seq: store.seq, events: events.length, status: s.observer.status });
                    assert.equal(s.observer.status, 'error');
                    assert.equal(s.observer.parseErrors, 0);
                    assert.equal(store.db.isTransaction, false);
                    assert.equal(s.observer.health?.local.lastSuccessfulCheckAt, lastSuccess);
                    assert(s.observer.health?.local.issues.includes('storage-retry'));
                    for (const e of initial)
                        assert.deepEqual(events.find(x => x.key === e.key), e);
                    assert.deepEqual(wire(s.sessions.find(x => x.id === control)), other);
                    assert.deepEqual(store.board(), board);
                    assert.doesNotMatch(JSON.stringify(s), new RegExp(PRIVATE));
                    if (!parked) {
                        parked = events;
                        parkedSession = wire(s.sessions.find(x => x.id === target));
                    }
                    else {
                        assert.deepEqual(events, parked);
                        assert.deepEqual(wire(s.sessions.find(x => x.id === target)), parkedSession);
                    }
                }
                assert.equal(errors.length, RECORD_FAILURE_LIMIT + 1);
                assert(errors.every(e => e.errcode !== undefined && (e.errcode & 255) === 13), 'native SQLITE_FULL must reach collector without being reclassified');
                assert(parked!.length < 74);
                assert(parked!.length >= 50);
                assert.equal(logs.filter(l => l.includes('[office] record retry')).length, 1);
                const raised = pages + 128;
                assert(pageSize * raised < 2 * 1024 * 1024);
                store.db.prepare('PRAGMA max_page_count=' + raised).get();
                if (reopen) {
                    await collector!.stop();
                    collector = undefined;
                    store.close();
                    store = new Store(db);
                    assert.equal(Number(Object.values(store.db.prepare('PRAGMA max_page_count='+raised).get()!)[0]),raised);
                    boot();
                }
                await collector!.poll();
                const recovered = store.after(0), snapshot = collector!.snapshot();
                assert.equal(snapshot.observer.status, 'watching');
                assert.equal(snapshot.observer.parseErrors, 0);
                assert.equal(recovered.length, 74);
                for (const e of parked!)
                    assert.deepEqual(recovered.find(x => x.key === e.key), e);
                assert.deepEqual(wire(snapshot.sessions.find(x => x.id === control)), other);
                assert.deepEqual(store.board(), board);
                const current = snapshot.sessions.find(s => s.id === target)!;
                assert.equal(current.phase, 'active');
                assert.deepEqual(current.activeTools, {});
                assert.equal(current.lastOutcome, 'succeeded');
                const results = recovered.filter(e => e.kind === 'tool.completed');
                assert.equal(results.length, 24);
                assert.deepEqual(results.map(e => e.toolId).toSorted(), calls);
                assert.deepEqual(results.map(e => e.outcome), calls.map((_, i) => i % 2 ? 'succeeded' : 'failed'));
                assert.equal(new Set(recovered.map(e => e.key)).size, 74);
                const known = new Set(parked!.map(e => e.key));
                assert(results.filter(e => !known.has(e.key)).every(e => e.evidence.historical === reopen));
                const page = new HistoryReader(store, config, () => now).read(new URLSearchParams({ projectId: 'p', sessionId: target, from: new Date(now - 7200000).toISOString(), to: new Date(now).toISOString() }));
                assert.equal(page.records.length, 49);
                assert.equal(page.records.filter(e => e.kind === 'tool.completed').length, 24);
                const bundle = makeHandoff(page, page.records, page.records.map(e => e.seq + ':' + e.key), emptyHandoffNotes(), new Date(now).toISOString());
                assert.doesNotMatch(JSON.stringify(bundle), new RegExp(PRIVATE));
                assert.match(handoffText(bundle), /도구 실패 기록/);
                const ledger = new AttentionLedger();
                assert.deepEqual(ledger.snapshot(snapshot, false, now), []);
                assert.equal(ledger.saved.incidents.filter(i => i.kind === 'failure').length, 12);
                await collector!.poll();
                assert.deepEqual(store.after(0), recovered);
                assert.deepEqual(ledger.snapshot(collector!.snapshot(), true, now), []);
                assert.doesNotMatch(logs.join('\n'), new RegExp(PRIVATE));
                const files = await Promise.all(['fixture.sqlite', 'fixture.sqlite-wal', 'fixture.sqlite-shm'].map(async (name) => { try {
                    return { name, bytes: (await stat(path.join(root, name))).size };
                }
                catch (e) {
                    if ((e as NodeJS.ErrnoException).code === 'ENOENT')
                        return { name, bytes: 0 };
                    throw e;
                } }));
                assert(files.reduce((n, f) => n + f.bytes, 0) < 8 * 1024 * 1024);
                await writeFile(path.join(root, 'passed.json'), JSON.stringify({ provider, reopen, root, quotaCode, pages, pageSize, files, quotaBytes: pages * pageSize, raisedBytes: raised * pageSize, initial: 50, parked: parked!.length, final: 74, results: 24, history: 49, errors, steps, logs, physicalDiskFull: false, firstReceiptsPreserved: true, boardUnchanged: true, controlUnchanged: true }, null, 2), { flag: 'wx' });
            }
            catch (error) {
                await writeFile(path.join(root, 'failure.json'), JSON.stringify({ provider, reopen, root, error: String(error), errors, steps, logs }, null, 2), { flag: 'wx' });
                throw error;
            }
            finally {
                await collector?.stop();
                store?.close();
            }
        });
test('Store still rolls back an active transaction when projection save is rejected', async (t) => {
    const root = await mkdtemp(path.join(tmpdir(), 'office-sqlite-capacity-rollback-')), store = new Store(path.join(root, 'fixture.sqlite'));
    t.diagnostic(JSON.stringify({ root, synthetic: true, preserved: true, case: 'active-rollback' }));
    try {
        const at = '2026-11-02T00:00:00.000Z', session = { id: 's', provider: 'codex' as const, projectId: 'p', checkout: root, version: 'fixture', phase: 'active' as const, activity: 'neutral' as const, summary: 'fixture', lastEventAt: at, lastObservedAt: at, activeTools: {} };
        const event = { key: 'start', sessionId: 's', projectId: 'p', kind: 'turn.started' as const, activity: 'neutral' as const, summary: 'fixture', occurredAt: at, observedAt: at, evidence: { source: 'rollout' as const, file: 'fixture.jsonl', lineOffset: 0, historical: true } };
        store.append(event, session);
        const before = store.after(0);
        store.db.exec("CREATE TRIGGER fixture_reject_projection BEFORE UPDATE ON sessions WHEN json_extract(NEW.data,'$.phase')='returned' BEGIN SELECT RAISE(ABORT,'SQLITE_CAPACITY_PRIVATE_CANARY'); END");
        assert.throws(() => store.append({ ...event, key: 'rejected-return', kind: 'turn.returned' }, { ...session, phase: 'returned' }), e => Number((e as {
            errcode?: number;
        }).errcode) % 256 === 19);
        assert.equal(store.db.isTransaction, false);
        assert.deepEqual(store.after(0), before);
        assert.deepEqual(store.sessions(), [session]);
        store.append({ ...event, key: 'next', kind: 'tool.completed', outcome: 'failed' }, { ...session, lastOutcome: 'failed' });
        assert.equal(store.after(0).length, 2);
        assert.equal(store.sessions()[0].lastOutcome, 'failed');
        assert.equal(store.db.isTransaction, false);
        await writeFile(path.join(root, 'passed.json'), JSON.stringify({ activeTransactionRolledBack: true, rejectedEventAbsent: true, originalConstraintCodePreserved: true, nextAppendSucceeded: true }, null, 2), { flag: 'wx' });
    }
    finally {
        store.close();
    }
});
