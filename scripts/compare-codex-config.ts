import {createInterface} from 'node:readline';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {compareConfigSnapshots, configSnapshotPair, localCodexConfigReader} from '../server/codex-config-snapshot.ts';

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

  const prompt = createInterface({input: process.stdin, output: process.stdout});
  prompt.once('SIGINT', () => prompt.close());
  console.log('First disk configuration snapshot captured. Press Enter to read the second snapshot.');
  for await (const line of prompt) {
    if (line === '') {
      const after = await capture();
      console.log(JSON.stringify(compareConfigSnapshots(before, after), null, 2));
      if (after.state === 'unavailable') process.exitCode = 1;
      return;
    }
  }
  process.exitCode = 1;
}

try {
  await main();
} catch {
  console.error('Use an interactive local terminal with --project <registered-id> --codex <absolute-native-binary> --socket <absolute-local-socket>.');
  process.exitCode = 1;
}
