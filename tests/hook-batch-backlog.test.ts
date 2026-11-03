import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { HookInbox, HOOK_BATCH_LIMIT, HOOK_TTL } from '../server/hooks.ts';
import { hookEnvelope, enqueueHook } from '../scripts/office-hook.mjs';
import { Store } from '../server/store.ts';
import { reduce } from '../server/normalize.ts';
import { HistoryReader } from '../server/history.ts';
import { makeHandoff, emptyHandoffNotes } from '../shared/history.ts';
import { AttentionLedger } from '../src/attention-state.ts';
import type { Session, OfficeConfig, Snapshot } from '../shared/contracts.ts';
const wire = <T>(x: T): T => JSON.parse(JSON.stringify(x)), id = (n: number) => '00000000-0000-0000-0000-' + n.toString(16).padStart(12, '0');
for (const [provider, event] of [['claude', 'PermissionRequest'], ['claude', 'SessionEnd'], ['codex', 'SessionEnd']] as const)
    test('U009 bounded Hook backlog retains unknowns and delivers expected evidence across restart ' + provider + ' ' + event, async (t) => {
        const root = await mkdtemp(path.join(os.tmpdir(), 'office-hook-batch-')), inbox = path.join(root, 'inbox'), checkout = path.join(root, 'p'), other = path.join(root, 'q'), source = path.join(checkout, 'synthetic.jsonl'), db = path.join(root, 'fixture.sqlite'), initialClock = Date.now(), at = new Date(initialClock - 120000).toISOString();
        let clock = initialClock, store: Store | undefined, reader: HookInbox;
        const trace: any[] = [], originals: Record<string, string> = {};
        t.diagnostic(JSON.stringify({ root, provider, event, synthetic: true, preserved: true, productCodeUnchanged: true }));
        try {
            for (const dir of [inbox, checkout, other])
                await mkdir(dir, { recursive: true });
            await writeFile(source, '{"synthetic":true}\n', { flag: 'wx' });
            const session: Session = { id: provider === 'claude' ? 'claude:target' : 'target', provider, projectId: 'p', checkout, version: 'fixture', phase: 'active', activity: 'reading', activeTools: { call: 'reading' }, summary: 'synthetic unchanged', lastEventAt: at, lastObservedAt: at, lastOutcome: 'failed' }, config: OfficeConfig = { workspaceRoot: root, projects: [{ id: 'p', name: 'fixture', root: checkout, floor: 1, enabled: true, color: '#123456' }, { id: 'q', name: 'other fixture', root: other, floor: 2, enabled: true, color: '#654321' }], observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 15000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } };
            const template = hookEnvelope({ session_id: 'target', hook_event_name: event, cwd: checkout, transcript_path: source, tool_name: 'Read', tool_use_id: 'call' }, provider, new Date(initialClock - 120000))!, packet = (n: number, extra: Record<string, unknown> = {}) => ({ ...template, id: id(n), private: 'BATCH_PRIVATE_CANARY', ...extra }), known = [packet(1), ...Array.from({ length: 6 }, (_, n) => packet(300 + n))], unknown = [...Array.from({ length: 2 * HOOK_BATCH_LIMIT + 5 }, (_, n) => packet(10 + n, { sessionId: 'missing-' + n })), packet(250, { cwd: other }), packet(251, { transcript: path.join(other, 'different.jsonl') })], expired = [packet(2, { receivedAt: new Date(initialClock - HOOK_TTL - 1).toISOString() }), packet(240, { receivedAt: new Date(initialClock - HOOK_TTL - 1).toISOString() })], bad = [{ id: id(3), bytes: '{' }, { id: id(241), bytes: '[]' }];
            for (const p of [...known, ...unknown, ...expired]) {
                originals[p.id] = JSON.stringify(p) + '\n';
                assert.equal(await enqueueHook(inbox, p), true);
            }
            for (const p of bad) {
                originals[p.id] = p.bytes;
                await writeFile(path.join(inbox, p.id + '.json'), p.bytes, { flag: 'wx' });
            }
            await writeFile(path.join(root, 'original-bytes.json'), JSON.stringify(originals, null, 2), { flag: 'wx' });
            assert.equal(Object.keys(originals).length, 218);
            assert.equal(unknown.length, 207);
            assert.equal((await readdir(inbox)).length, 218);
            store = new Store(db);
            store.save(session);
            store.saveBoard({ revision: 7, tasks: [], collaborations: [] });
            const before = wire({ sessions: store.sessions(), board: store.board(), directory: store.directory() }), expected = new Set(known.map(p => 'hook:' + p.id)), ledger = new AttentionLedger();
            reader = new HookInbox(inbox, () => clock);
            let rejectedTotal = 0;
            const snapshot = (): Snapshot => ({ workspaceRoot: root, projects: config.projects.map(p => ({ ...p, exists: true, sessionCount: p.id === 'p' ? 1 : 0 })), sessions: store!.sessions(), board: store!.board(), directory: store!.directory(), events: store!.after(0), lastSeq: store!.seq, observer: { mode: 'rollout', status: 'watching', files: 1, parseErrors: 0, unsupported: 0, codexHome: 'fixture', scope: 'synthetic queue only', hooks: reader.state } });
            const poll = async (label: string) => { clock += 17; const rejected = reader.state.rejected; let resolutions = 0; await reader.poll(p => { resolutions++; return HookInbox.matches(p, session, source) ? session : undefined; }, (e, current) => { assert.strictEqual(reduce(current, e), current); store!.append(e, current); }); const delta = reader.state.rejected - rejected; rejectedTotal += delta; const attempts = resolutions + delta; assert(attempts <= HOOK_BATCH_LIMIT, 'no poll processes over100 packets'); assert.equal(reader.state.status, 'watching'); assert.equal(reader.state.pending, (await readdir(inbox)).length); assert.deepEqual(wire({ sessions: store!.sessions(), board: store!.board(), directory: store!.directory() }), before); for (const e of store!.after(0)) {
                assert(expected.has(e.key), 'unknown or malformed evidence must not be stored');
                assert.equal(e.projectId, 'p');
                assert.equal(e.sessionId, session.id);
                assert.equal(e.evidence.source, 'hook');
                assert.equal(e.evidence.historical, true);
                assert.equal(e.kind, event === 'PermissionRequest' ? 'permission.requested' : 'session.ended');
            } assert.deepEqual(ledger.snapshot(snapshot(), false, clock), []); trace.push({ label, clock, resolutions, rejectedDelta: delta, attempts, state: wire(reader.state), seq: store!.seq }); };
            await poll('first-batch');
            assert.equal(store.seq, 1);
            const first = wire(store.after(0)[0]);
            assert.equal(first.key, 'hook:' + known[0].id);
            store.close();
            store = new Store(db);
            reader = new HookInbox(inbox, () => clock);
            await enqueueHook(inbox, known[0]);
            await poll('logical-restart-and-first-id-redelivery');
            assert.deepEqual(wire(store.after(0).find(e => e.key === first.key)), first);
            for (let n = 0; n < 20 && (store.seq < known.length || rejectedTotal < expired.length + bad.length); n++)
                await poll('drain-' + n);
            assert.equal(store.seq, known.length);
            assert.equal(rejectedTotal, 4);
            assert.deepEqual(new Set(store.after(0).map(e => e.key)), expected);
            assert.deepEqual((await readdir(inbox)).sort(), unknown.map(p => p.id + '.json').sort());
            const receipts = wire(store.after(0));
            for (const p of known)
                assert.equal(await enqueueHook(inbox, p), true);
            for (let n = 0; n < 20; n++) {
                if (!(await readdir(inbox)).some(name => known.some(p => name === p.id + '.json')))
                    break;
                await poll('redelivery-' + n);
            }
            assert.deepEqual(wire(store.after(0)), receipts);
            assert.equal(store.seq, 7);
            assert.deepEqual((await readdir(inbox)).sort(), unknown.map(p => p.id + '.json').sort());
            for (let n = 0; n < 3; n++)
                await poll('unknown-only-' + n);
            assert.equal(rejectedTotal, 4);
            assert.deepEqual(wire(store.after(0)), receipts);
            for (const p of unknown)
                assert.equal(await readFile(path.join(inbox, p.id + '.json'), 'utf8'), originals[p.id]);
            assert.deepEqual(JSON.parse(await readFile(path.join(root, 'original-bytes.json'), 'utf8')), originals);
            assert.equal(await readFile(source, 'utf8'), '{"synthetic":true}\n');
            const page = new HistoryReader(store, config, () => clock + 1000).read(new URLSearchParams({ projectId: 'p', sessionId: session.id, from: new Date(initialClock - 86400000).toISOString(), to: new Date(clock + 1000).toISOString() })), bundle = makeHandoff(page, page.records, page.records.map(e => e.seq + ':' + e.key), emptyHandoffNotes(), new Date(clock).toISOString());
            assert.equal(page.records.length, 7);
            assert.deepEqual(new Set(page.records.map(e => e.key)), expected);
            assert.doesNotMatch(JSON.stringify({ page, bundle, events: store.after(0) }), /BATCH_PRIVATE_CANARY|missing-/);
            trace.push({ stage: 'complete', queueInitial: 218, unknownRetained: 207, expectedKeys: [...expected], receipts, page, bundle, rejectedTotal });
        }
        finally {
            store?.close();
            await writeFile(path.join(root, 'trace.json'), JSON.stringify(trace, null, 2), { flag: 'wx' });
        }
    });
