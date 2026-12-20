import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, appendFile, readFile, readdir, open } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { Collector } from '../server/collector.ts';
import { Store } from '../server/store.ts';
import { HistoryReader } from '../server/history.ts';
import { hookEnvelope, enqueueHook } from '../scripts/office-hook.mjs';
import { makeHandoff, emptyHandoffNotes } from '../shared/history.ts';
import { snapshotObservationBoundary } from '../shared/observation-boundary.mjs';
import { AttentionLedger } from '../src/attention-state.ts';
import { lockHookRead } from './fixtures/hook-read-lock.ts';
import type { OfficeConfig } from '../shared/contracts.ts';
const wire = <T>(v: T): T => JSON.parse(JSON.stringify(v));
for (const [provider, event] of [['claude', 'PermissionRequest'], ['claude', 'SessionEnd'], ['codex', 'SessionEnd']] as const)
    test('U009 Hook read refusal preserves prefix and delivers readable sibling ' + provider + ' ' + event, { skip: process.platform !== 'win32' }, async (t) => {
        const root = await mkdtemp(path.join(os.tmpdir(), 'office-hook-read-progress-')), codex = path.join(root, 'codex'), claude = path.join(root, 'claude'), checkout = path.join(root, 'p'), inbox = path.join(root, 'inbox'), db = path.join(root, 'fixture.sqlite'), now = Date.now(), at = (n: number) => new Date(now - 3600000 + n * 1000).toISOString();
        let store: Store | undefined, collector: Collector | undefined, lease: Awaited<ReturnType<typeof lockHookRead>> | undefined;
        const trace: any[] = [];
        t.diagnostic(JSON.stringify({ root, provider, event, synthetic: true, preserved: true, actualWindowsReadSharingRefusal: true }));
        try {
            for (const dir of [path.join(codex, 'sessions'), path.join(claude, 'projects', 'fixture'), checkout, inbox])
                await mkdir(dir, { recursive: true });
            const file = provider === 'codex' ? path.join(codex, 'sessions', 'rollout-target.jsonl') : path.join(claude, 'projects', 'fixture', 'target.jsonl'), row = (type: string, n: number, content: unknown) => ({ type, cwd: checkout, sessionId: 'target', timestamp: at(n), message: { content } }), rows = provider === 'codex' ? [{ type: 'session_meta', payload: { id: 'target', cwd: checkout, timestamp: at(0) } }, { type: 'event_msg', timestamp: at(1), payload: { type: 'task_started', turn_id: 'turn' } }, { type: 'event_msg', timestamp: at(2), payload: { type: 'item_started', turn_id: 'turn', item: { type: 'CommandExecution', id: 'call', command: 'Get-Content SAFE.md' } } }] : [row('user', 1, 'HOOK_READ_PROGRESS_PRIVATE_CANARY'), row('assistant', 2, [{ type: 'tool_use', name: 'Read', id: 'call', input: { file_path: path.join(checkout, 'SAFE.md') } }])], encode = (x: unknown) => JSON.stringify(x) + '\n', source = rows.map(encode).join('');
            await writeFile(file, source, { flag: 'wx' });
            await writeFile(path.join(root, 'source-original.jsonl'), source, { flag: 'wx' });
            const config: OfficeConfig = { workspaceRoot: root, projects: [{ id: 'p', name: 'fixture', root: checkout, floor: 1, enabled: true, color: '#123456' }], observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 86400000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } }, boot = () => { collector = new Collector(config, store!, () => { }, codex, claude, inbox); collector.workCatalog = async () => ({ sessions: [], state: { status: 'watching', sessions: 0 } }); };
            store = new Store(db);
            store.saveBoard({ revision: 7, tasks: [], collaborations: [] });
            boot();
            await collector!.poll();
            const before = wire({ sessions: store.sessions(), board: store.board(), directory: store.directory() }), initialSeq = store.seq, ledger = new AttentionLedger();
            assert.deepEqual(ledger.snapshot(collector!.snapshot(), false, now), []);
            const template = hookEnvelope({ session_id: 'target', hook_event_name: event, cwd: checkout, transcript_path: file, tool_name: 'Read', tool_use_id: 'call' }, provider, new Date(now - 120000))!, blocked = { ...template, id: '00000000-0000-0000-0000-000000000000', private: 'HOOK_READ_PROGRESS_PRIVATE_CANARY' }, healthy = { ...template, id: 'ffffffff-ffff-ffff-ffff-ffffffffffff', private: 'HOOK_READ_PROGRESS_PRIVATE_CANARY' }, blockedBytes = JSON.stringify(blocked), healthyBytes = JSON.stringify(healthy), queued = path.join(inbox, blocked.id + '.json');
            await writeFile(path.join(root, 'blocked-original.json'), blockedBytes, { flag: 'wx' });
            await writeFile(path.join(root, 'healthy-original.json'), healthyBytes, { flag: 'wx' });
            await writeFile(queued, blockedBytes, { flag: 'wx' });
            await writeFile(path.join(inbox, healthy.id + '.json'), healthyBytes, { flag: 'wx' });
            lease = await lockHookRead(root, queued);
            let readProbe = '';
            try {
                const h = await open(queued, 'r');
                await h.close();
            }
            catch (e) {
                readProbe = (e as NodeJS.ErrnoException).code || '';
            }
            assert(['EBUSY', 'EPERM', 'EACCES'].includes(readProbe));
            trace.push({ identity: lease.identity, readProbe });
            await collector!.poll();
            trace.push({ stage: 'first-refusal', seq: store.seq, hooks: collector!.snapshot().observer.hooks, queue: await readdir(inbox) });
            assert.equal(collector!.snapshot().observer.hooks?.status, 'error');
            assert.equal(collector!.snapshot().observer.hooks?.pending, 1);
            assert.equal(collector!.snapshot().observer.hooks?.accepted, 1);
            assert.equal(collector!.snapshot().observer.hooks?.rejected, 0);
            assert.equal(store.seq, initialSeq + 1);
            assert.deepEqual(await readdir(inbox), [blocked.id + '.json']);
            assert.deepEqual(wire({ sessions: store.sessions(), board: store.board(), directory: store.directory() }), before);
            const first = wire(store.after(0).find(e => e.key === 'hook:' + healthy.id)!);
            assert(first);
            assert.equal(first.evidence.historical, true);
            assert.doesNotMatch(collector!.snapshot().observer.hooks?.error || '', /HOOK_READ_PROGRESS_PRIVATE_CANARY|[A-Z]:|[.]json/);
            assert.deepEqual(ledger.snapshot(collector!.snapshot(), false, now), []);
            await collector!.poll();
            assert.equal(store.seq, initialSeq + 1);
            assert.equal(collector!.snapshot().observer.hooks?.pending, 1);
            assert.deepEqual(wire(store.after(0).find(e => e.key === 'hook:' + healthy.id)), first);
            const tail = (provider === 'codex' ? [{ type: 'event_msg', timestamp: at(3), payload: { type: 'item_completed', turn_id: 'turn', item: { type: 'CommandExecution', id: 'call', exit_code: 0 } } }, { type: 'event_msg', timestamp: at(4), payload: { type: 'task_complete', turn_id: 'turn' } }] : [row('user', 3, [{ type: 'tool_result', tool_use_id: 'call', is_error: false, content: 'HOOK_READ_PROGRESS_PRIVATE_CANARY' }]), { ...row('assistant', 4, []), message: { content: [{ type: 'text', text: 'HOOK_READ_PROGRESS_PRIVATE_CANARY' }], stop_reason: 'end_turn' } }]).map(encode).join('');
            await appendFile(file, tail);
            await collector!.poll();
            assert.equal(store.seq, initialSeq + 3);
            assert.equal(collector!.snapshot().observer.hooks?.status, 'error');
            assert.equal(collector!.snapshot().observer.hooks?.pending, 1);
            const progressed = wire({ sessions: store.sessions(), board: store.board(), directory: store.directory() }), seq = store.seq;
            assert.equal(progressed.sessions[0].phase, 'returned');
            assert.deepEqual(progressed.board, before.board);
            assert.deepEqual(progressed.directory, before.directory);
            await collector!.stop();
            store.close();
            store = new Store(db);
            boot();
            await collector!.poll();
            assert.equal(store.seq, seq);
            assert.deepEqual(wire({ sessions: store.sessions(), board: store.board(), directory: store.directory() }), progressed);
            assert.deepEqual(wire(store.after(0).find(e => e.key === 'hook:' + healthy.id)), first);
            assert.equal(collector!.snapshot().observer.hooks?.status, 'error');
            assert.equal(collector!.snapshot().observer.hooks?.pending, 1);
            assert.equal(collector!.snapshot().observer.hooks?.rejected, 0);
            assert.equal(collector!.snapshot().observer.hooks?.accepted, 0);
            trace.push({ stage: 'restart-refusal', seq, hooks: collector!.snapshot().observer.hooks });
            trace.push({ closed: await lease.release() });
            lease = undefined;
            assert.equal(await readFile(queued, 'utf8'), blockedBytes);
            await collector!.poll();
            assert.equal(store.seq, seq + 1);
            assert.equal(collector!.snapshot().observer.hooks?.status, 'watching');
            assert.equal(collector!.snapshot().observer.hooks?.pending, 0);
            assert.equal(collector!.snapshot().observer.hooks?.accepted, 1);
            assert.equal(collector!.snapshot().observer.hooks?.rejected, 0);
            const second = wire(store.after(0).find(e => e.key === 'hook:' + blocked.id)!);
            assert(second);
            assert.deepEqual(await readdir(inbox), []);
            assert.deepEqual(wire({ sessions: store.sessions(), board: store.board(), directory: store.directory() }), progressed);
            await enqueueHook(inbox, blocked);
            await enqueueHook(inbox, healthy);
            await collector!.poll();
            assert.equal(store.seq, seq + 1);
            assert.deepEqual(wire(store.after(0).find(e => e.key === 'hook:' + healthy.id)), first);
            assert.deepEqual(wire(store.after(0).find(e => e.key === 'hook:' + blocked.id)), second);
            const page = new HistoryReader(store, config, () => now + 1000).read(new URLSearchParams({ projectId: 'p', sessionId: provider === 'codex' ? 'target' : 'claude:target', from: at(0), to: new Date(now + 1000).toISOString() })), bundle = makeHandoff(page, page.records, page.records.map(e => e.seq + ':' + e.key), emptyHandoffNotes(), new Date(now).toISOString()), boundary = snapshotObservationBoundary(collector!.snapshot());
            assert.equal(page.records.filter(e => e.source.kind === 'hook').length, 2);
            assert.doesNotMatch(JSON.stringify({ page, bundle, boundary }), /HOOK_READ_PROGRESS_PRIVATE_CANARY/);
            assert.deepEqual(ledger.snapshot(collector!.snapshot(), false, now), []);
            assert.equal(await readFile(path.join(root, 'blocked-original.json'), 'utf8'), blockedBytes);
            assert.equal(await readFile(path.join(root, 'healthy-original.json'), 'utf8'), healthyBytes);
            assert.equal(await readFile(file, 'utf8'), source + tail);
            await writeFile(path.join(root, 'source-final.jsonl'), source + tail, { flag: 'wx' });
            trace.push({ stage: 'released-and-deduplicated', seq: store.seq, first, second, page, bundle, boundary, hooks: collector!.snapshot().observer.hooks });
        }
        finally {
            try {
                if (lease)
                    trace.push({ closed: await lease.release() });
                await collector?.stop();
            }
            finally {
                store?.close();
                await writeFile(path.join(root, 'trace.json'), JSON.stringify(trace, null, 2), { flag: 'wx' });
            }
        }
    });
