import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtemp, mkdir, writeFile, appendFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Collector, RECORD_FAILURE_LIMIT } from '../server/collector.ts';
import { Store, SQLITE_BUSY_TIMEOUT_MS } from '../server/store.ts';
import { HistoryReader } from '../server/history.ts';
import { makeHandoff, emptyHandoffNotes, handoffText } from '../shared/history.ts';
import { AttentionLedger } from '../src/attention-state.ts';
import type { OfficeConfig, OfficeBoard } from '../shared/contracts.ts';
const PRIVATE = 'SQLITE_CONTENTION_PRIVATE_CANARY', line = (r: unknown) => JSON.stringify(r) + '\n', wire = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const board: OfficeBoard = { revision: 7, tasks: [], collaborations: [] };
for (const provider of ['codex', 'claude'] as const)
    for (const reopen of [false, true])
        test('selected U009 actual SQLite writer contention ' + provider + ' reopen=' + reopen, async (t) => {
            const root = await mkdtemp(path.join(tmpdir(), 'office-collector-lock-')), db = path.join(root, 'fixture.sqlite'), codex = path.join(root, 'codex'), claude = path.join(root, 'claude'), inbox = path.join(root, 'inbox'), now = Date.now(), at = (n: number) => new Date(now - 3600000 + n * 1000).toISOString();
            t.diagnostic(JSON.stringify({ root, provider, reopen, syntheticInput: true, actualSQLiteContention: true, preserved: true }));
            let store: Store | undefined, collector: Collector | undefined, locker: DatabaseSync | undefined, held = false;
            const errors: {
                code?: string;
                errcode?: number;
            }[] = [], logs: string[] = [], steps: unknown[] = [];
            t.mock.method(console, 'error', (...args: unknown[]) => logs.push(args.map(String).join(' ')));
            try {
                const projects = [path.join(root, 'p'), path.join(root, 'q')];
                for (const p of projects)
                    await mkdir(p);
                await mkdir(path.join(codex, 'sessions'), { recursive: true });
                await mkdir(path.join(claude, 'projects', 'fixture'), { recursive: true });
                await mkdir(inbox);
                const config: OfficeConfig = { workspaceRoot: root, projects: projects.map((p, i) => ({ id: i ? 'q' : 'p', name: i ? 'Q' : 'P', root: p, floor: i + 1, enabled: true, color: '#123456' })), observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 86400000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } };
                const cx = (n: number, payload: unknown) => ({ type: 'event_msg', timestamp: at(n), payload });
                const cl = (id: string, cwd: string, type: string, n: number, content: unknown, stop_reason?: string) => ({ type, sessionId: id, cwd, timestamp: at(n), version: 'fixture-only', message: { content, stop_reason } });
                const paths: string[] = [];
                let targetPrefix = '';
                for (const [i, id] of ['target', 'control'].entries()) {
                    const cwd = projects[i], file = provider === 'codex' ? path.join(codex, 'sessions', 'rollout-' + id + '.jsonl') : path.join(claude, 'projects', 'fixture', id + '.jsonl');
                    paths.push(file);
                    const text = (provider === 'codex' ? [{ type: 'session_meta', payload: { id, cwd, timestamp: at(0), cli_version: 'fixture-only' } }, cx(1, { type: 'task_started', turn_id: 'turn-' + id, private_input: PRIVATE }), cx(2, { type: 'item_started', turn_id: 'turn-' + id, item: { type: 'CommandExecution', id: 'shared-call', command: 'Get-Content SAFE.md' } })] : [cl(id, cwd, 'user', 1, PRIVATE + ' user text'), cl(id, cwd, 'assistant', 2, [{ type: 'tool_use', id: 'shared-call', name: 'Read', input: { file_path: path.join(cwd, 'SAFE.md'), private_input: PRIVATE } }], 'tool_use')]).map(line).join('');
                    await writeFile(file, text, { flag: 'wx' });
                    if (i === 0)
                        targetPrefix = text;
                }
                const target = provider === 'codex' ? 'target' : 'claude:target', control = provider === 'codex' ? 'control' : 'claude:control', file = paths[0];
                store = new Store(db);
                store.saveBoard(board);
                assert.equal(Number(Object.values(store.db.prepare('PRAGMA busy_timeout').get()!)[0]), SQLITE_BUSY_TIMEOUT_MS);
                const start = () => { const c = new Collector(config, store!, () => { }, codex, claude, inbox); c.workCatalog = async () => ({ sessions: [], state: { status: 'watching', sessions: 0 } }); collector = c; return c; };
                start();
                await collector!.poll();
                const initial = collector!.snapshot(), initialSessions = wire(initial.sessions), initialEvents = store.after(0), success = initial.observer.health?.local.lastSuccessfulCheckAt;
                assert(success);
                assert.equal(store.seq, 4);
                assert.equal(initial.sessions.length, 2);
                for (const s of initial.sessions) {
                    assert.equal(s.phase, 'active');
                    assert.deepEqual(s.activeTools, { 'shared-call': 'reading' });
                    assert.equal(s.lastOutcome, undefined);
                }
                const ledger = new AttentionLedger();
                assert.deepEqual(ledger.snapshot(initial, false, now), []);
                const reader = new HistoryReader(store, config, () => now), query = () => new URLSearchParams({ projectId: 'p', sessionId: target, from: new Date(now - 7200000).toISOString(), to: new Date(now).toISOString() });
                const initialHistory = reader.read(query());
                assert.equal(initialHistory.records.length, 2);
                const append = store.append.bind(store);
                t.mock.method(store, 'append', (...args: Parameters<Store['append']>) => { try {
                    return append(...args);
                }
                catch (error) {
                    const e = error as {
                        code?: string;
                        errcode?: number;
                    };
                    errors.push({ code: e.code, errcode: e.errcode });
                    throw error;
                } });
                // A second native connection actually holds the write reservation; no injected storage exception.
                locker = new DatabaseSync(db, { timeout: SQLITE_BUSY_TIMEOUT_MS });
                locker.exec('BEGIN IMMEDIATE');
                held = true;
                const pending = provider === 'codex' ? [cx(4, { type: 'item_completed', turn_id: 'turn-target', item: { type: 'CommandExecution', id: 'shared-call', command: 'Get-Content SAFE.md', status: 'completed', exit_code: 7, aggregated_output: PRIVATE } }), cx(5, { type: 'task_complete', turn_id: 'turn-target', private_output: PRIVATE })] : [cl('target', projects[0], 'user', 4, [{ type: 'tool_result', tool_use_id: 'shared-call', is_error: true, content: PRIVATE }]), cl('target', projects[0], 'assistant', 5, [{ type: 'text', text: PRIVATE + ' final answer' }], 'end_turn')];
                await appendFile(file, pending.map(line).join(''));
                for (let attempt = 0; attempt <= RECORD_FAILURE_LIMIT; attempt++) {
                    await collector!.poll();
                    const snapshot = collector!.snapshot();
                    steps.push({ stage: 'locked', attempt, seq: store.seq, sqliteErrors: errors.length, health: snapshot.observer.health?.local.state });
                    assert.equal(snapshot.observer.status, 'error');
                    assert.equal(snapshot.observer.parseErrors, 0);
                    assert(snapshot.observer.health?.local.issues.includes('storage-retry'));
                    assert.equal(snapshot.observer.health?.local.lastSuccessfulCheckAt, success);
                    assert.equal(snapshot.observer.health?.local.lastCompletedPollParseErrors, 0);
                    assert.equal(store.seq, 4);
                    assert.deepEqual(store.after(0), initialEvents);
                    assert.deepEqual(wire(snapshot.sessions), initialSessions);
                    assert.equal(collector!.tailers.get(file)?.offset, Buffer.byteLength(targetPrefix));
                    assert.deepEqual(reader.read(query()).records, initialHistory.records);
                    assert.deepEqual(store.board(), board);
                    assert.deepEqual(ledger.snapshot(snapshot, true, now), []);
                    assert.doesNotMatch(JSON.stringify(snapshot), new RegExp(PRIVATE));
                }
                assert.equal(errors.length, RECORD_FAILURE_LIMIT + 1);
                assert(errors.every(e => e.errcode !== undefined && (e.errcode & 255) === 5), 'native SQLite BUSY must reach the real collector path');
                assert.equal(logs.filter(s => s.includes('[office] record retry')).length, 1, 'repeated same-offset retries should not spam logs');
                locker.exec('ROLLBACK');
                held = false;
                locker.close();
                locker = undefined;
                if (reopen) {
                    await collector!.stop();
                    collector = undefined;
                    store.close();
                    store = new Store(db);
                    start();
                }
                await collector!.poll();
                const recovered = collector!.snapshot();
                steps.push({ stage: 'released', seq: store!.seq, health: recovered.observer.health?.local.state });
                assert.equal(recovered.observer.status, 'watching');
                assert.equal(recovered.observer.parseErrors, 0);
                assert(!recovered.observer.health?.local.issues.includes('storage-retry'));
                assert(recovered.observer.health?.local.lastSuccessfulCheckAt);
                assert.equal(store!.seq, 6);
                for (const e of initialEvents)
                    assert.deepEqual(store!.after(0).find(v => v.key === e.key), e);
                const final = store!.after(0), targetSession = recovered.sessions.find(s => s.id === target)!, controlSession = recovered.sessions.find(s => s.id === control)!;
                assert.equal(targetSession.phase, 'returned');
                assert.equal(targetSession.lastOutcome, 'failed');
                assert.deepEqual(targetSession.activeTools, {});
                assert.deepEqual(wire(controlSession), initialSessions.find(s => s.id === control));
                const added = final.filter(e => e.seq > 4);
                assert.deepEqual(added.map(e => e.kind), ['tool.completed', 'turn.returned']);
                assert.equal(added[0].outcome, 'failed');
                assert(added.every(e => e.sessionId === target && e.projectId === 'p' && e.evidence.historical === reopen));
                assert.equal(new Set(final.map(e => e.key)).size, 6);
                assert.deepEqual(store!.board(), board);
                assert.deepEqual(ledger.snapshot(recovered, true, now), []);
                assert.equal(ledger.saved.incidents.filter(i => i.kind === 'failure').length, 1);
                const fresh = new HistoryReader(store!, config, () => now), page = fresh.read(query());
                assert.equal(page.records.length, 4);
                assert.deepEqual(page.records.filter(e => e.seq > 4).map(e => ({ kind: e.kind, outcome: e.outcome, historical: e.source.historical })).toReversed(), [{ kind: 'tool.completed', outcome: 'failed', historical: reopen }, { kind: 'turn.returned', outcome: undefined, historical: reopen }]);
                const bundle = makeHandoff(page, page.records, page.records.map(e => e.seq + ':' + e.key), emptyHandoffNotes(), new Date(now).toISOString());
                assert.match(handoffText(bundle), /도구 실패 기록/);
                assert.match(handoffText(bundle), /응답 반환 · 전체 업무 검증 완료 아님/);
                assert.doesNotMatch(JSON.stringify(bundle), new RegExp(PRIVATE));
                assert.doesNotMatch(JSON.stringify(recovered), new RegExp(PRIVATE));
                assert.doesNotMatch(logs.join('\n'), new RegExp(PRIVATE));
                await collector!.poll();
                assert.deepEqual(store!.after(0), final);
                assert.deepEqual(wire(collector!.snapshot().sessions), wire(recovered.sessions));
                await writeFile(path.join(root, 'passed.json'), JSON.stringify({ provider, reopen, actualSQLiteWriterLock: true, defaultBusyTimeoutMs: SQLITE_BUSY_TIMEOUT_MS, lockedPolls: RECORD_FAILURE_LIMIT + 1, errors, initialSeq: 4, recoveredSeq: 6, exactOnce: true, controlUnchanged: true, firstReceiptsPreserved: true, historyCount: 4, quietPastReplay: true, steps, logs }, null, 2), { flag: 'wx' });
            }
            catch (error) {
                await writeFile(path.join(root, 'failure.json'), JSON.stringify({ provider, reopen, db, error: String(error), cause: error instanceof Error ? String(error.cause) : undefined, errors, steps, logs }, null, 2), { flag: 'wx' });
                throw error;
            }
            finally {
                if (held) {
                    locker!.exec('ROLLBACK');
                    held = false;
                }
                locker?.close();
                await collector?.stop();
                store?.close();
            }
        });
