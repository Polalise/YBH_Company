import { after, beforeEach } from 'node:test';
import { createHash, randomUUID } from 'node:crypto';
import {
  linkSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  realpathSync, rmdirSync, unlinkSync, writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { directoryIdentity, ensureDirectory, tempEnvironment } from './test-temp.mjs';
import {
  completionName, completionSchema, historyInvocationEnv, historyInvocationIdEnv, isHistoryFile,
} from './history-test-report.mjs';

const ownerName = 'owner.json';
const successName = 'success.json';
const failedName = 'failed.json';
const runPattern = /^run-[a-zA-Z0-9]{6}$/;
const uuidPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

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
  if (owner?.schema !== 'ybh-history-test-owner/v4' || owner.root !== root ||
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
  if (data?.schema !== 'ybh-history-test-result/v4' || data.token !== owner.token ||
      data.invocationId !== owner.invocationId ||
      typeof data.passed !== 'boolean' || typeof data.conditionPassed !== 'boolean' ||
      typeof data.completed !== 'boolean' || !Number.isInteger(data.exitCode) ||
      data.passed !== (data.conditionPassed && data.completed && data.exitCode === 0) ||
      (data.error !== undefined && typeof data.error !== 'string')) {
    throw new Error('Unverified run completion');
  }
}

function statusFiles(directory) {
  return readdirSync(directory).filter(name => /^(?:success|failed)(?:\.|$)/i.test(name));
}

function collectRuns(file, invocation, invocationId) {
  const root = path.dirname(invocation);
  const rootIdentity = directoryIdentity(root);
  const invocationIdentity = directoryIdentity(invocation);
  const runs = [];
  const unconfirmed = new Set();
  const partial = process.execArgv.some(arg =>
    /^--(?:test-(?:name-pattern|skip-pattern|only|rerun-failures)|experimental-test-tag-filter)(?:=|$)/.test(arg));
  let active;
  let untracked;
  let overlapping = false;

  beforeEach(t => {
    if (directoryIdentity(root) !== rootIdentity) throw new Error('Storage root changed');
    // Descendants share their owning test's directory and never change TEMP.
    if (active && t.fullName !== t.name) {
      unconfirmed.add(t);
      return;
    }
    if (active) {
      overlapping = true;
      throw new Error('History storage requires serial top-level tests');
    }
    // Suite-only cases and filtered runs have no independently prunable record.
    if (partial || t.fullName !== t.name) {
      untracked ??= mkdtempSync(path.join(root, 'history-untracked-'));
      directoryIdentity(untracked);
      Object.assign(process.env, tempEnvironment(untracked));
      return;
    }
    ensureDirectory(path.join(root, 'history'));
    const group = groupDirectory(root, file, t.fullName);
    ensureDirectory(group);
    const directory = mkdtempSync(path.join(group, 'run-'));
    const owner = {
      schema: 'ybh-history-test-owner/v4', root, rootIdentity, file, condition: t.fullName, invocationId,
      run: path.basename(directory), token: randomUUID(), directoryIdentity: directoryIdentity(directory),
    };
    writeFileSync(path.join(directory, ownerName), JSON.stringify(owner), { flag: 'wx' });
    active = t;
    Object.assign(process.env, tempEnvironment(directory));
    runs.push({ t, directory, token: owner.token });
    // The owning test's inherited hook confirms membership by context identity.
    t.beforeEach(child => unconfirmed.delete(child));
    t.signal.addEventListener('abort', () => {
      active = undefined;
      Object.assign(process.env, tempEnvironment(root));
    }, { once: true });
  });
  after(() => Object.assign(process.env, tempEnvironment(root)));

  // Natural worker shutdown follows the file's hooks. The launcher still checks the
  // actual runner exit before treating any of these staged results as successful.
  process.once('beforeExit', () => {
    if (overlapping || unconfirmed.size) {
      console.error('History storage could not verify top-level test ownership:', file);
      return;
    }
    for (const { t, directory, token } of runs) {
      try {
        if (directoryIdentity(invocation) !== invocationIdentity) throw new Error('Invocation changed');
        writeFileSync(path.join(invocation, `${token}.json`), JSON.stringify({
          schema: 'ybh-history-test-staged/v4', directory, token, invocationId, passed: t.passed === true,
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
    isHistoryFile(entry)) {
  if (!invocationId || !uuidPattern.test(invocationId)) throw new Error('Missing history invocation ID');
  collectRuns(realpathSync.native(entry), invocation, invocationId);
}

function readCompletion(location, invocationId) {
  try {
    const { data } = readMarker(location);
    if (data?.schema !== completionSchema || data.invocationId !== invocationId ||
        !Array.isArray(data.complete) || data.complete.some(pair =>
          !Array.isArray(pair) || pair.length !== 2 || !pair.every(value => typeof value === 'string' && value))) {
      throw new Error('Invalid completion receipt');
    }
    return new Set(data.complete.map(pair => JSON.stringify(pair)));
  } catch (error) {
    warn('read completion evidence', location, error);
  }
}

export function finishHistoryInvocation(root, rootIdentity, invocation, invocationIdentity, invocationId, exitCode, collectEvidence) {
  if (directoryIdentity(root) !== rootIdentity ||
      directoryIdentity(invocation) !== invocationIdentity) throw new Error('Storage directory changed');
  const evidencePath = path.join(invocation, completionName);
  const evidence = collectEvidence ? readCompletion(evidencePath, invocationId) : undefined;
  const groups = new Set();
  for (const name of readdirSync(invocation)) {
    if (!name.endsWith('.json') || !uuidPattern.test(name.slice(0, -5))) continue;
    const staged = path.join(invocation, name);
    try {
      const { data } = readMarker(staged);
      const { directory, token, passed, error } = data;
      if (data.schema !== 'ybh-history-test-staged/v4' || data.invocationId !== invocationId ||
          name !== `${token}.json` || typeof directory !== 'string' || !path.isAbsolute(directory) ||
          !path.relative(root, directory).match(/^history[/\\][a-f0-9]{64}[/\\]run-[a-zA-Z0-9]{6}$/) ||
          typeof passed !== 'boolean') throw new Error('Invalid staged result');
      directoryIdentity(directory);
      const { data: owner } = readMarker(path.join(directory, ownerName));
      checkOwner(root, rootIdentity, directory, owner);
      if (owner.token !== token || owner.invocationId !== invocationId || statusFiles(directory).length) {
        throw new Error('Run ownership or result marker conflicts');
      }

      const completed = evidence?.has(JSON.stringify([owner.file, owner.condition])) === true;
      if (passed && exitCode === 0 && !completed) continue;
      const result = {
        schema: 'ybh-history-test-result/v4', token, invocationId, passed: passed && completed && exitCode === 0,
        conditionPassed: passed, completed, exitCode, error,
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
  const remaining = readdirSync(invocation);
  if (evidence && remaining.length === 1 && remaining[0] === completionName) {
    unlinkSync(evidencePath);
    rmdirSync(invocation);
  } else if (!remaining.length) {
    rmdirSync(invocation);
  }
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
