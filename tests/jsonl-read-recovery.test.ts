import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, appendFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';
import { lockJsonlRead } from './fixtures/jsonl-read-lock.ts';
import { Store } from '../server/store.ts';
import { Collector } from '../server/collector.ts';
import { HistoryReader } from '../server/history.ts';
import { makeHandoff, emptyHandoffNotes } from '../shared/history.ts';
import { AttentionLedger } from '../src/attention-state.ts';
import { snapshotObservationBoundary } from '../shared/observation-boundary.mjs';
import type { OfficeConfig } from '../shared/contracts.ts';
const wire = <T>(v: T): T => JSON.parse(JSON.stringify(v));
for (const provider of ['codex', 'claude'] as const)
    for (const reopen of [false, true])
        test('U009 actual Windows JSONL read denial ' + provider + ' reopen=' + reopen, { skip: process.platform !== 'win32', timeout: 45000 }, async (t) => { const root = await mkdtemp(path.join(os.tmpdir(), 'office-jsonl-read-')), codex = path.join(root, 'codex'), claude = path.join(root, 'claude'), inbox = path.join(root, 'inbox'), checkout = path.join(root, 'p'), folder = provider === 'codex' ? path.join(codex, 'sessions') : path.join(claude, 'projects', 'fixture'), file = path.join(folder, provider === 'codex' ? 'rollout-target.jsonl' : 'target.jsonl'), otherFile = path.join(folder, provider === 'codex' ? 'rollout-other.jsonl' : 'other.jsonl'), db = path.join(root, 'fixture.sqlite'), origin = Date.now() - 60000, time = (n: number) => new Date(origin + n * 1000).toISOString(), sid = provider === 'codex' ? 'target' : 'claude:target', otherId = provider === 'codex' ? 'other' : 'claude:other', PRIVATE = 'PRIVATE_JSONL_READ_CANARY'; for (const p of [folder, codex, claude, inbox, checkout])
            await mkdir(p, { recursive: true }); const config: OfficeConfig = { workspaceRoot: root, projects: [{ id: 'p', name: 'P', root: checkout, floor: 1, enabled: true, color: '#123456' }], observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 86400000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } }, row = (id: string, n: number, type: string, value: any) => JSON.stringify(provider === 'codex' ? { type, timestamp: time(n), payload: value } : { sessionId: id, cwd: checkout, version: 'synthetic', type, timestamp: time(n), message: value }) + '\n', start = (id: string, n: number) => row(id, n, provider === 'codex' ? 'event_msg' : 'user', provider === 'codex' ? { type: 'task_started', turn_id: 'turn-' + id } : { content: PRIVATE }), tool = (id: string, n: number, call: string) => row(id, n, provider === 'codex' ? 'event_msg' : 'assistant', provider === 'codex' ? { type: 'item_started', turn_id: 'turn-' + id, item: { type: 'CommandExecution', id: call, command: 'echo fixture' } } : { content: [{ type: 'tool_use', id: call, name: 'Read', input: { file_path: path.join(checkout, 'fixture.ts') } }], stop_reason: 'tool_use' }), result = (n: number, call: string) => row('target', n, provider === 'codex' ? 'event_msg' : 'user', provider === 'codex' ? { type: 'item_completed', turn_id: 'turn-target', item: { type: 'CommandExecution', id: call, command: 'echo fixture', status: 'failed', exit_code: 1, aggregated_output: PRIVATE + '한글🐱' } } : { content: [{ type: 'tool_result', tool_use_id: call, is_error: true, content: PRIVATE + '한글🐱' }] }), returned = (id: string, n: number) => row(id, n, provider === 'codex' ? 'event_msg' : 'assistant', provider === 'codex' ? { type: 'task_complete', turn_id: 'turn-' + id } : { content: [{ type: 'text', text: PRIVATE }], stop_reason: 'end_turn' }), prefix = (id: string) => provider === 'codex' ? JSON.stringify({ type: 'session_meta', payload: { id, cwd: checkout, timestamp: time(0) } }) + '\n' : ''; let store: Store | undefined, collector: Collector | undefined, lease: Awaited<ReturnType<typeof lockJsonlRead>> | undefined; const trace: unknown[] = []; const boot = () => { collector = new Collector(config, store!, () => { }, codex, claude, inbox); collector.workCatalog = async () => ({ sessions: [], state: { status: 'watching', sessions: 0 } }); }; t.diagnostic(JSON.stringify({ root, provider, reopen, synthetic: true, actualWindowsReadDenial: true, externalProviderCalls: false, preserved: true })); try {
            await writeFile(file, prefix('target') + start('target', 0) + tool('target', 1, 'call'), { flag: 'wx' });
            await writeFile(otherFile, prefix('other') + start('other', 0) + returned('other', 1), { flag: 'wx' });
            store = new Store(db);
            boot();
            await collector!.poll();
            const initial = wire(collector!.snapshot()), initialEvents = wire(store.after(0)), target = initial.sessions.find(s => s.id === sid)!, other = initial.sessions.find(s => s.id === otherId)!, board = JSON.stringify(store.board()), directory = JSON.stringify(store.directory()), ledger = new AttentionLedger();
            assert.equal(initialEvents.length, 4);
            assert.ok(Object.hasOwn(target.activeTools, 'call'));
            const storedTarget = wire(store.sessions().find(s => s.id === sid));
    ledger.snapshot(initial, false);
            const bytes = Buffer.from(result(2, 'call')), split = bytes.indexOf(Buffer.from('한')) + 1;
            assert(split > 0);
            await appendFile(file, bytes.subarray(0, split));
            await collector!.poll();
            assert.equal(store.seq, 4);
            const parked = collector!.tailers.get(file)!, offset = parked.offset;
            await appendFile(file, Buffer.concat([bytes.subarray(split), Buffer.from(returned('target', 3))]));
            const original = await readFile(file);
            await writeFile(path.join(root, 'source-before-lock.bin'), original, { flag: 'wx' });
            lease = await lockJsonlRead(root, file);
            trace.push({ lease: lease.identity });
            let ioCode = '';
            await assert.rejects(readFile(file), error => { ioCode = String((error as NodeJS.ErrnoException).code); return ['EBUSY', 'EACCES', 'EPERM'].includes(ioCode); });
            await collector!.poll();
            assert.equal(collector!.snapshot().observer.status, 'error');
            assert.equal(parked.offset, offset);
            assert.equal(store.seq, 4);
            assert.deepEqual(wire(store.after(0)), initialEvents);
            assert.deepEqual(wire(store.sessions().find(s => s.id === sid)), storedTarget);
            trace.push({ case: 'established-reader-denied', ioCode, offset, eventsUnchanged: true });
            if (reopen) {
                await collector!.stop();
                store.close();
                store = new Store(db);
                boot();
            }
            config.observer.discoveryMs = 0;
            await delay(2);
            const successfulBefore = collector!.snapshot().observer.health?.local.lastSuccessfulCheckAt;
            await collector!.poll();
            const denied = collector!.snapshot();
            assert.equal(denied.observer.status, 'error', 'unreadable metadata must not become healthy no-data');
            assert(denied.observer.health!.local.issues.includes('discovery-failed'));
            assert.equal(denied.observer.parseErrors, 0, 'filesystem failure is not malformed JSON');
            assert.equal(denied.observer.health!.local.lastSuccessfulCheckAt, successfulBefore);
            assert.equal(denied.sessions.some(s => s.id === sid), false);
            assert.deepEqual(wire(denied.sessions.find(s => s.id === otherId)), wire(other));
            assert.deepEqual(wire(store.after(0)), initialEvents);
            assert.equal(JSON.stringify(store.board()), board);
            assert.equal(JSON.stringify(store.directory()), directory);
            assert.deepEqual(ledger.snapshot(denied, true), []);
            trace.push({ case: 'discovery-denied', snapshot: snapshotObservationBoundary(denied), parseErrors: 0 });
            trace.push({ released: await lease.release() });
            lease = undefined;
            await delay(2);
            await collector!.poll();
            const restored = collector!.snapshot(), recovered = restored.sessions.find(s => s.id === sid)!;
            assert.equal(restored.observer.status, 'watching');
            assert.equal(recovered.phase, 'returned');
            assert.equal(recovered.lastOutcome, 'failed');
            assert.deepEqual(recovered.activeTools, {});
            const after = wire(store.after(0));
            assert.equal(after.length, 6);
            assert.deepEqual(after.slice(0, 4), initialEvents);
            const added = after.slice(4);
            assert.ok(added.every(e => e.evidence.historical));
            assert.equal(added.filter(e => e.kind === 'tool.completed').length, 1);
            assert.deepEqual(ledger.snapshot(restored, true), []);
            assert.deepEqual((await readFile(file)).subarray(0, original.length), original);
            await appendFile(file, start('target', 5) + tool('target', 6, 'fresh') + result(7, 'fresh') + returned('target', 8));
            await delay(2);
            await collector!.poll();
            const live = collector!.snapshot(), events = wire(store.after(0));
            assert.equal(events.length, 10);
            assert.ok(events.slice(6).every(e => !e.evidence.historical));
            const alerts = ledger.snapshot(live, true);
            assert.equal(alerts.filter(i => i.kind === 'failure').length, 1);
            assert.deepEqual(ledger.snapshot(live, true), []);
            const params = { projectId: 'p', sessionId: sid, from: time(-3600), to: time(120) }, page = new HistoryReader(store, config, () => origin + 120000).read(new URLSearchParams(params));
            assert.equal(page.records.length, 8);
            assert.equal(page.records.filter(e => e.kind === 'tool.completed').length, 2);
            const bundle = makeHandoff(page, page.records, page.records.map(e => e.seq + ':' + e.key), emptyHandoffNotes(), time(120));
            assert.doesNotMatch(JSON.stringify({ boundary: snapshotObservationBoundary(live), page, bundle, alerts }), /PRIVATE_JSONL_READ_CANARY/);
            trace.push({ case: 'recovered-then-live', page, bundle, alerts, events });
            const last = wire(live.sessions);
            await collector!.stop();
            store.close();
            store = new Store(db);
            boot();
            await collector!.poll();
            assert.equal(store.seq, 10);
            assert.deepEqual(wire(store.after(0)), events);
            assert.deepEqual(wire(collector!.snapshot().sessions), last);
            assert.deepEqual(new AttentionLedger(ledger.saved).snapshot(collector!.snapshot(), false), []);
            assert.equal(JSON.stringify(store.board()), board);
            assert.equal(JSON.stringify(store.directory()), directory);
            assert.equal(store.db.prepare('PRAGMA integrity_check').get()?.integrity_check, 'ok');
            trace.push({ case: 'final-restart', seq: store.seq, replaySilent: true });
        }
        finally {
            try {
                if (lease)
                    trace.push({ finallyReleased: await lease.release() });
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
        } });
