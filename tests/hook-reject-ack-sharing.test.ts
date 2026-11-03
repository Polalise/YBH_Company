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
import type { OfficeConfig, Session } from '../shared/contracts.ts';
const wire = <T>(x: T): T => JSON.parse(JSON.stringify(x));
for (const [provider, event] of [['claude', 'PermissionRequest'], ['claude', 'SessionEnd'], ['codex', 'SessionEnd']] as const)
    for (const malformed of ['json', 'timestamp'] as const)
        test('U009 rejected Hook unlink refusal stays pending and recovers ' + provider + ' ' + event + ' ' + malformed, { skip: process.platform !== 'win32' }, async (t) => {
            const root = await mkdtemp(path.join(os.tmpdir(), 'office-hook-reject-ack-')), codex = path.join(root, 'codex'), claude = path.join(root, 'claude'), inbox = path.join(root, 'inbox'), checkout = path.join(root, 'p'), db = path.join(root, 'fixture.sqlite'), now = Date.now(), at = (n: number) => new Date(now - 3600000 + n * 1000).toISOString();
            let store: Store | undefined, collector: Collector | undefined, lease: Awaited<ReturnType<typeof lockHookRead>> | undefined;
            const trace: any[] = [];
            t.diagnostic(JSON.stringify({ root, provider, event, malformed, synthetic: true, preserved: true, actualWindowsDeleteSharingRefusal: true }));
            try {
                for (const dir of [path.join(codex, 'sessions'), path.join(claude, 'projects', 'fixture'), inbox, checkout])
                    await mkdir(dir, { recursive: true });
                const file = provider === 'codex' ? path.join(codex, 'sessions', 'rollout-target.jsonl') : path.join(claude, 'projects', 'fixture', 'target.jsonl'), row = (type: string, n: number, content: unknown) => ({ type, cwd: checkout, sessionId: 'target', timestamp: at(n), message: { content } }), rows = provider === 'codex' ? [{ type: 'session_meta', payload: { id: 'target', cwd: checkout, timestamp: at(0) } }, { type: 'event_msg', timestamp: at(1), payload: { type: 'task_started', turn_id: 'turn' } }, { type: 'event_msg', timestamp: at(2), payload: { type: 'item_started', turn_id: 'turn', item: { type: 'CommandExecution', id: 'call', command: 'Get-Content SAFE.md' } } }] : [row('user', 1, 'HOOK_REJECT_ACK_PRIVATE_CANARY'), row('assistant', 2, [{ type: 'tool_use', name: 'Read', id: 'call', input: { file_path: path.join(checkout, 'SAFE.md') } }])];
                const encode = (x: unknown) => JSON.stringify(x) + '\n', source = rows.map(encode).join('');
                await writeFile(file, source, { flag: 'wx' });
                await writeFile(path.join(root, 'source-original.jsonl'), source, { flag: 'wx' });
                const config: OfficeConfig = { workspaceRoot: root, projects: [{ id: 'p', name: 'fixture', root: checkout, floor: 1, enabled: true, color: '#123456' }], observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 86400000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } }, boot = () => { collector = new Collector(config, store!, () => { }, codex, claude, inbox); collector.workCatalog = async () => ({ sessions: [], state: { status: 'watching', sessions: 0 } }); };
                store = new Store(db);
                store.saveBoard({ revision: 7, tasks: [], collaborations: [] });
                boot();
                await collector!.poll();
                const before = wire({ sessions: store.sessions(), board: store.board(), directory: store.directory() }), initialSeq = store.seq, ledger = new AttentionLedger();
                assert.deepEqual(ledger.snapshot(collector!.snapshot(), false, now), []);
                const packet = hookEnvelope({ session_id: 'target', hook_event_name: event, cwd: checkout, transcript_path: file, tool_name: 'Read', tool_use_id: 'call' }, provider, new Date(now - 120000))!, bytes = malformed === 'json' ? '{' : JSON.stringify({ ...packet, receivedAt: [packet.receivedAt], private: 'HOOK_REJECT_ACK_PRIVATE_CANARY' }), queued = path.join(inbox, packet.id + '.json');
                await writeFile(path.join(root, 'packet-original.bin'), bytes, { flag: 'wx' });
                await writeFile(queued, bytes, { flag: 'wx' });
                lease = await lockHookRead(root, queued, 'delete-block');
                const h = await open(queued, 'r');
                await h.close();
                assert.equal(await readFile(queued, 'utf8'), bytes);
                let deleteProbe = '';
                try {
                    await unlink(queued);
                }
                catch (e) {
                    deleteProbe = (e as NodeJS.ErrnoException).code || '';
                }
                assert(['EPERM', 'EACCES', 'EBUSY'].includes(deleteProbe));
                trace.push({ identity: lease.identity, deleteProbe });
                await collector!.poll();
                trace.push({ stage: 'first-refusal', seq: store.seq, hooks: collector!.snapshot().observer.hooks });
                assert.equal(collector!.snapshot().observer.hooks?.status, 'error');
                assert.equal(collector!.snapshot().observer.hooks?.pending, 1);
                assert.equal(collector!.snapshot().observer.hooks?.accepted, 0);
                assert.equal(collector!.snapshot().observer.hooks?.rejected, 1);
                assert.equal(store.seq, initialSeq);
                assert.deepEqual(wire({ sessions: store.sessions(), board: store.board(), directory: store.directory() }), before);
                assert.equal(await readFile(queued, 'utf8'), bytes);
                assert.deepEqual(await readdir(inbox), [packet.id + '.json']);
                assert.doesNotMatch(collector!.snapshot().observer.hooks?.error || '', /HOOK_REJECT_ACK_PRIVATE_CANARY|[A-Z]:|[.]json/);
                assert.deepEqual(ledger.snapshot(collector!.snapshot(), false, now), []);
                await collector!.poll();
                assert.equal(collector!.snapshot().observer.hooks?.rejected, 2);
                assert.equal(collector!.snapshot().observer.hooks?.pending, 1);
                assert.equal(store.seq, initialSeq);
                const tail = (provider === 'codex' ? [{ type: 'event_msg', timestamp: at(3), payload: { type: 'item_completed', turn_id: 'turn', item: { type: 'CommandExecution', id: 'call', exit_code: 0 } } }, { type: 'event_msg', timestamp: at(4), payload: { type: 'task_complete', turn_id: 'turn' } }] : [row('user', 3, [{ type: 'tool_result', tool_use_id: 'call', is_error: false, content: 'HOOK_REJECT_ACK_PRIVATE_CANARY' }]), { ...row('assistant', 4, [{ type: 'text', text: 'HOOK_REJECT_ACK_PRIVATE_CANARY' }]), message: { content: [{ type: 'text', text: 'HOOK_REJECT_ACK_PRIVATE_CANARY' }], stop_reason: 'end_turn' } }]).map(encode).join('');
                await appendFile(file, tail);
                await collector!.poll();
                assert.equal(store.seq, initialSeq + 2);
                assert.equal(collector!.snapshot().observer.hooks?.rejected, 3);
                assert.equal(collector!.snapshot().observer.hooks?.pending, 1);
                const progressed = wire({ sessions: store.sessions(), board: store.board(), directory: store.directory() }), seq = store.seq;
                assert.equal(progressed.sessions[0].phase, 'returned');
                assert.deepEqual(progressed.board, before.board);
                assert.deepEqual(progressed.directory, before.directory);
                assert.equal(store.after(0).filter(e => e.evidence.source === 'hook').length, 0);
                await collector!.stop();
                store.close();
                store = new Store(db);
                boot();
                await collector!.poll();
                assert.equal(store.seq, seq);
                assert.deepEqual(wire({ sessions: store.sessions(), board: store.board(), directory: store.directory() }), progressed);
                assert.equal(collector!.snapshot().observer.hooks?.status, 'error');
                assert.equal(collector!.snapshot().observer.hooks?.pending, 1);
                assert.equal(collector!.snapshot().observer.hooks?.rejected, 1);
                assert.equal(await readFile(queued, 'utf8'), bytes);
                trace.push({ stage: 'restart-refusal', seq, hooks: collector!.snapshot().observer.hooks });
                trace.push({ closed: await lease.release() });
                lease = undefined;
                await collector!.poll();
                assert.equal(collector!.snapshot().observer.hooks?.status, 'watching');
                assert.equal(collector!.snapshot().observer.hooks?.pending, 0);
                assert.equal(collector!.snapshot().observer.hooks?.rejected, 2);
                assert.equal(collector!.snapshot().observer.hooks?.accepted, 0);
                assert.deepEqual(await readdir(inbox), []);
                assert.equal(store.seq, seq);
                await collector!.poll();
                assert.equal(collector!.snapshot().observer.hooks?.rejected, 2);
                await enqueueHook(inbox, packet);
                await collector!.poll();
                assert.equal(store.seq, seq + 1);
                assert.equal(collector!.snapshot().observer.hooks?.accepted, 1);
                assert.equal(collector!.snapshot().observer.hooks?.rejected, 2);
                assert.deepEqual(wire({ sessions: store.sessions(), board: store.board(), directory: store.directory() }), progressed);
                const page = new HistoryReader(store, config, () => now + 1000).read(new URLSearchParams({ projectId: 'p', sessionId: provider === 'codex' ? 'target' : 'claude:target', from: at(0), to: new Date(now + 1000).toISOString() })), bundle = makeHandoff(page, page.records, page.records.map(e => e.seq + ':' + e.key), emptyHandoffNotes(), new Date(now).toISOString()), boundary = snapshotObservationBoundary(collector!.snapshot());
                assert.equal(page.records.filter(e => e.source.kind === 'hook').length, 1);
                assert.doesNotMatch(JSON.stringify({ page, bundle, boundary }), /HOOK_REJECT_ACK_PRIVATE_CANARY/);
                assert.deepEqual(ledger.snapshot(collector!.snapshot(), false, now), []);
                assert.equal(await readFile(path.join(root, 'packet-original.bin'), 'utf8'), bytes);
                assert.equal(await readFile(file, 'utf8'), source + tail);
                await writeFile(path.join(root, 'source-final.jsonl'), source + tail, { flag: 'wx' });
                trace.push({ stage: 'recovered-and-valid-packet', seq: store.seq, hooks: collector!.snapshot().observer.hooks, page, bundle, boundary });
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
for (const malformed of ['json', 'timestamp'] as const)
    test('U009 rejected unlink refusal does not starve valid packet ' + malformed, { skip: process.platform !== 'win32' }, async (t) => { const root = await mkdtemp(path.join(os.tmpdir(), 'office-hook-reject-ack-mixed-')), inbox = path.join(root, 'inbox'), now = Date.now(), trace: any[] = []; let lease: Awaited<ReturnType<typeof lockHookRead>> | undefined; t.diagnostic(JSON.stringify({ root, synthetic: true, preserved: true, actualWindowsDeleteSharingRefusal: true })); try {
        await mkdir(inbox);
        const session = { id: 'claude:target', provider: 'claude', projectId: 'p', checkout: root } as Session, source = path.join(root, 'synthetic.jsonl'), template = hookEnvelope({ session_id: 'target', hook_event_name: 'SessionEnd', cwd: root, transcript_path: source }, 'claude', new Date(now - 120000))!, badId = '00000000-0000-0000-0000-000000000000', good = { ...template, id: 'ffffffff-ffff-ffff-ffff-ffffffffffff' }, bytes = malformed === 'json' ? '{' : JSON.stringify({ ...template, id: badId, receivedAt: [template.receivedAt] }), queued = path.join(inbox, badId + '.json');
        await writeFile(path.join(root, 'bad-original.bin'), bytes, { flag: 'wx' });
        await writeFile(path.join(root, 'good-original.json'), JSON.stringify(good), { flag: 'wx' });
        await writeFile(queued, bytes, { flag: 'wx' });
        await enqueueHook(inbox, good);
        lease = await lockHookRead(root, queued, 'delete-block');
        trace.push({ identity: lease.identity });
        const reader = new HookInbox(inbox, () => now), events: any[] = [];
        let resolutions = 0;
        await reader.poll(packet => { resolutions++; return HookInbox.matches(packet, session, source) ? session : undefined; }, event => events.push(event));
        trace.push({ stage: 'mixed-refusal', state: reader.state, events });
        assert.equal(reader.state.status, 'error');
        assert.equal(reader.state.pending, 1);
        assert.equal(reader.state.rejected, 1);
        assert.equal(reader.state.accepted, 1);
        assert.equal(resolutions, 1);
        assert.equal(events.length, 1);
        assert.equal(events[0].key, 'hook:' + good.id);
        assert.equal(await readFile(queued, 'utf8'), bytes);
        assert.deepEqual(await readdir(inbox), [badId + '.json']);
        trace.push({ closed: await lease.release() });
        lease = undefined;
        await reader.poll(() => assert.fail('malformed must not resolve'), () => assert.fail('must not append'));
        assert.equal(reader.state.status, 'watching');
        assert.equal(reader.state.pending, 0);
        assert.equal(reader.state.rejected, 2);
        assert.equal(reader.state.accepted, 1);
        assert.equal(events.length, 1);
        assert.equal(await readFile(path.join(root, 'bad-original.bin'), 'utf8'), bytes);
        assert.equal(await readFile(path.join(root, 'good-original.json'), 'utf8'), JSON.stringify(good));
        trace.push({ stage: 'released', state: reader.state });
    }
    finally {
        if (lease)
            trace.push({ closed: await lease.release() });
        await writeFile(path.join(root, 'trace.json'), JSON.stringify(trace, null, 2), { flag: 'wx' });
    } });
