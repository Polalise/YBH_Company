import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, appendFile, readFile, open } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { JsonlTailer, readJsonlWindow, RecordHandlerError } from '../server/tailer.ts';
import { Collector } from '../server/collector.ts';
import { Store } from '../server/store.ts';
import { HistoryReader } from '../server/history.ts';
import { makeHandoff, emptyHandoffNotes } from '../shared/history.ts';
import { AttentionLedger } from '../src/attention-state.ts';
import { snapshotObservationBoundary } from '../shared/observation-boundary.mjs';
import type { OfficeConfig } from '../shared/contracts.ts';
const encode = (v: unknown) => Buffer.from(JSON.stringify(v) + '\n'), copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));
function damaged(v: unknown, bytes: number[] = [255]) { const raw = encode(v), marker = Buffer.from('BAD_UTF8'), at = raw.indexOf(marker); assert(at >= 0); return Buffer.concat([raw.subarray(0, at), Buffer.from(bytes), raw.subarray(at + marker.length)]); }
const invalid = [[255], [128], [192, 175], [224, 128, 128], [237, 160, 128], [245, 128, 128, 128], [226, 130]];
test('U009 completed malformed UTF8 lines never become replacement-character JSON records', async (t) => { const root = await mkdtemp(path.join(os.tmpdir(), 'office-jsonl-utf8-lines-')), file = path.join(root, 'synthetic.jsonl'), records = invalid.map(bytes => damaged({ id: 'callBAD_UTF8' }, bytes)), valid = encode({ id: 'call\uFFFD', text: '한글🐱' }), original = Buffer.concat([...records, valid]), seen: unknown[] = []; let errors = 0; await writeFile(file, original, { flag: 'wx' }); t.diagnostic(JSON.stringify({ root, synthetic: true, preserved: true })); const tailer = new JsonlTailer(file, 100000, r => seen.push(r), () => errors++); await tailer.poll(); assert.equal(errors, invalid.length); assert.deepEqual(seen, [{ id: 'call\uFFFD', text: '한글🐱' }]); assert.equal(tailer.offset, original.length); await tailer.poll(); assert.equal(errors, invalid.length); assert.equal(seen.length, 1); assert.deepEqual(await readFile(file), original); });
test('U009 metadata window blanks only malformed complete lines and preserves a corrupt first-line position', async (t) => { const root = await mkdtemp(path.join(os.tmpdir(), 'office-jsonl-utf8-window-')), file = path.join(root, 'synthetic.jsonl'), first = encode({ id: 'first' }), bad = damaged({ id: 'BAD_UTF8' }), last = encode({ id: 'real\uFFFD', text: '한글🐱' }), original = Buffer.concat([first, bad, last, Buffer.from('{"unfinished":"')]); await writeFile(file, original, { flag: 'wx' }); t.diagnostic(JSON.stringify({ root, synthetic: true, preserved: true })); const handle = await open(file, 'r'); try {
    const all = await readJsonlWindow(handle, 0, original.length);
    assert.equal(all.text, first.toString('utf8') + '\n' + last.toString('utf8'));
    assert.equal(all.bytesRead, original.length);
    const aligned = await readJsonlWindow(handle, first.length, original.length - first.length);
    assert.equal(aligned.text, '\n' + last.toString('utf8'));
    const split = original.indexOf(Buffer.from('한')) + 1, partial = await readJsonlWindow(handle, split, original.length - split);
    assert.equal(partial.text, '');
}
finally {
    await handle.close();
} assert.deepEqual(await readFile(file), original); });
test('U009 valid split UTF8 and handler retry retain offsets while malformed unfinished lines wait for LF', async (t) => { const root = await mkdtemp(path.join(os.tmpdir(), 'office-jsonl-utf8-retry-')), file = path.join(root, 'synthetic.jsonl'), one = encode({ n: 1 }), two = encode({ n: 2, text: '한글🐱' }), bad = damaged({ n: 99, text: 'BAD_UTF8' }), three = encode({ n: 3 }), four = encode({ n: 4 }), seen: {
    n: number;
    at: number;
    historical: boolean;
}[] = []; let errors = 0, fail = true; await writeFile(file, one, { flag: 'wx' }); t.diagnostic(JSON.stringify({ root, synthetic: true, preserved: true })); const tailer = new JsonlTailer(file, 100000, (r: any, at, _generation, historical) => { if (r.n === 3 && fail) {
    fail = false;
    throw Error('synthetic handler retry');
} seen.push({ n: r.n, at, historical }); }, () => errors++); await tailer.poll(); const split = two.indexOf(Buffer.from('한')) + 1; await appendFile(file, two.subarray(0, split)); await tailer.poll(); assert.equal(errors, 0); assert.equal(seen.length, 1); await appendFile(file, Buffer.concat([two.subarray(split), bad.subarray(0, -1)])); await tailer.poll(); assert.equal(errors, 0); assert.equal(seen.length, 2); await appendFile(file, Buffer.concat([Buffer.from('\n'), three, four])); await assert.rejects(tailer.poll(), RecordHandlerError); const expected = one.length + two.length + bad.length; assert.equal(tailer.offset, expected); assert.equal(errors, 1); await tailer.poll(); assert.equal(errors, 1); assert.deepEqual(seen, [{ n: 1, at: 0, historical: true }, { n: 2, at: one.length, historical: false }, { n: 3, at: expected, historical: false }, { n: 4, at: expected + three.length, historical: false }]); assert.deepEqual(await readFile(file), Buffer.concat([one, two, bad, three, four])); });
test('U009 invalid UTF8 first Codex header cannot promote a later valid session header', async (t) => { const root = await mkdtemp(path.join(os.tmpdir(), 'office-jsonl-utf8-header-')), file = path.join(root, 'synthetic.jsonl'), p = path.join(root, 'p'); await mkdir(p); const raw = Buffer.concat([damaged({ type: 'session_meta', payload: { id: 'BAD_UTF8', cwd: p, timestamp: '2026-11-03T00:00:00Z' } }), encode({ type: 'session_meta', payload: { id: 'later', cwd: p, timestamp: '2026-11-03T00:00:01Z' } })]); await writeFile(file, raw, { flag: 'wx' }); const store = new Store(':memory:'), config: OfficeConfig = { workspaceRoot: root, projects: [{ id: 'p', name: 'P', root: p, floor: 1, enabled: true, color: '#123456' }], observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 0, maxSessionsPerProject: 12, maxInitialBytes: 100000 } }, collector = new Collector(config, store, () => { }, path.join(root, 'codex'), path.join(root, 'claude'), path.join(root, 'inbox')); t.diagnostic(JSON.stringify({ root, synthetic: true, preserved: true })); try {
    assert.equal(await collector.metadata(file), undefined);
    assert.equal(store.seq, 0);
    assert.equal(collector.sessions.size, 0);
    assert.deepEqual(await readFile(file), raw);
}
finally {
    await collector.stop();
    store.close();
} });
for (const provider of ['codex', 'claude'] as const)
    test('U009 actual ' + provider + ' UTF8 corruption cannot alias a valid tool ID or route/return the session', async (t) => { const root = await mkdtemp(path.join(os.tmpdir(), 'office-jsonl-utf8-flow-')), codex = path.join(root, 'codex'), claude = path.join(root, 'claude'), inbox = path.join(root, 'inbox'), p = path.join(root, 'p'), q = path.join(root, 'q'), file = provider === 'codex' ? path.join(codex, 'sessions', 'rollout-fixture.jsonl') : path.join(claude, 'projects', 'fixture', 'fixture.jsonl'), db = path.join(root, 'fixture.sqlite'), origin = Date.now() - 60000, time = (n: number) => new Date(origin + n * 1000).toISOString(), sid = provider === 'codex' ? 'fixture' : 'claude:fixture', call = 'real\uFFFD', PRIVATE = 'PRIVATE_UTF8_BODY_CANARY'; for (const dir of [path.dirname(file), codex, claude, inbox, p, q])
        await mkdir(dir, { recursive: true }); const config: OfficeConfig = { workspaceRoot: root, projects: [p, q].map((root, i) => ({ id: i ? 'q' : 'p', name: i ? 'Q' : 'P', root, floor: i + 1, enabled: true, color: '#123456' })), observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 0, maxSessionsPerProject: 12, maxInitialBytes: 200000 } }, row = (n: number, type: string, payload: any, cwd = p) => provider === 'codex' ? { type, timestamp: time(n), payload } : { type, timestamp: time(n), cwd, sessionId: 'fixture', version: 'synthetic', message: payload }; const header = provider === 'codex' ? [encode({ type: 'session_meta', payload: { id: 'fixture', cwd: p, timestamp: time(0) } })] : []; const started = provider === 'codex' ? row(0, 'event_msg', { type: 'task_started', turn_id: 'turn' }) : row(0, 'user', { content: PRIVATE }), tool = provider === 'codex' ? row(1, 'event_msg', { type: 'item_started', turn_id: 'turn', item: { type: 'CommandExecution', id: call, command: 'echo fixture' } }) : row(1, 'assistant', { content: [{ type: 'tool_use', id: call, name: 'Read', input: { file_path: path.join(p, 'fixture.ts') } }], stop_reason: 'tool_use' }); let store: Store | undefined, collector: Collector | undefined; const trace: unknown[] = []; const boot = () => { collector = new Collector(config, store!, () => { }, codex, claude, inbox); collector.workCatalog = async () => ({ sessions: [], state: { status: 'watching', sessions: 0 } }); }; t.diagnostic(JSON.stringify({ root, provider, synthetic: true, externalProviderCalls: false, preserved: true })); try {
        await writeFile(file, Buffer.concat([...header, encode(started), encode(tool)]), { flag: 'wx' });
        store = new Store(db);
        boot();
        await collector!.poll();
        const initial = copy(collector!.snapshot().sessions.find(s => s.id === sid)!), before = copy(store.after(0)), seq = store.seq, board = JSON.stringify(store.board()), ledger = new AttentionLedger();
        assert.equal(initial.projectId, 'p');
        assert.ok(Object.hasOwn(initial.activeTools, call));
        ledger.snapshot(collector!.snapshot(), false);
        const badResult = provider === 'codex' ? row(2, 'event_msg', { type: 'item_completed', turn_id: 'turn', item: { type: 'CommandExecution', id: 'realBAD_UTF8', command: 'echo fixture', exit_code: 1, status: 'failed', aggregated_output: PRIVATE } }) : row(2, 'user', { content: [{ type: 'tool_result', tool_use_id: 'realBAD_UTF8', is_error: true, content: PRIVATE }] }), badRouting = provider === 'codex' ? { ...row(3, 'turn_context', { cwd: q }), private: 'BAD_UTF8' } : { ...row(3, 'file-history-snapshot', {}, q), private: 'BAD_UTF8' }, badReturn = provider === 'codex' ? { ...row(4, 'event_msg', { type: 'task_complete', turn_id: 'turn' }), private: 'BAD_UTF8' } : { ...row(4, 'assistant', { content: [{ type: 'text', text: PRIVATE }], stop_reason: 'end_turn' }), private: 'BAD_UTF8' };
        await appendFile(file, Buffer.concat([damaged(badResult), damaged(badRouting), damaged(badReturn)]));
        const raw = await readFile(file);
        await collector!.poll();
        const rejected = collector!.snapshot();
        assert.deepEqual(copy(rejected.sessions.find(s => s.id === sid)), initial);
        assert.equal(store.seq, seq);
        assert.deepEqual(copy(store.after(0)), before);
        assert.equal(rejected.observer.parseErrors, 3);
        assert.equal(ledger.snapshot(rejected, true).length, 0);
        assert.equal(ledger.saved.incidents.length, 0);
        assert.equal(JSON.stringify(store.board()), board);
        trace.push({ case: 'malformed-complete-rows-rejected', parseErrors: 3, session: initial, events: before });
        const result = provider === 'codex' ? row(5, 'event_msg', { type: 'item_completed', turn_id: 'turn', item: { type: 'CommandExecution', id: call, command: 'echo fixture', exit_code: 0, status: 'completed', aggregated_output: PRIVATE } }) : row(5, 'user', { content: [{ type: 'tool_result', tool_use_id: call, is_error: false, content: PRIVATE }] }), returned = provider === 'codex' ? row(6, 'event_msg', { type: 'task_complete', turn_id: 'turn' }) : row(6, 'assistant', { content: [{ type: 'text', text: PRIVATE }], stop_reason: 'end_turn' });
        await appendFile(file, Buffer.concat([encode(result), encode(returned)]));
        await collector!.poll();
        const snapshot = collector!.snapshot(), session = snapshot.sessions.find(s => s.id === sid)!, events = copy(store.after(0));
        assert.equal(session.projectId, 'p');
        assert.equal(session.phase, 'returned');
        assert.equal(session.lastOutcome, 'succeeded');
        assert.deepEqual(session.activeTools, {});
        assert.equal(events.length, 4);
        assert.deepEqual(events.slice(0, 2), before);
        assert.ok(events.slice(0, 2).every(e => e.evidence.historical));
        assert.ok(events.slice(2).every(e => !e.evidence.historical));
        assert.equal(events.filter(e => e.kind === 'tool.completed').length, 1);
        assert.equal(events.find(e => e.kind === 'tool.completed')!.toolId, call);
        const reader = new HistoryReader(store, config, () => origin + 120000), params = { projectId: 'p', sessionId: sid, from: time(-3600), to: time(120) }, page = reader.read(new URLSearchParams(params)), foreign = reader.read(new URLSearchParams({ ...params, projectId: 'q' })), failures = reader.read(new URLSearchParams({ ...params, failuresOnly: 'true' }));
        assert.equal(page.records.length, 4);
        assert.equal(foreign.records.length, 0);
        assert.equal(failures.records.length, 0);
        const bundle = makeHandoff(page, page.records, page.records.map(e => e.seq + ':' + e.key), emptyHandoffNotes(), time(120));
        assert.doesNotMatch(JSON.stringify({ boundary: snapshotObservationBoundary(snapshot), page, bundle }), /PRIVATE_UTF8_BODY_CANARY|BAD_UTF8/);
        assert.deepEqual((await readFile(file)).subarray(0, raw.length), raw);
        assert.equal(ledger.snapshot(snapshot, true).length, 0);
        trace.push({ case: 'valid-utf8-result-and-return', page, bundle, session: copy(session) });
        const count = store.seq;
        await collector!.poll();
        assert.equal(store.seq, count);
        await collector!.stop();
        store.close();
        store = new Store(db);
        boot();
        await collector!.poll();
        assert.equal(store.seq, count);
        assert.deepEqual(copy(store.after(0)), events);
        assert.deepEqual(copy(collector!.snapshot().sessions.find(s => s.id === sid)), copy(session));
        assert.deepEqual(new AttentionLedger(ledger.saved).snapshot(collector!.snapshot(), false), []);
        assert.equal(JSON.stringify(store.board()), board);
        assert.equal(store.db.prepare('PRAGMA integrity_check').get()?.integrity_check, 'ok');
        trace.push({ case: 'restarted', seq: count, originalEventsPreserved: true, replaySilent: true });
    }
    finally {
        try {
            await collector?.stop();
        }
        finally {
            store?.close();
            await writeFile(path.join(root, 'trace.json'), JSON.stringify(trace, null, 2), { flag: 'wx' });
        }
    } });
