import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import sharp from 'sharp';
import {assertAssetStage} from './asset-stage.mjs';
assertAssetStage(import.meta.url);

const read = async file => JSON.parse(await fs.readFile(file, 'utf8'));
const manifest = await read('assets/design-source/manifest.json');
const catalog = await read('public/office-assets/v1/catalog.json');
const plans = await Promise.all(['batch-plan', 'furniture-plan'].map(name => read(`assets/design-source/${name}.json`)));
const selection = await read('assets/design-source/selection.json');
const expected = new Set(selection.selectedKeys);
const plannedSlots = new Set(plans.flatMap(plan => plan.jobs.map(job => job.key.replace(/-v\d+$/,''))));
const hashes = new Set(), seen = new Set(), sourceKeys=new Set();
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const assert = (ok, message) => { if (!ok) throw new Error(message); };
assert(catalog.animationReady === false, 'Static candidates must not claim animation readiness');
assert(expected.size===plannedSlots.size && selection.selectedKeys.length===expected.size && catalog.assets.length === expected.size, 'Incomplete batch');
assert(new Set([...expected].map(k=>k.replace(/-v\d+$/,''))).size===plannedSlots.size,'Duplicate selected slots');
for (const item of manifest.artifacts) {
  assert(plannedSlots.has(item.key.replace(/-v\d+$/,'')) && !sourceKeys.has(item.key), 'Unexpected/duplicate key '+item.key);
  sourceKeys.add(item.key);
  const bytes = await fs.readFile(item.source), digest = hash(bytes);
  assert(digest === item.sha256 && !hashes.has(digest), 'Source hash/duplicate '+item.key);
  hashes.add(digest);
  const sourceMeta = await sharp(bytes).metadata();
  assert(sourceMeta.hasAlpha && sourceMeta.width === item.width && sourceMeta.height === item.height, 'Source format '+item.key);
  const { data, info } = await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  let clear=0, solid=0;
  for(let p=3;p<data.length;p+=4){if(data[p]===0)clear++;if(data[p]>200)solid++;}
  assert(clear > info.width*info.height*.1 && solid > 100, 'Missing transparent/content pixels '+item.key);
  assert((await fs.readFile(item.prompt,'utf8')).length > 100, 'Missing prompt '+item.key);
  for(const ref of item.references) assert(hash(await fs.readFile(ref.file)) === ref.sha256, 'Reference changed '+ref.file);
  if(!expected.has(item.key)){
    assert(selection.rejectedKeys.includes(item.key),'Unclassified source '+item.key);
    continue;
  }
  seen.add(item.key);
  const exported = catalog.assets.find(a => a.key === item.key);
  assert(exported?.sourceSha256 === digest && exported.visualReview?.inspected === true, 'Unreviewed/mismatched export '+item.key);
  assert(exported.visualReview.acceptedAsKeyPose || exported.visualReview.acceptedAsObjectCandidate,'Rejected selected asset '+item.key);
  assert(exported.files.length === 2, 'Missing resolutions '+item.key);
  const normalized = await sharp(exported.normalized).metadata();
  assert(hash(await fs.readFile(exported.normalized))===exported.normalizedSha256,'Master hash '+item.key);
  assert(normalized.width === exported.frame[0] && normalized.height === exported.frame[1] && normalized.hasAlpha, 'Master frame '+item.key);
  for (const out of exported.files) {
    const b = await fs.readFile(out.file), meta = await sharp(b).metadata();
    assert(hash(b) === out.sha256 && meta.hasAlpha && meta.width === out.width && meta.height === out.height, 'Export '+out.file);
    assert(out.pivot[0] >= 0 && out.pivot[0] <= out.width && out.pivot[1] >= 0 && out.pivot[1] <= out.height, 'Pivot '+out.file);
  }
}
assert(seen.size===expected.size,'Missing selected source');
const atlas = await read('public/office-assets/v1/atlas-index.json');
const atlasFrames = new Map();
for(const page of atlas.pages){
  const bytes=await fs.readFile(page.image),meta=await sharp(bytes).metadata();
  assert(hash(bytes)===page.sha256 && meta.width===page.width && meta.height===page.height, 'Atlas hash/size '+page.image);
  assert(page.width<=2048 && page.height<=2048, 'Oversized atlas '+page.image);
  const json=await read(page.file);
  for(const [name,frame] of Object.entries(json.frames)){
    assert(!frame.rotated && !frame.trimmed, 'Unexpected trim/rotation '+name);
    const r=frame.frame;
    assert(r.x>=0 && r.y>=0 && r.x+r.w<=page.width && r.y+r.h<=page.height, 'Out of bounds atlas '+name);
    const key=name.replace(/\.png$/,'').replaceAll('--','/');
    const a=catalog.assets.find(a=>a.key===key),out=a?.files[page.resolution==='2x'?1:0];
    assert(out && r.w===out.width && r.h===out.height, 'Atlas frame size '+name);
    const actual=await sharp(bytes).extract({left:r.x,top:r.y,width:r.w,height:r.h}).ensureAlpha().raw().toBuffer();
    const original=await sharp(out.file).ensureAlpha().raw().toBuffer();
    // AssetPack's alpha composite rounds a visible RGB channel by at most 1/255.
    // Alpha must match exactly; RGB under alpha=0 is irrelevant.
    assert(actual.length===original.length,'Atlas raw size '+name);
    for(let i=0;i<actual.length;i+=4){
      assert(actual[i+3]===original[i+3], 'Atlas alpha changed '+name);
      if(original[i+3])for(let c=0;c<3;c++)assert(Math.abs(actual[i+c]-original[i+c])<=1, 'Atlas color changed beyond 1/255 '+name);
    }
    const id=key+'@'+page.resolution;
    assert(!atlasFrames.has(id),'Duplicate atlas frame '+id);atlasFrames.set(id,true);
    assert(atlas.assets[key]?.[page.resolution]?.page===page.file,'Atlas index mismatch '+id);
  }
}
assert(atlasFrames.size===expected.size*2,'Incomplete atlas frames');
const budgets=['1x','2x'].map(resolution=>({resolution,compressedBytes:atlas.pages.filter(p=>p.resolution===resolution).reduce((n,p)=>n+p.bytes,0),decodedBytes:atlas.pages.filter(p=>p.resolution===resolution).reduce((n,p)=>n+p.decodedBytes,0)}));
const publicPngs=(await fs.readdir('public/office-assets/v1',{recursive:true})).filter(f=>f.endsWith('.png'));
assert(publicPngs.length===expected.size*2+atlas.pages.length,'Stale/missing public PNG files');
await fs.writeFile('docs/design/asset-verification.json',JSON.stringify({verifiedSources:sourceKeys.size,verifiedAssets:seen.size,exports:seen.size*2,atlasFrames:atlasFrames.size,atlasPages:atlas.pages.length,budgets,animationReady:false,scope:'file integrity; atlas alpha exact and visible RGB within 1/255 composite rounding; visual records in reviews.json; no scene runtime verification'},null,2)+'\n');
console.log(JSON.stringify({verified:seen.size,characters:catalog.assets.filter(a=>a.kind==='character').length,objects:catalog.assets.filter(a=>a.kind!=='character').length,exports:catalog.assets.length*2,animationReady:false}));
