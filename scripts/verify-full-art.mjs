import {assertAssetStage} from './asset-stage.mjs';
assertAssetStage(import.meta.url);
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import sharp from 'sharp';
const read=async p=>JSON.parse(await fs.readFile(p,'utf8')),root='public/office-assets/full-v3',catalog=await read(root+'/catalog.json'),index=await read(root+'/atlas-index.json');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex'),assert=(v,m)=>{if(!v)throw Error(m);},sources=new Map(),species=new Map();
const manifest=await read('assets/design-source/full-v3/manifest.json');assert(manifest.records.filter(a=>a.selected).length===37,'Source inventory');
for(const a of manifest.records){assert(hash(await fs.readFile(a.source))===a.sha256,'Native source hash');assert((await fs.readFile(a.prompt,'utf8')).length>100,'Prompt missing');for(const ref of a.references)assert(hash(await fs.readFile(ref.file))===ref.sha256,'Reference changed');}
const floorAssets=await read(root+'/floor-assets.json');
assert(catalog.assets.length===279+floorAssets.length+16+2+32+5+17+67,'Unexpected full catalog');
assert(floorAssets.length===13&&floorAssets.every(a=>catalog.assets.some(b=>b.key===a.key&&b.sourceSha256===a.sourceSha256)),'Missing floor registration');
let files=0;for(const a of catalog.assets){
 if(!sources.has(a.source))sources.set(a.source,hash(await fs.readFile(a.source)));assert(sources.get(a.source)===a.sourceSha256,'Source changed '+a.key);
 if(a.kind==='character'){species.set(a.species,(species.get(a.species)||0)+1);const m=await sharp(a.normalized).metadata();assert(m.width===512&&m.height===512&&m.hasAlpha,'Normalized character frame');assert(hash(await fs.readFile(a.normalized))===a.normalizedSha256,'Master hash');}
 for(const [i,resolution]of ['1x','2x'].entries()){
  const f=a.files[i],entry=index.assets[a.key]?.[resolution];assert(entry?.image===f.file,'Loose index '+a.key);const data=await fs.readFile(f.file),m=await sharp(data).metadata();assert(hash(data)===f.sha256,'Export hash '+a.key);assert(m.hasAlpha&&m.width===f.width&&m.height===f.height,'Export dimensions '+a.key);assert(entry.pivot.every((v,n)=>v===f.pivot[n]),'Pivot mismatch');files++;
 }
}
assert(species.size===16&&species.get('fox')===19&&[...species].every(([s,n])=>s==='fox'||n===21),'Species frame count');
for(const s of species.keys())assert(catalog.assets.some(a=>a.species===s&&a.pose==='sit-back'&&a.nativeFacing==='ne'),'Rear seated '+s);
for(const s of species.keys())for(const side of ['front','back']){
 const cycle=catalog.assets.filter(a=>a.species===s&&a.pose?.startsWith('walk-'+side));assert(cycle.length===4,'Walk cycle '+s);assert(new Set(cycle.map(a=>a.normalizedSha256)).size===4,'Repeated walk frame '+s);
}
const report={schema:'ybh-full-art-file-verification/v2',verifiedAt:new Date().toISOString(),version:3,assets:catalog.assets.length,files,species:species.size,characterFrames:334,walkingFrames:128,roomAssemblies:10,sharedAssets:23,sourceHashes:'passed',exportHashes:'passed',retainedSourceHashesMatchManifest:true,nativeIdentity:'unverified',delivery:'1x/2x loose images; working-set retention',directions:'two source views with horizontal rendering reflection for four isometric directions',visualReview:'not-performed; historical review records were not repeated'};
await fs.writeFile('docs/design/full-art-verification.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
