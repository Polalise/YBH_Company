import {assertAssetStage} from './asset-stage.mjs';
assertAssetStage(import.meta.url);
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import sharp from 'sharp';
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const manifest=JSON.parse(await fs.readFile('assets/design-source/floor-v4/manifest.json','utf8'));
assert.equal(manifest.runtimeReady,false);
assert.equal(manifest.assets.length,13);
const ids=new Set(),hashes=new Set();
for(const a of manifest.assets){
 assert(!ids.has(a.id),'Duplicate ID: '+a.id);ids.add(a.id);
 const bytes=await fs.readFile(a.source),sha=hash(bytes),meta=await sharp(bytes).metadata();
 assert.equal(sha,a.sourceSha256);assert(!hashes.has(sha),'Duplicate image: '+a.id);hashes.add(sha);
 assert(meta.hasAlpha&&meta.width===a.width&&meta.height===a.height);
 const {data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 let clear=0,solid=0;for(let i=3;i<data.length;i+=4){if(data[i]===0)clear++;if(data[i]>=200)solid++;}
 assert(clear>info.width*info.height*.05&&solid>100,'Missing transparency/content: '+a.id);
 assert.equal(clear,a.alphaMetrics.clear);assert.equal(solid,a.alphaMetrics.solidAtLeast200);
 assert.equal(hash(await fs.readFile(a.prompt)),a.promptSha256);
 for(const ref of a.references)assert.equal(hash(await fs.readFile(ref.file)),ref.sha256);
 assert.equal(a.runtimeReady,false);assert.equal(a.calibration.verified,false);assert.equal(a.calibration.pivot,null);
 assert(a.visualReview.inspected&&a.visualReview.observed&&a.visualReview.remaining?.length,'Missing review: '+a.id);
 assert.equal(a.files.length,2);
 for(const f of a.files){const b=await fs.readFile(f.file),m=await sharp(b).metadata();assert.equal(hash(b),f.sha256);assert(m.hasAlpha&&m.width===f.width&&m.height===f.height);assert(Math.abs(f.width/f.height-a.width/a.height)<.01,'Distorted export: '+a.id);}
}
const report={schema:'ybh-floor-file-verification/v2',verifiedAt:new Date().toISOString(),legacyReportDate:'2026-10-26',nativeIdentity:'unverified',visualReview:'not-performed',assets:ids.size,exports:26,passed:true,runtimeReady:false,checks:['unique PNG/hash','RGBA transparent background and visible content','original/prompt/reference/export hashes','proportional review sizes','stored review metadata and uncalibrated status; no new visual inspection'],notVerified:['clean alpha silhouette','seamless joins','precise isometric projection','floor placement and collisions','seating contact and foreground occlusion','app integration']};
await fs.writeFile('docs/design/floor-asset-verification.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report));
