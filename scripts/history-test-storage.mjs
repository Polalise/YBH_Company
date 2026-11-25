import { after, beforeEach } from 'node:test';
import { createHash, randomUUID } from 'node:crypto';
import {
  linkSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  realpathSync, rmdirSync, unlinkSync, writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { directoryIdentity, ensureDirectory, tempEnvironment } from './test-temp.mjs';

const ownerName = 'owner.json';
const successName = 'success.json';
const failedName = 'failed.json';
const runPattern = /^run-[a-zA-Z0-9]{6}$/;
const uuidPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

export const historyInvocationEnv = 'YBH_TEST_HISTORY_INVOCATION';
export const historyInvocationIdEnv = 'YBH_TEST_HISTORY_INVOCATION_ID';

function warn(operation, location, error) {
  console.error(`History storage could not ${operation} at ${location}: ${error.message}`);
}

function readMarker(location) {
  const stat = lstatSync(location, { bigint: true });
  if (!stat.isFile() || stat.nlink !== 1n || stat.size > 65536n ||
      realpathSync.native(location) !== location) {
    throw new Error('Unexpected marker type or location');
  }
  return { data: JSON.parse(readFileSync(location, 'utf8')), time: stat.mtimeNs };
}

function groupDirectory(root, file, condition) {
  const key = createHash('sha256').update(JSON.stringify([file, condition])).digest('hex');
  return path.join(root, 'history', key);
}

function checkOwner(root, rootIdentity, directory, owner) {
  if (directoryIdentity(root) !== rootIdentity) throw new Error('Storage root changed');
  if (owner?.schema !== 'ybh-history-test-owner/v2' || owner.root !== root ||
      owner.rootIdentity !== rootIdentity || typeof owner.file !== 'string' ||
      !path.isAbsolute(owner.file) || path.normalize(owner.file) !== owner.file ||
      typeof owner.condition !== 'string' || !owner.condition ||
      typeof owner.token !== 'string' || !uuidPattern.test(owner.token) ||
      typeof owner.invocationId !== 'string' || !uuidPattern.test(owner.invocationId) ||
      typeof owner.run !== 'string' || !runPattern.test(owner.run) ||
      directory !== path.join(groupDirectory(root, owner.file, owner.condition), owner.run) ||
      directoryIdentity(directory) !== owner.directoryIdentity) {
    throw new Error('Unverified run ownership');
  }
}

function checkCompletion(data, owner) {
  if (data?.schema !== 'ybh-history-test-result/v2' || data.token !== owner.token ||
      data.invocationId !== owner.invocationId ||
      typeof data.passed !== 'boolean' || typeof data.conditionPassed !== 'boolean' ||
      !Number.isInteger(data.exitCode) || data.passed !== (data.conditionPassed && data.exitCode === 0) ||
      (data.error !== undefined && typeof data.error !== 'string')) {
    throw new Error('Unverified run completion');
  }
}

function statusFiles(directory) {
  return readdirSync(directory).filter(name => /^(?:success|failed)(?:\.|$)/i.test(name));
}

// Observe a nested test before starting it. An unobserved child must never
// switch the process-wide temp path while its parent continues synchronously.
class ObservedSubtest extends Promise {
  #start;

  constructor(run) {
    let start;
    super((resolve, reject) => {
      start = () => Promise.resolve().then(run).then(resolve, reject);
    });
    this.#start = start;
  }

  static get [Symbol.species]() {
    return Promise;
  }

  then(...args) {
    const start = this.#start;
    this.#start = undefined;
    start?.();
    return super.then(...args);
  }
}

function collectRuns(file, invocation, invocationId) {
  const root = path.dirname(invocation);
  const rootIdentity = directoryIdentity(root);
  const invocationIdentity = directoryIdentity(invocation);
  const runs = [];
  let active;
  let unsafe = false;

  function concurrentTests() {
    if (!unsafe) console.error('History storage requires serial tests and awaited subtests:', file);
    unsafe = true;
    return new Error('Overlapping or unawaited history tests');
  }

  function setScope(scope) {
    active = scope;
    Object.assign(process.env, tempEnvironment(scope?.directory ?? root));
  }

  beforeEach(t => {
    const parent = active;
    if (unsafe || (parent && (!parent.childRunning || t.fullName !== `${parent.condition} > ${t.name}`))) {
      throw concurrentTests();
    }
    if (directoryIdentity(root) !== rootIdentity) throw new Error('Storage root changed');
    ensureDirectory(path.join(root, 'history'));
    const group = groupDirectory(root, file, t.fullName);
    ensureDirectory(group);
    const directory = mkdtempSync(path.join(group, 'run-'));
    const owner = {
      schema: 'ybh-history-test-owner/v2', root, rootIdentity, file, condition: t.fullName, invocationId,
      run: path.basename(directory), token: randomUUID(), directoryIdentity: directoryIdentity(directory),
    };
    writeFileSync(path.join(directory, ownerName), JSON.stringify(owner), { flag: 'wx' });
    const scope = {
      directory, condition: t.fullName, context: t, parent, confirmed: !parent,
      unobserved: 0, childRunning: undefined,
    };
    setScope(scope);
    runs.push({ scope, token: owner.token });

    // A matching name is only a candidate. The actual parent's Node hook
    // confirms the relationship before the child's result can be staged.
    t.beforeEach(child => {
      if (active?.context === child && active.parent === scope) active.confirmed = true;
    });

    const runChild = t.test.bind(t);
    t.test = (...args) => {
      scope.unobserved++;
      return new ObservedSubtest(async () => {
        scope.unobserved--;
        if (scope.childRunning) {
          const error = concurrentTests();
          await scope.childRunning;
          throw error;
        }
        if (unsafe || active !== scope) throw concurrentTests();
        const done = Promise.withResolvers();
        scope.childRunning = done.promise;
        try {
          return await runChild(...args);
        } finally {
          scope.childRunning = undefined;
          if (!t.signal.aborted) setScope(scope);
          done.resolve();
        }
      });
    };
    t.after(() => {
      if (scope.unobserved || scope.childRunning) throw concurrentTests();
    });
    // Node aborts this signal when the test and its hooks finish. Child scopes
    // are restored by the awaited child promise, including its teardown.
    t.signal.addEventListener('abort', () => {
      if (scope.childRunning) concurrentTests();
      if (!parent && active === scope) setScope(undefined);
    }, { once: true });
  });
  after(() => setScope(undefined));

  // Natural worker shutdown follows the file's hooks. The launcher still checks the
  // actual runner exit before treating any of these staged results as successful.
  process.once('beforeExit', () => {
    if (runs.some(({ scope }) => !scope.confirmed)) concurrentTests();
    if (unsafe) return;
    for (const { scope: { context: t, directory }, token } of runs) {
      try {
        if (directoryIdentity(invocation) !== invocationIdentity) throw new Error('Invocation changed');
        writeFileSync(path.join(invocation, `${token}.json`), JSON.stringify({
          schema: 'ybh-history-test-staged/v2', directory, token, invocationId, passed: t.passed === true,
          error: t.error?.message,
        }), { flag: 'wx' });
      } catch (error) {
        warn('stage a result', directory, error);
      }
    }
  });
}

const entry = process.argv[1];
const invocation = process.env[historyInvocationEnv];
const invocationId = process.env[historyInvocationIdEnv];
if (invocation && process.execArgv.includes(import.meta.url) &&
    process.env.NODE_TEST_CONTEXT === 'child-v8' &&
    /history.*\.test\.[cm]?[jt]s$/.test(path.basename(entry || ''))) {
  if (!invocationId || !uuidPattern.test(invocationId)) throw new Error('Missing history invocation ID');
  collectRuns(realpathSync.native(entry), invocation, invocationId);
}

export function finishHistoryInvocation(root, rootIdentity, invocation, invocationIdentity, invocationId, exitCode) {
  if (directoryIdentity(root) !== rootIdentity ||
      directoryIdentity(invocation) !== invocationIdentity) throw new Error('Storage directory changed');
  const groups = new Set();
  for (const name of readdirSync(invocation)) {
    if (!name.endsWith('.json') || !uuidPattern.test(name.slice(0, -5))) continue;
    const staged = path.join(invocation, name);
    try {
      const { data } = readMarker(staged);
      const { directory, token, passed, error } = data;
      if (data.schema !== 'ybh-history-test-staged/v2' || data.invocationId !== invocationId ||
          name !== `${token}.json` || typeof directory !== 'string' || !path.isAbsolute(directory) ||
          !path.relative(root, directory).match(/^history[/\\][a-f0-9]{64}[/\\]run-[a-zA-Z0-9]{6}$/) ||
          typeof passed !== 'boolean') throw new Error('Invalid staged result');
      directoryIdentity(directory);
      const { data: owner } = readMarker(path.join(directory, ownerName));
      checkOwner(root, rootIdentity, directory, owner);
      if (owner.token !== token || owner.invocationId !== invocationId || statusFiles(directory).length) {
        throw new Error('Run ownership or result marker conflicts');
      }

      const result = {
        schema: 'ybh-history-test-result/v2', token, invocationId, passed: passed && exitCode === 0,
        conditionPassed: passed, exitCode, error,
      };
      checkCompletion(result, owner);
      const pending = path.join(invocation, `publish-${token}.tmp`);
      writeFileSync(pending, JSON.stringify(result), { flag: 'wx' });
      // Linking a complete file publishes it atomically without overwriting a marker.
      linkSync(pending, path.join(directory, result.passed ? successName : failedName));
      unlinkSync(pending);
      if (result.passed) groups.add(path.dirname(directory));
      unlinkSync(staged);
    } catch (error) {
      warn('publish a result', staged, error);
    }
  }
  for (const group of groups) {
    try {
      pruneSuccesses(root, rootIdentity, group);
    } catch (error) {
      warn('prune completed results', group, error);
    }
  }
  if (readdirSync(invocation).length === 0) rmdirSync(invocation);
}

function verifiedSuccess(root, rootIdentity, directory) {
  directoryIdentity(directory);
  const markers = statusFiles(directory);
  if (markers.length !== 1 || markers[0] !== successName) return;
  const { data: owner } = readMarker(path.join(directory, ownerName));
  checkOwner(root, rootIdentity, directory, owner);
  const { data: result, time } = readMarker(path.join(directory, successName));
  checkCompletion(result, owner);
  if (result.passed) return { directory, owner, time };
}

function pruneSuccesses(root, rootIdentity, group) {
  if (directoryIdentity(root) !== rootIdentity) throw new Error('Storage root changed');
  directoryIdentity(group);
  const completed = [];
  for (const entry of readdirSync(group, { withFileTypes: true })) {
    if (!entry.isDirectory() || !runPattern.test(entry.name)) continue;
    const directory = path.join(group, entry.name);
    try {
      const result = verifiedSuccess(root, rootIdentity, directory);
      if (result) completed.push(result);
    } catch (error) {
      if (error.code !== 'ENOENT') warn('verify a completed run', directory, error);
    }
  }
  completed.sort((a, b) => a.time === b.time ? b.directory.localeCompare(a.directory) : a.time > b.time ? -1 : 1);
  for (const { directory, owner } of completed.slice(1)) {
    try {
      const checked = verifiedSuccess(root, rootIdentity, directory);
      if (checked?.owner.token === owner.token) removeCompletedRun(root, rootIdentity, directory, owner.token);
    } catch (error) {
      if (error.code !== 'ENOENT') warn('prune a completed run', directory, error);
    }
  }
}

function payloadTree(directory, run, entries = []) {
  directoryIdentity(directory);
  for (const name of readdirSync(directory)) {
    if (directory === run && (name === ownerName || name === successName)) continue;
    const location = path.join(directory, name);
    const stat = lstatSync(location, { bigint: true });
    if (realpathSync.native(location) !== location ||
        !(stat.isDirectory() || (stat.isFile() && stat.nlink === 1n))) {
      throw new Error(`Unexpected payload type or location: ${location}`);
    }
    if (stat.isDirectory()) payloadTree(location, run, entries);
    entries.push({ location, stat });
  }
  return entries;
}

function removeCompletedRun(root, rootIdentity, directory, token) {
  // Check the whole payload before any removal. Keep the markers until payload
  // removal finishes so a Windows sharing violation can be retried on the next run.
  for (const { location, stat } of payloadTree(directory, directory)) {
    const current = lstatSync(location, { bigint: true });
    if (current.dev !== stat.dev || current.ino !== stat.ino ||
        current.mode !== stat.mode || (stat.isFile() && current.nlink !== 1n) ||
        realpathSync.native(location) !== location) throw new Error('Payload changed during cleanup');
    if (stat.isDirectory()) rmdirSync(location);
    else unlinkSync(location);
  }
  if (verifiedSuccess(root, rootIdentity, directory)?.owner.token !== token) {
    throw new Error('Result changed during cleanup');
  }
  unlinkSync(path.join(directory, successName));
  unlinkSync(path.join(directory, ownerName));
  rmdirSync(directory);
}
