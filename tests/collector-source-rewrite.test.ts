import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, appendFile, readFile, stat, rename } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { Collector } from '../server/collector.ts';
import { Store } from '../server/store.ts';
import { HistoryReader } from '../server/history.ts';
import { makeHandoff, emptyHandoffNotes, handoffText } from '../shared/history.ts';
import { AttentionLedger } from '../src/attention-state.ts';
import type { OfficeConfig, OfficeBoard } from '../shared/contracts.ts';
const PRIVATE = 'SOURCE_REWRITE_PRIVATE_CANARY', wire = <T>(v: T): T => JSON.parse(JSON.stringify(v)), line = (v: unknown) => JSON.stringify(v) + '\n';
for (const provider of ['codex', 'claude'] as const)
    for (const mode of ['truncate-catchup', 'same-size-regrow', 'rename-replace', 'rename-replace-pending'] as const)
        test('selected U009 source rewrite ' + provider + ' ' + mode, async (t) => {
            const root = await mkdtemp(path.join(tmpdir(), 'office-source-rewrite-')), db = path.join(root, 'fixture.sqlite'), codex = path.join(root, 'codex'), claude = path.join(root, 'claude'), inbox = path.join(root, 'inbox'), now = Date.now(), at = (n: number) => new Date(now - 3600000 + n * 1000).toISOString();
            t.diagnostic(JSON.stringify({ root, provider, mode, synthetic: true, preserved: true }));
            let store: Store | undefined, collector: Collector | undefined;
            const steps: unknown[] = [], logs: string[] = [];
            t.mock.method(console, 'error', (...a: unknown[]) => logs.push(a.map(String).join(' ')));
            try {
                for (const p of [path.join(codex, 'sessions'), path.join(claude, 'projects', 'fixture'), inbox, path.join(root, 'p'), path.join(root, 'q')])
                    await mkdir(p, { recursive: true });
                const config: OfficeConfig = { workspaceRoot: root, projects: ['p', 'q'].map((id, i) => ({ id, name: id, root: path.join(root, id), floor: i + 1, enabled: true, color: '#123456' })), observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 86400000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } };
                const cx = (n: number, payload: unknown) => ({ type: 'event_msg', timestamp: at(n), payload });
                const cl = (id: string, project: string, type: string, n: number, content: unknown, extra = {}) => ({ type, sessionId: id, cwd: path.join(root, project), timestamp: at(n), version: 'fixture-only', ...extra, message: { content } });
                const prefix = (id: string, project: string) => provider === 'codex' ? line({ type: 'session_meta', payload: { id, cwd: path.join(root, project), timestamp: at(0), fixture_padding: 'x'.repeat(400) } }) + line(cx(1, { type: 'task_started', turn_id: 'turn-' + id })) : line(cl(id, project, 'user', 1, PRIVATE, { fixture_padding: 'x'.repeat(400) }));
                const start = (id: string, project: string, tool: string) => provider === 'codex' ? line(cx(2, { type: 'item_started', turn_id: 'turn-' + id, item: { type: 'CommandExecution', id: tool, command: 'Get-Content SAFE.md' } })) : line(cl(id, project, 'assistant', 2, [{ type: 'tool_use', id: tool, name: 'Read', input: { file_path: path.join(root, project, 'SAFE.md'), private_input: PRIVATE } }]));
                const fileOf = (id: string) => provider === 'codex' ? path.join(codex, 'sessions', 'rollout-' + id + '.jsonl') : path.join(claude, 'projects', 'fixture', id + '.jsonl');
                for (const [id, project] of [['target', 'p'], ['control', 'q']])
                    await writeFile(fileOf(id), prefix(id, project) + start(id, project, 'call-a'), { flag: 'wx' });
                const file = fileOf('target'), target = provider === 'codex' ? 'target' : 'claude:target', control = provider === 'codex' ? 'control' : 'claude:control', board: OfficeBoard = { revision: 7, tasks: [{ id: 'manual', projectId: 'p', title: '수동 기록 유지', stage: 'implementation', state: 'active', dependsOn: [], acceptanceCriteria: [], completionNote: '', studioSeat: 'document', updatedAt: at(0), source: 'manual', revision: 1 }], collaborations: [] };
                store = new Store(db);
                store.saveBoard(board);
                const boot = () => { collector = new Collector(config, store!, () => { }, codex, claude, inbox); collector.workCatalog = async () => ({ sessions: [], state: { status: 'watching', sessions: 0 } }); };
                boot();
                const poll = async (label: string) => { await collector!.poll(); const s = collector!.snapshot(); steps.push({ label, seq: store!.seq, status: s.observer.status, phase: s.sessions.find(x => x.id === target)?.phase }); assert.equal(s.observer.parseErrors, 0); assert.equal(s.observer.status, 'watching'); assert.deepEqual(store!.board(), board); assert.doesNotMatch(JSON.stringify(s), new RegExp(PRIVATE)); };
                const reopen = async (label: string) => { await collector!.stop(); collector = undefined; store!.close(); store = new Store(db); boot(); await poll(label); };
                await poll('initial');
                const initial = store.after(0), other = wire(collector!.snapshot().sessions.find(s => s.id === control));
                assert.equal(initial.length, 4);
                const originals = await readFile(file), before = await stat(file);
                await writeFile(path.join(root, 'original.jsonl'), originals, { flag: 'wx' });
                const assertPreserved = () => { for (const e of initial)
                    assert.deepEqual(store!.after(0).find(v => v.key === e.key), e); assert.deepEqual(wire(collector!.snapshot().sessions.find(s => s.id === control)), other); assert.deepEqual(store!.board(), board); };
                let tool = 'call-a';
                if (mode === 'truncate-catchup') {
                    // The retained prefix contains explicit turn start, so active is supported; its removed tool is not.
                    await writeFile(file, prefix('target', 'p'));
                    await poll('truncate-to-prefix');
                    assert.equal(collector!.snapshot().sessions.find(s => s.id === target)?.phase, 'active');
                    assert.deepEqual(collector!.snapshot().sessions.find(s => s.id === target)?.activeTools, {});
                    assertPreserved();
                    await reopen('reopen-before-duplicate-catchup');
                    await appendFile(file, start('target', 'p', tool));
                    await poll('restore-duplicate-start');
                    assert.equal(store.seq, 4);
                }
                else {
                    tool = 'call-b';
                    const replacement = Buffer.from(prefix('target', 'p') + start('target', 'p', tool));
                    assert.equal(replacement.length, originals.length);
                    assert.deepEqual(replacement.subarray(0, 256), originals.subarray(0, 256));
                    assert.notDeepEqual(replacement.subarray(-256), originals.subarray(-256));
                    if (mode.startsWith('rename-replace')) {
                        let padding = 0;
                        if (mode === 'rename-replace-pending') {
                            const oldResult = provider === 'codex' ? cx(3, { type: 'item_completed', turn_id: 'turn-target', item: { type: 'CommandExecution', id: 'call-a', exit_code: 9, aggregated_output: PRIVATE + ' 한글🐱' } }) : cl('target', 'p', 'user', 3, [{ type: 'tool_result', tool_use_id: 'call-a', is_error: true, content: PRIVATE + ' 한글🐱' }]);
                            const oldBytes = Buffer.from(line(oldResult)), cut = oldBytes.indexOf(Buffer.from('한')) + 1;
                            assert(cut > 1 && cut < oldBytes.length);
                            await appendFile(file, oldBytes.subarray(0, cut));
                            padding = cut;
                            await poll('unfinished-old-result-before-rename');
                            assert.deepEqual(store.after(0), initial);
                            assert.deepEqual(collector!.snapshot().sessions.find(s => s.id === target)?.activeTools, { 'call-a': 'reading' });
                        }
                        const preimage = await readFile(file), oldIdentity = await stat(file), prepared = file + '.replacement';
                        // Spaces before the new tool record LF keep valid JSON, matching the old
                        // source size even when its last UTF8 record was unfinished. Header and
                        // size therefore cannot explain reset; filesystem identity must change.
                        const nextBytes = Buffer.concat([replacement.subarray(0, -1), Buffer.alloc(padding, 32), Buffer.from('\n')]);
                        assert.equal(nextBytes.length, preimage.length);
                        assert.deepEqual(nextBytes.subarray(0, 256), preimage.subarray(0, 256));
                        await writeFile(prepared, nextBytes, { flag: 'wx' });
                        const archived = path.join(root, 'rotation-preimage.jsonl');
                        await rename(file, archived);
                        await rename(prepared, file);
                        const identity = await stat(file);
                        assert.notEqual(identity.ino, oldIdentity.ino);
                        assert.equal(identity.size, oldIdentity.size);
                        assert.deepEqual(await readFile(archived), preimage);
                        steps.push({ label: 'actual-owned-file-rename', oldInode: String(oldIdentity.ino), newInode: String(identity.ino), bytes: identity.size, pendingBytes: padding, preimageHash: createHash('sha256').update(preimage).digest('hex') });
                        await poll('different-inode-same-header-size-replacement');
                        assert.deepEqual(await readFile(archived), preimage);
                    } else {
                        // Only the test-owned source is truncated/regrown; its preimage is retained separately.
                        await writeFile(file, replacement);
                        const after = await stat(file);
                        assert.equal(after.ino, before.ino);
                        assert.equal(after.birthtimeMs, before.birthtimeMs);
                        assert.equal(after.size, before.size);
                        await poll('same-inode-header-size-rewrite');
                    }
                    const expectedAfterReplacement = mode.startsWith('rename-replace') ? 6 : 5;
                    assert.equal(store.after(0).length, expectedAfterReplacement); // New filesystem identity is part of the source key.
                    if (mode.startsWith('rename-replace')) {
                        const added = store.after(0).filter(e => !initial.some(old => old.key === e.key));
                        assert.deepEqual(added.map(e => e.kind), ['turn.started', 'tool.started']);
                        assert(added.every(e => e.sessionId === target && e.projectId === 'p' && e.evidence.historical));
                        assert.equal(added[1].toolId, tool);
                    }
                }
                assertPreserved();
                let current = collector!.snapshot().sessions.find(s => s.id === target)!;
                assert.equal(current.phase, 'active');
                assert.deepEqual(current.activeTools, { [tool]: 'reading' });
                assert.equal(current.lastOutcome, undefined);
                const ledger = new AttentionLedger();
                assert.deepEqual(ledger.snapshot(collector!.snapshot(), false, now), []);
                const result = provider === 'codex' ? cx(3, { type: 'item_completed', turn_id: 'turn-target', item: { type: 'CommandExecution', id: tool, command: 'Get-Content SAFE.md', status: 'completed', exit_code: 9, aggregated_output: PRIVATE + ' 한글🐱' } }) : cl('target', 'p', 'user', 3, [{ type: 'tool_result', tool_use_id: tool, is_error: true, content: PRIVATE + ' 한글🐱' }]);
                const bytes = Buffer.from(line(result)), split = bytes.indexOf(Buffer.from('한')) + 1;
                assert(split > 1);
                await appendFile(file, bytes.subarray(0, split));
                await poll('partial-result');
                assert.equal(store.after(0).filter(e => e.kind === 'tool.completed').length, 0);
                await reopen('reopen-with-partial-result');
                assertPreserved();
                assert.deepEqual(collector!.snapshot().sessions.find(s => s.id === target)?.activeTools, { [tool]: 'reading' });
                await appendFile(file, bytes.subarray(split));
                await poll('complete-result');
                assertPreserved();
                current = collector!.snapshot().sessions.find(s => s.id === target)!;
                assert.equal(current.phase, 'active');
                assert.deepEqual(current.activeTools, {});
                assert.equal(current.lastOutcome, 'failed');
                assert.deepEqual(ledger.snapshot(collector!.snapshot(), true, now), []);
                assert.equal(ledger.saved.incidents.filter(i => i.kind === 'failure').length, 1);
                const events = store.after(0), results = events.filter(e => e.kind === 'tool.completed');
                assert.equal(results.length, 1);
                assert.equal(results[0].toolId, tool);
                assert.equal(results[0].outcome, 'failed');
                assert.equal(results[0].evidence.historical, true);
                assert.equal(new Set(events.map(e => e.key)).size, events.length);
                const page = new HistoryReader(store, config, () => now).read(new URLSearchParams({ projectId: 'p', sessionId: target, from: new Date(now - 7200000).toISOString(), to: new Date(now).toISOString() }));
                assert.equal(page.records.length, mode === 'truncate-catchup' ? 3 : mode.startsWith('rename-replace') ? 5 : 4);
                assert.equal(page.records.filter(e => e.kind === 'tool.completed').length, 1);
                assert(page.records.every(e => e.projectId === 'p' && e.sessionId === target));
                const bundle = makeHandoff(page, page.records, page.records.map(e => e.seq + ':' + e.key), emptyHandoffNotes(), new Date(now).toISOString());
                assert.doesNotMatch(JSON.stringify(bundle), new RegExp(PRIVATE));
                assert.match(handoffText(bundle), /도구 실패 기록/);
                const captured = JSON.stringify(bundle);
                for (const e of initial.filter(e => e.sessionId === target)) {
                    const r = page.records.find(r => r.key === e.key)!;
                    assert(r);
                    assert.equal(r.observedAt, e.observedAt);
                    assert.equal(r.source.historical, e.evidence.historical);
                }
                await poll('repeat-no-new-bytes');
                assert.deepEqual(store.after(0), events);
                assertPreserved();
                await reopen('final-restart');
                assert.deepEqual(store.after(0), events);
                assertPreserved();
                assert.equal(collector!.snapshot().sessions.find(s => s.id === target)?.lastOutcome, 'failed');
                assert.doesNotMatch(logs.join('\n'), new RegExp(PRIVATE));
                assert.equal(JSON.stringify(bundle), captured);
                assert.equal(collector!.snapshot().sessions.find(s => s.id === target)?.projectionRecovery, undefined);
                assert.deepEqual(await readFile(path.join(root, 'original.jsonl')), originals);
                await writeFile(path.join(root, 'final-source.jsonl'), await readFile(file), { flag: 'wx' });
                await writeFile(path.join(root, 'passed.json'), JSON.stringify({ provider, mode, root, initial: 4, final: events.length, firstReceiptsPreserved: true, controlUnchanged: true, boardUnchanged: true, quietPastReplay: true, partialResultHistorical: true, historyCount: page.records.length, originalHash: createHash('sha256').update(originals).digest('hex'), steps, logs }, null, 2), { flag: 'wx' });
            }
            catch (error) {
                await writeFile(path.join(root, 'failure.json'), JSON.stringify({ provider, mode, root, error: String(error), steps, logs }, null, 2), { flag: 'wx' });
                throw error;
            }
            finally {
                const errors: string[] = [];
                await collector?.stop().catch(e => errors.push(String(e)));
                try { store?.close(); } catch (e) { errors.push(String(e)); }
                await writeFile(path.join(root, 'cleanup.json'), JSON.stringify({ errors, collectorStopped: true, storeCloseAttempted: true, noServersOrWorkers: true }, null, 2), { flag: 'wx' });
                assert.deepEqual(errors, []);
            }
        });
