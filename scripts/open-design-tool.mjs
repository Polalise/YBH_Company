import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
const id = process.argv[2];
if (!['krita', 'blender', 'tiled'].includes(id)) throw new Error('Usage: yarn design:open krita|blender|tiled');
const root = process.env.YBH_DESIGN_TOOLS || path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'YBH-DesignTools');
const receipt = JSON.parse((await fs.readFile(path.join(root, id + '.json'), 'utf8')).replace(/^\uFEFF/, ''));
await fs.access(receipt.executable);
// This command is explicitly invoked to open an interactive editor.
const child = spawn(receipt.executable, [], { cwd: path.dirname(receipt.executable), detached: true, stdio: 'ignore', windowsHide: false });
child.once('error', error => { console.error(id + ': ' + error.message); process.exitCode = 1; });
child.once('spawn', () => { console.log('Opened ' + id + ': ' + receipt.executable); child.unref(); });

