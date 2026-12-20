import { HookInbox } from '../server/hooks.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, appendFile, readFile, readdir, open, unlink } from 'node:fs/promises';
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
    test('U009 committed Hook ACK refusal retains receipts and delivers sibling ' + provider + ' ' + event, { skip: process.platform !== 'win32' }, async (t) => {
        const root = await mkdtemp(path.join(os.tmpdir(), 'office-hook-ack-progress-')), codex = path.join(root, 'codex'), claude = path.join(root, 'claude'), checkout = path.join(root, 'p'), inbox = path.join(root, 'inbox'), db = path.join(root, 'fixture.sqlite'), now = Date.now(), at = (n: number) => new Date(now - 3600000 + n * 1000).toISOString();
        let store: Store | undefined, collector: Collector | undefined, lease: Awaited<ReturnType<typeof lockHookRead>> | undefined;
        const trace: any[] = [];
        t.diagnostic(JSON.stringify({ root, provider, event, synthetic: true, preserved: true, actualWindowsDeleteSharingRefusal: true }));
        try {
            for (const dir of [path.join(codex, 'sessions'), path.join(claude, 'projects', 'fixture'), checkout, inbox])
                await mkdir(dir, { recursive: true });
            const file = provider === 'codex' ? path.join(codex, 'sessions', 'rollout-target.jsonl') : path.join(claude, 'projects', 'fixture', 'target.jsonl'), row = (type: string, n: number, content: unknown) => ({ type, cwd: checkout, sessionId: 'target', timestamp: at(n), message: { content } }), rows = provider === 'codex' ? [{ type: 'session_meta', payload: { id: 'target', cwd: checkout, timestamp: at(0) } }, { type: 'event_msg', timestamp: at(1), payload: { type: 'task_started', turn_id: 'turn' } }, { type: 'event_msg', timestamp: at(2), payload: { type: 'item_started', turn_id: 'turn', item: { type: 'CommandExecution', id: 'call', command: 'Get-Content SAFE.md' } } }] : [row('user', 1, 'HOOK_ACK_PROGRESS_PRIVATE_CANARY'), row('assistant', 2, [{ type: 'tool_use', name: 'Read', id: 'call', input: { file_path: path.join(checkout, 'SAFE.md') } }])], encode = (x: unknown) => JSON.stringify(x) + '\n', source = rows.map(encode).join('');
            await writeFile(file, source, { flag: 'wx' });
            await writeFile(path.join(root, 'source-original.jsonl'), source, { flag: 'wx' });
            const config: OfficeConfig = { workspaceRoot: root, projects: [{ id: 'p', name: 'fixture', root: checkout, floor: 1, enabled: true, color: '#123456' }], observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 86400000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } }, boot = () => { collector = new Collector(config, store!, () => { }, codex, claude, inbox); collector.workCatalog = async () => ({ sessions: [], state: { status: 'watching', sessions: 0 } }); };
            store = new Store(db);
            store.saveBoard({ revision: 7, tasks: [], collaborations: [] });
            boot();
            await collector!.poll();
            const before = wire({ sessions: store.sessions(), board: store.board(), directory: store.directory() }), initialSeq = store.seq, ledger = new AttentionLedger();
            assert.deepEqual(ledger.snapshot(collector!.snapshot(), false, now), []);
            const template = hookEnvelope({ session_id: 'target', hook_event_name: event, cwd: checkout, transcript_path: file, tool_name: 'Read', tool_use_id: 'call' }, provider, new Date(now - 120000))!, blocked = { ...template, id: '00000000-0000-0000-0000-000000000000', private: 'HOOK_ACK_PROGRESS_PRIVATE_CANARY' }, healthy = { ...template, id: 'ffffffff-ffff-ffff-ffff-ffffffffffff', private: 'HOOK_ACK_PROGRESS_PRIVATE_CANARY' }, blockedBytes = JSON.stringify(blocked), healthyBytes = JSON.stringify(healthy), queued = path.join(inbox, blocked.id + '.json');
            await writeFile(path.join(root, 'blocked-original.json'), blockedBytes, { flag: 'wx' });
            await writeFile(path.join(root, 'healthy-original.json'), healthyBytes, { flag: 'wx' });
            await writeFile(queued, blockedBytes, { flag: 'wx' });
            await writeFile(path.join(inbox, healthy.id + '.json'), healthyBytes, { flag: 'wx' });
            lease = await lockHookRead(root, queued, 'delete-block');
            const readable = await open(queued, 'r');
            await readable.close();
            assert.equal(await readFile(queued, 'utf8'), blockedBytes);
            let deleteProbe = '';
            try {
                await unlink(queued);
            }
            catch (e) {
                deleteProbe = (e as NodeJS.ErrnoException).code || '';
            }
            assert(['EBUSY', 'EPERM', 'EACCES'].includes(deleteProbe));
            trace.push({ identity: lease.identity, deleteProbe });
            await collector!.poll();
            trace.push({ stage: 'first-refusal', seq: store.seq, hooks: collector!.snapshot().observer.hooks, queue: await readdir(inbox) });
            assert.equal(collector!.snapshot().observer.hooks?.status, 'error');
            assert.equal(collector!.snapshot().observer.hooks?.pending, 1);
            assert.equal(collector!.snapshot().observer.hooks?.accepted, 1);
            assert.equal(collector!.snapshot().observer.hooks?.rejected, 0);
            assert.equal(store.seq, initialSeq + 2);
            assert.deepEqual(await readdir(inbox), [blocked.id + '.json']);
            assert.deepEqual(wire({ sessions: store.sessions(), board: store.board(), directory: store.directory() }), before);
            const blockedFirst = wire(store.after(0).find(e => e.key === 'hook:' + blocked.id)!);
            assert(blockedFirst);
            const first = wire(store.after(0).find(e => e.key === 'hook:' + healthy.id)!);
            assert(first);
            assert.equal(first.evidence.historical, true);
            assert.doesNotMatch(collector!.snapshot().observer.hooks?.error || '', /HOOK_ACK_PROGRESS_PRIVATE_CANARY|[A-Z]:|[.]json/);
            assert.deepEqual(ledger.snapshot(collector!.snapshot(), false, now), []);
            await collector!.poll();
            assert.equal(store.seq, initialSeq + 2);
            assert.equal(collector!.snapshot().observer.hooks?.pending, 1);
            assert.deepEqual(wire(store.after(0).find(e => e.key === 'hook:' + healthy.id)), first);
            const tail = (provider === 'codex' ? [{ type: 'event_msg', timestamp: at(3), payload: { type: 'item_completed', turn_id: 'turn', item: { type: 'CommandExecution', id: 'call', exit_code: 0 } } }, { type: 'event_msg', timestamp: at(4), payload: { type: 'task_complete', turn_id: 'turn' } }] : [row('user', 3, [{ type: 'tool_result', tool_use_id: 'call', is_error: false, content: 'HOOK_ACK_PROGRESS_PRIVATE_CANARY' }]), { ...row('assistant', 4, []), message: { content: [{ type: 'text', text: 'HOOK_ACK_PROGRESS_PRIVATE_CANARY' }], stop_reason: 'end_turn' } }]).map(encode).join('');
            await appendFile(file, tail);
            await collector!.poll();
            assert.equal(store.seq, initialSeq + 4);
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
            assert.equal(store.seq, seq);
            assert.equal(collector!.snapshot().observer.hooks?.status, 'watching');
            assert.equal(collector!.snapshot().observer.hooks?.pending, 0);
            assert.equal(collector!.snapshot().observer.hooks?.accepted, 1);
            assert.equal(collector!.snapshot().observer.hooks?.rejected, 0);
            const second = wire(store.after(0).find(e => e.key === 'hook:' + blocked.id)!);
            assert(second);
            assert.deepEqual(second, blockedFirst);
            assert.deepEqual(await readdir(inbox), []);
            assert.deepEqual(wire({ sessions: store.sessions(), board: store.board(), directory: store.directory() }), progressed);
            await enqueueHook(inbox, blocked);
            await enqueueHook(inbox, healthy);
            await collector!.poll();
            assert.equal(store.seq, seq);
            assert.deepEqual(wire(store.after(0).find(e => e.key === 'hook:' + healthy.id)), first);
            assert.deepEqual(wire(store.after(0).find(e => e.key === 'hook:' + blocked.id)), second);
            const page = new HistoryReader(store, config, () => now + 1000).read(new URLSearchParams({ projectId: 'p', sessionId: provider === 'codex' ? 'target' : 'claude:target', from: at(0), to: new Date(now + 1000).toISOString() })), bundle = makeHandoff(page, page.records, page.records.map(e => e.seq + ':' + e.key), emptyHandoffNotes(), new Date(now).toISOString()), boundary = snapshotObservationBoundary(collector!.snapshot());
            assert.equal(page.records.filter(e => e.source.kind === 'hook').length, 2);
            assert.doesNotMatch(JSON.stringify({ page, bundle, boundary }), /HOOK_ACK_PROGRESS_PRIVATE_CANARY/);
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
test('U009 injected append failure still stops batch without ACK and retries both packets', async (t) => { const root = await mkdtemp(path.join(os.tmpdir(), 'office-hook-ack-progress-db-')), inbox = path.join(root, 'inbox'), db = path.join(root, 'fixture.sqlite'), now = Date.now(), trace: any[] = []; await mkdir(inbox); t.diagnostic(JSON.stringify({ root, synthetic: true, preserved: true, injectedAppendFailure: true })); const store = new Store(db); try {
    const session = { id: 'target', provider: 'codex', projectId: 'p', checkout: root, version: 'fixture', phase: 'active', activity: 'reading', activeTools: { call: 'reading' }, summary: 'fixture', lastEventAt: new Date(now - 1000).toISOString(), lastObservedAt: new Date(now - 1000).toISOString() } as any;
    store.save(session);
    const before = wire(store.sessions()), template = hookEnvelope({ session_id: 'target', hook_event_name: 'SessionEnd', cwd: root, transcript_path: path.join(root, 'source.jsonl') }, 'codex', new Date(now - 120000))!, packets = [{ ...template, id: '00000000-0000-0000-0000-000000000000' }, { ...template, id: 'ffffffff-ffff-ffff-ffff-ffffffffffff' }];
    for (let i = 0; i < packets.length; i++) {
        await writeFile(path.join(root, 'original-' + i + '.json'), JSON.stringify(packets[i]), { flag: 'wx' });
        await enqueueHook(inbox, packets[i]);
    }
    const reader = new HookInbox(inbox, () => now), attempts: string[] = [];
    let fail = true;
    const append = (event: any, current: any) => { attempts.push(event.key); if (fail)
        throw Error('synthetic append failure; not real SQLite or disk failure'); store.append(event, current); };
    await reader.poll(() => session, append);
    assert.equal(attempts.length, 1);
    assert.equal(reader.state.status, 'error');
    assert.equal(reader.state.pending, 2);
    assert.equal(reader.state.accepted, 0);
    assert.equal(reader.state.rejected, 0);
    assert.equal(store.seq, 0);
    assert.deepEqual(wire(store.sessions()), before);
    assert.deepEqual(await readdir(inbox), packets.map(p => p.id + '.json'));
    trace.push({ stage: 'injected-append-refusal', state: reader.state, seq: store.seq, attempts: [...attempts] });
    fail = false;
    await reader.poll(() => session, append);
    assert.equal(store.seq, 2);
    assert.equal(attempts.length, 3);
    assert.equal(reader.state.status, 'watching');
    assert.equal(reader.state.pending, 0);
    assert.equal(reader.state.accepted, 2);
    assert.deepEqual(await readdir(inbox), []);
    assert.deepEqual(wire(store.sessions()), before);
    for (let i = 0; i < packets.length; i++)
        assert.equal(await readFile(path.join(root, 'original-' + i + '.json'), 'utf8'), JSON.stringify(packets[i]));
    trace.push({ stage: 'explicit-retry', state: reader.state, seq: store.seq, events: store.after(0), attempts });
}
finally {
    store.close();
    await writeFile(path.join(root, 'trace.json'), JSON.stringify(trace, null, 2), { flag: 'wx' });
} });
