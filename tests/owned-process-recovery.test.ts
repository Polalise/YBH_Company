import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, writeFile, appendFile, readdir, readFile, stat, copyFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Store } from '../server/store.ts';
import { Collector } from '../server/collector.ts';
import { AttentionLedger } from '../src/attention-state.ts';
import { snapshotObservationBoundary } from '../shared/observation-boundary.mjs';
import { HistoryReader } from '../server/history.ts';
import { makeHandoff, emptyHandoffNotes } from '../shared/history.ts';
import { hookEnvelope, enqueueHook } from '../scripts/office-hook.mjs';
import type { Observation, Session, OfficeConfig } from '../shared/contracts.ts';
function message(child: ChildProcess, type: string) { return new Promise<any>((resolve, reject) => { const timer = setTimeout(() => { cleanup(); reject(Error('Owned worker handshake timeout')); }, 10000); const cleanup = () => { clearTimeout(timer); child.off('message', got); child.off('exit', exited); child.off('error', failed); }; const got = (v: any) => { if (v?.type === type) {
    cleanup();
    resolve(v);
} }, exited = () => { cleanup(); reject(Error('Owned worker exited before ' + type)); }, failed = (e: Error) => { cleanup(); reject(e); }; child.on('message', got); child.once('exit', exited); child.once('error', failed); }); }
for (const mode of ['committed', 'open-transaction'] as const)
    test(`selected U009 owned process: hard exit with ${mode} SQLite state recovers durable evidence without false success`, async (t) => {
        const root = await mkdtemp(path.join(tmpdir(), 'office-u009-owned-main-'));
        assert(path.resolve(root).startsWith(path.resolve(tmpdir()) + path.sep + 'office-u009-owned-main-'));
        const nonce = randomUUID(), cwd = path.join(root, 'project'), claude = path.join(root, 'claude'), codex = path.join(root, 'codex'), inbox = path.join(root, 'inbox'), transcript = path.join(claude, 'projects', 'fixture', 's.jsonl'), db = path.join(root, 'state.sqlite');
        for (const folder of [cwd, path.dirname(transcript), path.join(codex, 'sessions')])
            await mkdir(folder, { recursive: true });
        const at = new Date(Date.now() - 5000).toISOString(), session: Session = { id: 'claude:s', provider: 'claude', projectId: 'p', checkout: cwd, version: 'fixture', phase: 'active', activity: 'executing', summary: 'fixture', lastEventAt: at, lastObservedAt: at, activeTools: { call_1: 'executing' } };
        const packet = hookEnvelope({ session_id: 's', hook_event_name: 'PermissionRequest', cwd, transcript_path: transcript, tool_name: 'Bash', tool_use_id: 'call_permission' }, 'claude')!;
        assert(packet);
        const event: Observation = { key: 'hook:' + packet.id, sessionId: session.id, projectId: 'p', kind: 'permission.requested', activity: 'neutral', summary: '권한 요청 hook 관측 · 승인·실행 여부 미확인', tool: 'Bash', toolId: 'call_permission', occurredAt: packet.receivedAt, observedAt: packet.receivedAt, evidence: { source: 'hook', file: packet.id + '.json', lineOffset: 0, historical: false } };
        const row = (type: string, content: unknown) => JSON.stringify({ type, cwd, sessionId: 's', timestamp: at, version: 'fixture', message: { content } }) + '\n';
        const partial = Buffer.from(row('user', [{ type: 'tool_result', tool_use_id: 'call_1', is_error: true, content: 'U009_CRASH_CANARY 민감 출력' }])), split = partial.indexOf(Buffer.from('민')) + 1;
        assert(split > 1);
        await writeFile(transcript, Buffer.concat([Buffer.from(row('assistant', [{ type: 'tool_use', name: 'Bash', id: 'call_1', input: { command: 'U009_CRASH_CANARY' } }])), partial.subarray(0, split)]));
        await writeFile(path.join(root, 'owner.json'), JSON.stringify({ root, nonce, parentPid: process.pid, mode, session, event, execPath: process.execPath, worktree: process.cwd(), workerPath: path.resolve('tests/fixtures/owned-sqlite-worker.ts') }), { flag: 'wx' });
        await writeFile(path.join(root, 'packet.json'), JSON.stringify(packet), { flag: 'wx' });
        // --import runs the worker in this exact Node PID; no CLI wrapper or shell/grandchild is launched.
        const child = spawn(process.execPath, ['--import', 'tsx', path.resolve('tests/fixtures/owned-sqlite-worker.ts'), root, nonce, mode], { cwd: process.cwd(), shell: false, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
        let stderr = '';
        child.stderr?.on('data', b => { stderr = (stderr + b.toString()).slice(0, 4000); });
        child.stdout?.resume();
        let verified = false, exited = false;
        const exit = new Promise<{
            code: number | null;
            signal: NodeJS.Signals | null;
        }>(resolve => child.once('exit', (code, signal) => { exited = true; resolve({ code, signal }); }));
        const waitExit = () => new Promise<{
            code: number | null;
            signal: NodeJS.Signals | null;
        }>((resolve, reject) => { const timer = setTimeout(() => reject(Error('Owned worker exit timeout; preserve and report')), 35000); exit.then(value => { clearTimeout(timer); resolve(value); }, error => { clearTimeout(timer); reject(error); }); });
        let store: Store | undefined, collector: Collector | undefined;
        t.after(async () => { await collector?.stop(); store?.close(); if (!exited && verified && !child.killed) {
            assert(child.pid && child.exitCode === null);
            child.kill('SIGKILL');
            await waitExit();
        }
        else if (!exited) {
            if (child.connected)
                child.disconnect();
            await waitExit();
        } t.diagnostic(JSON.stringify({ fixturePreserved: root, mode, workerPid: child.pid, ownedHandshakeVerified: verified, stderr })); });
        const ready = await message(child, 'ready');
        const owner = JSON.parse(await readFile(path.join(root, 'owner.json'), 'utf8'));
        const verify = (v: any) => { assert.equal(v.pid, child.pid); assert.equal(v.parentPid, process.pid); assert.equal(v.root, root); assert.equal(v.nonce, owner.nonce); assert.equal(v.mode, mode); assert.equal(v.committedKey, event.key); assert.equal(owner.parentPid, process.pid); assert.equal(owner.nonce, nonce); assert.equal(owner.root, root); assert.equal(owner.mode, mode); assert.equal(v.execPath, process.execPath); assert.equal(v.worktree, process.cwd()); assert.equal(owner.execPath, process.execPath); assert.equal(owner.worktree, process.cwd()); assert.equal(owner.workerPath, path.resolve('tests/fixtures/owned-sqlite-worker.ts')); assert.equal(child.exitCode, null); assert.equal(child.signalCode, null); };
        verify(ready);
        verified = true;
        const probe = new DatabaseSync(db, { timeout: 25 });
        try {
            assert.equal(probe.prepare('SELECT count(*) AS n FROM events').get()?.n, 1);
            assert.equal(probe.prepare("SELECT count(*) AS n FROM events WHERE event_key LIKE 'uncommitted:%'").get()?.n, 0);
            if (mode === 'open-transaction')
                assert.throws(() => probe.exec('BEGIN IMMEDIATE'), e => Number((e as {
                    errcode?: number;
                }).errcode) === 5);
            else {
                probe.exec('BEGIN IMMEDIATE');
                probe.exec('ROLLBACK');
            }
        }
        finally {
            probe.close();
        }
        const identity = message(child, 'identity');
        child.send({ type: 'identify', nonce });
        verify(await identity);
        assert.equal(child.killed, false);
        assert.equal(child.kill('SIGKILL'), true);
        const ended = await waitExit();
        assert.equal(ended.signal, 'SIGKILL');
        assert.equal(ended.code, null);
        const crashFiles = [];
        for (const name of await readdir(root)) {
            const info = await stat(path.join(root, name));
            if (info.isFile())
                crashFiles.push({ name, size: info.size });
        }
        assert(crashFiles.some(f => f.name === 'state.sqlite'));
        const copyRoot = path.join(root, 'crash-copy');
        await mkdir(copyRoot);
        const crashCopies = [];
        for (const name of ['state.sqlite', 'state.sqlite-wal', 'state.sqlite-shm']) {
            const source = path.join(root, name);
            let b: Buffer;
            try {
                b = await readFile(source);
            }
            catch (error) {
                if ((error as NodeJS.ErrnoException).code === 'ENOENT')
                    continue;
                throw error;
            }
            await copyFile(source, path.join(copyRoot, name), constants.COPYFILE_EXCL);
            assert.deepEqual(await readFile(path.join(copyRoot, name)), b, 'Pre-recovery crash copy retains exact bytes');
            crashCopies.push({ name, bytes: b.length, sha256: createHash('sha256').update(b).digest('hex') });
        }
        await writeFile(path.join(root, 'crash-manifest.json'), JSON.stringify({ mode, nonce, workerPid: child.pid, parentPid: process.pid, ended, files: crashCopies }, null, 2), { flag: 'wx' });
        store = new Store(db);
        assert.equal(store.db.prepare('PRAGMA integrity_check').get()?.integrity_check, 'ok');
        assert.equal(store.seq, 1);
        assert.deepEqual(store.sessions(), [session]);
        assert.equal(store.after(0)[0].key, event.key);
        assert.doesNotMatch(JSON.stringify(store.after(0)), /UNCOMMITTED_CANARY/);
        // Re-deliver the committed-but-not-acknowledged Hook, then complete the interrupted input.
        await enqueueHook(inbox, packet);
        const config: OfficeConfig = { workspaceRoot: root, projects: [{ id: 'p', name: 'Fixture', root: cwd, floor: 1, enabled: true, color: '#123456' }], observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 0, maxSessionsPerProject: 4, maxInitialBytes: 200000 } };
        collector = new Collector(config, store, () => { }, codex, claude, inbox);
        collector.workCatalog = async () => ({ sessions: [], state: { status: 'watching', sessions: 0 } });
        await collector.poll();
        const before = collector.snapshot();
        assert.equal(before.observer.hooks?.status, 'watching');
        assert.equal(before.observer.parseErrors, 0);
        assert.equal(before.sessions[0].phase, 'active');
        assert.equal(before.sessions[0].activeTools.call_1, 'executing');
        assert.equal(before.events.filter(e => e.kind === 'permission.requested').length, 1);
        assert.equal(before.events.filter(e => e.kind === 'tool.completed').length, 0);
        const ledger = new AttentionLedger();
        assert.equal(ledger.snapshot(snapshotObservationBoundary(before), false).length, 0);
        await enqueueHook(inbox, packet);
        await collector.poll();
        assert.equal(ledger.snapshot(snapshotObservationBoundary(collector.snapshot()), true).length, 0);
        await appendFile(transcript, partial.subarray(split));
        await collector.poll();
        const recovered = collector.snapshot();
        assert.equal(recovered.sessions[0].lastOutcome, 'failed');
        assert.equal(recovered.sessions[0].phase, 'active');
        assert.deepEqual(recovered.sessions[0].activeTools, {});
        assert.equal(recovered.events.filter(e => e.kind === 'permission.requested').length, 1);
        assert.equal(recovered.events.filter(e => e.kind === 'tool.completed').length, 1);
        assert.doesNotMatch(JSON.stringify(snapshotObservationBoundary(recovered)), /U009_CRASH_CANARY|UNCOMMITTED_CANARY/);
        const history = new HistoryReader(store, config).read(new URLSearchParams({ projectId: 'p', from: new Date(Date.now() - 3600000).toISOString(), to: new Date(Date.now() + 1000).toISOString() })), handoff = makeHandoff(history, history.records, history.records.map(e => e.seq + ':' + e.key), emptyHandoffNotes(), new Date().toISOString());
        assert.doesNotMatch(JSON.stringify(handoff), /U009_CRASH_CANARY|UNCOMMITTED_CANARY/);
        assert.equal(store.seq, 3);
        await collector.stop();
        collector = undefined;
        store.close();
        store = undefined;
        const expectedFiles = new Set(['owner.json', 'packet.json', 'crash-manifest.json', 'passed.json', 'crash-copy/state.sqlite', 'crash-copy/state.sqlite-wal', 'crash-copy/state.sqlite-shm', 'state.sqlite', 'state.sqlite-wal', 'state.sqlite-shm', 'claude/projects/fixture/s.jsonl']), expectedDirs = new Set(['crash-copy', 'project', 'claude', 'claude/projects', 'claude/projects/fixture', 'codex', 'codex/sessions', 'inbox']), unexpected: string[] = [];
        const inspect = async (relative = '') => { for (const entry of await readdir(path.join(root, relative), { withFileTypes: true })) {
            const name = relative ? relative + '/' + entry.name : entry.name;
            if (entry.isSymbolicLink()) {
                unexpected.push(name);
                continue;
            }
            if (entry.isDirectory()) {
                if (!expectedDirs.has(name))
                    unexpected.push(name);
                else
                    await inspect(name);
            }
            else if (!entry.isFile() || !expectedFiles.has(name))
                unexpected.push(name);
        } };
        await inspect();
        assert.deepEqual(unexpected, [], 'Unexpected fixture files are preserved, never automatically deleted');
        const result = { mode, platform: process.platform, node: process.version, workerPid: child.pid, parentPid: process.pid, ownedHandshakeVerified: verified, hardExit: ended, openTransactionLockVerified: mode === 'open-transaction', integrity: 'ok', recoveredEvents: 3, crashFiles, crashCopies, fixturePreserved: root, unexpected, stderr };
        await writeFile(path.join(root, 'passed.json'), JSON.stringify(result, null, 2), { flag: 'wx' });
        t.diagnostic(JSON.stringify(result));
    });
