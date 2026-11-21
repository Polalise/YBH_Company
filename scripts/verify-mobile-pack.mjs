import {assertAssetStage} from './asset-stage.mjs';
assertAssetStage(import.meta.url);
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import sharp from 'sharp';
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const catalog=JSON.parse(await fs.readFile('public/office-assets/mobile-v1/catalog.json','utf8'));
const assert=(ok,message)=>{if(!ok)throw Error(message);};
assert(catalog.assets.length===160,'Expected 160 catalog files');
assert(new Set(catalog.assets.map(a=>a.key)).size===catalog.assets.length,'Duplicate asset key');
let transfer=0,decoded=0;const sources=new Set();
for(const a of catalog.assets){const bytes=await fs.readFile(a.file);assert(hash(bytes)===a.sha256,`Output hash mismatch: ${a.key}`);if(a.source){const source=await fs.readFile(a.source);assert(hash(source)===a.sourceSha256,`Source hash mismatch: ${a.key}`);sources.add(a.source);}if(a.kind==='icon')continue;
 const meta=await sharp(bytes).metadata();assert(meta.width===a.width&&meta.height===a.height,`Image dimensions: ${a.key}`);
 if(a.kind!=='background'){
  assert(meta.hasAlpha,`Missing alpha: ${a.key}`);const {data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true});let clear=0,visible=0,edge=0;
  for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++){const alpha=data[(y*info.width+x)*4+3];if(alpha<4)clear++;if(alpha>64){visible++;if(!x||!y||x===info.width-1||y===info.height-1)edge++;}}
  assert(clear>info.width*info.height*.05&&visible>100,`Transparent/visible content missing: ${a.key}`);
  if(a.kind==='character')assert(edge===0,`Character clipping: ${a.key}`);
 }
 if(a.resolution!=='1x'){transfer+=bytes.length;decoded+=a.width*a.height*4;}
}
for(const species of catalog.species){const frames=catalog.assets.filter(a=>a.species===species&&a.resolution==='2x');assert(frames.length===16,`${species}: missing poses`);for(const side of ['front','back']){const cycle=frames.filter(a=>a.pose.startsWith(`walk-${side}`));assert(new Set(cycle.map(a=>a.sha256)).size===4,`${species}/${side}: duplicate walk frames`);}}
assert(!catalog.assets.some(a=>a.source?.endsWith('-layers.png')),'Rejected layer atlas leaked into deployment catalog');
const report={schema:'ybh-mobile-file-verification/v2',verifiedAt:new Date().toISOString(),nativeIdentity:'unverified',visualReview:'not-performed',status:'pass',catalogFiles:catalog.assets.length,characterFrames:64,characterResolutionFiles:128,selectedSourceImages:sources.size,transferUpperBoundMiB:Number((transfer/1048576).toFixed(2)),decodedUpperBoundMiB:Number((decoded/1048576).toFixed(2)),sourceHashChecks:true,outputHashChecks:true,characterAlphaEdgeClippingDetected:false,walkFramesDistinct:true,scope:'File structure/alpha/hash checks; full production seating, crowd navigation, real phone performance not certified'};
await fs.writeFile('docs/design/mobile-v1/asset-verification.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
