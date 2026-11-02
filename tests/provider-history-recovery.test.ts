import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, appendFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { Collector } from '../server/collector.ts';
import { Store } from '../server/store.ts';
import { HistoryReader } from '../server/history.ts';
import { makeHandoff, emptyHandoffNotes, handoffText } from '../shared/history.ts';
import { AttentionLedger } from '../src/attention-state.ts';
import type { OfficeConfig, OfficeBoard } from '../shared/contracts.ts';
const PRIVATE = 'PROVIDER_PRIVATE_CANARY', raw = (v: unknown) => JSON.stringify(v) + '\n';
const board: OfficeBoard = { revision: 7, tasks: [], collaborations: [] };
for (const provider of ['codex', 'claude'] as const)
    for (const mode of ['before-commit', 'after-commit-before-ack'] as const)
        for (const unknown of [false, true])
            test('selected U009/U020 provider envelope recovery ' + provider + ' ' + mode + ' unknown=' + unknown, async (t) => {
                const root = await mkdtemp(path.join(tmpdir(), 'office-provider-history-')), codex = path.join(root, 'codex'), claude = path.join(root, 'claude'), inbox = path.join(root, 'inbox'), db = path.join(root, 'fixture.sqlite'), now = Date.now(), at = (n: number) => new Date(now - 3600000 + n * 1000).toISOString();
                t.diagnostic(JSON.stringify({ root, provider, mode, unknown, synthetic: true, preserved: true }));
                let store: Store | undefined, collector: Collector | undefined, armed = false, injected = false;
                const logs: string[] = [], operations: unknown[] = [];
                t.mock.method(console, 'error', (...args: unknown[]) => logs.push(args.map(String).join(' ')));
                try {
                    await mkdir(path.join(codex, 'sessions'), { recursive: true });
                    await mkdir(path.join(claude, 'projects', 'fixture'), { recursive: true });
                    await mkdir(inbox);
                    const projectRoots = [path.join(root, 'p'), path.join(root, 'q')];
                    for (const p of projectRoots)
                        await mkdir(p);
                    const config: OfficeConfig = { workspaceRoot: root, projects: projectRoots.map((p, i) => ({ id: i ? 'q' : 'p', name: i ? 'Q' : 'P', root: p, floor: i + 1, enabled: true, color: '#123456' })), observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 0, maxSessionsPerProject: 12, maxInitialBytes: 200000 } };
                    const cx = (second: number, payload: unknown) => ({ type: 'event_msg', timestamp: at(second), payload });
                    const cl = (id: string, cwd: string, type: string, second: number, content: unknown, stop_reason?: string) => ({ type, sessionId: id, cwd, timestamp: at(second), version: 'fixture-only', message: { content, stop_reason } });
                    for (const [i, id] of ['alpha', 'beta'].entries()) {
                        const cwd = projectRoots[i], items = ['shared-call', 'second-call'].map((toolId, n) => cx(n + 2, { type: 'item_started', turn_id: 'turn-' + id, item: { type: 'CommandExecution', id: toolId, command: 'Get-Content SAFE.md' } }));
                        await writeFile(path.join(codex, 'sessions', 'rollout-' + id + '.jsonl'), [{ type: 'session_meta', payload: { id, cwd, timestamp: at(0), cli_version: 'fixture-only' } }, cx(1, { type: 'task_started', turn_id: 'turn-' + id, private_input: PRIVATE }), ...items].map(raw).join(''), { flag: 'wx' });
                        await writeFile(path.join(claude, 'projects', 'fixture', id + '.jsonl'), [cl(id, cwd, 'user', 1, PRIVATE + ' user input'), cl(id, cwd, 'assistant', 3, [{ type: 'thinking', thinking: PRIVATE }, { type: 'redacted_thinking', data: PRIVATE }, ...['shared-call', 'second-call'].map(toolId => ({ type: 'tool_use', id: toolId, name: 'Read', input: { file_path: path.join(cwd, 'SAFE.md'), private_input: PRIVATE } }))], 'tool_use')].map(raw).join(''), { flag: 'wx' });
                    }
                    const target = provider === 'codex' ? 'alpha' : 'claude:alpha', file = provider === 'codex' ? path.join(codex, 'sessions', 'rollout-alpha.jsonl') : path.join(claude, 'projects', 'fixture', 'alpha.jsonl');
                    const start = () => { const c = new Collector(config, store!, () => { }, codex, claude, inbox); c.workCatalog = async () => ({ sessions: [], state: { status: 'watching', sessions: 0 } }); collector = c; return c; };
                    const poll = async (label: string) => { await collector!.poll(); operations.push({ label, seq: store!.seq, status: collector!.snapshot().observer.status }); assert.equal(collector!.snapshot().observer.parseErrors, 0); assert.doesNotMatch(JSON.stringify(collector!.snapshot()), new RegExp(PRIVATE)); assert.doesNotMatch(JSON.stringify(store!.after(0)), new RegExp(PRIVATE)); assert.deepEqual(store!.board(), board); };
                    const reopen = async (label: string) => { await collector!.stop(); collector = undefined; store!.close(); store = new Store(db); start(); await poll(label); };
                    store = new Store(db);
                    store.saveBoard(board);
                    start();
                    await poll('initial-provider-envelopes');
                    const initial = collector!.snapshot();
                    assert.equal(initial.sessions.length, 4);
                    assert.equal(store.seq, 12);
                    assert.deepEqual(new Set(initial.sessions.map(s => s.id)), new Set(['alpha', 'beta', 'claude:alpha', 'claude:beta']));
                    for (const s of initial.sessions) {
                        assert.equal(s.projectId, s.id.endsWith('alpha') ? 'p' : 'q');
                        assert.equal(s.provider, s.id.startsWith('claude:') ? 'claude' : 'codex');
                        assert.equal(s.phase, 'active');
                        assert.deepEqual(s.activeTools, { 'shared-call': 'reading', 'second-call': 'reading' });
                    }
                    const others = JSON.parse(JSON.stringify(initial.sessions.filter(s => s.id !== target).toSorted((a, b) => a.id.localeCompare(b.id)))) as typeof initial.sessions;
                    const assertOthers = () => assert.deepEqual(JSON.parse(JSON.stringify(collector!.snapshot().sessions.filter(s => s.id !== target).toSorted((a, b) => a.id.localeCompare(b.id)))), others);
                    const result = (id: string, second: number, failed: boolean | undefined) => provider === 'codex' ? cx(second, { type: 'item_completed', turn_id: 'turn-alpha', item: { type: 'CommandExecution', id, command: 'Get-Content SAFE.md', ...(failed === undefined ? { status: 'unknown' } : { status: 'completed', exit_code: failed ? 1 : 0 }), aggregated_output: PRIVATE + ' 한글🐱' } }) : { type: 'tool_result', tool_use_id: id, ...(failed === undefined ? {} : { is_error: failed }), content: PRIVATE + ' 한글🐱' };
                    const first = result('shared-call', 5, unknown ? undefined : true), second = result('second-call', 6, false);
                    let complete: Buffer;
                    if (provider === 'codex') {
                        await appendFile(file, raw(first));
                        complete = Buffer.from(raw(second));
                    }
                    else
                        complete = Buffer.from(raw(cl('alpha', projectRoots[0], 'user', 6, [first, second])));
                    const split = complete.indexOf(Buffer.from('한')) + 1;
                    assert(split > 0 && split < complete.length - 1);
                    await appendFile(file, complete.subarray(0, split));
                    await poll('partial-utf8-result');
                    assertOthers();
                    assert.equal(store.after(0).filter(e => e.sessionId === target && e.kind === 'tool.completed').length, provider === 'codex' ? 1 : 0);
                    const partialState = collector!.snapshot().sessions.find(s => s.id === target)!;
                    assert.equal(partialState.phase, 'active');
                    assert('second-call' in partialState.activeTools);
                    if (provider === 'claude')
                        assert('shared-call' in partialState.activeTools);
                    else
                        assert(!('shared-call' in partialState.activeTools));
                    await reopen('reopen-with-partial-provider-record');
                    assertOthers();
                    const append = store!.append.bind(store!);
                    t.mock.method(store!, 'append', (...args: Parameters<Store['append']>) => {
                        const e = args[0];
                        if (armed && !injected && e.sessionId === target && e.kind === 'tool.completed' && e.toolId === 'second-call') {
                            injected = true;
                            if (mode === 'after-commit-before-ack')
                                append(...args);
                            throw Error(PRIVATE + ' synthetic write response failure');
                        }
                        return append(...args);
                    });
                    armed = true;
                    await appendFile(file, complete.subarray(split));
                    await poll('complete-record-with-synthetic-persistence-failure');
                    assert(injected);
                    assert.equal(collector!.snapshot().observer.status, 'error');
                    assertOthers();
                    const committedAtFailure = store!.after(0), resultsAtFailure = committedAtFailure.filter(e => e.sessionId === target && e.kind === 'tool.completed');
                    assert.equal(resultsAtFailure.length, mode === 'before-commit' ? 1 : 2);
                    assert.equal(resultsAtFailure.find(e => e.toolId === 'shared-call')?.outcome, unknown ? 'unknown' : 'failed');
                    await reopen('reopen-and-retry-provider-result');
                    await poll('repeat-without-new-bytes');
                    assertOthers();
                    assert.equal(store!.seq, 14);
                    const recovered = store!.after(0);
                    for (const e of committedAtFailure)
                        assert.deepEqual(recovered.find(v => v.key === e.key), e, 'first durable receipt must survive retry/replay');
                    const results = recovered.filter(e => e.sessionId === target && e.kind === 'tool.completed').toSorted((a, b) => a.seq - b.seq);
                    assert.deepEqual(results.map(e => ({ id: e.toolId, outcome: e.outcome })), [{ id: 'shared-call', outcome: unknown ? 'unknown' : 'failed' }, { id: 'second-call', outcome: 'succeeded' }]);
                    assert(results.every(e => e.evidence.source === (provider === 'codex' ? 'rollout' : 'claude')));
                    assert.equal(results[0].evidence.historical, provider === 'claude');
                    assert.equal(results[1].evidence.historical, true);
                    const current = collector!.snapshot().sessions.find(s => s.id === target)!;
                    assert.equal(current.phase, 'active', 'tool completion alone is not turn return');
                    assert.deepEqual(current.activeTools, {});
                    assert.equal(current.lastOutcome, 'succeeded');
                    const ledger = new AttentionLedger();
                    assert.deepEqual(ledger.snapshot(collector!.snapshot(), false, now), []);
                    assert.deepEqual(ledger.snapshot(collector!.snapshot(), true, now), []);
                    assert.equal(ledger.saved.incidents.filter(i => i.kind === 'failure').length, unknown ? 0 : 1);
                    const reader = new HistoryReader(store!, config, () => now), query = (projectId: string, sessionId = '') => new URLSearchParams({ projectId, sessionId, from: new Date(now - 7200000).toISOString(), to: new Date(now).toISOString() }), page = reader.read(query('p', target));
                    assert.equal(page.records.length, 5);
                    assert(page.records.every(e => e.sessionId === target && e.projectId === 'p' && e.source.kind === (provider === 'codex' ? 'rollout' : 'claude')));
                    assert.deepEqual(page.records.filter(e => e.kind === 'tool.completed').map(e => e.outcome).toSorted(), [unknown ? 'unknown' : 'failed', 'succeeded'].toSorted());
                    assert.equal(reader.read(query('q', target)).records.length, 0);
                    const otherProject = reader.read(query('q'));
                    assert.equal(otherProject.records.length, 6);
                    assert(otherProject.records.every(e => (e.sessionId === 'beta' || e.sessionId === 'claude:beta') && e.source.kind === (e.sessionId.startsWith('claude:') ? 'claude' : 'rollout')));
                    for (const id of ['beta', 'claude:beta'])
                        assert.deepEqual(otherProject.records.filter(e => e.sessionId === id && e.kind === 'tool.started').map(e => e.toolId).toSorted(), ['second-call', 'shared-call']);
                    const bundle = makeHandoff(page, page.records, page.records.map(e => e.seq + ':' + e.key), emptyHandoffNotes(), new Date(now).toISOString()), captured = JSON.stringify(bundle);
                    assert.equal(bundle.version, 2);
                    assert.equal(bundle.selectedCount, 5);
                    assert.doesNotMatch(captured, new RegExp(PRIVATE));
                    assert.match(handoffText(bundle), unknown ? /도구 결과 미확인/ : /도구 실패 기록/);
                    assert.match(handoffText(bundle), /전체 업무 완료와 별도/);
                    await appendFile(file, raw(provider === 'codex' ? cx(8, { type: 'task_complete', turn_id: 'turn-alpha', private_output: PRIVATE }) : cl('alpha', projectRoots[0], 'assistant', 8, [{ type: 'text', text: PRIVATE + ' final answer' }], 'end_turn')));
                    await poll('explicit-provider-return');
                    assertOthers();
                    assert.equal(collector!.snapshot().sessions.find(s => s.id === target)?.phase, 'returned');
                    assert.equal(store!.seq, 15);
                    assert.equal(JSON.stringify(bundle), captured);
                    const finalEvents = store!.after(0);
                    await reopen('final-reopen-no-duplicate');
                    assert.deepEqual(store!.after(0), finalEvents);
                    assertOthers();
                    assert.equal(collector!.snapshot().sessions.find(s => s.id === target)?.phase, 'returned');
                    assert.doesNotMatch(logs.join('\n'), new RegExp(PRIVATE));
                    await writeFile(path.join(root, 'passed.json'), JSON.stringify({ provider, mode, unknown, initial: 12, recovered: 14, final: 15, target, otherSessionIds: others.map(s => s.id), crossProviderRawIds: ['alpha', 'beta'], sharedToolIds: ['shared-call', 'second-call'], operations, results: results.map(e => ({ seq: e.seq, kind: e.kind, toolId: e.toolId, outcome: e.outcome, observedAt: e.observedAt, historical: e.evidence.historical, source: e.evidence.source })), durableHash: createHash('sha256').update(JSON.stringify(finalEvents)).digest('hex'), canaryAbsent: true, boardUnchanged: true, othersUnchanged: true, quietPastReplay: true, logs }, null, 2), { flag: 'wx' });
                }
                catch (error) {
                    await writeFile(path.join(root, 'failure.json'), JSON.stringify({ provider, mode, unknown, db, operations, error: String(error), cause: error instanceof Error ? String(error.cause) : undefined, logs }, null, 2), { flag: 'wx' });
                    throw error;
                }
                finally {
                    await collector?.stop();
                    store?.close();
                }
            });
