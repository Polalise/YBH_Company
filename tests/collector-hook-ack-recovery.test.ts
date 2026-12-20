import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendFile, mkdtemp, mkdir, writeFile, readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Collector } from '../server/collector.ts';
import { Store } from '../server/store.ts';
import { HistoryReader } from '../server/history.ts';
import { hookEnvelope, enqueueHook } from '../scripts/office-hook.mjs';
import { makeHandoff, emptyHandoffNotes, handoffText } from '../shared/history.ts';
import { AttentionLedger } from '../src/attention-state.ts';
import { snapshotObservationBoundary } from '../shared/observation-boundary.mjs';
import type { OfficeConfig, OfficeBoard } from '../shared/contracts.ts';
const PRIVATE = 'HOOK_STORAGE_PRIVATE_CANARY', wire = <T>(v: T): T => JSON.parse(JSON.stringify(v)), line = (v: unknown) => JSON.stringify(v) + '\n';
for (const [provider, hookKind] of [['claude', 'PermissionRequest'], ['claude', 'SessionEnd'], ['codex', 'SessionEnd']] as const)
    for (const [resume, failure] of [
        ['same-process', 'after-commit'],
        ['reopen', 'after-commit'],
        ...(hookKind === 'PermissionRequest' ? [['reopen', 'before-commit'] as const] : []),
    ] as const)
        test(`selected U002/U009 Hook ${failure === 'after-commit' ? 'committed-before-ack' : 'failed-before-commit'} ${resume} ${provider} ${hookKind}`, async (t) => {
            const root = await mkdtemp(path.join(tmpdir(), 'office-hook-ack-recovery-')), db = path.join(root, 'fixture.sqlite'), codex = path.join(root, 'codex'), claude = path.join(root, 'claude'), inbox = path.join(root, 'inbox'), now = Date.now(), at = (n: number) => new Date(now - 3600000 + n * 1000).toISOString();
            t.diagnostic(JSON.stringify({ root, provider, hookKind, failure, resume, syntheticInput: true, preserved: true }));
            let store: Store | undefined, collector: Collector | undefined;
            const steps: unknown[] = [], logs: string[] = [];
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
                const protectedDirectory = store.directory();
                const ledger = new AttentionLedger();
                assert.deepEqual(ledger.snapshot(collector!.snapshot(), false, now), []);
                const partialResult = hookKind === 'PermissionRequest' && resume === 'reopen'
                    ? Buffer.from(line(cl('target', 'p', 'user', 3, [{ type: 'tool_result', tool_use_id: 'call', is_error: true, content: PRIVATE + ' 민감 출력' }])))
                    : undefined;
                const split = partialResult ? partialResult.indexOf(Buffer.from('민')) + 1 : 0;
                if (partialResult) {
                    assert(split > 1);
                    await appendFile(fileOf('target'), partialResult.subarray(0, split));
                }
                const packet = hookEnvelope({ session_id: 'target', hook_event_name: hookKind, cwd: path.join(root, 'p'), transcript_path: fileOf('target'), tool_name: 'Read', tool_use_id: 'call', prompt: PRIVATE, tool_input: { command: PRIVATE } }, provider, new Date(now - 120000))!;
                assert(packet);
                await enqueueHook(inbox, packet);
                const queued = path.join(inbox, packet.id + '.json'), bytes = Buffer.from(JSON.stringify({ ...packet, prompt: PRIVATE, rawToolOutput: PRIVATE, token: PRIVATE }) + '\n');
                await writeFile(queued, bytes);
                await writeFile(path.join(root, 'queued-original.json'), bytes, { flag: 'wx' });
                const append = store.append.bind(store);
                let injected = false, attempts = 0;
                const fault = Error('Synthetic Hook failure ' + failure);
                store.append = (...args: Parameters<Store['append']>) => {
                    if (args[0].key === 'hook:' + packet.id) {
                        attempts++;
                        if (!injected) {
                            if (failure === 'after-commit')
                                assert.notEqual(append(...args), undefined);
                            injected = true;
                            throw fault;
                        }
                    }
                    return append(...args);
                };
                await collector!.poll();
                assert(injected);
                assert.equal(attempts, 1);
                const atFailure = store.after(0), storedAtFailure = failure === 'after-commit' ? 1 : 0;
                assert.deepEqual(atFailure.slice(0, initial.length), initial);
                assert.equal(atFailure.length, initial.length + storedAtFailure);
                assert.equal(atFailure.filter(e => e.key === 'hook:' + packet.id).length, storedAtFailure);
                assert.equal(store.db.isTransaction, false);
                assert.deepEqual(await readFile(queued), bytes);
                assert.equal(collector!.snapshot().observer.parseErrors, 0);
                assert.doesNotMatch(JSON.stringify(snapshotObservationBoundary(collector!.snapshot())), new RegExp(PRIVATE));
                assert.equal(collector!.snapshot().observer.hooks?.status, 'error');
                assert.equal(collector!.snapshot().observer.hooks?.pending, 1);
                assert.equal(collector!.snapshot().observer.hooks?.accepted, 0);
                assert.deepEqual(wire(store.sessions().toSorted((a, b) => a.id.localeCompare(b.id))), projections);
                assert.deepEqual(store.board(), board);
                assert.deepEqual(store.directory(), protectedDirectory);
                assert.deepEqual(ledger.snapshot(collector!.snapshot(), true, now), []);
                const params = () => new URLSearchParams({ projectId: 'p', sessionId: target, from: new Date(now - 7200000).toISOString(), to: new Date(now).toISOString() });
                const beforeAck = new HistoryReader(store, config, () => now).read(params());
                assert.equal(beforeAck.records.filter(e => e.source.kind === 'hook').length, storedAtFailure);
                const failureFile = storedAtFailure ? 'committed-before-ack.json' : 'failed-before-commit.json';
                await writeFile(path.join(root, failureFile), JSON.stringify({ events: atFailure, history: beforeAck, projections, board, queueBytes: bytes.length }, null, 2), { flag: 'wx' });
                steps.push({ stage: failure, seq: store.seq, queuePresent: true, accepted: 0 });
                store.append = append;
                if (resume === 'reopen') {
                    await collector!.stop();
                    collector = undefined;
                    store.close();
                    store = new Store(db);
                    boot();
                }
                await collector!.poll();
                assert.deepEqual(await readdir(inbox), []);
                assert.equal(collector!.snapshot().observer.hooks?.status, 'watching');
                assert.equal(collector!.snapshot().observer.hooks?.accepted, 1);
                assert.equal(collector!.snapshot().observer.hooks?.rejected, 0);
                const committed = store.after(0), first = committed.find(e => e.key === 'hook:' + packet.id);
                assert(first);
                assert.deepEqual(committed.slice(0, atFailure.length), atFailure);
                assert.equal(first.evidence.source, 'hook');
                assert.equal(first.kind, hookKind === 'PermissionRequest' ? 'permission.requested' : 'session.ended');
                assert.equal(first.sessionId, target);
                assert.equal(first.projectId, 'p');
                assert.equal(first.seq, initial.length + 1);
                assert.equal(collector!.snapshot().observer.parseErrors, 0);
                assert.equal(store.seq, initial.length + 1);
                assert.deepEqual(wire(store.sessions().toSorted((a, b) => a.id.localeCompare(b.id))), projections);
                assert.deepEqual(store.board(), board);
                assert.deepEqual(store.directory(), protectedDirectory);
                assert.deepEqual(ledger.snapshot(collector!.snapshot(), true, now), []);
                // A duplicate packet is an ACK delivery, never a new observed event.
                await enqueueHook(inbox, packet);
                await collector!.poll();
                assert.deepEqual(await readdir(inbox), []);
                assert.equal(collector!.snapshot().observer.hooks?.accepted, 2);
                assert.deepEqual(store.after(0), committed);
                await collector!.stop();
                collector = undefined;
                store.close();
                store = new Store(db);
                boot();
                await collector!.poll();
                assert.deepEqual(store.after(0), committed);
                assert.deepEqual(wire(store.sessions().toSorted((a, b) => a.id.localeCompare(b.id))), projections);
                assert.deepEqual(store.board(), board);
                assert.deepEqual(store.directory(), protectedDirectory);
                assert.deepEqual(new AttentionLedger(wire(ledger.saved)).snapshot(collector!.snapshot(), true, now), []);
                const page = new HistoryReader(store, config, () => now).read(params()), hooks = page.records.filter(e => e.source.kind === 'hook');
                assert.equal(page.records.length, 3);
                assert.equal(hooks.length, 1);
                assert.equal(hooks[0].key, first.key);
                assert.equal(hooks[0].observedAt, first.observedAt);
                assert.equal(hooks[0].occurredAt, packet.receivedAt);
                assert.equal(hooks[0].source.historical, true);
                assert.equal(hooks[0].projectId, 'p');
                assert.equal(hooks[0].sessionId, target);
                const foreign = params();
                foreign.set('projectId', 'q');
                assert.equal(new HistoryReader(store, config, () => now).read(foreign).records.length, 0);
                const bundle = makeHandoff(page, page.records, hooks.map(e => e.seq + ':' + e.key), emptyHandoffNotes(), new Date(now).toISOString());
                assert.match(handoffText(bundle), hookKind === 'PermissionRequest' ? /승인·실행 여부 미확인/ : /업무 완료와 별도/);
                assert.doesNotMatch(JSON.stringify(bundle), new RegExp(PRIVATE));
                assert.doesNotMatch(JSON.stringify(snapshotObservationBoundary(collector!.snapshot())), new RegExp(PRIVATE));
                assert.doesNotMatch(logs.join('\n'), new RegExp(PRIVATE));
                steps.push({ stage: 'recovered-duplicate-reopened', seq: store.seq, uniqueHookKeys: 1 });
                if (partialResult) {
                    await appendFile(fileOf('target'), partialResult.subarray(split));
                    await collector!.poll();
                    const finished = collector!.snapshot(), session = finished.sessions.find(s => s.id === target);
                    assert.equal(finished.observer.parseErrors, 0);
                    assert.equal(session?.phase, 'active');
                    assert.equal(session?.lastOutcome, 'failed');
                    assert.deepEqual(session?.activeTools, {});
                    const completed = store.after(0);
                    assert.deepEqual(completed.slice(0, -1), committed);
                    assert.equal(completed.at(-1)?.kind, 'tool.completed');
                    assert.equal(completed.at(-1)?.sessionId, target);
                    await appendFile(fileOf('target'), '{malformed ' + PRIVATE + '}\n');
                    await collector!.poll();
                    assert.equal(collector!.snapshot().observer.parseErrors, 1);
                    assert.deepEqual(store.after(0), completed);
                    await collector!.stop();
                    collector = undefined;
                    store.close();
                    store = new Store(db);
                    boot();
                    await collector!.poll();
                    assert.deepEqual(store.after(0), completed);
                    const restored = collector!.snapshot();
                    assert.equal(restored.sessions.find(s => s.id === target)?.lastOutcome, 'failed');
                    assert.deepEqual(restored.sessions.find(s => s.id === target)?.activeTools, {});
                    const recoveredHistory = new HistoryReader(store, config, () => now).read(params());
                    assert.equal(recoveredHistory.records.length, 4);
                    const recoveredHandoff = makeHandoff(recoveredHistory, recoveredHistory.records, recoveredHistory.records.map(e => e.seq + ':' + e.key), emptyHandoffNotes(), new Date(now).toISOString());
                    assert.equal(recoveredHandoff.version, 2);
                    assert.match(handoffText(recoveredHandoff), /승인·실행 여부 미확인/);
                    assert.doesNotMatch(JSON.stringify({ handoff: recoveredHandoff, snapshot: snapshotObservationBoundary(restored) }), new RegExp(PRIVATE));
                }
                await writeFile(path.join(root, 'passed.json'), JSON.stringify({ root, provider, hookKind, resume, failure, partialResult: Boolean(partialResult), actualProcessCrash: false, initial: initial.length, final: store.seq, queuePreservedDuringFailure: true, firstReceiptPreserved: true, historyHandoffUnique: true, pastReplayQuiet: true, steps }, null, 2), { flag: 'wx' });
            }
            catch (error) {
                await writeFile(path.join(root, 'failure.json'), JSON.stringify({ root, provider, hookKind, resume, error: String(error), steps, logs }, null, 2), { flag: 'wx' });
                throw error;
            }
            finally {
                await collector?.stop();
                store?.close();
            }
        });
