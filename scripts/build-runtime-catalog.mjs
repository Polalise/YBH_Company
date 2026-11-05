// Projects public/office-assets/full-v3/catalog.json onto the fields the main app reads (Asset in src/office/assets.ts)
// and writes catalog.runtime.json as compact JSON. Run `node scripts/build-runtime-catalog.mjs` after regenerating catalog.json.
import {readFileSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
export const RUNTIME_FIELDS=['key','frame','pivot','bounds','kind','nativeFacing','occlusionY','landmarks'];
export const project=catalog=>({assets:catalog.assets.map(asset=>Object.fromEntries(RUNTIME_FIELDS.filter(k=>asset[k]!==undefined).map(k=>[k,asset[k]])))});
const dir=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../public/office-assets/full-v3');
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const out=JSON.stringify(project(JSON.parse(readFileSync(path.join(dir,'catalog.json'),'utf8'))));
 writeFileSync(path.join(dir,'catalog.runtime.json'),out);console.log(`catalog.runtime.json ${out.length} bytes`);
}
