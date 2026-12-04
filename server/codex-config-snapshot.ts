import {execFile, spawn} from 'node:child_process';
import {lstat, mkdtemp, realpath, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {Duplex} from 'node:stream';
import {promisify} from 'node:util';
import WebSocket from 'ws';
import {assertNativeLocalSyntax, nativeLocalDirectory, readNativeLocalFile} from './native-local-file.ts';

const supportedVersion = '0.172.0';
const fields = {
  model_reasoning_effort: ['none', 'minimal', 'low', 'medium', 'high', 'xhigh'],
  model_reasoning_summary: ['auto', 'concise', 'detailed', 'none'],
  model_verbosity: ['low', 'medium', 'high'],
  web_search: ['disabled', 'cached', 'indexed', 'live'],
} as const satisfies Record<string, readonly string[]>;
const fieldNames = Object.keys(fields) as (keyof typeof fields)[];
const sourceTypes = [
  'packagedDefaults', 'mdm', 'system', 'enterpriseManaged', 'user', 'project',
  'legacyManagedConfigTomlFromFile', 'legacyManagedConfigTomlFromMdm',
] as const;
type Source = typeof sourceTypes[number] | 'unreported' | 'unrecognized' | 'sessionFlags';
type SnapshotField = {value: string | null; state: 'reported' | 'unset' | 'unavailable'; source: Source};
type Report = Record<(typeof fieldNames)[number], SnapshotField>;
type Failure = 'project-not-registered' | 'project-unavailable' | 'project-changed' | 'unsupported-platform' |
  'local-transport-unavailable' | 'unsupported-version-or-contract' | 'config-read-failed';
type Snapshot = {state: 'captured'; capturedAt: string; appServerVersion: typeof supportedVersion; fields: Report} |
  {state: 'unavailable'; reason: Failure};
type RequestConfig = (cwd: string) => Promise<Snapshot>;

const exec = promisify(execFile);
const windowsSystemDir = () => path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32');
const windowsEnv = () => ({SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP, TMP: process.env.TMP});
const object = (value: unknown): Record<string, unknown> | undefined =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
const failure = (reason: Failure): Snapshot => ({state: 'unavailable', reason});

function sourceFor(origins: Record<string, unknown>, key: string): Source {
  if (!Object.hasOwn(origins, key)) return 'unreported';
  const source = object(object(origins[key])?.name)?.type;
  if (source === 'sessionFlags') return source;
  return sourceTypes.find(type => type === source) ?? 'unrecognized';
}

function projectConfigResponse(result: unknown): Snapshot {
  const envelope = object(result);
  if (!envelope) return failure('unsupported-version-or-contract');
  const config = object(envelope.config);
  const origins = object(envelope.origins);
  // 0.172.0 omits this key on the wire; its generated TypeScript shape also permits null.
  if (!config || !origins || (Object.hasOwn(envelope, 'layers') && envelope.layers !== null)) {
    return failure('unsupported-version-or-contract');
  }
  const report = {} as Report;
  for (const key of fieldNames) {
    const source = sourceFor(origins, key);
    const value = Object.hasOwn(config, key) ? config[key] : undefined;
    const choices: readonly string[] = fields[key];
    const allowed = typeof value === 'string' && choices.includes(value);
    if (source === 'sessionFlags' || source === 'unrecognized' || (!allowed && value !== null)) {
      report[key] = {value: null, state: 'unavailable', source};
    } else {
      report[key] = allowed ? {value, state: 'reported', source} : {value: null, state: 'unset', source};
    }
  }
  return {state: 'captured', capturedAt: new Date().toISOString(), appServerVersion: supportedVersion, fields: report};
}

export function compareConfigSnapshots(before: Snapshot, after: Snapshot) {
  const scope = 'codex-disk-config-at-capture-time' as const;
  if (before.state !== 'captured' || after.state !== 'captured') return {scope, state: 'unavailable', before, after};
  return {scope, state: 'compared', before, after, fields: fieldNames.map(field => {
    const a = before.fields[field];
    const b = after.fields[field];
    return {
      field,
      value: a.state === 'unavailable' || b.state === 'unavailable' ? 'unavailable' : a.value === b.value ? 'same' : 'changed',
      sourceType: !sourceTypes.some(type => type === a.source) || !sourceTypes.some(type => type === b.source)
        ? 'unavailable' : a.source === b.source ? 'same' : 'changed',
    };
  })};
}

async function requireLocalVolume(file: string) {
  assertNativeLocalSyntax(file);
  const drive = path.parse(file).root.slice(0, 2);
  if (!path.isAbsolute(file) || !/^[a-z]:$/i.test(drive)) throw new Error('Local absolute path required');
  const powershell = path.join(windowsSystemDir(), 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const {stdout} = await exec(powershell, [
    '-NoProfile', '-NonInteractive', '-Command', `[int]([IO.DriveInfo]::new('${drive}').DriveType)`,
  ], {env: windowsEnv(), windowsHide: true, timeout: 4000, maxBuffer: 4096});
  if (stdout.trim() !== '3') throw new Error('Fixed local drive required');
}

async function localDirectory(directory: string) {
  await requireLocalVolume(directory);
  const checked = await nativeLocalDirectory(directory);
  if (path.relative(checked, await realpath(checked))) throw new Error('Physical path required');
  return checked;
}

async function registeredDirectory(registry: string, projectId: string) {
  const parent = await localDirectory(path.dirname(registry));
  const contents: unknown = JSON.parse((await readNativeLocalFile(path.join(parent, path.basename(registry)), 1024 * 1024)).toString('utf8'));
  const projects = object(contents)?.projects;
  if (!Array.isArray(projects)) throw new Error('Invalid registry');
  const matches = projects.map(object).filter(item => item?.id === projectId);
  if (matches.length !== 1 || matches[0]?.enabled !== true || typeof matches[0].root !== 'string') return;
  const cwd = await localDirectory(matches[0].root);
  const stat = await lstat(cwd, {bigint: true});
  return {cwd, device: stat.dev, inode: stat.ino};
}

export function configSnapshotPair(registry: string, projectId: string, request: RequestConfig) {
  let first: Awaited<ReturnType<typeof registeredDirectory>>;
  return async (): Promise<Snapshot> => {
    if (process.platform !== 'win32') return failure('unsupported-platform');
    if (!/^[a-z0-9_-]+$/.test(projectId)) return failure('project-not-registered');
    try {
      const directory = await registeredDirectory(registry, projectId);
      if (!directory) return failure('project-not-registered');
      if (first && (path.relative(first.cwd, directory.cwd) || first.device !== directory.device ||
        first.inode !== directory.inode)) return failure('project-changed');
      first = directory;
      return await request(directory.cwd).catch(() => failure('config-read-failed'));
    } catch {
      return failure('project-unavailable');
    }
  };
}

const maxResponseBytes = 2 * 1024 * 1024;
type Message = Record<string, unknown>;

export function readConfigFromAppServer(connection: WebSocket, cwd: string): Promise<Snapshot> {
  return new Promise(resolve => {
    let received = 0;
    let expected = 1;
    let settled = false;
    const finish = (result: Snapshot) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      connection.terminate();
      resolve(result);
    };
    const transportFailed = () => finish(failure(expected === 1 ? 'local-transport-unavailable' : 'config-read-failed'));
    const timer = setTimeout(transportFailed, 5000);
    const send = (message: Message) => connection.send(JSON.stringify(message), error => { if (error) transportFailed(); });

    connection.on('error', transportFailed);
    connection.on('close', transportFailed);
    connection.on('message', (bytes, binary) => {
      if (settled) return;
      if (binary || !Buffer.isBuffer(bytes) || (received += bytes.length) > maxResponseBytes) return transportFailed();
      let message: Message | undefined;
      try { message = object(JSON.parse(bytes.toString('utf8'))); }
      catch { return transportFailed(); }
      if (message?.id !== expected || Object.hasOwn(message, 'method')) return;
      const error = object(message.error);
      if (Object.hasOwn(message, 'error')) {
        return finish(failure(error?.code === -32601 ? 'unsupported-version-or-contract' : 'config-read-failed'));
      }
      if (expected === 2) return finish(projectConfigResponse(message.result));

      const identity = object(message.result);
      const reportedVersion = typeof identity?.userAgent === 'string' && /^[^/\r\n]{1,128}\/([^ ]+) \(/.exec(identity.userAgent)?.[1];
      const localPlatform = process.platform === 'win32' ? 'windows' : process.platform;
      if (reportedVersion !== supportedVersion || identity?.platformOs !== localPlatform) {
        return finish(failure('unsupported-version-or-contract'));
      }
      expected = 2;
      send({method: 'initialized'});
      send({id: 2, method: 'config/read', params: {cwd, includeLayers: false}});
    });
    // This pinned upstream client identity leaves the server-wide originator and OAuth mode intact.
    connection.once('open', () => send({id: 1, method: 'initialize', params: {
      clientInfo: {name: 'codex_app_server_daemon', title: 'YBH disk config snapshot', version: '1.0.0'},
      capabilities: null,
    }}));
  });
}

async function isLocalSocket(endpoint: string) {
  // Windows AF_UNIX endpoints use a distinct reparse tag and Node lstat cannot open them.
  const {stdout} = await exec(path.join(windowsSystemDir(), 'fsutil.exe'), ['reparsepoint', 'query', endpoint], {
    env: windowsEnv(), windowsHide: true, timeout: 3000, maxBuffer: 4096,
  });
  return /^[^\r\n]*:\s*0x80000023\s*$/im.test(stdout);
}

async function readUsingLocalProxy(executable: string, endpoint: string, cwd: string, scratch: string): Promise<Snapshot> {
  // Codex initializes its CLI environment before handling --version or proxy.
  // Keep that bootstrap away from the user's Codex home and the selected project.
  const env = {...windowsEnv(), CODEX_HOME: scratch, TEMP: scratch, TMP: scratch};
  const version = await exec(executable, ['--version'], {cwd: scratch, env, windowsHide: true, timeout: 3000, maxBuffer: 4096});
  if (version.stdout.trim() !== `codex-cli ${supportedVersion}`) return failure('unsupported-version-or-contract');
  const child = spawn(executable, ['app-server', 'proxy', '--sock', endpoint], {
    cwd: scratch, env, windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'],
  });
  const closed = new Promise<void>(resolve => child.once('close', () => resolve()));
  const stream = Duplex.from({readable: child.stdout, writable: child.stdin});
  child.on('error', () => stream.destroy());
  try {
    // The URL is only the WebSocket Host header. The pinned proxy supplies the entire transport.
    const connection = new WebSocket('ws://localhost/', {
      createConnection: () => stream, perMessageDeflate: false, maxPayload: maxResponseBytes,
    });
    return await readConfigFromAppServer(connection, cwd);
  } finally {
    stream.destroy();
    // Closing the pipes lets the proxy drain and exit. Bound a stuck proxy separately.
    const fallback = setTimeout(() => child.kill(), 1000);
    try { await closed; }
    finally { clearTimeout(fallback); }
  }
}

export function localCodexConfigReader(binary: string, socket: string): RequestConfig {
  return async cwd => {
    if (process.platform !== 'win32') return failure('unsupported-platform');
    try {
      const binaryDir = await localDirectory(path.dirname(binary));
      const socketDir = await localDirectory(path.dirname(socket));
      assertNativeLocalSyntax(binary);
      assertNativeLocalSyntax(socket);
      const executable = path.join(binaryDir, path.basename(binary));
      const endpoint = path.join(socketDir, path.basename(socket));
      const executableStat = await lstat(executable);
      if (!executableStat.isFile() || executableStat.isSymbolicLink() || !/\.exe$/i.test(executable) ||
        !await isLocalSocket(endpoint)) {
        return failure('local-transport-unavailable');
      }
      const scratch = await mkdtemp(path.join(await localDirectory(tmpdir()), 'office-config-proxy-'));
      try {
        return await readUsingLocalProxy(executable, endpoint, cwd, scratch);
      } finally {
        await rm(scratch, {recursive: true, force: true});
      }
    } catch {
      return failure('local-transport-unavailable');
    }
  };
}
