import {createHash} from 'node:crypto';
import {isUtf8} from 'node:buffer';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {assertAssetStage} from './asset-stage.mjs';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
/** Materialize recorded LF SVG bytes in isolated work; preserve raw checkout bytes in inputs. */
export function recordedSvgBytes(bytes,expectedSha256){
 if(!Buffer.isBuffer(bytes)||bytes.length>256*1024||typeof expectedSha256!=='string'||!/^[a-f0-9]{64}$/.test(expectedSha256))throw Error('SVG normalization refused');
 const observedSha256=hash(bytes);if(observedSha256===expectedSha256)return {bytes,observedSha256,outputSha256:observedSha256,operation:'unchanged'};
 if(!isUtf8(bytes))throw Error('SVG normalization refused');
 const text=bytes.toString('utf8');if(!text.includes('\r\n'))throw Error('SVG normalization refused');
 const output=Buffer.from(text.replaceAll('\r\n','\n'));if(hash(output)!==expectedSha256)throw Error('SVG normalization refused');
 return {bytes:output,observedSha256,outputSha256:expectedSha256,operation:'crlf-to-recorded-lf'};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 assertAssetStage(import.meta.url);
 const catalog=JSON.parse(await fs.readFile('public/office-assets/mobile-v1/catalog.json','utf8')),rows=catalog.assets.filter(a=>a.kind==='icon'),records=[];
 if(rows.length!==16||new Set(rows.map(a=>a.file)).size!==16)throw Error('Fixed icon inventory required');
 for(const row of rows){if(typeof row.file!=='string'||!/^public\/office-assets\/mobile-v1\/icons\/[a-z][a-z0-9-]*\.svg$/.test(row.file)||row.key!=='icon/'+path.basename(row.file,'.svg'))throw Error('Fixed icon path required');const result=recordedSvgBytes(await fs.readFile(row.file),row.sha256);if(result.operation!=='unchanged')await fs.writeFile(row.file,result.bytes);records.push({path:row.file,observedSha256:result.observedSha256,outputSha256:result.outputSha256,operation:result.operation});}
 await fs.writeFile('docs/design/mobile-v1/svg-normalization.json',JSON.stringify({schema:'ybh-svg-checkout-normalization/v1',recordedAt:new Date().toISOString(),scope:'isolated work only; original raw checkout snapshots remain in inputs',records},null,2)+'\n');
 console.log(JSON.stringify({icons:records.length,normalized:records.filter(r=>r.operation!=='unchanged').length}));
}
