// Projects public/office-assets/full-v3/catalog.json onto the fields the main app reads (Asset in src/office/assets.ts)
// and writes catalog.runtime.json as compact JSON. Run `node scripts/build-runtime-catalog.mjs` after regenerating catalog.json.
import {readFileSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {assertAssetStage} from './asset-stage.mjs';
export const RUNTIME_FIELDS=['key','frame','pivot','bounds','kind','nativeFacing','occlusionY','landmarks'];
export const project=catalog=>({assets:catalog.assets.map(asset=>Object.fromEntries(RUNTIME_FIELDS.filter(k=>asset[k]!==undefined).map(k=>[k,asset[k]])))});
export function writeRuntimeCatalog(directory){assertAssetStage(import.meta.url,path.join(directory,'catalog.runtime.json'));const out=JSON.stringify(project(JSON.parse(readFileSync(path.join(directory,'catalog.json'),'utf8'))));writeFileSync(path.join(directory,'catalog.runtime.json'),out);return out.length;}
const dir=path.resolve('public/office-assets/full-v3');
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 console.log(`catalog.runtime.json ${writeRuntimeCatalog(dir)} bytes`);
}
