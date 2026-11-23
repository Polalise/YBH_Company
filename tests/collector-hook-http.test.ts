import { hookEnvelope, enqueueHook } from '../scripts/office-hook.mjs';
import { HOOK_TTL } from '../server/hooks.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { createBrotliDecompress, createGunzip } from 'node:zlib';
import { mkdtemp, mkdir, writeFile, appendFile, readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Collector } from '../server/collector.ts';
import { Store } from '../server/store.ts';
import { HistoryReader } from '../server/history.ts';
import { readBaseline, applySnapshotDelta } from '../shared/snapshot-delta.ts';
import { createBroadcast, createRequestHandler } from '../server/http.ts';
type TestGateway = http.Server & {
    stop: () => Promise<void>;
};
const { createRemoteGateway } = await import(new URL('../scripts/remote-gateway.mjs', import.meta.url).href) as {
    createRemoteGateway: (options: {
        upstreamPort: number;
        intervalMs: number;
        upstreamTimeoutMs: number;
    }) => TestGateway;
};
import { makeHandoff, emptyHandoffNotes, handoffText } from '../shared/history.ts';
import { AttentionLedger } from '../src/attention-state.ts';
import type { OfficeConfig, OfficeBoard } from '../shared/contracts.ts';
const PRIVATE = 'HOOK_HTTP_503_PRIVATE_CANARY', line = (v: unknown) => JSON.stringify(v) + '\n', wire = <T>(v: T): T => JSON.parse(JSON.stringify(v));
function get(port: number, route: string): Promise<{
    status: number;
    body: string;
    cache: string | undefined;
}> { return new Promise((resolve, reject) => { const req = http.get({ hostname: '127.0.0.1', port, path: route, agent: false }, res => { let body = ''; res.setEncoding('utf8'); res.on('data', c => body += c); res.on('error', reject); res.on('end', () => resolve({ status: res.statusCode!, body, cache: res.headers['cache-control'] })); }); req.setTimeout(5000, () => req.destroy(Error('fixture HTTP deadline'))); req.on('error', reject); }); }
async function listen(server: http.Server) {
    await new Promise<void>((resolve, reject) => { const done = (error?: Error) => { clearTimeout(timer); server.off('error', failed); error ? reject(error) : resolve(); }; const failed = (error: Error) => done(error), timer = setTimeout(() => done(Error('fixture listen deadline')), 5000); server.once('error', failed); server.listen(0, '127.0.0.1', () => done()); });
    return (server.address() as AddressInfo).port;
}
async function stream(port: number, after: number, encoding: string, delta = false) {
    type Frame = {
        event: string;
        id: string;
        data: any;
    };
    const frames: Frame[] = [], waiters: {
        count: number;
        resolve: (x: Frame[]) => void;
        reject: (e: Error) => void;
        timer: NodeJS.Timeout;
    }[] = [];
    let ended = false, error: Error | undefined, buffer = '', resolveClosed!: () => void;
    const closed = new Promise<void>(r => resolveClosed = r), asError = (e: unknown) => e instanceof Error ? e : Error(String(e));
    const finish = (e?: Error) => {
        if (ended)
            return;
        ended = true;
        error = e;
        for (const w of waiters.splice(0)) {
            clearTimeout(w.timer);
            w.reject(e || Error('stream ended before expected frame'));
        }
        resolveClosed();
    };
    const req = http.get({ hostname: '127.0.0.1', port, path: '/api/events?after=' + after + (delta ? '&delta=1' : ''), agent: false, headers: { 'Accept-Encoding': encoding } }, res => {
        try {
            assert.equal(res.statusCode, 200);
            assert.equal(res.headers['content-encoding'], encoding === 'identity' ? undefined : encoding);
            const decoder = encoding === 'br' ? createBrotliDecompress() : encoding === 'gzip' ? createGunzip() : undefined, input = decoder || res;
            if (decoder)
                res.pipe(decoder);
            input.setEncoding('utf8');
            input.on('error', e => finish(e));
            res.on('error', e => finish(e));
            res.on('close', () => { decoder?.destroy(); finish(); });
            input.on('data', (chunk: string) => {
                try {
                    buffer += chunk;
                    assert(buffer.length <= 2 * 1024 * 1024, 'bounded synthetic frame');
                    let n: number;
                    while ((n = buffer.indexOf('\n\n')) >= 0) {
                        const text = buffer.slice(0, n);
                        buffer = buffer.slice(n + 2);
                        const f: Frame = { event: '', id: '', data: undefined };
                        for (const row of text.split('\n')) {
                            if (row.startsWith('event: '))
                                f.event = row.slice(7);
                            if (row.startsWith('id: '))
                                f.id = row.slice(4);
                            if (row.startsWith('data: '))
                                f.data = JSON.parse(row.slice(6));
                        }
                        if (f.event)
                            frames.push(f);
                    }
                    for (let i = waiters.length - 1; i >= 0; i--)
                        if (frames.length >= waiters[i].count) {
                            const w = waiters.splice(i, 1)[0];
                            clearTimeout(w.timer);
                            w.resolve(frames.slice());
                        }
                }
                catch (e) {
                    finish(asError(e));
                    req.destroy();
                }
            });
        }
        catch (e) {
            finish(asError(e));
            res.destroy();
        }
    });
    req.on('error', e => finish(e));
    const next = (count: number) => new Promise<Frame[]>((resolve, reject) => {
        if (frames.length >= count) {
            resolve(frames.slice());
            return;
        }
        if (ended) {
            reject(error || Error('stream already closed'));
            return;
        }
        const w = { count, resolve, reject, timer: setTimeout(() => {
                const i = waiters.indexOf(w);
                if (i >= 0)
                    waiters.splice(i, 1);
                reject(Error('fixture SSE frame deadline'));
            }, 5000) };
        waiters.push(w);
    });
    const stop = async () => { req.destroy(); await Promise.race([closed, new Promise<never>((_, reject) => { const timer = setTimeout(() => reject(Error('fixture SSE close deadline')), 5000); closed.finally(() => clearTimeout(timer)); })]); };
    return { next, stop, closed, frames };
}
const fixtureId = (n: number) => '00000000-0000-0000-0000-' + n.toString(16).padStart(12, '0');
for (const [provider, hookKind] of [['claude', 'PermissionRequest'], ['claude', 'SessionEnd'], ['codex', 'SessionEnd']] as const)
    for (const encoding of ['identity', 'gzip', 'br'] as const)
        test('U002/U009 Collector Hook synthetic503 SSE recovery ' + provider + ' ' + hookKind + ' ' + encoding, async (t) => {
            const root = await mkdtemp(path.join(tmpdir(), 'office-hook-http-503-')), codex = path.join(root, 'codex'), claude = path.join(root, 'claude'), inbox = path.join(root, 'inbox'), db = path.join(root, 'fixture.sqlite'), now = Date.now(), at = (n: number) => new Date(now - 3600000 + n * 1000).toISOString(), clients = new Set<http.ServerResponse>(), requests: Awaited<ReturnType<typeof stream>>[] = [], services: {
                local: http.Server;
                gateway: TestGateway;
                localPort: number;
                gatewayPort: number;
            }[] = [], steps: any[] = [], originals: Record<string, string> = {};
            let store: Store | undefined, collector: Collector | undefined, upstream: http.Server | undefined, gateway: TestGateway | undefined;
            let failSnapshots = false;
            t.diagnostic(JSON.stringify({ root, provider, hookKind, synthetic: true, loopbackOnly: true, preserved: true, gatewayEncoding: encoding, localEncoding: 'identity', syntheticSnapshot503: true }));
            const stopServices = async () => {
                for (const request of requests)
                    await request.stop();
                if (gateway) {
                    await gateway.stop();
                    gateway = undefined;
                }
                if (upstream) {
                    for (const client of clients)
                        client.end();
                    upstream.closeAllConnections();
                    await new Promise<void>(r => upstream!.close(() => r()));
                    upstream = undefined;
                }
            };
            try {
                for (const p of [path.join(codex, 'sessions'), path.join(claude, 'projects', 'fixture'), inbox, path.join(root, 'p'), path.join(root, 'q')])
                    await mkdir(p, { recursive: true });
                const config: OfficeConfig = { workspaceRoot: root, projects: ['p', 'q'].map((id, i) => ({ id, name: id, root: path.join(root, id), floor: i + 1, enabled: true, color: '#123456' })), observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 86400000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } }, board: OfficeBoard = { revision: 7, tasks: [{ id: 'manual', projectId: 'p', title: 'synthetic manual record', studioSeat: 'document', stage: 'implementation', state: 'active', dependsOn: [], acceptanceCriteria: [], completionNote: '', updatedAt: at(0), source: 'manual', revision: 1 }], collaborations: [] };
                const cx = (n: number, payload: unknown) => ({ type: 'event_msg', timestamp: at(n), payload }), cl = (id: string, p: string, type: string, n: number, content: unknown, stop_reason?: string) => ({ type, sessionId: id, cwd: path.join(root, p), timestamp: at(n), message: { content, stop_reason } }), fileOf = (id: string) => provider === 'codex' ? path.join(codex, 'sessions', 'rollout-' + id + '.jsonl') : path.join(claude, 'projects', 'fixture', id + '.jsonl'), sourceOriginals: Record<string, string> = {};
                for (const [id, p] of [['target', 'p'], ['control', 'q']]) {
                    const rows = provider === 'codex' ? [{ type: 'session_meta', payload: { id, cwd: path.join(root, p), timestamp: at(0) } }, cx(1, { type: 'task_started', turn_id: 'turn-' + id, private: PRIVATE }), cx(2, { type: 'item_started', turn_id: 'turn-' + id, item: { type: 'CommandExecution', id: 'call', command: 'Get-Content SAFE.md' } })] : [cl(id, p, 'user', 1, PRIVATE), cl(id, p, 'assistant', 2, [{ type: 'tool_use', id: 'call', name: 'Read', input: { file_path: path.join(root, p, 'SAFE.md'), private: PRIVATE } }])];
                    sourceOriginals[id] = rows.map(line).join('');
                    await writeFile(fileOf(id), sourceOriginals[id], { flag: 'wx' });
                }
                await writeFile(path.join(root, 'source-originals.json'), JSON.stringify(sourceOriginals, null, 2), { flag: 'wx' });
                store = new Store(db);
                store.saveBoard(board);
                const boot = () => { collector = new Collector(config, store!, () => { }, codex, claude, inbox); collector.workCatalog = async () => ({ sessions: [], state: { status: 'watching', sessions: 0 } }); };
                boot();
                await collector!.poll();
                const initial = wire(store.after(0)), initialSeq = store.seq, before = wire({ sessions: store.sessions().toSorted((a, b) => a.id.localeCompare(b.id)), board: store.board(), directory: store.directory() }), target = provider === 'codex' ? 'target' : 'claude:target', control = provider === 'codex' ? 'control' : 'claude:control', controlBefore = wire(store.sessions().find(s => s.id === control));
                assert.equal(initial.length, 4);
                const startServices = async () => { upstream = http.createServer(); const localPort = await listen(upstream), handler = createRequestHandler({ port: localPort, distRoot: path.join(root, 'unused-dist'), clients, snapshot: () => collector!.snapshot(), after: n => store!.after(n), history: p => new HistoryReader(store!, config, () => Date.now()).read(p) }); upstream.on('request', (req, res) => { if (failSnapshots && req.url?.startsWith('/api/snapshot')) {
                    res.writeHead(503, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: PRIVATE + ' injected unavailable' }));
                    return;
                } void handler(req, res); }); gateway = createRemoteGateway({ upstreamPort: localPort, intervalMs: 40, upstreamTimeoutMs: 1000 }); const gatewayPort = await listen(gateway); services.push({ local: upstream, gateway, localPort, gatewayPort }); return { localPort, gatewayPort }; };
                const attach = async (port: number, after: number, requestedEncoding: string = 'identity', delta = false) => { const request = await stream(port, after, requestedEncoding, delta); requests.push(request); return request; }, waitSnapshot = async (request: Awaited<ReturnType<typeof stream>>, seq: number) => {
                    for (let n = 0; n < 8; n++) {
                        const ready = request.frames.find(f => f.event === 'snapshot' && f.data.lastSeq === seq);
                        if (ready)
                            return ready;
                        await request.next(request.frames.length + 1);
                    }
                    throw Error('snapshot sequence not observed');
                };
                let ports = await startServices();
                const remoteLive = await attach(ports.gatewayPort, initialSeq, encoding);
                assert.equal((await remoteLive.next(1))[0].data.lastSeq, initialSeq);
                const liveDelta = await attach(ports.localPort, initialSeq, 'identity', true);
                const liveFull = await attach(ports.localPort, initialSeq);
                const [initialFrame] = await liveDelta.next(1);
                assert.equal(initialFrame.event, 'baseline');
                const baseline = readBaseline(JSON.stringify(initialFrame.data));
                assert.equal(baseline.snapshot.lastSeq, initialSeq);
                assert.equal((await liveFull.next(1))[0].event, 'snapshot');
                const template = hookEnvelope({ session_id: 'target', hook_event_name: hookKind, cwd: path.join(root, 'p'), transcript_path: fileOf('target'), tool_name: 'Read', tool_use_id: 'call' }, provider, new Date(now - 120000))!, packet = (n: number, extra: Record<string, unknown> = {}) => ({ ...template, id: fixtureId(n), private: PRIVATE, ...extra }), known = [packet(1), packet(300), packet(301)], unknown = Array.from({ length: 101 }, (_, i) => packet(10 + i, { sessionId: 'missing-' + i })), expired = packet(2, { receivedAt: new Date(now - HOOK_TTL - 1).toISOString() });
                for (const p of [...known, ...unknown, expired]) {
                    originals[p.id] = JSON.stringify(p) + '\n';
                    assert.equal(await enqueueHook(inbox, p), true);
                }
                originals[fixtureId(3)] = '{';
                await writeFile(path.join(inbox, fixtureId(3) + '.json'), '{', { flag: 'wx' });
                await writeFile(path.join(root, 'original-packet-bytes.json'), JSON.stringify(originals, null, 2), { flag: 'wx' });
                assert.equal((await readdir(inbox)).length, 106);
                await collector!.poll();
                assert.equal(store.seq, initialSeq + 1);
                await collector!.poll();
                assert.equal(store.seq, initialSeq + 3);
                assert.equal(collector!.snapshot().observer.hooks?.pending, 101);
                assert.equal(collector!.snapshot().observer.hooks?.accepted, 3);
                assert.equal(collector!.snapshot().observer.hooks?.rejected, 2);
                assert.deepEqual(wire({ sessions: store.sessions().toSorted((a, b) => a.id.localeCompare(b.id)), board: store.board(), directory: store.directory() }), before);
                const expected = new Set(known.map(p => 'hook:' + p.id)), receipts = wire(store.after(0).filter(e => e.evidence.source === 'hook'));
                assert.deepEqual(new Set(receipts.map(e => e.key)), expected);
                assert(receipts.every(e => e.evidence.historical));
                // Publish one collector sample to both peers so clock-dependent health fields are comparable.
                createBroadcast(() => collector!.snapshot(), clients)(true);
                const [, patch] = await liveDelta.next(2);
                const [, full] = await liveFull.next(2);
                assert.equal(patch.event, 'delta');
                assert.equal(full.event, 'snapshot');
                const applied = applySnapshotDelta(baseline, JSON.stringify(patch.data)).snapshot;
                assert.deepEqual(applied, full.data);
                assert.equal(applied.lastSeq, initialSeq + 3);
                assert.deepEqual(applied.board, board);
                const appliedHooks = applied.events.filter(e => e.evidence.source === 'hook');
                assert.equal(appliedHooks.length, known.length);
                assert.deepEqual(new Set(appliedHooks.map(e => e.key)), expected);
                assert(appliedHooks.every(e => e.evidence.historical));
                assert.doesNotMatch(JSON.stringify([initialFrame, patch]), new RegExp(PRIVATE));
                await liveFull.stop();
                await liveDelta.stop();
                const remoteHookFrame = await waitSnapshot(remoteLive, store.seq);
                assert(remoteLive.frames.every(f => f.event === 'snapshot'));
                assert.doesNotMatch(JSON.stringify(remoteLive.frames), new RegExp(PRIVATE));
                assert.deepEqual(new AttentionLedger().snapshot(remoteHookFrame.data, false, now), []);
                const localHooks = await attach(ports.localPort, initialSeq), hookFrames = await localHooks.next(4);
                assert.deepEqual(hookFrames.map(f => f.event), ['observation', 'observation', 'observation', 'snapshot']);
                assert.deepEqual(new Set(hookFrames.slice(0, 3).map(f => f.data.key)), expected);
                assert(hookFrames.slice(0, 3).every(f => f.data.evidence.historical));
                assert.doesNotMatch(JSON.stringify(hookFrames), new RegExp(PRIVATE));
                await localHooks.stop();
                steps.push({ stage: 'hook-backlog-local-remote', seq: store.seq, receipts, hookFrames, remoteHookFrame });
                failSnapshots = true;
                await Promise.race([remoteLive.closed, new Promise<never>((_, reject) => { const timer = setTimeout(() => reject(Error('synthetic503 stream close deadline')), 5000); remoteLive.closed.finally(() => clearTimeout(timer)); })]);
                const unavailable = await get(ports.gatewayPort, '/api/snapshot');
                assert.equal(unavailable.status, 503);
                assert.equal(unavailable.cache, 'no-store');
                assert.doesNotMatch(unavailable.body, new RegExp(PRIVATE));
                const fourth = packet(402);
                await writeFile(path.join(root, 'outage-packet-original.json'), JSON.stringify(fourth) + '\n', { flag: 'wx' });
                await enqueueHook(inbox, fourth);
                known.push(fourth);
                expected.add('hook:' + fourth.id);
                steps.push({ stage: 'injected503-stream-closed', encoding, status: unavailable.status });
                const tail = (provider === 'codex' ? [cx(3, { type: 'item_completed', turn_id: 'turn-target', item: { type: 'CommandExecution', id: 'call', exit_code: 4, aggregated_output: PRIVATE } }), cx(4, { type: 'task_complete', turn_id: 'turn-target', private: PRIVATE })] : [cl('target', 'p', 'user', 3, [{ type: 'tool_result', tool_use_id: 'call', is_error: true, content: PRIVATE }]), cl('target', 'p', 'assistant', 4, [{ type: 'text', text: PRIVATE }], 'end_turn')]).map(line).join('');
                await appendFile(fileOf('target'), tail);
                await collector!.poll();
                assert.equal(store.seq, initialSeq + 6);
                const durable = wire(store.after(0)), allReceipts = wire(store.after(0).filter(e => e.evidence.source === 'hook'));
                assert.equal(allReceipts.length, 4);
                for (const first of receipts)
                    assert.deepEqual(allReceipts.find(e => e.key === first.key), first);
                const stillUnavailable = await get(ports.gatewayPort, '/api/snapshot');
                assert.equal(stillUnavailable.status, 503);
                assert.doesNotMatch(stillUnavailable.body, new RegExp(PRIVATE));
                steps.push({ stage: 'new-hook-and-native-events-while503', seq: store.seq, allReceipts });
                assert.equal(store.sessions().find(s => s.id === target)?.phase, 'returned');
                assert.equal(store.sessions().find(s => s.id === target)?.lastOutcome, 'failed');
                await stopServices();
                await collector!.stop();
                store.close();
                store = new Store(db);
                boot();
                await collector!.poll();
                assert.deepEqual(wire(store.after(0)), durable);
                for (const p of known)
                    await enqueueHook(inbox, p);
                for (let n = 0; n < 6; n++) {
                    if (!(await readdir(inbox)).some(name => known.some(p => name === p.id + '.json')))
                        break;
                    await collector!.poll();
                }
                assert.deepEqual(wire(store.after(0)), durable);
                assert.deepEqual(wire(store.after(0).filter(e => e.evidence.source === 'hook')), allReceipts);
                assert.deepEqual(wire(store.sessions().find(s => s.id === control)), controlBefore);
                assert.deepEqual(store.board(), board);
                assert.deepEqual(wire(store.directory()), before.directory);
                failSnapshots = false;
                ports = await startServices();
                const replay = await attach(ports.localPort, initialSeq), replayFrames = await replay.next(7);
                assert.deepEqual(replayFrames.map(f => f.event), ['observation', 'observation', 'observation', 'observation', 'observation', 'observation', 'snapshot']);
                assert.deepEqual(new Set(replayFrames.slice(0, 3).map(f => f.data.key)), new Set(known.slice(0, 3).map(p => 'hook:' + p.id)));
                assert.equal(replayFrames[5].data.key, 'hook:' + fourth.id);
                assert.equal(replayFrames[5].data.evidence.historical, true);
                assert.deepEqual(replayFrames.slice(3, 5).map(f => f.data.kind), ['tool.completed', 'turn.returned']);
                assert.equal(replayFrames[3].data.outcome, 'failed');
                assert.doesNotMatch(JSON.stringify(replayFrames), new RegExp(PRIVATE));
                await replay.stop();
                // Reconnect from the cursor actually applied by the negotiated client before the outage.
                const resumed = await attach(ports.localPort, applied.lastSeq, 'identity', true);
                const resumedFrames = await resumed.next(4);
                assert.deepEqual(resumedFrames.map(f => f.event), ['observation', 'observation', 'observation', 'baseline']);
                assert.deepEqual(resumedFrames.slice(0, 3).map(f => f.data), replayFrames.slice(3, 6).map(f => f.data));
                const restored = readBaseline(JSON.stringify(resumedFrames[3].data)).snapshot;
                assert.equal(restored.lastSeq, store.seq);
                assert.deepEqual(restored.events, replayFrames[6].data.events);
                assert.deepEqual(restored.sessions, replayFrames[6].data.sessions);
                assert.deepEqual(restored.board, board);
                assert.deepEqual(new AttentionLedger().snapshot(restored, false, now), []);
                assert.doesNotMatch(JSON.stringify(resumedFrames), new RegExp(PRIVATE));
                steps.push({ stage: 'negotiated-hook-delta-and-reconnect', appliedSeq: applied.lastSeq, restoredSeq: restored.lastSeq, resumedEvents: 3 });
                await resumed.stop();
                const recovered = await attach(ports.gatewayPort, initialSeq, encoding), remoteFrames = await recovered.next(1);
                assert.equal(remoteFrames[0].event, 'snapshot');
                assert.equal(remoteFrames[0].data.lastSeq, initialSeq + 6);
                assert.equal(remoteFrames[0].data.sessions.find((s: any) => s.id === target).phase, 'returned');
                assert.deepEqual(new AttentionLedger().snapshot(remoteFrames[0].data, false, now), []);
                assert.doesNotMatch(JSON.stringify(remoteFrames), new RegExp(PRIVATE));
                await recovered.stop();
                for (const port of [ports.localPort, ports.gatewayPort]) {
                    const snapshot = await get(port, '/api/snapshot');
                    assert.equal(snapshot.status, 200);
                    assert.equal(snapshot.cache, 'no-store');
                    assert.doesNotMatch(snapshot.body, new RegExp(PRIVATE));
                    const snap = JSON.parse(snapshot.body);
                    assert.equal(snap.lastSeq, initialSeq + 6);
                    assert.deepEqual(snap.board, board);
                    assert.equal(snap.sessions.find((s: any) => s.id === target).lastOutcome, 'failed');
                    const params = new URLSearchParams({ projectId: 'p', sessionId: target, from: new Date(now - 7200000).toISOString(), to: new Date(Date.now() + 1000).toISOString() }), reply = await get(port, '/api/history?' + params);
                    assert.equal(reply.status, 200);
                    assert.equal(reply.cache, 'no-store');
                    assert.doesNotMatch(reply.body, new RegExp(PRIVATE));
                    const page = JSON.parse(reply.body);
                    assert.equal(page.records.length, 8);
                    assert.deepEqual(new Set(page.records.filter((r: any) => r.source.kind === 'hook').map((r: any) => r.key)), expected);
                    const foreign = new URLSearchParams(params);
                    foreign.set('projectId', 'q');
                    assert.equal(JSON.parse((await get(port, '/api/history?' + foreign)).body).records.length, 0);
                    const bundle = makeHandoff(page, page.records, page.records.map((r: any) => r.seq + ':' + r.key), emptyHandoffNotes(), new Date(now).toISOString());
                    assert.match(handoffText(bundle), /도구 실패 기록/);
                    assert.doesNotMatch(JSON.stringify(bundle), new RegExp(PRIVATE));
                    steps.push({ stage: 'JSON-history-handoff', port, page, bundle });
                }
                for (const e of initial)
                    assert.deepEqual(store.after(0).find(x => x.key === e.key), e);
                assert.deepEqual((await readdir(inbox)).sort(), unknown.map(p => p.id + '.json').sort());
                for (const p of unknown)
                    assert.equal(await readFile(path.join(inbox, p.id + '.json'), 'utf8'), originals[p.id]);
                assert.deepEqual(JSON.parse(await readFile(path.join(root, 'original-packet-bytes.json'), 'utf8')), originals);
                assert.equal(await readFile(fileOf('target'), 'utf8'), sourceOriginals.target + tail);
                assert.equal(await readFile(fileOf('control'), 'utf8'), sourceOriginals.control);
                assert.equal(await readFile(path.join(root, 'outage-packet-original.json'), 'utf8'), JSON.stringify(fourth) + '\n');
                await writeFile(path.join(root, 'source-final-target.jsonl'), sourceOriginals.target + tail, { flag: 'wx' });
                await writeFile(path.join(root, 'passed.json'), JSON.stringify({ provider, hookKind, productChanged: false, queueInitial: 106, unknownRetained: 101, hooks: 4, totalEvents: store.seq, historyTarget: 8, logicalStoreCollectorServerRecreation: true, actualProcessKill: false, gatewayEncoding: encoding, localEncoding: 'identity', syntheticSnapshot503: true, steps }, null, 2), { flag: 'wx' });
            }
            catch (error) {
                await writeFile(path.join(root, 'failure.json'), JSON.stringify({ encoding, error: String(error), steps }, null, 2), { flag: 'wx' });
                throw error;
            }
            finally {
                const errors: string[] = [];
                await stopServices().catch(e => errors.push(String(e)));
                await collector?.stop().catch(e => errors.push(String(e)));
                try {
                    store?.close();
                }
                catch (e) {
                    errors.push(String(e));
                }
                const cleanup = { ownedLoopbackServersOnly: true, services: services.map(s => ({ localPort: s.localPort, gatewayPort: s.gatewayPort, localListening: s.local.listening, gatewayListening: s.gateway.listening })), errors };
                await writeFile(path.join(root, 'cleanup.json'), JSON.stringify(cleanup, null, 2), { flag: 'wx' });
                assert.deepEqual(errors, []);
                assert(cleanup.services.every(s => !s.localListening && !s.gatewayListening));
            }
        });
