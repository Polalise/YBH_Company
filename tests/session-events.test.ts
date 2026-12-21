import assert from 'node:assert/strict';
import test from 'node:test';
import type {Session,Snapshot} from '../shared/contracts.ts';
import {latestOwnedWork,sessionEventDisplay} from '../src/session-events.ts';

type Row=Snapshot['events'][number];
const at=(n:number)=>new Date(Date.UTC(2024,1,29,0,0,n)).toISOString();
const codex:Session={id:'a',projectId:'p',provider:'codex',checkout:'fixture',version:'fixture',phase:'returned',activity:'neutral',summary:'session',lastEventAt:at(60),lastObservedAt:at(61),activeTools:{}};
const claude:Session={...codex,id:'b',provider:'claude',manualProfile:{id:'staff',name:'직원',role:'검토',source:'manual'}};
const file={kind:'file' as const,name:'한글.md'},web={kind:'web' as const,name:'문서',url:'https://example.org/docs'};
const row=(seq:number,owner=codex):Row=>({
 seq,key:'k'+seq,sessionId:owner.id,projectId:owner.projectId,occurredAt:at(seq),observedAt:at(seq+1),
 kind:'tool.started',activity:'reading',summary:'요청',detail:{label:'target-'+seq,targets:[file]},
 evidence:{source:owner.provider==='claude'?'claude':'rollout',file:'fixture.jsonl',lineOffset:0,historical:false},
});
const older=row(1),candidate=row(2),healthy=row(3,claude);

function checkDamaged(patch:Record<string,unknown>){
 const bad={...candidate,...patch} as Row;
 for(const events of [[older,bad,healthy],[healthy,bad,older]]){
  const view=sessionEventDisplay([codex,claude],events);
  assert.equal(view.latest.has(codex.id),false,JSON.stringify(patch));
  assert.equal(view.latest.get(claude.id),healthy);
  assert.deepEqual(view.labels.get(codex.id),['target-1']);
  assert.deepEqual(view.desktopTimeline('p',codex),[older]);
  assert.deepEqual(view.mobileTimeline([codex]).history,[older]);
 }
}

test('a broken latest candidate never promotes a past target on either surface',()=>{
 for(const key of ['',null,12,' padded','line\nbreak','a\u200bb','x'.repeat(1001)])checkDamaged({key});
 for(const field of ['occurredAt','observedAt'])for(const time of [42,null,'invalid','2026-02-29T00:00:00Z','2024-02-30T09:00:00+09:00','2024-03-01','2024-02-29T24:00:00Z'])checkDamaged({[field]:time});
 for(const detail of [null,[],{},false,{label:'ok'},...['',' ',42,'bad\nlabel','a\u202eb'].map(label=>({label,targets:[]})),
  {label:'ok',targets:[],stage:'constructor'},{label:'ok',targets:[],stage:['testing']},{label:'ok',targets:[],limited:1},
  ...[null,{},[null],[{kind:'other',name:'x'}],[{...file,url:web.url}],[{kind:'web',name:'x'}],[file,file,file,file],
   ...['','  ',{},'a\u0000b'].map(name=>[file,{...web,name}])].map(targets=>({label:'ok',targets}))])checkDamaged({detail});
});

test('only absolute HTTP(S) web targets without user information, query or fragment are offered',()=>{
 for(const url of [null,42,'','//example.org','javascript:void(0)','file:///docs','https:example.org','http:///example.org',
  'https://u@example.org','https://@example.org','https://example.org:99999','https://example.org\\test','https://ex ample.org',
  'https://example.org/?q','https://example.org/#ref','https://example.org/?','https://example.org/#']){
  checkDamaged({detail:{label:'damaged',targets:[file,{...web,url}]}});
 }
});

test('latest work accepts three targets, optional fields, real offsets and results without detail',()=>{
 const detail={label:'파일 및 문서',targets:[file,web,{...web,url:'http://example.org/other'}],limited:true,stage:'testing' as const};
 const valid={...candidate,occurredAt:'2024-02-29T09:00:02.123456789+09:00',detail};
 const result={...row(4),kind:'tool.completed' as const,detail:undefined};
 const events=[valid,older,result,healthy],before=structuredClone(events);
 const view=sessionEventDisplay([codex,claude],events);
 assert.equal(view.latest.get(codex.id),valid);
 assert.equal(view.latest.get(claude.id),healthy);
 assert.deepEqual(view.desktopTimeline('p',codex),[result,older,valid]);
 assert.deepEqual(view.mobileTimeline([codex]).history,[result,valid,older]);
 assert.deepEqual(events,before);
 const withoutSeq=events.map(({seq,...event})=>event);
 assert.equal(latestOwnedWork([codex],withoutSeq).get(codex.id),withoutSeq[0]);
 assert.equal(latestOwnedWork([codex],[...withoutSeq,{...valid,key:older.key}]).size,0);
});

test('malformed event fields, sequence and evidence cannot supply timeline rows or search labels',()=>{
 for(const seq of [0,-1,1.5,Number.MAX_SAFE_INTEGER+1,'2',undefined])checkDamaged({seq});
 for(const patch of [{activity:'unknown'},{activity:'toString'},{outcome:'ok'},{summary:{}},{summary:' '},{tool:null},{toolId:3},{turnId:[]}])checkDamaged(patch);
 for(const patch of [{file:''},{file:{}},{lineOffset:-1},{lineOffset:1.5},{historical:'false'},{occurredAtSource:'guess'}]){
  checkDamaged({evidence:{...candidate.evidence,...patch}});
 }
});

test('both collision partners are removed before filtering, search covers valid rows beyond the display caps',()=>{
 const valid=Array.from({length:36},(_,i)=>row(i+10));
 const badKey={...row(46),key:older.key},badSeq={...row(47),seq:candidate.seq};
 const events=[older,candidate,...valid,badKey,badSeq,healthy];
 const view=sessionEventDisplay([codex,claude],events);
 assert.deepEqual(view.labels.get(codex.id),valid.map(e=>e.detail!.label));
 assert.equal(view.latest.has(codex.id),false);
 assert.equal(view.latest.get(claude.id),healthy);
 const expected=valid.slice(1).reverse();
 assert.deepEqual(view.desktopTimeline('all',codex),expected);
 assert.deepEqual(view.mobileTimeline([codex]),{history:expected,recent:expected.slice(0,5)});
 const broken={...badKey,sessionId:claude.id,evidence:{...healthy.evidence,historical:null}} as unknown as Row;
 assert.deepEqual(sessionEventDisplay([codex,claude],[older,broken]).mobileTimeline([codex]).history,[]);
});

test('only owned general events and supported provider hooks reach either surface',()=>{
 const hook=(seq:number,owner:Session,kind:Row['kind']):Row=>({...row(seq,owner),kind,detail:undefined,evidence:{...older.evidence,source:'hook'}});
 const permission=hook(4,claude,'permission.requested'),end=hook(5,codex,'session.ended');
 const rejected=[{...older,projectId:'q'},{...older,evidence:healthy.evidence},{...older,evidence:null},hook(6,codex,'permission.requested'),
  hook(7,claude,'tool.started'),...['agent.progress','usage.observed','quota.exceeded','other','turn.started'].map((kind,i)=>({...row(10+i),kind}))];
 const view=sessionEventDisplay([codex,claude],[older,permission,end,...rejected] as Row[]);
 assert.deepEqual(view.desktopTimeline('all'),[end,permission,older]);
 assert.deepEqual(view.mobileTimeline([codex,claude]).history,[end,permission,older]);
 assert.deepEqual(view.labels.get(codex.id),['target-1']);
 assert.equal(view.latest.get(codex.id),older);
 assert.equal(sessionEventDisplay([codex,codex],[older]).labels.size,0);
 assert.equal(sessionEventDisplay([{...codex,provider:'work'}],[older]).latest.size,0);
});
