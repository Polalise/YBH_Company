import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { HookInbox } from '../server/hooks.ts';
import { hookEnvelope, enqueueHook } from '../scripts/office-hook.mjs';
import { Collector } from '../server/collector.ts';
import { Store } from '../server/store.ts';
import { HistoryReader } from '../server/history.ts';
import { makeHandoff, emptyHandoffNotes } from '../shared/history.ts';
import { AttentionLedger } from '../src/attention-state.ts';
import { snapshotObservationBoundary } from '../shared/observation-boundary.mjs';
import type { OfficeConfig, Session } from '../shared/contracts.ts';
const supported = [['claude', 'PermissionRequest'], ['claude', 'SessionEnd'], ['codex', 'SessionEnd']] as const, wire = <T>(x: T): T => JSON.parse(JSON.stringify(x)), raw = (root: string, event: string) => ({ session_id: 'target', hook_event_name: event, cwd: root, transcript_path: path.join(root, 'synthetic.jsonl'), tool_name: 'Read', tool_use_id: 'call' });
const invalid = [[255], [128], [192, 175], [224, 128, 128], [237, 160, 128], [245, 128, 128, 128], [226, 130]];
function corrupt(value: unknown, bytes = [255]) { const data = Buffer.from(JSON.stringify(value)), marker = Buffer.from('BAD_UTF8'), at = data.indexOf(marker); assert(at >= 0); return Buffer.concat([data.subarray(0, at), Buffer.from(bytes), data.subarray(at + marker.length)]); }
async function sender(inbox: string, provider: string, chunks: Buffer[], wireVersion: 1 | 2 = 1) { return await new Promise<void>((resolve, reject) => { const child = spawn(process.execPath, [path.resolve('scripts/office-hook.mjs'), '--provider', provider, '--inbox', inbox, ...(wireVersion === 2 ? ['--wire-version', '2'] : [])], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }); let stdout = '', stderr = ''; child.stdout.on('data', b => stdout += b); child.stderr.on('data', b => stderr += b); child.on('error', reject); child.on('close', (code, signal) => { try {
    assert.equal(code, 0);
    assert.equal(signal, null);
    assert.equal(stdout, '');
    assert.equal(stderr, '');
    resolve();
}
catch (e) {
    reject(e);
} }); child.stdin.on('error', reject); for (const part of chunks)
    child.stdin.write(part); child.stdin.end(); }); }
test('U009 malformed queue UTF8 is rejected before resolve while valid Unicode and format rejection remain compatible', async (t) => { const root = await mkdtemp(path.join(os.tmpdir(), 'office-hook-utf8-queue-')); t.diagnostic(JSON.stringify({ root, synthetic: true, preserved: true })); for (const [provider, event] of supported) {
    const inbox = path.join(root, provider + '-' + event);
    await mkdir(inbox);
    const originals: {
        file: string;
        bytes: Buffer;
    }[] = [];
    for (const bytes of invalid) {
        const packet = { ...hookEnvelope(raw(root, event), provider)!, private: 'BAD_UTF8' }, data = corrupt(packet, bytes), file = path.join(root, packet.id + '-original.bin');
        await writeFile(file, data, { flag: 'wx' });
        await writeFile(path.join(inbox, packet.id + '.json'), data, { flag: 'wx' });
        originals.push({ file, bytes: data });
    }
    const malformed = randomUUID();
    await writeFile(path.join(inbox, malformed + '.json'), '{', { flag: 'wx' });
    const good = hookEnvelope(raw(path.join(root, '한글🐱�'), event), provider)!;
    await enqueueHook(inbox, good);
    let resolved = 0;
    const events: any[] = [], resolvedCwds: string[] = [], reader = new HookInbox(inbox);
    await reader.poll(packet => { resolved++; resolvedCwds.push(packet.cwd); return { id: 'target', projectId: 'p' } as Session; }, event => events.push(event));
    assert.equal(resolved, 1);
    assert.deepEqual(resolvedCwds, [good.cwd]);
    assert.equal(events.length, 1);
    assert.equal(reader.state.rejected, invalid.length + 1);
    assert.equal(reader.state.accepted, 1);
    assert.equal(reader.state.pending, 0);
    assert.equal(reader.state.status, 'watching');
    assert.deepEqual(await readdir(inbox), []);
    await reader.poll(() => assert.fail('empty queue'), () => assert.fail('duplicate'));
    for (const item of originals)
        assert.deepEqual(await readFile(item.file), item.bytes);
} });
for (const [provider, event] of supported)
 for (const wireVersion of [1, 2] as const)
    test('U009 Hook stdin rejects invalid UTF8 and retains chunked valid Unicode wire' + wireVersion + ' ' + provider + ' ' + event, async (t) => { const root = await mkdtemp(path.join(os.tmpdir(), 'office-hook-utf8-stdin-')); t.diagnostic(JSON.stringify({ root, synthetic: true, preserved: true, ownedChildren: true })); for (let i = 0; i < invalid.length; i++) {
        const inbox = path.join(root, 'bad-' + i);
        await mkdir(inbox);
        const data = corrupt({ ...raw(root, event), cwd: path.join(root, 'BAD_UTF8') }, invalid[i]);
        await writeFile(path.join(root, 'original-' + i + '.bin'), data, { flag: 'wx' });
        await sender(inbox, provider, [data], wireVersion);
        assert.deepEqual(await readdir(inbox), []);
        assert.deepEqual(await readFile(path.join(root, 'original-' + i + '.bin')), data);
    }
    const inbox = path.join(root, 'valid');
    await mkdir(inbox);
    const value = {...raw(path.join(root, '한글🐱�'), event), prompt:'HOOK_STDIN_PRIVATE_CANARY', tool_input:{secret:'HOOK_STDIN_PRIVATE_CANARY'}}, data = Buffer.from(JSON.stringify(value)), split = data.indexOf(Buffer.from('한')) + 1;
    await sender(inbox, provider, [data.subarray(0, split), data.subarray(split, split + 3), data.subarray(split + 3)], wireVersion);
    const names = await readdir(inbox);
    assert.equal(names.length, 1);
    const queued = JSON.parse(await readFile(path.join(inbox, names[0]), 'utf8'));
    assert.match(queued.id,/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i);
    assert.equal(names[0],queued.id+'.json');
    assert.equal(new Date(queued.receivedAt).toISOString(),queued.receivedAt);
    const expected: Record<string, unknown> = {...hookEnvelope(value, provider)!};
    if(wireVersion===1){delete expected.adapter;expected.version=1;}
    expected.id=queued.id;
    expected.receivedAt=queued.receivedAt;
    assert.deepEqual(queued,expected);
    assert.equal(queued.version,wireVersion);
    assert.equal(queued.cwd,value.cwd);
    assert.equal(queued.transcript,value.transcript_path);
    assert.equal(queued.provider,provider);
    assert.equal(queued.event,event);
    assert.doesNotMatch(JSON.stringify(queued),/HOOK_STDIN_PRIVATE_CANARY/);
});
for (const [provider, event] of supported)
    test('U002/U009 collector rejects malformed UTF8 but retains valid Hook across History handoff replay ' + provider + ' ' + event, async (t) => {
        const root = await mkdtemp(path.join(os.tmpdir(), 'office-hook-utf8-collector-')), db = path.join(root, 'fixture.sqlite'), codex = path.join(root, 'codex'), claude = path.join(root, 'claude'), inbox = path.join(root, 'inbox'), checkout = path.join(root, 'p'), now = Date.now(), at = (n: number) => new Date(now - 3600000 + n * 1000).toISOString();
        let store: Store | undefined, collector: Collector | undefined;
        const trace: any[] = [];
        t.diagnostic(JSON.stringify({ root, provider, event, synthetic: true, preserved: true, externalCalls: false }));
        try {
            for (const p of [path.join(codex, 'sessions'), path.join(claude, 'projects', 'fixture'), inbox, checkout])
                await mkdir(p, { recursive: true });
            const file = provider === 'codex' ? path.join(codex, 'sessions', 'rollout-target.jsonl') : path.join(claude, 'projects', 'fixture', 'target.jsonl'), rows = provider === 'codex' ? [{ type: 'session_meta', payload: { id: 'target', cwd: checkout, timestamp: at(0) } }, { type: 'event_msg', timestamp: at(1), payload: { type: 'task_started', turn_id: 'turn' } }, { type: 'event_msg', timestamp: at(2), payload: { type: 'item_started', turn_id: 'turn', item: { type: 'CommandExecution', id: 'call', command: 'Get-Content SAFE.md' } } }] : [{ type: 'user', cwd: checkout, sessionId: 'target', timestamp: at(1), message: { content: 'HOOK_UTF8_PRIVATE_CANARY' } }, { type: 'assistant', cwd: checkout, sessionId: 'target', timestamp: at(2), message: { content: [{ type: 'tool_use', name: 'Read', id: 'call', input: { file_path: path.join(checkout, 'SAFE.md'), private: 'HOOK_UTF8_PRIVATE_CANARY' } }] } }];
            const source = rows.map(x => JSON.stringify(x)).join('\n') + '\n';
            await writeFile(file, source, { flag: 'wx' });
            const config: OfficeConfig = { workspaceRoot: root, projects: [{ id: 'p', name: 'fixture', root: checkout, floor: 1, enabled: true, color: '#123456' }], observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 86400000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } }, boot = () => { collector = new Collector(config, store!, () => { }, codex, claude, inbox); collector.workCatalog = async () => ({ sessions: [], state: { status: 'watching', sessions: 0 } }); };
            store = new Store(db);
            store.saveBoard({ revision: 7, tasks: [], collaborations: [] });
            boot();
            await collector!.poll();
            const initialSeq = store.seq, before = wire({ sessions: store.sessions(), board: store.board(), directory: store.directory() }), ledger = new AttentionLedger();
            assert.deepEqual(ledger.snapshot(collector!.snapshot(), false, now), []);
            const packet = hookEnvelope({ session_id: 'target', hook_event_name: event, cwd: checkout, transcript_path: file, tool_name: 'Read', tool_use_id: 'call' }, provider, new Date(now - 120000))!, bad = { ...packet, id: randomUUID(), receivedAt: packet.receivedAt, rawPrivate: 'BAD_UTF8' }, badBytes = corrupt(bad), goodBytes = JSON.stringify({ ...packet, rawPrivate: 'HOOK_UTF8_PRIVATE_CANARY' });
            await writeFile(path.join(root, 'bad-original.json'), badBytes, { flag: 'wx' });
            await writeFile(path.join(root, 'good-original.json'), goodBytes, { flag: 'wx' });
            await writeFile(path.join(inbox, bad.id + '.json'), badBytes, { flag: 'wx' });
            await collector!.poll();
            assert.equal(store.seq, initialSeq);
            assert.equal(collector!.snapshot().observer.hooks?.rejected, 1);
            assert.deepEqual(wire({ sessions: store.sessions(), board: store.board(), directory: store.directory() }), before);
            assert.deepEqual(ledger.snapshot(collector!.snapshot(), false, now), []);
            await writeFile(path.join(inbox, packet.id + '.json'), goodBytes, { flag: 'wx' });
            await collector!.poll();
            assert.equal(store.seq, initialSeq + 1);
            const hooks = store.after(0).filter(e => e.evidence.source === 'hook');
            assert.equal(hooks.length, 1);
            assert.equal(hooks[0].key, 'hook:' + packet.id);
            assert.equal(hooks[0].evidence.historical, true);
            assert.deepEqual(wire({ sessions: store.sessions(), board: store.board(), directory: store.directory() }), before);
            const seq = store.seq, receipt = wire(hooks[0]), sessionId = provider === 'codex' ? 'target' : 'claude:target', page = new HistoryReader(store, config, () => now + 1000).read(new URLSearchParams({ projectId: 'p', sessionId, from: at(0), to: new Date(now + 1000).toISOString() })), bundle = makeHandoff(page, page.records, page.records.map(e => e.seq + ':' + e.key), emptyHandoffNotes(), new Date(now).toISOString()), boundary = snapshotObservationBoundary(collector!.snapshot());
            assert.equal(page.records.filter(e => e.source.kind === 'hook').length, 1);
            assert.doesNotMatch(JSON.stringify({ page, bundle, boundary }), /HOOK_UTF8_PRIVATE_CANARY/);
            assert.deepEqual(ledger.snapshot(collector!.snapshot(), false, now), []);
            trace.push({ receipt, page, bundle, boundary });
            await collector!.stop();
            store.close();
            store = new Store(db);
            boot();
            await writeFile(path.join(inbox, bad.id + '.json'), badBytes, { flag: 'wx' });
            await enqueueHook(inbox, packet);
            await collector!.poll();
            assert.equal(store.seq, seq);
            assert.deepEqual(wire(store.after(0).find(e => e.key === 'hook:' + packet.id)), receipt);
            assert.deepEqual(wire({ sessions: store.sessions(), board: store.board(), directory: store.directory() }), before);
            assert.equal(collector!.snapshot().observer.hooks?.rejected, 1);
            assert.deepEqual(await readFile(path.join(root, 'bad-original.json')), badBytes);
            assert.equal(await readFile(path.join(root, 'good-original.json'), 'utf8'), goodBytes);
            assert.equal(await readFile(file, 'utf8'), source);
            trace.push({ restartSeq: store.seq, hooks: collector!.snapshot().observer.hooks });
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
    });
