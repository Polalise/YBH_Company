import {readFileSync,realpathSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {roomStudySet,roomV2BatchKeys} from './room-study-set.ts';
import {inspectStudy} from '../src/office/room-design.ts';
import {stableVisualFile,visualSourceFingerprint} from './visual-build-source.mjs';
import {roomLogicalPath,writeRoomInputBundles} from './room-capture-inputs.mjs';
export const roomSourceRoot=realpathSync(fileURLToPath(new URL('..',import.meta.url)));
export const roomHash=bytes=>createHash('sha256').update(bytes).digest('hex');
export const roomRequire=value=>{if(!value)throw Error('Room capture contract refused');};
export const ROOM_CASES=Object.freeze(['render-v1','render-v2','verify-v2']);
const utf8=bytes=>new TextDecoder('utf-8',{fatal:true}).decode(bytes),json=(root,file)=>JSON.parse(utf8(stableVisualFile(root,file,2*1024*1024)));
export function roomImageNames(studies,version){return studies.flatMap((s,i)=>(version==='v1'?['','-people']:['','-people','-plan']).map(suffix=>String(i+1).padStart(2,'0')+'-'+s.id+suffix+'.png'));}
export function prepareRoomInputs(root,selectedCase,runId){
 roomRequire(ROOM_CASES.includes(selectedCase));const fingerprint=visualSourceFingerprint(roomSourceRoot);roomRequire(fingerprint.sourceClean===true&&fingerprint.inputDigest);
 const version=selectedCase==='render-v1'?'v1':'v2',folder='docs/design/room-studies'+(version==='v2'?'-v2':''),snapshotPath=folder+'/layout.json',snapshot=json(roomSourceRoot,snapshotPath);
 const studies=roomStudySet(version,snapshot.studies),geometry=version==='v2'?studies.map(inspectStudy):[];
 roomRequire(snapshot.version===(version==='v1'?1:2)&&studies.length===12&&Array.isArray(snapshot.assets)&&snapshot.assets.length===(version==='v1'?28:33));
 if(version==='v2')roomRequire(studies.reduce((n,s)=>n+s.stations.length,0)===38&&geometry.reduce((n,r)=>n+r.paths.length,0)===38);
 const selected=new Map(),assets=new Map(),add=(file,role)=>{file=roomLogicalPath(file);let roles=selected.get(file);if(!roles){roomRequire(selected.size<256);selected.set(file,roles=new Set());}roles.add(role);};
 const source=(logical)=>{logical=roomLogicalPath(logical);if(selected.get(logical)?.has('source'))return;add(logical,'source');const bytes=stableVisualFile(roomSourceRoot,logical,8*1024*1024);if(!/\.[cm]?[jt]sx?$/.test(logical))return;const text=utf8(bytes);for(const match of text.matchAll(/(?:import|export)\s+(?:[^;'"\n]*?\sfrom\s*)?['"](\.[^'"]+)['"]/g)){const dependency=path.posix.normalize(path.posix.join(path.posix.dirname(logical),match[1]));source(dependency);}};
 for(const file of ['scripts/room-capture.mjs','scripts/room-capture.d.mts','scripts/run-room-capture.mjs','scripts/run-room-capture.d.mts','scripts/room-capture-data.mjs','scripts/room-capture-data.d.mts','scripts/room-capture-inputs.mjs','scripts/room-capture-inputs.d.mts','scripts/room-capture-fixture.mjs','scripts/room-capture-fixture.d.mts','scripts/room-capture-toolchain.mjs','scripts/room-capture-toolchain.d.mts','scripts/room-capture-scene.ts','scripts/verify-room-capture.js','scripts/render-room-studies.mjs','scripts/render-room-studies-v2.mjs','scripts/verify-room-studies-v2.mjs'])source(file);
 for(const file of ['package.json','yarn.lock','tsconfig.json'])add(file,'project');add(snapshotPath,'snapshot');add(folder+'/review-board.html','review-template');
 for(const file of ['public/office-assets/full-v3/catalog.json','public/office-assets/full-v3/atlas-index.json',...(version==='v2'?['public/office-assets/room-studies-v2/catalog.json']:[])]){add(file,'catalog');assets.set('/'+file.slice(7),stableVisualFile(roomSourceRoot,file,2*1024*1024));}
 const renderAssets=selectedCase==='render-v2'?[...snapshot.assets,...roomV2DependencyDeclarations(studies,snapshot.assets,json(roomSourceRoot,'public/office-assets/full-v3/catalog.json'),json(roomSourceRoot,'public/office-assets/full-v3/atlas-index.json'))]:snapshot.assets;
 const names=new Set();
 for(const asset of renderAssets){roomRequire(asset&&typeof asset.key==='string'&&!names.has(asset.key)&&/^[a-f0-9]{64}$/.test(asset.sha256));names.add(asset.key);for(const [file,role,expected]of [[asset.file,'deployment',asset.sha256],[asset.source,'declared-source',asset.sourceSha256]]){roomRequire(typeof file==='string'&&/^(?:public|assets)\//.test(file));add(file,role);const bytes=stableVisualFile(roomSourceRoot,file,8*1024*1024);if(expected)roomRequire(/^[a-f0-9]{64}$/.test(expected)&&roomHash(bytes)===expected);if(role==='deployment'){roomRequire(file.startsWith('public/office-assets/'));assets.set('/'+file.slice(7),bytes);}}}
 if(version==='v2')for(const asset of json(roomSourceRoot,'public/office-assets/room-studies-v2/catalog.json').assets)for(const [file,expected]of [[asset.promptFile,asset.promptSha256],[asset.editPromptFile,asset.editPromptSha256],[asset.referenceFile,asset.referenceSha256]])if(file){add(file,'prompt-reference');roomRequire(/^[a-f0-9]{64}$/.test(expected)&&roomHash(stableVisualFile(roomSourceRoot,file,8*1024*1024))===expected);}
 const imageNames=roomImageNames(studies,version);
 if(selectedCase==='verify-v2'){for(const file of ['render-check.json','geometry-check.json'])add(folder+'/'+file,'snapshot');for(const name of imageNames)add(folder+'/'+name,'legacy-image');}
 const runtimeModules=new Set(),runtime=(logical)=>{if(runtimeModules.has(logical))return;roomRequire(runtimeModules.size<128);runtimeModules.add(logical);roomLogicalPath(logical);const text=utf8(stableVisualFile(roomSourceRoot,logical,8*1024*1024));if(!/\.[cm]?[jt]sx?$/.test(logical))return;for(const match of text.matchAll(/(?:import|export)\s+(?:[^;'"\n]*?\sfrom\s*)?['"](\.[^'"]+)['"]/g))runtime(path.posix.normalize(path.posix.join(path.posix.dirname(logical),match[1])));};runtime('scripts/room-capture-scene.ts');
 const bundled=writeRoomInputBundles({root,sourceRoot:roomSourceRoot,runId,files:[...selected].map(([logical,roles])=>({path:logical,roles:[...roles].sort()}))});
 const template=bundled.files.get(folder+'/review-board.html').bytes;roomRequire(template.length<=1024*1024);
 const studyScope={kind:'explicit-recorded-proposal',version:version==='v1'?'legacy-v1-layout-12-rooms':'legacy-v2-layout-38-workpoints',file:snapshotPath,sha256:bundled.files.get(snapshotPath).sha256,currentRuntimeDesign:'not-selected; current v2 defaults retain40 workpoints',historicalPixelIdentity:'unverified-current-renderer',nativeOriginalIdentity:'unverified-repository-declared-source-copies',historicalDeclaredAssets:snapshot.assets.length,currentRendererAssets:selectedCase==='verify-v2'?null:renderAssets.length,rendererOnlyDependencies:renderAssets.filter(a=>!snapshot.assets.some(b=>a.key===b.key)).map(a=>a.key)};
 return {root:realpathSync(root),runId,selectedCase,version,folder,snapshot,renderAssets,studies,geometry,imageNames,template,assets,runtimeModules,bundled,fingerprint,studyScope};
}
const numericRect=(r,keys)=>r&&keys.every(k=>typeof r[k]==='number'&&Number.isFinite(r[k])&&Math.abs(r[k])<100000);
export function validateRoomRender(value,prepared){
 const {version,studies,snapshot}=prepared,expectedAssets=prepared.renderAssets??snapshot.assets;roomRequire(value&&Object.keys(value).every(k=>['keys','studies','geometry','reports','custom'].includes(k))&&JSON.stringify(value.studies)===JSON.stringify(studies)&&Array.isArray(value.keys)&&new Set(value.keys).size===expectedAssets.length&&value.keys.length===expectedAssets.length&&value.keys.every(k=>expectedAssets.some(a=>a.key===k))&&Array.isArray(value.reports)&&value.reports.length===(version==='v1'?12:36));
 if(version==='v2')roomRequire(JSON.stringify(value.geometry)===JSON.stringify(prepared.geometry));
 const seen=new Set();
 for(const report of value.reports){
  const id=version==='v1'?report.id:report.room,study=studies.find(s=>s.id===id);roomRequire(study&&Array.isArray(report.clipped)&&report.clipped.length===0);
  if(version==='v1'){roomRequire(Object.keys(report).every(k=>['id','placements','bounds','clipped'].includes(k))&&!seen.has(id)&&report.placements===study.items.length&&Array.isArray(report.bounds)&&report.bounds.length===study.items.length);seen.add(id);for(const r of report.bounds)roomRequire(numericRect(r,['left','top','right','bottom'])&&study.items.some(i=>i.key===r.key)&&r.left<r.right&&r.top<r.bottom&&r.left>=35&&r.right<=1565&&r.top>=210&&r.bottom<=1050);}
  else{
   roomRequire(Object.keys(report).every(k=>['room','variant','itemBounds','actors','clipped'].includes(k))&&['furniture','people','plan'].includes(report.variant));const key=id+'/'+report.variant;roomRequire(!seen.has(key));seen.add(key);roomRequire(Array.isArray(report.itemBounds)&&report.itemBounds.length===study.items.length&&Array.isArray(report.actors)&&report.actors.length===(report.variant==='people'?Math.min(2,study.stations.length):0));
   for(const r of report.itemBounds)roomRequire(numericRect(r,['x','y','width','height'])&&r.width>0&&r.height>0&&r.x>=35&&r.y>=205&&r.x+r.width<=1565&&r.y+r.height<=1050&&study.items.some(i=>i.id===r.id&&i.key===r.key));
   for(const actor of report.actors){const r=actor.rect;roomRequire(numericRect(r,['x','y','width','height'])&&['idle-front','idle-back','sit','sit-back','read-0','type-0'].includes(actor.pose)&&(actor.nativeFacing===undefined||['se','sw','ne','nw'].includes(actor.nativeFacing))&&r.width>0&&r.height>0&&r.x>35&&r.y>205&&r.x+r.width<1565&&r.y+r.height<1050&&study.stations.some(s=>s.id===actor.station&&s.facing===actor.facing)&&actor.flip===(['se','ne'].includes(actor.facing)!==['se','ne'].includes(actor.nativeFacing??'se')));}
  }
 }
 const safe=value.reports.map(r=>version==='v1'?{id:r.id,placements:r.placements,bounds:r.bounds.map(b=>({key:b.key,left:b.left,top:b.top,right:b.right,bottom:b.bottom})),clipped:[]}: {room:r.room,variant:r.variant,itemBounds:r.itemBounds.map(b=>({id:b.id,key:b.key,x:b.x,y:b.y,width:b.width,height:b.height})),actors:r.actors.map(a=>({station:a.station,pose:a.pose,facing:a.facing,...(a.nativeFacing?{nativeFacing:a.nativeFacing}:{}),flip:a.flip,rect:{x:a.rect.x,y:a.rect.y,width:a.rect.width,height:a.rect.height}})),clipped:[]});
 return {keys:[...value.keys],reports:safe};
}
export function verifyLegacyRoomData(prepared){
 const {files}=prepared.bundled;const render=JSON.parse(utf8(files.get(prepared.folder+'/render-check.json').bytes)),geometry=JSON.parse(utf8(files.get(prepared.folder+'/geometry-check.json').bytes));roomRequire(Array.isArray(render.errors)&&render.errors.length===0&&geometry.stationCount===38&&geometry.actorRadius===.25&&Array.isArray(geometry.rooms)&&geometry.rooms.length===12&&geometry.rooms.reduce((n,r)=>n+r.paths.length,0)===38);
 return validateRoomRender({keys:prepared.snapshot.assets.map(a=>a.key),studies:prepared.studies,geometry:prepared.geometry,reports:render.reports},prepared);
}

/** Only the two declared current-renderer rear poses augment the explicit legacy proposal. */
export function roomV2DependencyDeclarations(studies,historicalAssets,catalog,index){
 roomRequire(Array.isArray(historicalAssets)&&new Set(historicalAssets.map(a=>a.key)).size===historicalAssets.length&&Array.isArray(catalog.assets)&&catalog.assets.length<=4096&&new Set(catalog.assets.map(a=>a.key)).size===catalog.assets.length);
 const keys=roomV2BatchKeys(studies);roomRequire(new Set(keys).size===keys.length);const missing=keys.filter(k=>!historicalAssets.some(a=>a.key===k));
 roomRequire(missing.every(k=>['characters/cat/sit-back-v3','characters/rabbit/sit-back-v3'].includes(k)));
 return missing.map(key=>{const asset=catalog.assets.find(a=>a.key===key),file=index.assets?.[key]?.['2x']?.image;roomRequire(asset&&typeof file==='string'&&file.startsWith('public/office-assets/full-v3/')&&typeof asset.source==='string'&&asset.source.startsWith('assets/')&&/^[a-f0-9]{64}$/.test(asset.sourceSha256));const declared=asset.files?.filter(f=>f.file===file);roomRequire(declared?.length===1&&/^[a-f0-9]{64}$/.test(declared[0].sha256));return {key,file,sha256:declared[0].sha256,source:asset.source,sourceSha256:asset.sourceSha256,pivot:asset.pivot,bounds:asset.bounds,captureDependency:'current-renderer-eager-rear-pose; not part of historical33'};});
}
