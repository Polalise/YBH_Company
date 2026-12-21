import {AsyncLocalStorage} from 'node:async_hooks';
import type {execFile, ExecFileException} from 'node:child_process';
import {registerHooks} from 'node:module';
import type {TestContext} from 'node:test';
import {promisify as nodePromisify} from 'node:util';
import {configSnapshotPair} from '../server/codex-config-snapshot.ts';
import * as files from '../server/native-local-file.ts';

type Snapshot = typeof import('../server/codex-config-snapshot.ts');
type Observation = {
  stage: 'volume' | 'path' | 'registry' | 'other' | 'unknown';
  exit: 'normal' | 'code' | 'timeout-kill' | 'signal' | 'exception' | 'unknown';
  code: string | number;
  killed: boolean | 'unknown';
  signal: string;
  fixed: boolean | 'unknown';
};
const current = new AsyncLocalStorage<Observation>();

// Redirect only the private copy's two imports. Restore resolution before the
// assertion runs, without replacing any built-in or the normal snapshot module.
async function observedSnapshot(): Promise<Snapshot> {
  const url = new URL('../server/codex-config-snapshot.ts?observe-missing', import.meta.url).href;
  const hook = registerHooks({
    resolve(specifier, context, next) {
      if (context.parentURL === url && (specifier === 'node:util' || specifier === './native-local-file.ts')) {
        return {url: import.meta.url, shortCircuit: true};
      }
      return next(specifier, context);
    },
  });
  try { return await import(url); }
  finally { hook.deregister(); }
}

export async function observeMissing(t: TestContext, check: (pair: Snapshot['configSnapshotPair']) => Promise<void>) {
  // Loader errors may contain paths. Suppress only setup errors and run the assertion once.
  const observed = await observedSnapshot().catch(() => undefined);
  const observation: Observation = {
    stage: observed ? 'other' : 'unknown', exit: 'unknown', code: 'unknown',
    killed: 'unknown', signal: 'unknown', fixed: 'unknown',
  };
  const start = performance.now();
  try {
    await current.run(observation, check, observed?.configSnapshotPair ?? configSnapshotPair);
  } catch (error) {
    const elapsedMs = Math.round(performance.now() - start);
    t.diagnostic('snapshot-missing ' + JSON.stringify({...observation, elapsedMs}));
    throw error;
  }
}

function mark(stage: Observation['stage']) {
  const observation = current.getStore();
  if (observation) observation.stage = stage;
}

export function assertNativeLocalSyntax(value: unknown): asserts value is string {
  mark('path');
  files.assertNativeLocalSyntax(value);
}

export function nativeLocalDirectory(...args: Parameters<typeof files.nativeLocalDirectory>) {
  mark('path');
  return files.nativeLocalDirectory(...args);
}

export function readNativeLocalFile(...args: Parameters<typeof files.readNativeLocalFile>) {
  mark('registry');
  return files.readNativeLocalFile(...args);
}

const codes = ['ENOENT', 'EACCES', 'EPERM', 'ENOMEM', 'EMFILE', 'ENFILE', 'EAGAIN', 'EINVAL', 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER'];
const signals = ['SIGTERM', 'SIGKILL', 'SIGINT', 'SIGBREAK', 'SIGHUP'];

// The snapshot binds promisify(execFile) at module evaluation. Observe its
// existing promise and return it unchanged, including its child handle.
export function promisify(fn: typeof execFile) {
  const exec = nodePromisify(fn);
  return (...args: Parameters<typeof exec>) => {
    const observation = current.getStore();
    if (!observation) return exec(...args);
    observation.stage = 'volume';
    observation.exit = 'exception';
    const pending = exec(...args);
    void pending.then(({stdout}) => {
      observation.exit = 'normal';
      observation.code = 0;
      observation.killed = typeof pending.child?.killed === 'boolean' ? pending.child.killed : 'unknown';
      observation.fixed = typeof stdout === 'string' ? stdout.trim() === '3' : 'unknown';
    }, (error: unknown) => {
      const {code, killed = pending.child?.killed, signal} = (error ?? {}) as ExecFileException;
      const numeric = typeof code === 'number' && Number.isInteger(code);
      if ((numeric && code >= 0 && code <= 255) || (typeof code === 'string' && codes.includes(code))) observation.code = code;
      if (typeof killed === 'boolean') observation.killed = killed;
      if (typeof signal === 'string' && signals.includes(signal)) observation.signal = signal;
      // This execFile has a timeout and no abort signal. Buffer overflow has its own error code.
      if (killed === true && signal === 'SIGTERM' && code === null && args[2]?.timeout) observation.exit = 'timeout-kill';
      else if (observation.signal !== 'unknown') observation.exit = 'signal';
      else if (numeric) observation.exit = 'code';
    }).catch(() => { /* Unreadable metadata must not create a second rejection. */ });
    return pending;
  };
}
