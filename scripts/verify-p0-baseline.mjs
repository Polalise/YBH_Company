import {finalizeRunProvenance} from './run-provenance.mjs';
// P0 baseline orchestration only; U001/U008 acceptance and browser QA remain separate.
// Preview: node scripts/verify-p0-baseline.mjs --plan
// Without dependencies: node scripts/verify-p0-baseline.mjs --run --baseline-only
// Selected synthetic integration checks: node scripts/verify-p0-baseline.mjs --run --combined
// Full baseline after a separate install: node scripts/verify-p0-baseline.mjs --run
import {spawn, execFileSync} from 'node:child_process';
import {mkdir, open, readFile, lstat, realpath} from 'node:fs/promises';
import {lstatSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {randomUUID, createHash} from 'node:crypto';

export function stagesFor(root, baselineOnly = false, combined = false) {
  if (baselineOnly && combined) throw Error('Select only one baseline mode.');
  const node = process.execPath;
  const stage = (name, args) => ({name, command: node, args});
  const stages = [
    stage('backlog', ['scripts/improvement-backlog.mjs', '--check']),
    stage('documents', ['scripts/docs-register.mjs', '--check']),
    stage('current-contracts', ['scripts/check-current-contracts.mjs']),
    stage('provenance-integrity', ['scripts/artifact-provenance.mjs', '--check', 'docs/provenance/floor-v4-legacy.json']),
    stage('provenance-mobile-integrity', ['scripts/artifact-provenance.mjs', '--check', 'docs/provenance/mobile-v1-legacy.json']),
    stage('provenance-runtime-integrity', ['scripts/artifact-provenance.mjs', '--check', 'docs/provenance/runtime-v1-legacy.json']),
    stage('provenance-full-integrity', ['scripts/artifact-provenance.mjs', '--check', 'docs/provenance/full-v3-legacy.json']),
    stage('provenance-root-integrity', ['scripts/artifact-provenance.mjs', '--check', 'docs/provenance/root-design-source-legacy.json']),
    stage('provenance-floor-reviews-integrity', ['scripts/artifact-provenance.mjs', '--check', 'docs/provenance/floor-v4-reviews-legacy.json']),
    stage('provenance-source-inventory', ['scripts/provenance-inventory.mjs', '--check']),
  ];
  // CI discovers these five MJS suites via tests/*.test.ts. Only run them
  // directly when TypeScript discovery is omitted.
  const standalone = ['scripts/contact-capture.test.mjs', 'scripts/icon-export-staging.test.mjs',
    'scripts/doc-search.test.mjs', 'tests/doc-dispositions.test.mjs', 'tests/stage-acceptance.test.mjs'];
  if (baselineOnly) standalone.push('scripts/verify-p0-baseline.test.mjs',
    'scripts/provenance-inventory.test.mjs', 'scripts/run-provenance.test.mjs',
    'scripts/artifact-provenance.test.mjs', 'scripts/capture-staging.test.mjs');
  // The focused run uses the caller's isolated fixture storage, without full
  // discovery or the Windows History runner's shared local test directory.
  const test = baselineOnly || combined ? ['--test'] : ['scripts/run-tests.mjs'];
  stages.push(
    combined
      ? stage('tooling', ['--test', '--test-concurrency=1', 'scripts/verify-p0-baseline.test.mjs', 'scripts/run-provenance.test.mjs'])
      : stage('standalone', [...test, '--test-concurrency=1', ...standalone]),
    stage('remote', [...test, 'scripts/remote-gateway.test.mjs']),
  );
  if (!baselineOnly) stages.push(
    combined
      ? stage('combined', ['--import', 'tsx', '--test', '--test-concurrency=1',
        'tests/p0-combined.test.ts', 'tests/hook-history.test.ts', 'tests/hook-input-adapters.test.ts',
        'tests/collector-hook-ack-recovery.test.ts', 'tests/collector-hook-http.test.ts',
        'tests/history.test.ts', 'tests/history-provenance.test.ts', 'tests/history-revision.test.ts',
        'tests/handoff-export-allowlist.test.ts', 'tests/observation-support.test.ts', 'tests/observation-boundary.test.ts'])
      : stage('unit', ['scripts/run-tests.mjs', '--test-concurrency=1']),
    stage('types', [path.join(root, 'node_modules/typescript/bin/tsc'), '--noEmit']),
    stage('build', [path.join(root, 'node_modules/vite/bin/vite.js'), 'build']),
  );
  return stages;
}

export async function executeStages(stages, execute, record = () => {}) {
  const results = [];
  for (const stage of stages) {
    const startedAt = new Date().toISOString();
    let result;
    try { result = await execute(stage); }
    catch { result = {exitCode: null, signal: null, launchFailed: true}; }
    const item = {...stage, startedAt, finishedAt: new Date().toISOString(), ...result};
    results.push(item);
    await record(item);
    if (item.exitCode !== 0 || item.signal || item.launchFailed) break;
  }
  return results;
}

export function requireLinkedBranch(context) {
  if (context.gitDir === context.commonDir) throw Error('Use a separate linked worktree.');
  if (!context.branch || ['main', 'master', 'HEAD'].includes(context.branch))
    throw Error('Use a named integration branch outside main.');
}


// Only the connection owns the lock. The empty coordination file is reused,
// never unlinked, and contains neither application data nor an owner record.
function coordinationFile(file) {
  const stat = lstatSync(file, {bigint: true, throwIfNoEntry: false});
  if ((stat && (!stat.isFile() || stat.nlink !== 1n || stat.size !== 0n)) ||
      ['-journal', '-wal', '-shm'].some(suffix => lstatSync(file + suffix, {throwIfNoEntry: false})))
    throw Error('Unexpected baseline lock ownership or coordination file.');
  return stat;
}

export async function withRunFiles(output, reportPath, action, io = {open}) {
  const legacy = path.join(output, 'baseline.lock');
  const file = path.join(output, 'baseline-coordination.sqlite');
  const busy = () => Object.assign(Error('Baseline lock already exists.'), {code: 'EEXIST'});
  if (lstatSync(legacy, {throwIfNoEntry: false})) throw busy();
  const before = coordinationFile(file);
  const lock = new DatabaseSync(file);
  let reportFile;
  try {
    // Keep rollback bookkeeping in memory so release never unlinks a journal.
    try { lock.exec('PRAGMA journal_mode=MEMORY; BEGIN EXCLUSIVE'); }
    catch (error) {
      if (error.errcode === 5) throw busy(); // SQLITE_BUSY
      throw error;
    }
    const held = coordinationFile(file);
    const verify = stat => {
      if (!held || !stat || stat.dev !== held.dev || stat.ino !== held.ino ||
          lstatSync(legacy, {throwIfNoEntry: false}))
        throw Error('Baseline lock ownership changed; leaving the file intact.');
    };
    verify(before ?? held);
    try {
      reportFile = await io.open(reportPath, 'wx');
      return await action(reportFile);
    } finally {
      try { if (reportFile) await reportFile.close(); }
      finally { verify(coordinationFile(file)); }
    }
  } finally {
    // Closing rolls back only this connection's transaction, even if a path
    // changed after verification or the very first report write failed.
    lock.close();
  }
}

export function baselineSummary(stages, results, sourceStable) {
  const notRun = stages.slice(results.length).map(stage => stage.name);
  const passed = sourceStable && results.length === stages.length &&
    results.every(result => result.exitCode === 0 && !result.signal && !result.launchFailed);
  return {baselineStatus: passed ? 'passed' : 'failed', sourceStable, notRun};
}

async function main(argv) {
  if (argv.some(arg => !['--plan', '--run', '--baseline-only', '--combined'].includes(arg)) ||
      (argv.includes('--plan') && argv.includes('--run')) ||
      (argv.includes('--baseline-only') && argv.includes('--combined')))
    throw Error('Usage: node scripts/verify-p0-baseline.mjs [--plan|--run] [--baseline-only|--combined]');
  const root = await realpath(fileURLToPath(new URL('..', import.meta.url)));
  const git = args => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
  if (await realpath(git(['rev-parse', '--show-toplevel'])) !== root)
    throw Error('The baseline runner must be at the Git worktree root.');
  const context = {
    head: git(['rev-parse', 'HEAD']),
    base: git(['merge-base', 'HEAD', 'origin/main']),
    branch: git(['branch', '--show-current']),
    gitDir: git(['rev-parse', '--path-format=absolute', '--git-dir']),
    commonDir: git(['rev-parse', '--path-format=absolute', '--git-common-dir']),
    status: git(['status', '--porcelain=v1']),
  };
  requireLinkedBranch(context);
  const baselineOnly = argv.includes('--baseline-only');
  const combined = argv.includes('--combined');
  const stages = stagesFor(root, baselineOnly, combined);
  const coverage = {
    purpose: combined ? 'P0 synthetic combined regression #166' : 'P0 regression tooling and selected invariants',
    U009: 'not-evaluated',
    dependencies: ['U001', 'U008'],
    browser: 'not-run',
    invariantFixtures: 'not-run',
    acceptanceGate: 'U008 and U009 acceptance require separate evidence',
    omitted: baselineOnly ? ['U009 selected invariant fixtures', 'TypeScript unit tests', 'typecheck', 'production build']
      : combined ? ['full TypeScript discovery', 'standalone suites outside selected tooling', 'History test storage reporter'] : [],
  };
  if (!argv.includes('--run')) {
    console.log(JSON.stringify({mode: 'plan', root, ...context, stages, coverage}, null, 2));
    return;
  }
  if (!baselineOnly) {
    for (const file of ['typescript/bin/tsc', 'vite/bin/vite.js'])
      await readFile(path.join(root, 'node_modules', file));
  }
  // Do not follow an existing output-directory symlink.
  for (const target of [path.join(root, 'output'), path.join(root, 'output/p0')]) {
    try { if ((await lstat(target)).isSymbolicLink()) throw Error('Output symlinks are not allowed.'); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  const output = path.join(root, 'output/p0');
  await mkdir(output, {recursive: true});
  const id = randomUUID();
  const reportPath = path.join(output, 'baseline-' + id + '.json');
  const sourceState = async () => ({
    head: git(['rev-parse', 'HEAD']), branch: git(['branch', '--show-current']),
    status: git(['status', '--porcelain=v1']),
    trackedDiffSha256: createHash('sha256').update(execFileSync('git', ['diff', '--binary', 'HEAD', '--'], {cwd: root, maxBuffer: 64 * 1024 * 1024})).digest('hex'),
    runnerSha256: createHash('sha256').update(await readFile(path.join(root, 'scripts/verify-p0-baseline.mjs'))).digest('hex'),
    runnerTestSha256: createHash('sha256').update(await readFile(path.join(root, 'scripts/verify-p0-baseline.test.mjs'))).digest('hex'),
  });
  const sourceBefore = await sourceState();
  const report = {
    schemaVersion: 2, runId: id, startedAt: new Date().toISOString(),
    root, ...context, invocation: [process.execPath, 'scripts/verify-p0-baseline.mjs', ...argv],
    provenanceSidecar: 'output/p0/baseline-' + id + '.provenance.json',
    node: process.version, platform: process.platform,
    arch: process.arch, coverage, sourceBefore, results: [], baselineStatus: 'running',
  };
  let orchestrationFailure;
  try { await withRunFiles(output, reportPath, async reportFile => {
    const save = async () => {
      await reportFile.truncate(0);
      await reportFile.write(JSON.stringify(report, null, 2), 0, 'utf8');
      await reportFile.sync();
    };
    try {
      await save();
      const execute = stage => new Promise((resolve, reject) => {
        const child = spawn(stage.command, stage.args, {
          cwd: root, stdio: 'inherit', shell: false,
        });
        child.once('error', reject);
        child.once('close', (exitCode, signal) => resolve({exitCode, signal}));
      });
      await executeStages(stages, execute, async result => {
        report.results.push(result);
        if (result.name === 'unit') {
          report.coverage.invariantFixtures = result.exitCode === 0 && !result.signal && !result.launchFailed
            ? 'included-in-passing-unit-suite' : 'unconfirmed';
        }
        if (result.name === 'combined') {
          report.coverage.invariantFixtures = result.exitCode === 0 && !result.signal && !result.launchFailed
            ? 'selected-combined-suite-passed' : 'unconfirmed';
        }
        await save();
      });
      report.sourceAfter = await sourceState();
      Object.assign(report, baselineSummary(stages, report.results,
        JSON.stringify(report.sourceBefore) === JSON.stringify(report.sourceAfter)));
      report.finishedAt = new Date().toISOString();
      await save();
      console.log(reportPath);
      if (report.baselineStatus !== 'passed') process.exitCode = 1;
    } catch (error) {
      report.baselineStatus = 'failed';
      report.failure = {kind: 'orchestration-error'};
      report.notRun = stages.slice(report.results.length).map(stage => stage.name);
      report.finishedAt = new Date().toISOString();
      await save();
      throw error;
    }
  }); } catch(error) { orchestrationFailure = error; }
  // A closed report is hashed only after its handle/lock cleanup. Never certify a successful run if cleanup failed.
  if (report.finishedAt && (!orchestrationFailure || report.baselineStatus === 'failed')) {
    try {
      const relative = path.relative(root, reportPath).split(path.sep).join('/');
      console.log(JSON.stringify({provenance: finalizeRunProvenance(root, relative)}));
    } catch {
      console.error('Run report is saved, but its provenance companion was not finalized.');
      if (!orchestrationFailure) throw Error('Provenance finalization failed; inspect the closed report.');
    }
  }
  if (orchestrationFailure) throw orchestrationFailure;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href)
  main(process.argv.slice(2)).catch(error => {
    console.error(error.code === 'EEXIST'
      ? 'Another run or stale baseline lock exists; inspect it before retrying.'
      : error.message);
    process.exitCode = 1;
  });
