import {test} from 'node:test';import assert from 'node:assert/strict';import {fileOverlapModel} from '../src/file-overlap-model.ts';import {publicFileOperationEvent} from '../shared/file-operation-identity.mjs';import type {Observation,Session} from '../shared/contracts.ts';
const now=Date.parse('2026-11-11T16:00:00.000Z'),at=(seconds:number)=>new Date(now+seconds*1000).toISOString(),hash=(n:number)=>n.toString(16).padStart(64,'0');
const session=(id:string,extra:object={})=>({id,projectId:'p',provider:'claude',checkout:'PRIVATE_CURRENT_CHECKOUT',historyLimited:true,...extra} as Session);
function span(id:string,startSeq:number,start=-10,end=-1,fileId=hash(1),repositoryFileId=hash(2),checkoutId=hash(3),call='edit-1'){
 const from={seq:startSeq,key:id+':start:'+startSeq,sessionId:id,projectId:'p',kind:'tool.started',tool:'Edit',toolId:call,activity:'editing',occurredAt:at(start-0.1),observedAt:at(start),summary:'request',sourceStreamId:hash(99),evidence:{source:'claude',file:'fixture.jsonl',lineOffset:startSeq,historical:false}} as Observation&{seq:number};
 from.fileOperationIdentity={schema:'ybh-file-operation-identity/v1',basis:'explicit-record-path-at-ingest',eventKey:from.key,sessionId:id,projectId:'p',resolvedAt:at(start+0.1),limited:false,files:[{fileId,repositoryFileId,checkoutId}]};
 const to={...from,seq:startSeq+1,key:id+':end:'+startSeq,kind:'tool.completed',tool:undefined,activity:'neutral',occurredAt:at(end-0.1),observedAt:at(end),outcome:'unknown',fileOperationIdentity:undefined} as Observation&{seq:number};
 return [from,to];
}
const input=(events=[...span('a',1),...span('b',3,-8,-2)],extra:object={})=>({sessionId:'a',workspace:'F:/fixture',lastSeq:10000,observing:true,sessions:[session('a'),session('b')],events,now,...extra});
const ready=(value:ReturnType<typeof fileOverlapModel>)=>{assert(value.available);return value;};
test('same physical file and distinct sessions compare explicit received spans with fixed partial limits',()=>{
 const model=ready(fileOverlapModel(input()));assert.equal(model.basis,'received-request-result-span');assert.equal(model.matches,1);assert.equal(model.partial,true);assert.equal(model.windowSeconds,60);assert.deepEqual([model.rows[0].from,model.rows[0].to],[at(-8),at(-2)]);assert.equal(model.rows[0].selected.outcome,'unknown');assert.doesNotMatch(JSON.stringify(model),/PRIVATE|fixture.jsonl|checkout/);
});
test('same logical path in different linked checkouts is explicitly excluded from physical overlap',()=>{
 const model=ready(fileOverlapModel(input([...span('a',1),...span('b',3,-8,-2,hash(8),hash(2),hash(9))])));assert.equal(model.matches,0);assert.equal(model.differentCheckoutMatches,1);
});
test('same filename without canonical IDs, different folder IDs or same session never become file overlap',()=>{
 for(const rows of [[...span('a',1),...span('b',3,-8,-2,hash(8),hash(9))],[...span('a',1),...span('a',3,-8,-2,hash(1),hash(2),hash(3),'edit-2')]])assert.equal(ready(fileOverlapModel(input(rows))).matches,0);
 const rows=input().events;for(const r of rows){delete r.fileOperationIdentity;r.detail={label:'same.ts',targets:[{kind:'file',name:'same.ts'}]};}assert.equal(ready(fileOverlapModel(input(rows))).matches,0);
});
test('missing result is unconfirmed regardless of current active phase or active tools',()=>{
 const rows=[span('a',1)[0],...span('b',3)],model=ready(fileOverlapModel(input(rows,{sessions:[session('a',{phase:'active',activeTools:{'edit-1':'editing'}}),session('b')]})));assert.equal(model.selectedSpans,0);assert.equal(model.matches,0);assert(model.unconfirmed>0);
});
test('call IDs do not pair across source files, rewrite epochs or session owners',()=>{
 const rows=span('a',1);rows[1].sourceStreamId=hash(88);assert.equal(ready(fileOverlapModel(input(rows))).selectedSpans,0);
 rows[1].sourceStreamId=rows[0].sourceStreamId;rows[1].sessionId='b';assert.equal(ready(fileOverlapModel(input(rows))).selectedSpans,0);
});
test('duplicate starts, duplicate results, reused calls and duplicate seq/key remain ambiguous',()=>{
 for(const kind of ['tool.started','tool.completed']){const rows=input().events,copy=structuredClone(rows[kind==='tool.started'?0:1]);copy.seq=10;copy.key='extra';rows.push(copy);const m=ready(fileOverlapModel(input(rows)));assert.equal(m.selectedSpans,0);assert.equal(m.matches,0);}
 const rows=input().events;assert.deepEqual(fileOverlapModel(input([...rows,rows[0]])),{available:false,reason:'ambiguous-events'});
 const copy=structuredClone(rows[0]);copy.key='different-key';assert.deepEqual(fileOverlapModel(input([...rows,copy])),{available:false,reason:'ambiguous-events'});
});
test('clock reversal missing future stale zero-length spans and seq reversal cannot establish intervals',()=>{
 for(const patch of [{occurredAt:'invalid'},{observedAt:at(1)},{observedAt:at(-11)},{observedAt:at(-10)},{seq:0},{seq:10001},{seq:1,key:'reverse'}]){
  const rows=input().events;Object.assign(rows[1],patch);const model=fileOverlapModel(input(rows));assert(!model.available||model.selectedSpans===0);
 }
 const rows=[...span('a',1,-70,-65),...span('b',3)];assert.equal(ready(fileOverlapModel(input(rows))).selectedSpans,0);
});
test('historical unsupported source partial identities malformed stream and unsafe call IDs stay unconfirmed',()=>{
 for(const patch of [{evidence:{source:'claude',file:'f',lineOffset:0,historical:true}},{evidence:{source:'hook',historical:false}},{sourceStreamId:'bad'},{toolId:'token:PRIVATE'},{outcome:undefined}]){
  const rows=input().events;Object.assign(rows[1],patch);assert.equal(ready(fileOverlapModel(input(rows))).selectedSpans,0);
 }
 const rows=input().events;rows[0].fileOperationIdentity!.limited=true;assert.equal(ready(fileOverlapModel(input(rows))).selectedSpans,0);
});
test('project/provider changes duplicate ownership disconnected or missing workspace refuse scope',()=>{
 for(const extra of [{observing:false},{workspace:''},{sessionId:'missing'},{sessions:[session('a'),session('a'),session('b')]},{sessions:[session('a',{provider:'codex'}),session('b')]},{lastSeq:-1}])assert.equal(fileOverlapModel(input(undefined,extra)).available,false);
 for(const extra of [{sessions:[session('a'),session('b',{projectId:'other'})]},{sessions:[session('a'),session('b',{provider:'work'})]}])assert.equal(ready(fileOverlapModel(input(undefined,extra))).matches,0);
});
test('physical identity with inconsistent checkout/repository binding is withheld',()=>{
 const m=ready(fileOverlapModel(input([...span('a',1),...span('b',3,-8,-2,hash(1),hash(20))])));assert.equal(m.matches,0);assert(m.unconfirmed>0);
});
test('nonoverlapping or merely touching received intervals never become positive overlap',()=>{
 for(const start of [-1,0])assert.equal(ready(fileOverlapModel(input([...span('a',1,-10,-5),...span('b',3,start,start+0.5)]))).matches,0);
 const m=ready(fileOverlapModel(input([...span('a',1,-10,-5),...span('b',3,-5,-1)])));assert.equal(m.matches,0);
});
test('failed results remain outcome records and never become file-edit success or completion',()=>{
 const rows=input().events;rows[1].outcome='failed';const m=ready(fileOverlapModel(input(rows)));assert.equal(m.matches,1);assert.equal(m.rows[0].selected.outcome,'failed');assert(!Object.hasOwn(m,'completed'));
});
test('received-order permutation gives identical advisory and frozen data remains unchanged',()=>{
 const data=input(),before=JSON.stringify(data);for(const r of data.events){Object.freeze(r.evidence);Object.freeze(r);}Object.freeze(data.events);Object.freeze(data.sessions);
 const m=fileOverlapModel(data);assert.deepEqual(fileOverlapModel({...data,events:[...data.events].reverse()}),m);assert.equal(JSON.stringify(data),before);
});
test('display top20 retains complete count and truncation is deterministic',()=>{
 const events=span('a',1),sessions=[session('a')];for(let i=0;i<25;i++){const id='other-'+i;sessions.push(session(id));events.push(...span(id,3+i*2,-8,-2));}
 const m=ready(fileOverlapModel(input(events,{sessions})));assert.equal(m.matches,25);assert.equal(m.rows.length,20);assert.deepEqual(fileOverlapModel(input([...events].reverse(),{sessions})),m);
});
test('input and operation bounds fail closed instead of silently analyzing a prefix',()=>{
 assert.deepEqual(fileOverlapModel(input(Array(10001).fill(null) as any)),{available:false,reason:'shape'});
 const events=[] as ReturnType<typeof span>,sessions=[] as Session[];for(let i=0;i<301;i++){const id=i===0?'a':'x'+i;sessions.push(session(id));events.push(...span(id,i*2+1));}
 assert.deepEqual(fileOverlapModel(input(events,{sessions})),{available:false,reason:'operation-limit'});
});
test('stream projector allows only bounded live Claude hashes on start/result and strips raw or unsupported metadata',()=>{
 const event=span('a',1)[1];assert.equal(publicFileOperationEvent(event).sourceStreamId,hash(99));
 for(const patch of [{sourceStreamId:'PRIVATE_PATH_CANARY'},{evidence:{...event.evidence,historical:true}},{evidence:{...event.evidence,source:'hook'}}])assert.equal(publicFileOperationEvent({...event,...patch}).sourceStreamId,undefined);
});
