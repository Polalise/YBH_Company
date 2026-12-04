import {createInterface} from 'node:readline';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {compareConfigSnapshots, configSnapshotPair, localCodexConfigReader} from '../server/codex-config-snapshot.ts';

async function waitForSecondSnapshot() {
  const input = process.stdin;
  const prompt = createInterface({input, output: process.stdout});
  let confirmed = false;
  try {
    return await new Promise<boolean>((resolve, reject) => {
      prompt.once('close', () => resolve(confirmed));
      prompt.once('error', reject);
      prompt.once('SIGINT', () => prompt.close());
      prompt.on('line', line => {
        if (line !== '') return;
        confirmed = true;
        prompt.close();
      });
      console.log('First disk configuration snapshot captured. Press Enter to read the second snapshot.');
    });
  } finally {
    prompt.close();
    input.pause();
  }
}

async function main() {
  const {values: {project, codex, socket}} = parseArgs({options: {
    project: {type: 'string'}, codex: {type: 'string'}, socket: {type: 'string'},
  }});
  if (!project || !codex || !socket || !process.stdin.isTTY || !process.stdout.isTTY) throw new Error('Invalid arguments');

  const registry = fileURLToPath(new URL('../config/projects.json', import.meta.url));
  const capture = configSnapshotPair(registry, project, localCodexConfigReader(codex, socket));
  const before = await capture();
  if (before.state === 'unavailable') {
    console.log(JSON.stringify({scope: 'codex-disk-config-at-capture-time', before}, null, 2));
    process.exitCode = 1;
    return;
  }

  if (!await waitForSecondSnapshot()) {
    process.exitCode = 1;
    return;
  }
  const after = await capture();
  console.log(JSON.stringify(compareConfigSnapshots(before, after), null, 2));
  if (after.state === 'unavailable') process.exitCode = 1;
}

try {
  await main();
} catch {
  console.error('Use an interactive local terminal with --project <registered-id> --codex <absolute-native-binary> --socket <absolute-local-socket>.');
  process.exitCode = 1;
}
