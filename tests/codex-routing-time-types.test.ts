import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, appendFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';
import { Collector } from '../server/collector.ts';
import { Store } from '../server/store.ts';
import { HistoryReader } from '../server/history.ts';
import { makeHandoff, emptyHandoffNotes } from '../shared/history.ts';
import { snapshotObservationBoundary } from '../shared/observation-boundary.mjs';
import { AttentionLedger } from '../src/attention-state.ts';
import type { OfficeConfig } from '../shared/contracts.ts';
const row = (v: unknown) => JSON.stringify(v) + '\n', wire = <T>(v: T): T => JSON.parse(JSON.stringify(v));
function setting(form: string, cwd: string, timestamp: unknown) { return { type: form === 'turn_context' ? 'turn_context' : 'event_msg', timestamp, payload: form === 'turn_context' ? { cwd, private: 'PRIVATE_ROUTING_TIME_CANARY' } : { type: 'thread_settings_applied', thread_settings: { cwd }, private: 'PRIVATE_ROUTING_TIME_CANARY' } }; }
for (const form of ['turn_context', 'thread_settings_applied'])
    for (const tail of [false, true])
        test('U020 Codex ' + form + ' routing rejects coerced times tail=' + tail, async (t) => { const root = await mkdtemp(path.join(os.tmpdir(), 'office-codex-route-time-')), home = path.join(root, 'codex'), p = path.join(root, 'p'), q = path.join(root, 'q'), file = path.join(home, 'sessions', 'rollout-fixture.jsonl'); for (const d of [path.dirname(file), p, q])
            await mkdir(d, { recursive: true }); const at = '2026-11-03T00:00:00.000Z', base = '2026-11-03T00:00:01.000Z', badTimes: unknown[] = [['2035-11-03T00:00:00Z'], [['2036-11-03T00:00:00Z']], 2031, 0, null, true, false, {}, { toString: '2037-11-03T00:00:00Z' }, undefined, []], header = row({ type: 'session_meta', payload: { id: 'fixture', cwd: p, timestamp: at } }), padding = tail ? row({ type: 'padding', private: 'PRIVATE_ROUTING_PADDING_CANARY' + 'x'.repeat(2 * 1024 * 1024 + 4096) }) : '', original = header + row(setting(form, p, base)) + padding + badTimes.map(time => row(setting(form, q, time))).join(''); await writeFile(file, original, { flag: 'wx' }); const store = new Store(':memory:'), config: OfficeConfig = { workspaceRoot: root, projects: [p, q].map((root, i) => ({ id: i ? 'q' : 'p', name: i ? 'Q' : 'P', root, floor: i + 1, enabled: true, color: '#123456' })), observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 0, maxSessionsPerProject: 12, maxInitialBytes: 4096 } }, c = new Collector(config, store, () => { }, home, path.join(root, 'claude'), path.join(root, 'inbox')); const trace: unknown[] = []; t.diagnostic(JSON.stringify({ root, form, tail, synthetic: true, preserved: true, externalProviderCalls: false })); try {
            const first = await c.metadata(file);
            assert(first);
            assert.equal(first.meta.cwd, p);
            assert.equal(first.cwdAt, Date.parse(base));
            assert.equal(first.meta.id, 'fixture');
            assert.equal(first.meta.timestamp, at);
            assert.doesNotMatch(JSON.stringify(first), /PRIVATE_ROUTING/);
            assert.deepEqual(await c.metadata(file), first);
            trace.push({ stage: 'first-and-cache', candidate: first });
            await appendFile(file, row(setting(form, q, ['2038-11-03T00:00:00Z'])));
            const changed = await c.metadata(file);
            assert.equal(changed?.meta.cwd, p);
            assert.equal(changed?.cwdAt, Date.parse(base));
            assert.equal(first.meta.cwd, p);
            await appendFile(file, row(setting(form, q, '2040-11-03T09:00:00+09:00')));
            const valid = await c.metadata(file);
            assert.equal(valid?.meta.cwd, q);
            assert.equal(valid?.cwdAt, Date.parse('2040-11-03T00:00:00Z'));
            await appendFile(file, row(setting(form, p, 'Mon, 03 Nov 2025 00:00:00 GMT')));
            const older = await c.metadata(file);
            assert.equal(older?.meta.cwd, q);
            assert.equal(older?.cwdAt, valid?.cwdAt);
            assert.equal(first.meta.cwd, p);
            assert.equal(store.seq, 0);
            assert.equal(c.observer.parseErrors, 0);
            assert.equal((await readFile(file, 'utf8')).slice(0, original.length), original);
            trace.push({ stage: 'changed-cache-and-valid-control', changed, valid, older });
        }
        finally {
            await c.stop();
            store.close();
            await writeFile(path.join(root, 'trace.json'), JSON.stringify(trace, null, 2), { flag: 'wx' });
        } });
for (const form of ['turn_context', 'thread_settings_applied'])
    test('U009/U020 Codex ' + form + ' invalid routing times keep project and evidence across restart', async (t) => { const root = await mkdtemp(path.join(os.tmpdir(), 'office-codex-route-flow-')), home = path.join(root, 'codex'), claude = path.join(root, 'claude'), inbox = path.join(root, 'inbox'), p = path.join(root, 'p'), q = path.join(root, 'q'), file = path.join(home, 'sessions', 'rollout-target.jsonl'), db = path.join(root, 'fixture.sqlite'), origin = Date.now() - 60000, time = (n: number) => new Date(origin + n * 1000).toISOString(); for (const d of [path.dirname(file), claude, inbox, p, q])
        await mkdir(d, { recursive: true }); const config: OfficeConfig = { workspaceRoot: root, projects: [p, q].map((root, i) => ({ id: i ? 'q' : 'p', name: i ? 'Q' : 'P', root, floor: i + 1, enabled: true, color: '#123456' })), observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 0, maxSessionsPerProject: 12, maxInitialBytes: 200000 } }, native = (n: number, payload: unknown) => ({ type: 'event_msg', timestamp: time(n), payload }), PRIVATE = 'PRIVATE_ROUTING_TIME_CANARY'; let store: Store | undefined, c: Collector | undefined; const trace: unknown[] = []; const boot = () => { c = new Collector(config, store!, () => { }, home, claude, inbox); c.workCatalog = async () => ({ sessions: [], state: { status: 'watching', sessions: 0 } }); }; t.diagnostic(JSON.stringify({ root, form, synthetic: true, preserved: true, externalProviderCalls: false })); try {
        await writeFile(file, row({ type: 'session_meta', payload: { id: 'target', cwd: p, timestamp: time(0) } }) + row(native(0, { type: 'task_started', turn_id: 't' })) + row(native(1, { type: 'item_started', turn_id: 't', item: { type: 'CommandExecution', id: 'call', command: 'echo fixture', private: PRIVATE } })), { flag: 'wx' });
        store = new Store(db);
        boot();
        await c!.poll();
        const before = wire(c!.snapshot().sessions.find(s => s.id === 'target')!), stored = wire(store.sessions()), events = wire(store.after(0)), board = JSON.stringify(store.board()), directory = JSON.stringify(store.directory()), ledger = new AttentionLedger();
        assert.equal(before.projectId, 'p');
        assert.ok(Object.hasOwn(before.activeTools, 'call'));
        assert.equal(events.length, 2);
        ledger.snapshot(c!.snapshot(), false);
        await appendFile(file, row(setting(form, q, [time(10)])) + row(setting(form, q, 2031)));
        const original = await readFile(file);
        await delay(2);
        await c!.poll();
        const ignored = c!.snapshot();
        assert.equal(ignored.sessions.find(s => s.id === 'target')?.projectId, 'p');
        assert.deepEqual(wire(ignored.sessions.find(s => s.id === 'target')), before);
        assert.deepEqual(wire(store.sessions()), stored);
        assert.deepEqual(wire(store.after(0)), events);
        assert.deepEqual(ledger.snapshot(ignored, true), []);
        assert.equal(JSON.stringify(store.board()), board);
        assert.equal(JSON.stringify(store.directory()), directory);
        trace.push({ stage: 'invalid-times-kept-original-project', snapshot: snapshotObservationBoundary(ignored), events });
        await appendFile(file, row(setting(form, q, time(20))));
        await delay(2);
        await c!.poll();
        const moved = c!.snapshot().sessions.find(s => s.id === 'target')!;
        assert.equal(moved.projectId, 'q');
        assert.equal(moved.checkout, q);
        assert.equal(moved.phase, before.phase);
        assert.deepEqual(moved.activeTools, before.activeTools);
        assert.equal(moved.lastEventAt, before.lastEventAt);
        assert.equal(store.seq, 2);
        await appendFile(file, row(native(21, { type: 'item_completed', turn_id: 't', item: { type: 'CommandExecution', id: 'call', command: 'echo fixture', status: 'completed', exit_code: 0, aggregated_output: PRIVATE } })) + row(native(22, { type: 'task_complete', turn_id: 't' })));
        await delay(2);
        await c!.poll();
        const done = c!.snapshot(), session = done.sessions.find(s => s.id === 'target')!, all = wire(store.after(0));
        assert.equal(all.length, 4);
        assert.deepEqual(all.slice(0, 2), events);
        assert.ok(all.slice(0, 2).every(e => e.projectId === 'p' && e.evidence.historical));
        assert.ok(all.slice(2).every(e => e.projectId === 'q' && !e.evidence.historical));
        assert.equal(session.projectId, 'q');
        assert.equal(session.phase, 'returned');
        assert.equal(session.lastOutcome, 'succeeded');
        assert.deepEqual(session.activeTools, {});
        assert.deepEqual(ledger.snapshot(done, true), []);
        const reader = new HistoryReader(store, config, () => origin + 120000), params = { sessionId: 'target', from: time(-3600), to: time(120) }, oldPage = reader.read(new URLSearchParams({ ...params, projectId: 'p' })), newPage = reader.read(new URLSearchParams({ ...params, projectId: 'q' }));
        assert.equal(oldPage.records.length, 2);
        assert.equal(newPage.records.length, 2);
        const bundle = makeHandoff(newPage, newPage.records, newPage.records.map(e => e.seq + ':' + e.key), emptyHandoffNotes(), time(120));
        assert.doesNotMatch(JSON.stringify({ boundary: snapshotObservationBoundary(done), oldPage, newPage, bundle }), /PRIVATE_ROUTING/);
        trace.push({ stage: 'valid-explicit-move-then-results', oldPage, newPage, bundle });
        await appendFile(file, row(setting(form, p, time(1))) + row(setting(form, p, [time(1000)])));
        await delay(2);
        await c!.poll();
        assert.equal(c!.snapshot().sessions.find(s => s.id === 'target')?.projectId, 'q');
        assert.equal(store.seq, 4);
        assert.deepEqual((await readFile(file)).subarray(0, original.length), original);
        await c!.stop();
        store.close();
        store = new Store(db);
        boot();
        await c!.poll();
        assert.equal(store.seq, 4);
        assert.deepEqual(wire(store.after(0)), all);
        assert.deepEqual(wire(c!.snapshot().sessions.find(s => s.id === 'target')), wire(session));
        assert.equal(JSON.stringify(store.board()), board);
        assert.equal(JSON.stringify(store.directory()), directory);
        assert.deepEqual(new AttentionLedger(ledger.saved).snapshot(c!.snapshot(), false), []);
        assert.equal(store.db.prepare('PRAGMA integrity_check').get()?.integrity_check, 'ok');
        trace.push({ stage: 'restart', projectId: 'q', seq: store.seq, provenancePreserved: true, replaySilent: true });
    }
    finally {
        try {
            await c?.stop();
        }
        finally {
            store?.close();
            await writeFile(path.join(root, 'trace.json'), JSON.stringify(trace, null, 2), { flag: 'wx' });
        }
    } });
