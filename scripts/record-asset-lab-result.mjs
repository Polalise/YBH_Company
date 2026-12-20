import path from 'node:path';import {fileURLToPath} from 'node:url';
import {readAssetLabResult} from './asset-lab-capture.mjs';
import {mobileCaptureRoot} from './mobile-runtime-capture.mjs';
export {readAssetLabResult};
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{const args=process.argv.slice(2);if(args.length!==6||args[0]!=='--root'||args[2]!=='--run'||args[4]!=='--source')throw Error('Explicit same-run source required');const result=await readAssetLabResult({root:mobileCaptureRoot(args[1]),runId:args[3],sourceCommit:args[5]});console.log(JSON.stringify(result));}catch{console.error('Explicit complete staged asset lab result required');process.exitCode=1;}}
