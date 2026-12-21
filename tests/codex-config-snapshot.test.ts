import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {copyFile, mkdir, mkdtemp, readdir, realpath, rm, symlink, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import os from 'node:os';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {test, type TestContext} from 'node:test';
import {pathToFileURL} from 'node:url';
import {stripVTControlCharacters} from 'node:util';
import WebSocket, {WebSocketServer} from 'ws';
import {compareConfigSnapshots, configSnapshotPair, localCodexConfigReader, readConfigFromAppServer} from '../server/codex-config-snapshot.ts';
import {observeMissing} from './codex-config-observation.ts';

const platform = process.platform === 'win32' ? 'windows' : process.platform;
const secret = 'synthetic-private-canary';
const origin = (type: string) => ({name: {type, file: `path-${secret}`, id: secret}, version: secret});
const cwdParam = path.resolve('synthetic-project');

async function mockRead(configResult: unknown, {version = '0.172.0', osName = platform, code}: {version?: string; osName?: string; code?: number} = {}) {
  const fixture = new WebSocketServer({host: '127.0.0.1', port: 0});
  fixture.on('connection', connection => {
    let stage = 0;
    connection.on('message', bytes => {
      const request = JSON.parse(bytes.toString());
      if (stage++ === 0) {
        assert.equal(request.method, 'initialize');
        connection.send(JSON.stringify({id: request.id, result: {
          userAgent: `codex_cli_rs/${version} (Synthetic OS)`, platformOs: osName, codexHome: secret,
        }}));
      } else if (stage === 2) {
        assert.equal(version, '0.172.0');
        assert.equal(osName, platform);
        assert.deepEqual(request, {method: 'initialized'});
      } else {
        assert.equal(stage, 3);
        assert.deepEqual(request, {id: 2, method: 'config/read', params: {cwd: cwdParam, includeLayers: false}});
        connection.send(JSON.stringify({method: 'turn/context', params: {model_verbosity: 'high', model: secret}}));
        connection.send(JSON.stringify(code === undefined ? {id: 2, result: configResult} : {id: 2, error: {code, message: secret}}));
      }
    });
  });
  try {
    await once(fixture, 'listening');
    const address = fixture.address();
    assert.ok(address && typeof address === 'object');
    return await readConfigFromAppServer(new WebSocket(`ws://127.0.0.1:${address.port}`), cwdParam);
  } finally {
    await new Promise<void>(resolve => fixture.close(() => resolve()));
  }
}

test('compares only enumerated disk values and origin kinds across two successful captures', async () => {
  const before = await mockRead({config: {
    model_verbosity: 'low', model_reasoning_effort: null, model_reasoning_summary: 'concise',
    web_search: 'cached', model: secret, mcp_servers: {canary: {env: {TOKEN: secret}}},
  }, origins: {model_verbosity: origin('user'), model_reasoning_summary: origin('future-layer')}, layers: null});
  const after = await mockRead({config: {
    model_verbosity: 'low', model_reasoning_effort: 'high', model_reasoning_summary: 'concise',
    web_search: secret, model: secret,
  }, origins: {model_verbosity: origin('project'), model_reasoning_effort: origin('project'), model_reasoning_summary: origin('sessionFlags')}, layers: null});
  const comparison = compareConfigSnapshots(before, after);
  assert.equal(comparison.state, 'compared');
  assert.deepEqual(comparison.fields, [
    {field: 'model_reasoning_effort', value: 'changed', sourceType: 'unavailable'},
    {field: 'model_reasoning_summary', value: 'unavailable', sourceType: 'unavailable'},
    {field: 'model_verbosity', value: 'same', sourceType: 'changed'},
    {field: 'web_search', value: 'unavailable', sourceType: 'unavailable'},
  ]);
  assert.equal(before.state === 'captured' && before.fields.model_verbosity.value, 'low');
  assert.equal(after.state === 'captured' && after.fields.model_reasoning_summary.value, null);
  assert.doesNotMatch(JSON.stringify(comparison), /synthetic-private-canary|future-layer|mcp_servers|turn\/context/);
});

test('handles missing fields, unexpected layers, older releases, platform mismatches and RPC failures', async () => {
  const unavailable = {state: 'unavailable', reason: 'unsupported-version-or-contract'};
  const missing = await mockRead({config: {}, origins: {}, layers: null});
  assert.equal(missing.state === 'captured' && missing.fields.model_verbosity.state, 'unavailable');
  for (const [value, options] of [
    [{config: {}, origins: {}, layers: [{config: secret}]}, {}],
    [{config: {}, layers: null}, {}],
    [null, {version: '0.171.0'}],
    [null, {version: '0.172.0-alpha.1'}],
    [null, {osName: 'remote-platform'}],
    [null, {code: -32601}],
  ] as const) assert.deepEqual(await mockRead(value, options), unavailable);
  const failed = await mockRead(null, {code: -32603});
  assert.deepEqual(failed, {state: 'unavailable', reason: 'config-read-failed'});
  assert.equal(compareConfigSnapshots(missing, failed).state, 'unavailable');
});

async function tempBase(t: TestContext) {
  const base = await mkdtemp(path.join(await realpath(os.tmpdir()), 'yc-'));
  t.after(() => rm(base, {recursive: true, force: true}));
  return base;
}

test('selects an enabled registered cwd only, refuses UNC and junctions, and refuses to compare project relocation', {skip: process.platform !== 'win32'}, async t => {
  const base = await tempBase(t);
  const first = path.join(base, 'first');
  const next = path.join(base, 'next');
  await Promise.all([mkdir(first), mkdir(next)]);
  const junction = path.join(base, 'junction');
  await symlink(first, junction, 'junction');
  const registry = path.join(base, 'registry.json');
  const register = (root: string) => writeFile(registry, JSON.stringify({projects: [
    {id: 'selected', enabled: true, root}, {id: 'disabled', enabled: false, root: first},
    {id: 'unc', enabled: true, root: '//discard.invalid/canary'},
    {id: 'junction', enabled: true, root: junction},
  ]}));
  await register(first);
  const calls: string[] = [];
  const read = async (cwd: string) => {
    calls.push(cwd);
    return {state: 'unavailable', reason: 'config-read-failed'} as const;
  };
  await observeMissing(t, async configSnapshotPair => {
    assert.deepEqual(await configSnapshotPair(registry, 'missing', read)(), {state: 'unavailable', reason: 'project-not-registered'});
  });
  assert.deepEqual(await configSnapshotPair(registry, 'disabled', read)(), {state: 'unavailable', reason: 'project-not-registered'});
  assert.deepEqual(await configSnapshotPair(registry, 'unc', read)(), {state: 'unavailable', reason: 'project-unavailable'});
  assert.deepEqual(await configSnapshotPair(registry, 'junction', read)(), {state: 'unavailable', reason: 'project-unavailable'});
  const capture = configSnapshotPair(registry, 'selected', read);
  assert.deepEqual(await capture(), {state: 'unavailable', reason: 'config-read-failed'});
  await register(next);
  assert.deepEqual(await capture(), {state: 'unavailable', reason: 'project-changed'});
  assert.deepEqual(calls, [first]);
});

const binary = process.env.U046_TEST_CODEX_BINARY;
const conptyModule = process.env.U046_TEST_NODE_PTY;

type ConPty = {
  write(input: string): void;
  kill(): void;
  onData(listener: (output: string) => void): void;
  onExit(listener: (result: {exitCode: number}) => void): void;
  _agent: {inSocket: {destroy(): void}; _conoutSocketWorker: {dispose(): void}};
};

async function runInteractiveConfig(base: string, socket: string, key: string, update?: () => Promise<void>) {
  const pty = createRequire(import.meta.url)(conptyModule!) as {
    spawn(command: string, args: string[], options: {cwd: string; env: NodeJS.ProcessEnv; cols: number; rows: number; useConpty: boolean}): ConPty;
  };
  const cli = path.join(base, 'scripts', 'compare-codex-config.ts');
  const terminal = pty.spawn(process.execPath, [
    '--import', import.meta.resolve('tsx'), '--import', pathToFileURL(path.join(base, 'watch-proxy-cleanup.mjs')).href,
    cli, '--project', 'selected', '--codex', binary!, '--socket', socket,
  ], {cwd: base, env: {SystemRoot: process.env.SystemRoot, TEMP: base, TMP: base}, cols: 160, rows: 100, useConpty: true});
  let output = '';
  let exited = false;
  let prompted!: () => void;
  const ready = new Promise<void>(resolve => { prompted = resolve; });
  terminal.onData(chunk => {
    output += chunk;
    if (stripVTControlCharacters(output).includes('Press Enter to read the second snapshot.')) prompted();
  });
  const closed = new Promise<number>(resolve => terminal.onExit(({exitCode}) => { exited = true; resolve(exitCode); }));
  try {
    await Promise.race([ready, closed.then(() => assert.fail('CLI exited before the prompt')),
      delay(12000, undefined, {ref: false}).then(() => assert.fail('CLI did not print the first snapshot prompt'))]);
    await update?.();
    terminal.write(key);
    const exitCode = await Promise.race([closed,
      delay(10000, undefined, {ref: false}).then(() => assert.fail('CLI did not exit naturally after terminal input'))]);
    assert.deepEqual((await readdir(base)).filter(name => name.startsWith('office-config-proxy-')), []);
    const plain = stripVTControlCharacters(output);
    assert.equal(plain.includes(base), false);
    assert.equal(plain.includes(secret), false);
    assert.equal(plain.includes('proxy needed forced shutdown'), false);
    const jsonStart = plain.indexOf('{');
    const jsonEnd = plain.lastIndexOf('}');
    return {exitCode, comparison: jsonStart < 0 ? undefined : JSON.parse(plain.slice(jsonStart, jsonEnd + 1))};
  } finally {
    if (!exited) {
      terminal.kill();
    } else {
      // Orca's node-pty keeps its input socket and relay worker after the CLI exits.
      terminal._agent.inSocket.destroy();
      terminal._agent._conoutSocketWorker.dispose();
    }
  }
}

test('installed app-server resolves the registered cwd and rereads project disk config through the local proxy',
  {skip: (process.platform !== 'win32' || !binary) && 'Requires Windows and U046_TEST_CODEX_BINARY set to Codex 0.172.0'}, async t => {
    const base = await tempBase(t);
    const home = path.join(base, 'home');
    const startup = path.join(base, 'startup');
    const project = path.join(base, 'project');
    const dotCodex = path.join(project, '.codex');
    const socket = path.join(base, 'ipc', 's');
    await Promise.all([mkdir(home), mkdir(startup), mkdir(dotCodex, {recursive: true})]);
    await mkdir(path.join(base, 'config'));
    const registry = path.join(base, 'config', 'projects.json');
    await writeFile(registry, JSON.stringify({projects: [{id: 'selected', enabled: true, root: project}]}));
    const projectConfig = path.join(dotCodex, 'config.toml');
    await writeFile(path.join(home, 'config.toml'), [
      'model_verbosity = "low"', 'cli_auth_credentials_store = "file"',
      'chatgpt_base_url = "http://127.0.0.1:1"', '[analytics]', 'enabled = false',
      '[features]', 'apps = false', 'plugins = false', '[projects.' + JSON.stringify(project) + ']', 'trust_level = "trusted"',
      '[mcp_servers.canary]', 'command = "never-execute-this-synthetic-command"',
      '[mcp_servers.canary.env]', `TOKEN = "${secret}"`,
    ].join('\n') + '\n');
    await writeFile(projectConfig, '# First capture uses the user-layer enum.\n');
    const child = spawn(binary!, ['app-server', '--listen', `unix://${socket}`], {
      cwd: startup, env: {CODEX_HOME: home, CODEX_INTERNAL_APP_SERVER_REMOTE_CONTROL_DISABLED: '1', SystemRoot: process.env.SystemRoot,
        TEMP: base, TMP: base, HTTP_PROXY: 'http://127.0.0.1:1', HTTPS_PROXY: 'http://127.0.0.1:1', ALL_PROXY: 'http://127.0.0.1:1'},
      stdio: 'ignore', windowsHide: true,
    });
    let ended = false;
    const closed = new Promise<void>(resolve => { child.once('close', () => { ended = true; resolve(); }); });
    child.once('error', () => { ended = true; });
    try {
      const socketExists = async () => (await readdir(path.dirname(socket)).catch((): string[] => [])).includes(path.basename(socket));
      for (let attempts = 0; attempts < 100 && !ended && !await socketExists(); attempts++) {
        await delay(50);
      }
      assert.equal(ended, false, 'synthetic server exited before socket readiness');
      assert.ok(await socketExists(), 'synthetic socket was not created');
      const capture = configSnapshotPair(registry, 'selected', localCodexConfigReader(binary!, socket));
      const before = await capture();
      await writeFile(projectConfig, 'model_verbosity = "high"\n');
      const after = await capture();
      assert.equal(before.state, 'captured', before.state === 'unavailable' ? before.reason : undefined);
      assert.equal(after.state, 'captured', after.state === 'unavailable' ? after.reason : undefined);
      assert.deepEqual(before.fields.model_verbosity, {value: 'low', state: 'reported', source: 'user'});
      assert.deepEqual(after.fields.model_verbosity, {value: 'high', state: 'reported', source: 'project'});
      assert.doesNotMatch(JSON.stringify(compareConfigSnapshots(before, after)), /synthetic-private-canary|never-execute-this/);

      if (conptyModule) {
        await Promise.all([mkdir(path.join(base, 'scripts')), mkdir(path.join(base, 'server'))]);
        await writeFile(path.join(base, 'package.json'), '{"type":"module"}\n');
        await writeFile(path.join(base, 'watch-proxy-cleanup.mjs'), `
          import {ChildProcess} from 'node:child_process';
          const kill = ChildProcess.prototype.kill;
          ChildProcess.prototype.kill = function (...args) {
            if (this.spawnargs.includes('proxy')) process.stderr.write('proxy needed forced shutdown\\n');
            return kill.apply(this, args);
          };
        `);
        await copyFile(new URL('../scripts/compare-codex-config.ts', import.meta.url), path.join(base, 'scripts', 'compare-codex-config.ts'));
        await writeFile(path.join(base, 'server', 'codex-config-snapshot.ts'),
          `export * from ${JSON.stringify(import.meta.resolve('../server/codex-config-snapshot.ts'))};\n`);
      }
      for (const [name, key, code] of [['Enter', '\r', 0], ['Ctrl+C', '\x03', 1], ['Ctrl+D (EOF)', '\x04', 1], ['RPC error', '\r', 1]] as const) {
        await t.test(`ConPTY ${name} produces the expected output and exits without a kill`, {skip: !conptyModule}, async () => {
          await writeFile(projectConfig, '# First capture uses the user-layer enum.\n');
          const update = name === 'Enter' ? () => writeFile(projectConfig, 'model_verbosity = "high"\n')
            : name === 'RPC error' ? () => writeFile(projectConfig, `model_verbosity = "${secret}\n`) : undefined;
          const result = await runInteractiveConfig(base, socket, key, update);
          assert.equal(result.exitCode, code);
          if (name === 'Enter') {
            assert.equal(result.comparison.state, 'compared');
            assert.equal(result.comparison.before.fields.model_verbosity.value, 'low');
            assert.equal(result.comparison.after.fields.model_verbosity.value, 'high');
          } else if (name === 'RPC error') {
            assert.equal(result.comparison.state, 'unavailable');
            assert.deepEqual(result.comparison.after, {state: 'unavailable', reason: 'config-read-failed'});
          } else assert.equal(result.comparison, undefined);
        });
      }
    } finally {
      child.kill();
      await closed;
    }
  });
