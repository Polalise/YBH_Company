import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { createBrotliDecompress, createGunzip } from 'node:zlib';
import { mkdtemp, mkdir, writeFile, appendFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Collector } from '../server/collector.ts';
import { Store } from '../server/store.ts';
import { HistoryReader } from '../server/history.ts';
import { createRequestHandler } from '../server/http.ts';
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
const PRIVATE = 'HTTP_RECOVERY_PRIVATE_CANARY', line = (v: unknown) => JSON.stringify(v) + '\n', wire = <T>(v: T): T => JSON.parse(JSON.stringify(v));
function get(port: number, route: string): Promise<{
    status: number;
    body: string;
    cache: string | undefined;
}> { return new Promise((resolve, reject) => { const req = http.get({ hostname: '127.0.0.1', port, path: route, agent: false }, res => { let body = ''; res.setEncoding('utf8'); res.on('data', c => body += c); res.on('error', reject); res.on('end', () => resolve({ status: res.statusCode!, body, cache: res.headers['cache-control'] })); }); req.setTimeout(5000, () => req.destroy(Error('fixture HTTP deadline'))); req.on('error', reject); }); }
async function listen(server: http.Server) {
    await new Promise<void>((resolve, reject) => { const done = (error?: Error) => { clearTimeout(timer); server.off('error', failed); error ? reject(error) : resolve(); }; const failed = (error: Error) => done(error), timer = setTimeout(() => done(Error('fixture listen deadline')), 5000); server.once('error', failed); server.listen(0, '127.0.0.1', () => done()); });
    return (server.address() as AddressInfo).port;
}
async function stream(port: number, after: number, encoding: string) {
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
    const req = http.get({ hostname: '127.0.0.1', port, path: '/api/events?after=' + after, agent: false, headers: { 'Accept-Encoding': encoding } }, res => {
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
for (const provider of ['codex', 'claude'] as const)
    for (const encoding of ['identity', 'gzip', 'br'])
        test('selected U009/U010 real collector HTTP recovery ' + provider + ' ' + encoding, async (t) => {
            const root = await mkdtemp(path.join(tmpdir(), 'office-http-recovery-')), codex = path.join(root, 'codex'), claude = path.join(root, 'claude'), inbox = path.join(root, 'inbox'), db = path.join(root, 'fixture.sqlite'), now = Date.now(), at = (n: number) => new Date(now - 3600000 + n * 1000).toISOString(), clients = new Set<http.ServerResponse>(), requests: Awaited<ReturnType<typeof stream>>[] = [], steps: unknown[] = [];
            t.diagnostic(JSON.stringify({ root, provider, encoding, synthetic: true, loopbackOnly: true, preserved: true }));
            let store: Store | undefined, collector: Collector | undefined, upstream: http.Server | undefined, gateway: ReturnType<typeof createRemoteGateway> | undefined, fail = false;
            const logs: string[] = [];
            t.mock.method(console, 'error', (...a: unknown[]) => logs.push(a.map(String).join(' ')));
            try {
                for (const p of [path.join(codex, 'sessions'), path.join(claude, 'projects', 'fixture'), inbox, path.join(root, 'p'), path.join(root, 'q')])
                    await mkdir(p, { recursive: true });
                const config: OfficeConfig = { workspaceRoot: root, projects: ['p', 'q'].map((id, i) => ({ id, name: id, root: path.join(root, id), floor: i + 1, enabled: true, color: '#123456' })), observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 86400000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } }, board: OfficeBoard = { revision: 7, tasks: [{ id: 'manual', projectId: 'p', title: '수동 기록 유지', stage: 'implementation', state: 'active', dependsOn: [], acceptanceCriteria: [], completionNote: '', studioSeat: 'document', updatedAt: at(0), source: 'manual', revision: 1 }], collaborations: [] };
                const cx = (n: number, payload: unknown) => ({ type: 'event_msg', timestamp: at(n), payload }), cl = (id: string, p: string, type: string, n: number, content: unknown, stop_reason?: string) => ({ type, sessionId: id, cwd: path.join(root, p), timestamp: at(n), version: 'fixture-only', message: { content, stop_reason } }), fileOf = (id: string) => provider === 'codex' ? path.join(codex, 'sessions', 'rollout-' + id + '.jsonl') : path.join(claude, 'projects', 'fixture', id + '.jsonl');
                for (const [id, p] of [['target', 'p'], ['control', 'q']]) {
                    const text = provider === 'codex' ? [{ type: 'session_meta', payload: { id, cwd: path.join(root, p), timestamp: at(0) } }, cx(1, { type: 'task_started', turn_id: 'turn-' + id, private_input: PRIVATE }), cx(2, { type: 'item_started', turn_id: 'turn-' + id, item: { type: 'CommandExecution', id: 'call', command: 'Get-Content SAFE.md' } })] : [cl(id, p, 'user', 1, PRIVATE), cl(id, p, 'assistant', 2, [{ type: 'tool_use', id: 'call', name: 'Read', input: { file_path: path.join(root, p, 'SAFE.md'), private_input: PRIVATE } }])];
                    await writeFile(fileOf(id), text.map(line).join(''), { flag: 'wx' });
                }
                store = new Store(db);
                store.saveBoard(board);
                const boot = () => { collector = new Collector(config, store!, () => { }, codex, claude, inbox); collector!.workCatalog = async () => ({ sessions: [], state: { status: 'watching', sessions: 0 } }); };
                boot();
                await collector!.poll();
                assert.equal(store.after(0).length, 4);
                const initial = store.after(0), target = provider === 'codex' ? 'target' : 'claude:target', control = provider === 'codex' ? 'control' : 'claude:control', other = wire(collector!.snapshot().sessions.find(s => s.id === control));
                upstream = http.createServer();
                const localPort = await listen(upstream);
                const handler = createRequestHandler({ port: localPort, distRoot: path.join(root, 'unused-dist'), clients, snapshot: () => collector!.snapshot(), after: n => store!.after(n), history: p => new HistoryReader(store!, config, () => now).read(p) });
                upstream.on('request', (req, res) => {
                    if (fail && req.url?.startsWith('/api/snapshot')) {
                        res.writeHead(503, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: PRIVATE + ' injected upstream unavailable' }));
                        return;
                    }
                    void handler(req, res);
                });
                gateway = createRemoteGateway({ upstreamPort: localPort, intervalMs: 40, upstreamTimeoutMs: 1000 });
                const port = await listen(gateway);
                const attach = async (p: number, after: number, e: string) => { const s = await stream(p, after, e); requests.push(s); return s; };
                const first = await attach(port, 999999, encoding), firstFrames = await first.next(1);
                assert.equal(firstFrames[0].event, 'snapshot');
                assert.equal(firstFrames[0].data.lastSeq, store.seq);
                assert.doesNotMatch(JSON.stringify(firstFrames), new RegExp(PRIVATE));
                await first.stop();
                const result = provider === 'codex' ? [cx(3, { type: 'item_completed', turn_id: 'turn-target', item: { type: 'CommandExecution', id: 'call', command: 'Get-Content SAFE.md', status: 'completed', exit_code: 4, aggregated_output: PRIVATE } }), cx(4, { type: 'task_complete', turn_id: 'turn-target', private_output: PRIVATE })] : [cl('target', 'p', 'user', 3, [{ type: 'tool_result', tool_use_id: 'call', is_error: true, content: PRIVATE }]), cl('target', 'p', 'assistant', 4, [{ type: 'text', text: PRIVATE }], 'end_turn')];
                await appendFile(fileOf('target'), result.map(line).join(''));
                await collector!.poll();
                let durable = store.after(0);
                assert.equal(durable.length, 6);
                for (const e of initial)
                    assert.deepEqual(durable.find(x => x.key === e.key), e);
                steps.push({ stage: 'disconnected-client-new-events', seq: store.seq });
                const live = await attach(port, 4, encoding), liveFrame = (await live.next(1))[0];
                assert.equal(liveFrame.data.lastSeq, store.seq);
                assert.equal(liveFrame.event, 'snapshot');
                const current = liveFrame.data.sessions.find((s: any) => s.id === target);
                assert.equal(current.phase, 'returned');
                assert.equal(current.lastOutcome, 'failed');
                assert.deepEqual(current.activeTools, {});
                assert.deepEqual(new AttentionLedger().snapshot(liveFrame.data, false, now), []);
                assert.doesNotMatch(JSON.stringify(liveFrame), new RegExp(PRIVATE));
                fail = true;
                await Promise.race([live.closed, new Promise<never>((_, reject) => { const timer = setTimeout(() => reject(Error('failed gateway stream remained open')), 5000); live.closed.finally(() => clearTimeout(timer)); })]);
                const failed = await get(port, '/api/snapshot');
                assert.equal(failed.status, 503);
                assert.equal(failed.cache, 'no-store');
                assert.doesNotMatch(failed.body, new RegExp(PRIVATE));
                steps.push({ stage: 'synthetic-upstream503-stream-closed' });
                // New evidence can arrive while the HTTP surface is unavailable; recovery must expose that explicit newer turn.
                const duringOutage = provider === 'codex' ? cx(5, { type: 'task_started', turn_id: 'turn-next', private_input: PRIVATE }) : cl('target', 'p', 'user', 5, PRIVATE + ' new explicit request');
                await appendFile(fileOf('target'), line(duringOutage));
                await collector!.poll();
                const prior = durable;
                durable = store.after(0);
                assert.equal(durable.length, 7);
                for (const e of prior)
                    assert.deepEqual(durable.find(x => x.key === e.key), e);
                assert.equal(collector!.snapshot().sessions.find(s => s.id === target)?.phase, 'active');
                steps.push({ stage: 'new-explicit-turn-while-http-unavailable', seq: store.seq });
                await collector!.stop();
                collector = undefined;
                store.close();
                store = new Store(db);
                boot();
                await collector!.poll();
                fail = false;
                assert.deepEqual(store.after(0), durable);
                assert.deepEqual(wire(collector!.snapshot().sessions.find(s => s.id === control)), other);
                assert.deepEqual(store.board(), board);
                const local = await attach(localPort, 4, 'identity'), localFrames = await local.next(4);
                assert.deepEqual(localFrames.map(f => f.event), ['observation', 'observation', 'observation', 'snapshot']);
                assert.deepEqual(localFrames.slice(0, 3).map(f => f.data.kind), ['tool.completed', 'turn.returned', 'turn.started']);
                assert.equal(localFrames[0].data.outcome, 'failed');
                assert.equal(localFrames[0].data.evidence.historical, false);
                assert.doesNotMatch(JSON.stringify(localFrames), new RegExp(PRIVATE));
                await local.stop();
                const recovered = await attach(port, 4, encoding), remoteFrames = await recovered.next(1);
                assert.equal(remoteFrames[0].event, 'snapshot');
                assert.equal(remoteFrames[0].data.lastSeq, store.seq);
                assert.equal(remoteFrames[0].data.sessions.find((s: any) => s.id === target).phase, 'active');
                assert.doesNotMatch(JSON.stringify(remoteFrames), new RegExp(PRIVATE));
                assert.deepEqual(new AttentionLedger().snapshot(remoteFrames[0].data, false, now), []);
                await recovered.stop();
                for (const p of [localPort, port]) {
                    const reply = await get(p, '/api/snapshot');
                    assert.equal(reply.status, 200);
                    assert.equal(reply.cache, 'no-store');
                    assert.doesNotMatch(reply.body, new RegExp(PRIVATE));
                    const snap = JSON.parse(reply.body);
                    assert.equal(snap.lastSeq, store.seq);
                    assert.deepEqual(snap.board, board);
                    for (const e of initial) {
                        const row = snap.events.find((v: any) => v.key === e.key);
                        assert(row);
                        assert.equal(row.observedAt, e.observedAt);
                        assert.equal(row.evidence.historical, e.evidence.historical);
                    }
                    const failedEvent = snap.events.find((e: any) => e.kind === 'tool.completed');
                    assert(failedEvent);
                    assert.equal(failedEvent.outcome, 'failed');
                    assert.equal(failedEvent.evidence.historical, false);
                    const q = new URLSearchParams({ projectId: 'p', sessionId: target, from: new Date(now - 7200000).toISOString(), to: new Date(now).toISOString() }), history = await get(p, '/api/history?' + q);
                    assert.equal(history.status, 200);
                    assert.equal(history.cache, 'no-store');
                    assert.doesNotMatch(history.body, new RegExp(PRIVATE));
                    const foreign = new URLSearchParams(q);
                    foreign.set('projectId', 'q');
                    const isolated = await get(p, '/api/history?' + foreign);
                    assert.equal(isolated.status, 200);
                    assert.equal(JSON.parse(isolated.body).records.length, 0);
                    const page = JSON.parse(history.body);
                    assert.equal(page.records.length, 5);
                    assert(page.records.every((r: any) => r.projectId === 'p' && r.sessionId === target));
                    const h = makeHandoff(page, page.records, page.records.map((r: any) => r.seq + ':' + r.key), emptyHandoffNotes(), new Date(now).toISOString());
                    assert.match(handoffText(h), /도구 실패 기록/);
                    assert.doesNotMatch(JSON.stringify(h), new RegExp(PRIVATE));
                }
                assert.deepEqual(store.after(0), durable);
                assert.deepEqual(store.board(), board);
                assert.doesNotMatch(logs.join('\n'), new RegExp(PRIVATE));
                steps.push({ stage: 'reopened-json-sse-history-handoff', seq: store.seq });
                await writeFile(path.join(root, 'passed.json'), JSON.stringify({ provider, encoding, root, localPort, gatewayPort: port, loopbackOnly: true, firstReceiptsPreserved: true, events: 7, history: 5, syntheticUpstreamFailure: true, localReplayEvents: 3, remoteFullSnapshot: true, quietReconnectBaseline: true, boardUnchanged: true, controlUnchanged: true, steps, logs }, null, 2), { flag: 'wx' });
            }
            catch (error) {
                await writeFile(path.join(root, 'failure.json'), JSON.stringify({ root, provider, encoding, error: String(error), steps, logs }, null, 2), { flag: 'wx' });
                throw error;
            }
            finally {
                const errors: string[] = [];
                for (const req of requests)
                    await req.stop().catch(e => errors.push(String(e)));
                await gateway?.stop().catch(e => errors.push(String(e)));
                if (upstream) {
                    for (const client of clients)
                        client.end();
                    upstream.closeAllConnections();
                    await new Promise<void>(r => upstream!.close(() => r()));
                }
                await collector?.stop().catch(e => errors.push(String(e)));
                try {
                    store?.close();
                }
                catch (e) {
                    errors.push(String(e));
                }
                const cleanup = { ownedLoopbackServersOnly: true, upstreamListening: upstream?.listening ?? false, gatewayListening: gateway?.listening ?? false, streams: requests.length, errors };
                await writeFile(path.join(root, 'cleanup.json'), JSON.stringify(cleanup, null, 2), { flag: 'wx' });
                assert.deepEqual(errors, []);
                assert.equal(cleanup.upstreamListening, false);
                assert.equal(cleanup.gatewayListening, false);
            }
        });
