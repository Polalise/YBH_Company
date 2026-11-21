import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm,realpath,link,lstat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {normalize} from '../server/normalize.ts';
import {normalizeClaude} from '../server/claude.ts';
import {observedFileWork,physicalFileIdentity,fileWorkBinding,verifyObservedFileBinding,FileWorkReader} from '../server/file-work.ts';
import {recordedFileOverlaps,validObservedFileWork,validRecordedFileReport} from '../shared/file-work.ts';
import {snapshotObservationBoundary,publicObservation} from '../shared/observation-boundary.mjs';
import type {Observation,Session} from '../shared/contracts.ts';
const at=new Date().toISOString();
const base:Session={id:'s',provider:'codex',projectId:'p',checkout:'',version:'fixture',phase:'active',activity:'editing',summary:'',lastEventAt:at,lastObservedAt:at,activeTools:{call:'editing'}};
const event=(extra:Partial<Observation>={}):Observation=>({key:'start',sessionId:'s',projectId:'p',kind:'tool.started',occurredAt:at,observedAt:at,turnId:'turn',toolId:'call',activity:'editing',summary:'',evidence:{source:'rollout',file:'fixture.jsonl',lineOffset:0,historical:false},...extra});
test('opt-in live absolute targets produce bounded physical proof without paths, contents or retroactive inference',async t=>{
 const root=await mkdtemp(path.join(tmpdir(),'office-file-work-'));t.after(async()=>{assert(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep));await rm(root,{recursive:true,force:true});});const checkout=await realpath(root),file=path.join(checkout,'private.txt');await writeFile(file,'PRIVATE_SOURCE_CANARY');const session={...base,checkout},record={type:'event_msg',timestamp:at,payload:{type:'item_started',item:{type:'FileChange',id:'call',changes:{[file]:{type:'update'}}}}};
 const context={session,key:'start',file:'source.jsonl',offset:0,historical:false};const normalized=normalize(record,context)!;assert.equal(normalized.fileWork,undefined);normalized.fileWork=await observedFileWork(record,session,normalized,true);assert(normalized.fileWork);assert(validObservedFileWork(normalized.fileWork));assert.equal(normalized.fileWork.basis,'absolute-target');assert(!JSON.stringify(normalized.fileWork).includes(checkout));assert(!JSON.stringify(normalized.fileWork).includes('PRIVATE_SOURCE_CANARY'));assert.equal(normalized.fileWork.physicalIdentities[0],physicalFileIdentity(await lstat(file,{bigint:true})));
 assert.equal(await observedFileWork(record,session,normalized,false),undefined);assert.equal(await observedFileWork(record,session,{...normalized,evidence:{...normalized.evidence,historical:true}},true),undefined);
 for(const timestamp of [undefined,'invalid',new Date(Date.parse(at)-180000).toISOString(),new Date(Date.parse(at)+60000).toISOString()])assert.equal(await observedFileWork({...record,timestamp},session,normalized,true),undefined);
 const relative=structuredClone(record);relative.payload.item.changes={'private.txt':{type:'update'}} as any;assert.equal(await observedFileWork(relative,session,normalized,true),undefined);
 const outside={...record,payload:{...record.payload,item:{...record.payload.item,changes:{[path.join(path.dirname(checkout),'outside.txt')]:{}}}}};assert.equal(await observedFileWork(outside,session,normalized,true),undefined);
 const claude={...session,id:'claude:s',provider:'claude' as const},claudeRecord={type:'assistant',sessionId:'s',cwd:checkout,timestamp:at,message:{content:[{type:'tool_use',id:'call',name:'Edit',input:{file_path:file,old_string:'PRIVATE_SOURCE_CANARY',new_string:'PRIVATE_REPLACEMENT_CANARY'}}]}};const converted=normalizeClaude(claudeRecord,{...context,session:claude}).find(e=>e.kind==='tool.started')!;converted.fileWork=await observedFileWork(claudeRecord,claude,converted,true);assert(converted.fileWork);assert.equal(converted.fileWork.physicalIdentities[0],normalized.fileWork.physicalIdentities[0]);
 const explicit=structuredClone(claudeRecord);explicit.message.content[0].input={file_path:'private.txt',cwd:checkout} as any;assert.equal((await observedFileWork(explicit,claude,converted,true))?.basis,'explicit-cwd');
 const publicSnapshot=snapshotObservationBoundary({sessions:[session],events:[normalized],lastSeq:1});assert.equal(publicSnapshot.events[0].fileWork,undefined);assert.equal(publicObservation(normalized).fileWork,undefined);assert(normalized.fileWork,'projection cannot mutate persisted proof');
});
test('same basename across checkout folders stays separate, hardlinks match, and recreation changes file generation identity',async t=>{
 const root=await mkdtemp(path.join(tmpdir(),'office-file-generation-'));t.after(async()=>{assert(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep));await rm(root,{recursive:true,force:true});});await mkdir(path.join(root,'one'));await mkdir(path.join(root,'two'));const one=await realpath(path.join(root,'one')),two=await realpath(path.join(root,'two')),a=path.join(one,'same.txt'),b=path.join(two,'same.txt');await writeFile(a,'a');await writeFile(b,'b');const get=(checkout:string,file:string)=>observedFileWork({timestamp:at,payload:{item:{type:'FileChange',id:'call',changes:{[file]:{}}}}},{...base,checkout},event(),true);
 const first=await get(one,a),second=await get(two,b);assert(first&&second);assert.notEqual(first.physicalIdentities[0],second.physicalIdentities[0]);await link(a,path.join(two,'alias.txt'));assert.equal((await get(two,path.join(two,'alias.txt')))!.physicalIdentities[0],first.physicalIdentities[0]);await rm(a);await writeFile(a,'replacement');assert.notEqual((await get(one,a))!.physicalIdentities[0],first.physicalIdentities[0]);
});
test('recorded interval overlap is bounded, cross-session and distinct from inferred current editing',()=>{
 const proof={schema:'ybh-file-work/v1' as const,scope:'local-observed-target' as const,checkoutIdentity:'c'.repeat(64),physicalIdentities:['f'.repeat(64)],checkedAt:at,basis:'absolute-target' as const,limited:false},stamp=(ms:number)=>new Date(Date.parse(at)+ms).toISOString();
 const start=(seq:number,sessionId:string,ms:number)=>{const e=event({key:`${sessionId}-${seq}`,sessionId,occurredAt:stamp(ms)});return {...e,fileWork:{...proof,eventBinding:fileWorkBinding(e)},seq};};const end=(seq:number,sessionId:string,ms:number,turnId='turn')=>({...event({key:`end-${seq}`,kind:'tool.completed',sessionId,occurredAt:stamp(ms),activity:'neutral',turnId}),seq});
 const sessions=[{...base,turnId:'turn',checkoutIdentity:proof.checkoutIdentity},{...base,id:'s2',turnId:'turn',checkoutIdentity:proof.checkoutIdentity}],rows=[start(1,'s',0),start(2,'s2',10),end(3,'s',20),end(4,'s2',30)];
 const analyze=(source:unknown[],actors=sessions)=>recordedFileOverlaps(source,'p',actors,'s',['f'.repeat(64)],proof.checkoutIdentity,verifyObservedFileBinding);
 let result=analyze(rows);assert(validRecordedFileReport(result));assert.equal(result.overlaps[0].kind,'recorded-duration');assert.equal(result.actualEditing,'unverified');assert.equal(result.partial,true);
 result=analyze(rows.slice(0,2));assert.equal(result.overlaps[0].kind,'open-call-records');assert.equal(analyze(rows.slice(0,2),sessions.map(s=>({...s,activeTools:{}}))).overlaps.length,0);
 const separate=structuredClone(rows);separate[1].fileWork!.physicalIdentities=['e'.repeat(64)];assert.equal(analyze(separate).overlaps.length,0);
 const late=[...rows.slice(0,2),end(3,'s',20,'old-turn')];result=analyze(late);assert.equal(result.intervals[0].endedAt,undefined);assert.equal(result.unconfirmed,1);
 const duplicate=[...rows.slice(0,2),start(3,'s',15),end(4,'s',20)];assert.equal(analyze(duplicate).overlaps.length,0);
 const replay=rows.map(r=>({...r,evidence:{...r.evidence,historical:true}}));assert.equal(analyze(replay).intervals.length,0);
 for(const modify of [(v:any[])=>{v[0].evidence.source='claude';},(v:any[])=>{v[0].fileWork.checkedAt=stamp(1);},(v:any[])=>{v[0].key='transplanted';},(v:any[])=>{v[0].toolId='transplanted';},(v:any[])=>{v[0].fileWork.checkoutIdentity='d'.repeat(64);}]){const invalid=structuredClone(rows);modify(invalid);assert.equal(analyze(invalid).overlaps.length,0);assert(analyze(invalid).unconfirmed>0);}
 assert.equal(analyze(rows,[...sessions,sessions[0]]).overlaps.length,0);assert.equal(analyze(rows,sessions.map(s=>({...s,checkoutIdentity:'e'.repeat(64)}))).overlaps.length,0);assert.equal(recordedFileOverlaps(rows,'p',sessions,'s',['f'.repeat(64)],undefined,verifyObservedFileBinding).overlaps.length,0);
});
test('optional async reader times out without dropping events and holds its single worker until the blocked IO settles',async()=>{
 const session={...base,checkout:process.cwd()},record={timestamp:at,payload:{item:{type:'FileChange',id:'call',changes:{[path.join(process.cwd(),'fixture.txt')]:{}}}}},events=[event()];let release!:()=>void,inspections=0;
 const blocked=new Promise<void>(r=>{release=r;}),reader=new FileWorkReader({enabled:true,timeoutMs:10,admit:async()=>true,inspect:async()=>{inspections++;if(inspections===1)await blocked;return undefined;}});
 assert.equal(await reader.read(record,events,session,{} as any),events);assert.equal(inspections,1);assert.equal(await reader.read(record,events,session,{} as any),events);assert.equal(inspections,1);release();await new Promise(r=>setImmediate(r));assert.equal(await reader.read(record,events,session,{} as any),events);assert.equal(inspections,2);
});
