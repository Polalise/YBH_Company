import { test } from 'node:test';
import assert from 'node:assert/strict';
import fsp, { mkdtemp, mkdir, writeFile, appendFile, readFile } from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { Collector } from '../server/collector.ts';
import { Store } from '../server/store.ts';
import { HistoryReader } from '../server/history.ts';
import { makeHandoff, emptyHandoffNotes } from '../shared/history.ts';
import { AttentionLedger } from '../src/attention-state.ts';
import { snapshotObservationBoundary } from '../shared/observation-boundary.mjs';
import type { OfficeConfig, OfficeBoard } from '../shared/contracts.ts';
const PRIVATE = 'PRIVATE_DISCOVERY_DIRECTORY_CANARY', wire = <T>(v: T): T => JSON.parse(JSON.stringify(v)), line = (v: unknown) => JSON.stringify(v) + '\n';
for (const shape of ['codex-child', 'claude-project', 'claude-subagents'] as const)
    for (const reopen of [false, true])
        test('U009/U004 sibling discovery survives synthetic directory denial ' + shape + ' reopen=' + reopen, async (t) => {
            const root = await mkdtemp(path.join(tmpdir(), 'office-discovery-siblings-')), codex = path.join(root, 'codex'), claude = path.join(root, 'claude'), inbox = path.join(root, 'inbox'), db = path.join(root, 'fixture.sqlite'), provider = shape === 'codex-child' ? 'codex' : 'claude', at = (n: number) => new Date(origin + n * 1000).toISOString(), origin = Date.now() - 3600000;
            const badDir = shape === 'codex-child' ? path.join(codex, 'sessions', 'blocked') : shape === 'claude-project' ? path.join(claude, 'projects', 'blocked') : path.join(claude, 'projects', 'fixture', 'parent', 'subagents');
            const goodDir = shape === 'codex-child' ? path.join(codex, 'sessions', 'healthy') : path.join(claude, 'projects', shape === 'claude-project' ? 'healthy' : 'fixture');
            const badFile = path.join(badDir, shape === 'codex-child' ? 'rollout-target.jsonl' : shape === 'claude-subagents' ? 'agent-target.jsonl' : 'target.jsonl'), goodFile = path.join(goodDir, provider === 'codex' ? 'rollout-control.jsonl' : 'control.jsonl');
            const target = provider === 'codex' ? 'target' : shape === 'claude-subagents' ? 'claude:parent:agent-target' : 'claude:target', control = provider === 'codex' ? 'control' : 'claude:control';
            for (const p of [badDir, goodDir, path.join(codex, 'sessions'), path.join(claude, 'projects'), inbox, path.join(root, 'p'), path.join(root, 'q')]) await mkdir(p, { recursive: true });
            const config: OfficeConfig = { workspaceRoot: root, projects: ['p', 'q'].map((id, i) => ({ id, name: id, root: path.join(root, id), floor: i + 1, enabled: true, color: '#123456' })), observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 0, maxSessionsPerProject: 12, maxInitialBytes: 200000 } };
            const row = (id: string, project: string, n: number, type: string, payload: unknown) => provider === 'codex' ? { type, timestamp: at(n), payload } : { type, sessionId: id, cwd: path.join(root, project), timestamp: at(n), version: 'synthetic', message: payload };
            const prefix = (id: string, project: string) => (provider === 'codex' ? line({ type: 'session_meta', payload: { id, cwd: path.join(root, project), timestamp: at(0) } }) : '') + line(row(id, project, 0, provider === 'codex' ? 'event_msg' : 'user', provider === 'codex' ? { type: 'task_started', turn_id: 'turn-' + id } : { content: PRIVATE })) + line(row(id, project, 1, provider === 'codex' ? 'event_msg' : 'assistant', provider === 'codex' ? { type: 'item_started', turn_id: 'turn-' + id, item: { type: 'CommandExecution', id: 'call', command: 'echo fixture' } } : { content: [{ type: 'tool_use', id: 'call', name: 'Read', input: { file_path: 'fixture.ts' } }], stop_reason: 'tool_use' }));
            const tail = (id: string, project: string, fail: boolean) => line(row(id, project, 2, provider === 'codex' ? 'event_msg' : 'user', provider === 'codex' ? { type: 'item_completed', turn_id: 'turn-' + id, item: { type: 'CommandExecution', id: 'call', exit_code: fail ? 1 : 0, aggregated_output: PRIVATE } } : { content: [{ type: 'tool_result', tool_use_id: 'call', is_error: fail, content: PRIVATE }] })) + line(row(id, project, 3, provider === 'codex' ? 'event_msg' : 'assistant', provider === 'codex' ? { type: 'task_complete', turn_id: 'turn-' + id } : { content: [{ type: 'text', text: PRIVATE }], stop_reason: 'end_turn' }));
            let store: Store | undefined, collector: Collector | undefined, denied = false, hits = 0, injectedCode = 'EACCES';
            const trace: unknown[] = [], boot = () => { collector = new Collector(config, store!, () => {}, codex, claude, inbox); collector.workCatalog = async () => ({ sessions: [], state: { status: 'watching', sessions: 0 } }); }, poll = async () => { await delay(2); await collector!.poll(); };
            t.diagnostic(JSON.stringify({ root, shape, reopen, syntheticDirectoryError: true, actualOSDenial: false, preserved: true }));
            try {
                await writeFile(badFile, prefix('target', 'p'), { flag: 'wx' }); await writeFile(goodFile, prefix('control', 'q'), { flag: 'wx' });
                store = new Store(db);
                const board: OfficeBoard = { revision: 7, tasks: [{ id: 'manual', projectId: 'p', title: 'manual synthetic', studioSeat: 'document', stage: 'implementation', state: 'active', dependsOn: [], acceptanceCriteria: [], completionNote: '', updatedAt: at(0), source: 'manual', revision: 1 }], collaborations: [] }; store.saveBoard(board); boot(); await poll();
                const first = wire(store.after(0)), directory = wire(store.directory()), savedTarget = wire(store.sessions().find(s => s.id === target));
                assert.equal(first.length, 4); assert(collector!.snapshot().sessions.some(s => s.id === control)); assert(savedTarget);
                const ledger = new AttentionLedger(); ledger.snapshot(collector!.snapshot(), false);
                await appendFile(badFile, tail('target', 'p', true)); await appendFile(goodFile, tail('control', 'q', false));
                const badOriginal = await readFile(badFile), goodOriginal = await readFile(goodFile); await writeFile(path.join(root, 'target-original.jsonl'), badOriginal, { flag: 'wx' }); await writeFile(path.join(root, 'control-original.jsonl'), goodOriginal, { flag: 'wx' });
                if (reopen) { await collector!.stop(); store.close(); store = new Store(db); boot(); }
                const lastSuccess = collector!.snapshot().observer.health?.local.lastSuccessfulCheckAt;
                const originalRead = fsp.readdir;
                t.mock.method(fsp, 'readdir', ((dir: unknown, ...args: unknown[]) => { if (denied && path.resolve(String(dir)) === badDir) { hits++; return Promise.reject(Object.assign(Error(PRIVATE), { code: injectedCode, path: badDir })); } return Reflect.apply(originalRead, fsp, [dir, ...args]); }) as typeof fsp.readdir);
                syncBuiltinESMExports(); denied = true;
                if (shape === 'codex-child') {
                    await assert.rejects(collector!.files(path.join(codex, 'sessions')), { code: 'EACCES' });
                    injectedCode = 'ENOENT';
                    await assert.rejects(collector!.files(path.join(codex, 'sessions')), { code: 'ENOENT' }); // No callback: retain the direct caller's preexisting rejection contract.
                    injectedCode = 'EACCES';
                }
                await poll();
                const partial = collector!.snapshot(); trace.push({ stage: 'directory-denied', hits, snapshot: snapshotObservationBoundary(partial), seq: store.seq });
                assert(hits > 0, 'named readdir binding must receive the injected child error');
                assert.equal(partial.observer.status, 'error'); assert(partial.observer.health!.local.issues.includes('discovery-failed')); assert.equal(partial.observer.parseErrors, 0); assert.equal(partial.observer.health!.local.lastSuccessfulCheckAt, lastSuccess);
                assert(partial.sessions.some(s => s.id === control), 'readable sibling must remain selected despite child failure'); assert(!partial.sessions.some(s => s.id === target));
                assert.equal(partial.sessions.find(s => s.id === control)?.phase, 'returned'); assert.equal(partial.sessions.find(s => s.id === control)?.lastOutcome, 'succeeded');
                assert.equal(store.after(0).length, 6); assert.deepEqual(wire(store.after(0).slice(0, 4)), first); assert.deepEqual(wire(store.sessions().find(s => s.id === target)), savedTarget); assert.deepEqual(store.board(), board); assert.deepEqual(wire(store.directory()), directory);
                assert.doesNotMatch(JSON.stringify(partial), new RegExp(PRIVATE)); assert.deepEqual(ledger.snapshot(partial, true), []);
                const deniedHits = hits; await poll(); assert(hits > deniedHits); assert.equal(store.after(0).length, 6);
                denied = false; await poll(); const restored = collector!.snapshot(), events = wire(store.after(0)); trace.push({ stage: 'recovered', snapshot: snapshotObservationBoundary(restored), seq: store.seq });
                assert.equal(restored.observer.status, 'watching'); assert.equal(restored.observer.parseErrors, 0); assert.equal(restored.sessions.find(s => s.id === target)?.phase, 'returned'); assert.equal(restored.sessions.find(s => s.id === target)?.lastOutcome, 'failed'); assert.equal(events.length, 8); assert.deepEqual(events.slice(0, 4), first); assert(events.slice(6).every(e => e.evidence.historical)); assert.deepEqual(ledger.snapshot(restored, true), []);
                const page = new HistoryReader(store, config, () => origin + 120000).read(new URLSearchParams({ projectId: 'p', sessionId: target, from: at(-60), to: at(60) })); assert.equal(page.records.length, 4); assert(page.records.every(e => e.projectId === 'p' && e.sessionId === target)); const bundle = makeHandoff(page, page.records, page.records.map(e => e.seq + ':' + e.key), emptyHandoffNotes(), at(60)); assert.doesNotMatch(JSON.stringify(bundle), new RegExp(PRIVATE));
                await collector!.stop(); store.close(); store = new Store(db); boot(); await poll(); assert.deepEqual(wire(store.after(0)), events); assert.deepEqual(store.board(), board); assert.deepEqual(wire(store.directory()), directory); assert.deepEqual(await readFile(badFile), badOriginal); assert.deepEqual(await readFile(goodFile), goodOriginal);
                await writeFile(path.join(root, 'passed.json'), JSON.stringify({ shape, reopen, injectedCode: 'EACCES', actualOSDenial: false, hits, initial: 4, duringDenial: 6, final: 8, historyTarget: 4, trace }, null, 2), { flag: 'wx' });
            } catch (error) { await writeFile(path.join(root, 'failure.json'), JSON.stringify({ shape, reopen, hits, error: String(error), trace }, null, 2), { flag: 'wx' }); throw error; }
            finally { t.mock.restoreAll(); syncBuiltinESMExports(); const errors: string[] = []; await collector?.stop().catch(e => errors.push(String(e))); try { store?.close(); } catch (e) { errors.push(String(e)); } await writeFile(path.join(root, 'cleanup.json'), JSON.stringify({ errors, noServersOrWorkers: true, mocksRestored: true }, null, 2), { flag: 'wx' }); assert.deepEqual(errors, []); }
        });
