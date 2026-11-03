import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
export async function lockJsonlRead(root: string, file: string) { assert.equal(process.platform, 'win32'); root = path.resolve(root); file = path.resolve(file); assert.equal(path.dirname(root).toLowerCase(), path.resolve(os.tmpdir()).toLowerCase()); assert(path.basename(root).startsWith('office-jsonl-read-')); assert.equal(fs.lstatSync(root).isSymbolicLink(), false); assert.equal(fs.lstatSync(file).isSymbolicLink(), false); assert(fs.statSync(file).isFile()); assert(fs.realpathSync(file).toLowerCase().startsWith((fs.realpathSync(root) + path.sep).toLowerCase())); const relative = path.relative(root, file).split(path.sep).join('/'); assert(['codex/sessions/rollout-target.jsonl', 'claude/projects/fixture/target.jsonl'].includes(relative)); const nonce = randomUUID(); const script = "$ErrorActionPreference='Stop'; $p=[IO.Path]::GetFullPath($env:YBH_JSONL_TEST_FILE); $r=[IO.Path]::GetFullPath($env:YBH_JSONL_TEST_ROOT)+[IO.Path]::DirectorySeparatorChar; if(-not $p.StartsWith($r,[StringComparison]::OrdinalIgnoreCase)){throw 'owned path required'}; $h=[IO.File]::Open($p,[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::Delete); try { [Console]::Out.WriteLine((@{pid=$PID;nonce=$env:YBH_JSONL_TEST_NONCE;file=$p}|ConvertTo-Json -Compress)); $t=[Console]::In.ReadLineAsync(); if(-not $t.Wait(15000)){throw 'owned lease timeout'}; if($t.Result -ne ('release '+$env:YBH_JSONL_TEST_NONCE)){throw 'owned release mismatch'} } finally { $h.Dispose() }"; const child = spawn('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true, env: { ...process.env, YBH_JSONL_TEST_ROOT: root, YBH_JSONL_TEST_FILE: file, YBH_JSONL_TEST_NONCE: nonce }, stdio: ['pipe', 'pipe', 'pipe'] }); let stdout = '', stderr = ''; child.stdin.on('error', () => { }); child.stderr.on('data', b => stderr += b); const closed = new Promise<{
    code: number | null;
    signal: NodeJS.Signals | null;
}>(resolve => child.once('close', (code, signal) => resolve({ code, signal }))); let ready: any; try {
    ready = await new Promise((resolve, reject) => { const timer = setTimeout(() => reject(Error('owned readiness timeout')), 10000); child.once('error', e => { clearTimeout(timer); reject(e); }); child.stdout.on('data', b => { stdout += b; if (stdout.includes('\n')) {
        clearTimeout(timer);
        try {
            resolve(JSON.parse(stdout.split(/\r?\n/)[0]));
        }
        catch (e) {
            reject(e);
        }
    } }); child.once('exit', code => { if (!stdout.includes('\n')) {
        clearTimeout(timer);
        reject(Error('owned lease early exit ' + code));
    } }); });
    assert.equal(ready.pid, child.pid);
    assert.equal(ready.nonce, nonce);
    assert.equal(path.resolve(ready.file), file);
}
catch (error) {
    child.stdin.end('release ' + nonce + '\n');
    await closed;
    throw error;
} let release: Promise<{
    code: number | null;
    signal: NodeJS.Signals | null;
    stdout: string;
    stderr: string;
}> | undefined; return { identity: { pid: child.pid, parentPid: process.pid, nonce, file, root }, release() { return release ??= (async () => { child.stdin.end('release ' + nonce + '\n'); const r = await closed; assert.equal(r.code, 0, stderr); assert.equal(r.signal, null); return { ...r, stdout, stderr }; })(); } }; }
