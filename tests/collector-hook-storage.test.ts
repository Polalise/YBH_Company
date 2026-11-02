import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Collector, RECORD_FAILURE_LIMIT } from '../server/collector.ts';
import { Store, SQLITE_BUSY_TIMEOUT_MS } from '../server/store.ts';
import { HistoryReader } from '../server/history.ts';
import { hookEnvelope, enqueueHook } from '../scripts/office-hook.mjs';
import { makeHandoff, emptyHandoffNotes, handoffText } from '../shared/history.ts';
import { AttentionLedger } from '../src/attention-state.ts';
import { snapshotObservationBoundary } from '../shared/observation-boundary.mjs';
import type { OfficeConfig, OfficeBoard } from '../shared/contracts.ts';
const PRIVATE = 'HOOK_STORAGE_PRIVATE_CANARY', wire = <T>(v: T): T => JSON.parse(JSON.stringify(v)), line = (v: unknown) => JSON.stringify(v) + '\n';
for (const [provider, hookKind] of [['claude', 'PermissionRequest'], ['claude', 'SessionEnd'], ['codex', 'SessionEnd']] as const)
    test('selected U002/U009 Hook native storage retry ' + provider + ' ' + hookKind, async (t) => {
        const root = await mkdtemp(path.join(tmpdir(), 'office-hook-storage-')), db = path.join(root, 'fixture.sqlite'), codex = path.join(root, 'codex'), claude = path.join(root, 'claude'), inbox = path.join(root, 'inbox'), now = Date.now(), at = (n: number) => new Date(now - 3600000 + n * 1000).toISOString();
        t.diagnostic(JSON.stringify({ root, provider, hookKind, nativeSQLiteBusy: true, syntheticInput: true, preserved: true }));
        let store: Store | undefined, collector: Collector | undefined, locker: DatabaseSync | undefined, held = false;
        const errors: {
            code?: string;
            errcode?: number;
        }[] = [], steps: unknown[] = [], logs: string[] = [];
        t.mock.method(console, 'error', (...a: unknown[]) => logs.push(a.map(String).join(' ')));
        try {
            for (const p of [path.join(codex, 'sessions'), path.join(claude, 'projects', 'fixture'), inbox, path.join(root, 'p'), path.join(root, 'q')])
                await mkdir(p, { recursive: true });
            const config: OfficeConfig = { workspaceRoot: root, projects: ['p', 'q'].map((id, i) => ({ id, name: id, root: path.join(root, id), floor: i + 1, enabled: true, color: '#123456' })), observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 86400000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } }, board: OfficeBoard = { revision: 7, tasks: [{ id: 'manual', projectId: 'p', title: '수동 기록 유지', stage: 'implementation', state: 'active', dependsOn: [], acceptanceCriteria: [], completionNote: '', studioSeat: 'document', updatedAt: at(0), source: 'manual', revision: 1 }], collaborations: [] };
            const cx = (n: number, payload: unknown) => ({ type: 'event_msg', timestamp: at(n), payload }), cl = (id: string, p: string, type: string, n: number, content: unknown) => ({ type, sessionId: id, cwd: path.join(root, p), timestamp: at(n), version: 'fixture-only', message: { content } }), fileOf = (id: string) => provider === 'codex' ? path.join(codex, 'sessions', 'rollout-' + id + '.jsonl') : path.join(claude, 'projects', 'fixture', id + '.jsonl');
            for (const [id, p] of [['target', 'p'], ['control', 'q']]) {
                const rows = provider === 'codex' ? [{ type: 'session_meta', payload: { id, cwd: path.join(root, p), timestamp: at(0) } }, cx(1, { type: 'task_started', turn_id: 'turn-' + id }), cx(2, { type: 'item_started', turn_id: 'turn-' + id, item: { type: 'CommandExecution', id: 'call', command: 'Get-Content SAFE.md' } })] : [cl(id, p, 'user', 1, PRIVATE), cl(id, p, 'assistant', 2, [{ type: 'tool_use', id: 'call', name: 'Read', input: { file_path: path.join(root, p, 'SAFE.md'), private_input: PRIVATE } }])];
                await writeFile(fileOf(id), rows.map(line).join(''), { flag: 'wx' });
            }
            store = new Store(db);
            store.saveBoard(board);
            const boot = () => { collector = new Collector(config, store!, () => { }, codex, claude, inbox); collector.workCatalog = async () => ({ sessions: [], state: { status: 'watching', sessions: 0 } }); };
            boot();
            await collector!.poll();
            const target = provider === 'codex' ? 'target' : 'claude:target', initial = store.after(0), projections = wire(store.sessions().toSorted((a, b) => a.id.localeCompare(b.id)));
            assert.equal(initial.length, 4);
            assert.equal(collector!.snapshot().observer.hooks?.status, 'watching');
            const ledger = new AttentionLedger();
            assert.deepEqual(ledger.snapshot(collector!.snapshot(), false, now), []);
            const packet = hookEnvelope({ session_id: 'target', hook_event_name: hookKind, cwd: path.join(root, 'p'), transcript_path: fileOf('target'), tool_name: 'Read', tool_use_id: 'call', prompt: PRIVATE, tool_input: { command: PRIVATE } }, provider, new Date(now - 120000))!;
            assert(packet);
            await enqueueHook(inbox, packet);
            const queued = path.join(inbox, packet.id + '.json'), bytes = Buffer.from(JSON.stringify({ ...packet, prompt: PRIVATE, rawToolOutput: PRIVATE, token: PRIVATE }) + '\n');
            await writeFile(queued, bytes);
            await writeFile(path.join(root, 'queued-original.json'), bytes, { flag: 'wx' });
            const append = store.append.bind(store);
            t.mock.method(store, 'append', (...a: Parameters<Store['append']>) => { try {
                return append(...a);
            }
            catch (e) {
                const v = e as {
                    code?: string;
                    errcode?: number;
                };
                errors.push({ code: v.code, errcode: v.errcode });
                throw e;
            } });
            assert.equal(Number(Object.values(store.db.prepare('PRAGMA busy_timeout').get()!)[0]), SQLITE_BUSY_TIMEOUT_MS);
            locker = new DatabaseSync(db, { timeout: SQLITE_BUSY_TIMEOUT_MS });
            locker.exec('BEGIN IMMEDIATE');
            held = true;
            for (let i = 0; i <= RECORD_FAILURE_LIMIT; i++) {
                await collector!.poll();
                const s = collector!.snapshot();
                steps.push({ stage: 'locked', attempt: i, seq: store.seq, hooks: s.observer.hooks });
                assert.equal(s.observer.status, 'watching');
                assert.equal(s.observer.parseErrors, 0);
                assert.equal(s.observer.hooks?.status, 'error');
                assert.equal(s.observer.hooks?.pending, 1);
                assert.equal(s.observer.hooks?.accepted, 0);
                assert.equal(s.observer.hooks?.rejected, 0);
                assert.equal(s.observer.health?.hooks.state, 'error');
                assert.deepEqual(await readFile(queued), bytes);
                assert.deepEqual(store.after(0), initial);
                assert.deepEqual(wire(store.sessions().toSorted((a, b) => a.id.localeCompare(b.id))), projections);
                assert.deepEqual(store.board(), board);
                assert.equal(store.db.isTransaction, false);
                assert.deepEqual(ledger.snapshot(s, true, now), []);
                assert.doesNotMatch(JSON.stringify(snapshotObservationBoundary(s)), new RegExp(PRIVATE));
            }
            assert.equal(errors.length, 6);
            assert(errors.every(e => e.errcode !== undefined && (e.errcode & 255) === 5));
            locker.exec('ROLLBACK');
            held = false;
            locker.close();
            locker = undefined;
            await collector!.poll();
            const received = store.after(0), hook = received.find(e => e.key === 'hook:' + packet.id)!;
            assert(hook);
            assert.equal(received.length, 5);
            assert.equal(hook.kind, hookKind === 'PermissionRequest' ? 'permission.requested' : 'session.ended');
            assert.equal(hook.evidence.source, 'hook');
            assert.equal(hook.evidence.historical, true);
            assert.equal(hook.occurredAt, packet.receivedAt);
            assert.equal(hook.sessionId, target);
            assert.equal(hook.projectId, 'p');
            assert.deepEqual(await readdir(inbox), []);
            assert.deepEqual(wire(store.sessions().toSorted((a, b) => a.id.localeCompare(b.id))), projections);
            assert.deepEqual(store.board(), board);
            assert.equal(collector!.snapshot().observer.hooks?.accepted, 1);
            assert.equal(collector!.snapshot().observer.hooks?.rejected, 0);
            assert.deepEqual(ledger.snapshot(collector!.snapshot(), true, now), []);
            await enqueueHook(inbox, packet);
            await collector!.poll();
            assert.deepEqual(store.after(0), received);
            assert.deepEqual(await readdir(inbox), []);
            assert.equal(collector!.snapshot().observer.hooks?.accepted, 2);
            assert.deepEqual(ledger.snapshot(collector!.snapshot(), true, now), []);
            await collector!.stop();
            collector = undefined;
            store.close();
            store = new Store(db);
            boot();
            await collector!.poll();
            await enqueueHook(inbox, packet);
            await collector!.poll();
            assert.deepEqual(store.after(0), received);
            assert.deepEqual(await readdir(inbox), []);
            assert.deepEqual(wire(store.sessions().toSorted((a, b) => a.id.localeCompare(b.id))), projections);
            assert.deepEqual(store.board(), board);
            assert.deepEqual(new AttentionLedger(wire(ledger.saved)).snapshot(collector!.snapshot(), true, now), []);
            const q = new URLSearchParams({ projectId: 'p', sessionId: target, from: new Date(now - 7200000).toISOString(), to: new Date(now).toISOString() }), reader = new HistoryReader(store, config, () => now), page = reader.read(q);
            assert.equal(page.records.length, 3);
            const hookRows = page.records.filter(e => e.source.kind === 'hook');
            assert.equal(hookRows.length, 1);
            assert.equal(hookRows[0].key, hook.key);
            assert.equal(hookRows[0].observedAt, hook.observedAt);
            assert.equal(hookRows[0].source.historical, true);
            const foreign = new URLSearchParams(q);
            foreign.set('projectId', 'q');
            assert.equal(reader.read(foreign).records.length, 0);
            const bundle = makeHandoff(page, page.records, hookRows.map(e => e.seq + ':' + e.key), emptyHandoffNotes(), new Date().toISOString());
            assert.match(handoffText(bundle), hookKind === 'PermissionRequest' ? /권한 요청/ : /세션 종료/);
            assert.doesNotMatch(JSON.stringify(bundle), new RegExp(PRIVATE));
            assert.doesNotMatch(JSON.stringify(snapshotObservationBoundary(collector!.snapshot())), new RegExp(PRIVATE));
            assert.doesNotMatch(logs.join('\n'), new RegExp(PRIVATE));
            steps.push({ stage: 'released-ack-duplicate-restart', events: 5, uniqueHookKeys: 1 });
            await writeFile(path.join(root, 'passed.json'), JSON.stringify({ provider, hookKind, root, defaultBusyTimeoutMs: SQLITE_BUSY_TIMEOUT_MS, lockedPolls: 6, errors, initial: 4, final: 5, uniqueHookKeys: 1, queueBytesPreservedDuringFailure: true, ackOnlyAfterStorage: true, projectionUnchanged: true, boardUnchanged: true, firstHookReceiptPreserved: true, pastReplayQuiet: true, acceptedCounterCountsDeliveries: true, loadedHistory: 3, selectedHookHistory: 1, steps, logs }, null, 2), { flag: 'wx' });
        }
        catch (error) {
            await writeFile(path.join(root, 'failure.json'), JSON.stringify({ provider, hookKind, root, error: String(error), errors, steps, logs }, null, 2), { flag: 'wx' });
            throw error;
        }
        finally {
            if (held)
                locker!.exec('ROLLBACK');
            locker?.close();
            await collector?.stop();
            store?.close();
        }
    });
