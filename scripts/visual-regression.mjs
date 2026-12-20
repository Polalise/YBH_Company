import {createHash,randomUUID} from 'node:crypto';
import {mkdirSync,lstatSync,realpathSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {stableVisualFile} from './visual-build-source.mjs';
import {localFile,validate as validateProvenance} from './artifact-provenance.mjs';
export const VISUAL_LIMITS={cases:24,imageBytes:12*1024*1024,pixels:16*1024*1024,jsonBytes:2*1024*1024};
export const VISUAL_CLOCK='2026-11-01T12:00:00.000Z';
export const VISUAL_PROFILES=[{id:'desktop',width:1600,height:1100,deviceScaleFactor:2,hasTouch:false,isMobile:false},{id:'mobile',width:390,height:844,deviceScaleFactor:2,hasTouch:true,isMobile:true}];
const fontNames=['segoeui.ttf','segoeuib.ttf','malgun.ttf','malgunbd.ttf','arial.ttf','arialbd.ttf'];
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v),uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),fail=()=>{throw Error('Visual run/baseline identity, review or bounds invalid');};
const json=(root,relative)=>JSON.parse(stableVisualFile(root,relative,VISUAL_LIMITS.jsonBytes).toString('utf8'));
const canonical=value=>Array.isArray(value)?value.map(canonical):object(value)?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;
export function environmentHash(environment){return hash(JSON.stringify(canonical(environment)));}
export function visualCoverage(root,rows){
 const designs=json(root,'src/office/room-designs.json'),species=stableVisualFile(root,'shared/appearance.ts').toString().match(/allSpecies=\[([^\]]+)\]/)?.[1].match(/'([a-z-]+)'/g)?.map(s=>s.slice(1,-1));
 if(!Array.isArray(designs)||designs.length!==12||!species||species.length!==16||!Array.isArray(rows)||rows.length!==19)fail();
 const canonicalStations=[],facing=new Set(),seenSpecies=new Set(),cases=[];let occupiedSlots=0,renderedAuthoredStations=0;
 for(const room of designs){const row=rows.find(c=>c.id==='desktop-'+room.id);if(!row||!Array.isArray(row.actors)||row.actors.length!==(room.id==='executing'?6:4))fail();const stationIds=new Set(),ids=new Set();
  for(const actor of row.actors){if(!object(actor)||!/^synthetic-[a-z]+-[0-5]$/.test(actor.id)||ids.has(actor.id)||actor.room!==room.id||!species.includes(actor.species)||typeof actor.station!=='string'||stationIds.has(actor.station))fail();ids.add(actor.id);stationIds.add(actor.station);seenSpecies.add(actor.species);}
  const active=room.stations.slice(0,room.id==='executing'?6:4);for(const station of active)if(!stationIds.has(station.id))fail();
  for(const station of room.stations){const rendered=stationIds.has(station.id);renderedAuthoredStations+=Number(rendered);canonicalStations.push({room:room.id,station:station.id,facing:station.facing,rendered,reason:rendered?'rendered':'outside-runtime-capacity'});facing.add(station.facing);}
  occupiedSlots+=row.actors.length;cases.push({id:row.id,actors:row.actors.map(({id,room,station,species,pose,seated})=>({id,room,station,species,pose,seated}))});
 }
 if(canonicalStations.length!==40||occupiedSlots!==50||seenSpecies.size!==16)fail();
 return {schema:'ybh-visual-coverage/v1',synthetic:true,authoredStationCount:40,renderedAuthoredStations,unrenderedAuthoredStations:40-renderedAuthoredStations,occupiedSlotCount:50,additionalWaitingSlots:50-renderedAuthoredStations,species:[...seenSpecies].sort(),authoredFacing:[...facing].sort(),canonicalStations,cases,meaning:'Rendered synthetic station/species markers plus authored facing contracts; planning/meeting fifth board stations are outside four-person runtime capacity. Not every species/pose/direction pixel combination.'};
}
function environment(value){
 const keys=['platform','arch','osRelease','osVersion','node','fonts','browser','browserVersion','locale','timezone','clock','clockMode','fixtureDigest','profiles','fontMetrics'];
 if(!object(value)||Object.keys(value).some(k=>!keys.includes(k))||keys.some(k=>!Object.hasOwn(value,k))||value.platform!=='win32'||!['x64','arm64'].includes(value.arch)||value.browser!=='chromium'||value.locale!=='ko-KR'||value.timezone!=='UTC'||value.clock!==VISUAL_CLOCK||value.clockMode!=='playwright-controlled/v1'||!hex(value.fixtureDigest)||JSON.stringify(value.profiles)!==JSON.stringify(VISUAL_PROFILES))fail();
 for(const key of ['osRelease','osVersion','node','browserVersion'])if(typeof value[key]!=='string'||!value[key]||value[key].length>200||/[\p{Cc}\p{Cf}]/u.test(value[key]))fail();
 if(!Array.isArray(value.fonts)||value.fonts.length!==fontNames.length||value.fonts.some((f,i)=>!object(f)||f.name!==fontNames[i]||!hex(f.sha256))||!Array.isArray(value.fontMetrics)||value.fontMetrics.length!==3)fail();
 const fontMetrics=value.fontMetrics.map((f,index)=>{if(!object(f)||f.font!==['Segoe UI','Malgun Gothic','Arial'][index]||!Array.isArray(f.widths)||f.widths.length!==2||f.widths.some(n=>typeof n!=='number'||!Number.isFinite(n)||n<0||n>100000))fail();return {font:f.font,widths:[...f.widths]};});
 return {...Object.fromEntries(keys.filter(k=>!['fonts','fontMetrics','profiles'].includes(k)).map(k=>[k,value[k]])),fonts:value.fonts.map(f=>({name:f.name,sha256:f.sha256})),fontMetrics,profiles:VISUAL_PROFILES};
}
function buildTrace(value){
 if(!object(value)||value.schema!=='ybh-visual-build/v1'||value.sourceClean!==true||value.bundleVerification!=='final-files'||!/^[a-f0-9]{40}$/.test(value.sourceCommit)||!hex(value.inputDigest)||!hex(value.fixtureDigest)||!Number.isSafeInteger(value.inputCount)||value.inputCount<1||value.inputCount>20000||!Number.isSafeInteger(value.inputBytes)||value.inputBytes<0||value.inputBytes>512*1024*1024||!Array.isArray(value.files)||!value.files.length||value.files.length>2000)fail();
 const files=value.files.map(f=>{if(!object(f)||typeof f.path!=='string'||!(f.path==='office-shell-worker.js'||/^assets\/[A-Za-z0-9_.-]+\.(?:js|css)$/.test(f.path))||!hex(f.sha256)||!Number.isSafeInteger(f.bytes)||f.bytes<0||f.bytes>32*1024*1024)fail();return {path:f.path,sha256:f.sha256,bytes:f.bytes};});if(new Set(files.map(f=>f.path)).size!==files.length)fail();
 return {schema:value.schema,sourceCommit:value.sourceCommit,sourceClean:true,inputDigest:value.inputDigest,fixtureDigest:value.fixtureDigest,inputCount:value.inputCount,inputBytes:value.inputBytes,bundleVerification:'final-files',files};
}
export function visualFontEnvironment(){
 if(process.platform!=='win32')throw Error('This capture profile requires Windows fonts');
 const directory=path.join(process.env.WINDIR||'C:/Windows','Fonts');
 return {platform:process.platform,arch:process.arch,osRelease:os.release(),osVersion:os.version(),node:process.version,fonts:fontNames.map(name=>({name,sha256:hash(stableVisualFile(directory,name))}))};
}
async function image(bytes){if(bytes.length>VISUAL_LIMITS.imageBytes)fail();const info=await sharp(bytes,{limitInputPixels:VISUAL_LIMITS.pixels}).metadata();if(info.format!=='png'||!info.width||!info.height||info.width*info.height>VISUAL_LIMITS.pixels)fail();return info;}
export async function pngDifference(before,after){
 const [left,right]=await Promise.all([image(before),image(after)]);if(left.width!==right.width||left.height!==right.height)return {compatible:false,changedPixels:null,totalPixels:null,diff:null};
 const [a,b]=await Promise.all([sharp(before).toColourspace('srgb').ensureAlpha().raw().toBuffer(),sharp(after).toColourspace('srgb').ensureAlpha().raw().toBuffer()]),out=Buffer.alloc(a.length);let changedPixels=0;
 for(let i=0;i<a.length;i+=4){const changed=a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3];if(changed){changedPixels++;out[i]=220;out[i+1]=35;out[i+2]=45;}else{const gray=Math.round((a[i]+a[i+1]+a[i+2])/3);out[i]=out[i+1]=out[i+2]=Math.round(gray*.35+155);}out[i+3]=255;}
 return {compatible:true,changedPixels,totalPixels:left.width*left.height,diff:await sharp(out,{raw:{width:left.width,height:left.height,channels:4}}).png().toBuffer()};
}
function directory(root,parts,exclusive=false){let target=realpathSync(root);for(const [index,part] of parts.entries()){if(!/^[a-zA-Z0-9._-]+$/.test(part)||part==='.'||part==='..')fail();target=path.join(target,part);try{const info=lstatSync(target);if(info.isSymbolicLink()||!info.isDirectory()||exclusive&&index===parts.length-1)fail();}catch(error){if(error.code!=='ENOENT')throw error;mkdirSync(target);}if(realpathSync(target)!==target)fail();}return target;}
function validateCases(value){
 if(!Array.isArray(value)||!value.length||value.length>VISUAL_LIMITS.cases)return fail();const seen=new Set();
 for(const item of value){if(!object(item)||typeof item.id!=='string'||!/^[a-z][a-z0-9-]{1,79}$/.test(item.id)||seen.has(item.id)||item.file!==item.id+'.png'||!hex(item.sha256)||!Number.isSafeInteger(item.width)||!Number.isSafeInteger(item.height)||item.width<1||item.height<1||item.width*item.height>VISUAL_LIMITS.pixels||item.passed!==true)return fail();seen.add(item.id);}
 return value.map(({id,file,sha256,width,height,passed})=>({id,file,sha256,width,height,passed}));
}
export async function readVisualRun(root,runId){
 if(!uuid(runId))fail();const relative='output/capture-staging/run-'+runId,report=json(root,relative+'/capture-report.json'),provenance=json(root,relative+'/capture.provenance.json');
 validateProvenance(provenance,root);if(report.captureStatus!=='completed'||report.runId!==runId||provenance.execution?.runId!==runId)fail();
 const manifestPath=relative+'/outputs/visual-manifest.json',manifestBytes=stableVisualFile(root,manifestPath,VISUAL_LIMITS.jsonBytes),entry=report.outputs.find(item=>item.path===manifestPath);if(!entry||entry.sha256!==hash(manifestBytes))fail();
 const manifest=JSON.parse(manifestBytes.toString('utf8'));
 if(manifest.schema!=='ybh-visual-run/v1'||manifest.synthetic!==true||manifest.passed!==true||manifest.visualAcceptance!=='pending-manual-review'||!object(manifest.environment)||manifest.environmentHash!==environmentHash(manifest.environment)||manifest.environment.clock!==VISUAL_CLOCK||manifest.build?.sourceClean!==true||manifest.build?.bundleVerification!=='final-files'||!hex(manifest.build?.fixtureDigest)||manifest.environment.fixtureDigest!==manifest.build.fixtureDigest||!/^([a-f0-9]{40})$/.test(manifest.build?.sourceCommit))fail();
 manifest.environment=environment(manifest.environment);manifest.build=buildTrace(manifest.build);manifest.cases=validateCases(manifest.cases);
 for(const item of manifest.cases){const file=relative+'/outputs/'+item.file,bytes=stableVisualFile(root,file,VISUAL_LIMITS.imageBytes),output=report.outputs.find(row=>row.path===file);if(!output||output.sha256!==item.sha256||hash(bytes)!==item.sha256)fail();const info=await image(bytes);if(info.width!==item.width||info.height!==item.height)fail();}
 return {relative,manifest,provenance};
}
export async function approveVisualBaseline({root,runId,reviewPath,id}){
 if(typeof id!=='string'||!/^[a-z0-9][a-z0-9-]{0,63}$/.test(id)||typeof reviewPath!=='string'||!reviewPath.startsWith('output/'))fail();
 const run=await readVisualRun(root,runId),review=json(root,reviewPath);
 if(review.schema!=='ybh-visual-review/v1'||review.runId!==runId||review.environmentHash!==run.manifest.environmentHash||review.reviewer!=='agent-direct-image-review'||!Array.isArray(review.cases)||review.cases.length!==run.manifest.cases.length)fail();
 for(const item of run.manifest.cases){const matches=review.cases.filter(r=>r.id===item.id&&r.sha256===item.sha256);if(matches.length!==1||matches[0].verdict!=='accept'||typeof matches[0].note!=='string'||!matches[0].note.trim()||matches[0].note.length>2000)fail();}
 // Exclusive version allocation: there is deliberately no replace/update flag.
 const target=directory(root,['tests','visual-baselines',id],true);
 for(const item of run.manifest.cases)writeFileSync(path.join(target,item.file),stableVisualFile(root,run.relative+'/outputs/'+item.file,VISUAL_LIMITS.imageBytes),{flag:'wx'});
 const reviewed={schema:review.schema,runId,environmentHash:review.environmentHash,reviewer:review.reviewer,cases:review.cases.map(({id,sha256,verdict,note})=>({id,sha256,verdict,note}))};
 const baseline={schema:'ybh-visual-baseline/v1',id,approvedAt:new Date().toISOString(),sourceRunId:runId,provenanceRecordId:run.provenance.recordId,environment:run.manifest.environment,environmentHash:run.manifest.environmentHash,sourceBuild:run.manifest.build,cases:run.manifest.cases,review:reviewed,assurance:'manual-synthetic-visual-review-and-file-integrity',rights:'unknown-inherited-existing-fixture-assets'};
 writeFileSync(path.join(target,'baseline.json'),JSON.stringify(baseline,null,2)+'\n',{flag:'wx'});return {id,path:'tests/visual-baselines/'+id+'/baseline.json',cases:baseline.cases.length};
}
export async function compareVisualRun({root,runId,baselineId}){
 if(typeof baselineId!=='string'||!/^[a-z0-9][a-z0-9-]{0,63}$/.test(baselineId))fail();const run=await readVisualRun(root,runId),relative='tests/visual-baselines/'+baselineId,baseline=json(root,relative+'/baseline.json');
 if(baseline.schema!=='ybh-visual-baseline/v1'||baseline.id!==baselineId||baseline.environmentHash!==environmentHash(baseline.environment))fail();validateCases(baseline.cases);
 if(baseline.environmentHash!==run.manifest.environmentHash||JSON.stringify(baseline.cases.map(c=>c.id))!==JSON.stringify(run.manifest.cases.map(c=>c.id)))return {outcome:'incompatible',meaning:'환경/fixture/사례가 달라 시각 비교를 수행하지 않았습니다. 통과가 아닙니다.',baselineId,runId};
 const diffId='run-'+randomUUID(),target=directory(root,['output','visual-diffs',diffId],true),cases=[];
 for(const candidate of run.manifest.cases){const approved=baseline.cases.find(c=>c.id===candidate.id),before=stableVisualFile(root,relative+'/'+approved.file,VISUAL_LIMITS.imageBytes);if(hash(before)!==approved.sha256)fail();const after=stableVisualFile(root,run.relative+'/outputs/'+candidate.file,VISUAL_LIMITS.imageBytes),difference=await pngDifference(before,after);if(difference.diff)writeFileSync(path.join(target,candidate.id+'-diff.png'),difference.diff,{flag:'wx'});cases.push({id:candidate.id,compatible:difference.compatible,changedPixels:difference.changedPixels,totalPixels:difference.totalPixels});}
 const outcome=cases.every(c=>c.compatible&&c.changedPixels===0)?'match':'different',report={schema:'ybh-visual-comparison/v1',outcome,baselineId,runId,environmentHash:baseline.environmentHash,cases,manualDifferenceJudgement:outcome==='match'?'no-pixel-difference':'required',baselineModified:false};
 writeFileSync(path.join(target,'comparison.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});return {...report,path:'output/visual-diffs/'+diffId+'/comparison.json'};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const [command,...args]=process.argv.slice(2),options={};for(let i=0;i<args.length;i+=2){if(!['--run','--review','--id','--baseline'].includes(args[i])||!args[i+1]||Object.hasOwn(options,args[i]))fail();options[args[i]]=args[i+1];}
  const root=process.cwd(),result=command==='approve'?await approveVisualBaseline({root,runId:options['--run'],reviewPath:options['--review'],id:options['--id']}):command==='compare'?await compareVisualRun({root,runId:options['--run'],baselineId:options['--baseline']}):fail();console.log(JSON.stringify(result));if(result.outcome==='different')process.exitCode=2;else if(result.outcome==='incompatible')process.exitCode=3;
 }catch{console.error('Visual identity/review/bounds check failed; no baseline replacement was performed.');process.exitCode=1;}
}
