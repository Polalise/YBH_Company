import assert from 'node:assert/strict';
import test from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {toolDetail,webDetail} from '../server/work-detail.ts';
import type {Session,Snapshot} from '../shared/contracts.ts';
import {ActivityKindFilter} from '../src/ActivityKindFilter.tsx';
import {activityTimeLabel,latestOwnedWork,sessionEventDisplay} from '../src/session-events.ts';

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

test('both timelines distinguish Codex tool time sources independently of restoration and sort order',()=>{
 const observed:Row={...candidate,observedAt:candidate.occurredAt,evidence:{...candidate.evidence,historical:true,occurredAtSource:'observed'}};
 const recorded:Row={...older,kind:'tool.completed',observedAt:at(10),evidence:{...older.evidence,occurredAtSource:'recorded'}};
 const missing=row(4);
 const view=sessionEventDisplay([codex,claude],[recorded,missing,observed,healthy]);
 for(const {rows} of [view.desktopTimeline('p'),view.mobileTimeline([codex,claude])]){
  assert.deepEqual(rows,[missing,healthy,observed,recorded]);
  assert.deepEqual(rows.map(activityTimeLabel),[
   '새 기록 수신 · 시각 출처 미제공','새 기록 수신','기록 복원 · 수신 시각 대체','새 기록 수신 · 기록 시각',
  ]);
 }
 assert.equal(activityTimeLabel({...older,kind:'turn.started',detail:undefined}),'새 기록 수신');
});

function checkDamaged(patch:Record<string,unknown>){
 const bad={...candidate,...patch} as Row;
 for(const events of [[older,bad,healthy],[healthy,bad,older]]){
  const view=sessionEventDisplay([codex,claude],events);
  assert.equal(view.latest.has(codex.id),false,JSON.stringify(patch));
  assert.equal(view.latest.get(claude.id),healthy);
  assert.deepEqual(view.labels.get(codex.id),['target-1']);
  assert.deepEqual(view.desktopTimeline('p',codex).rows,[older]);
  assert.deepEqual(view.mobileTimeline([codex]).rows,[older]);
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
 assert.deepEqual(view.desktopTimeline('p',codex).rows,[result,valid,older]);
 assert.deepEqual(view.mobileTimeline([codex]).rows,[result,valid,older]);
 assert.deepEqual(events,before);
 const withoutSeq=events.map(({seq,...event})=>event);
 assert.equal(latestOwnedWork([codex],withoutSeq).get(codex.id),withoutSeq[0]);
 assert.equal(latestOwnedWork([codex],[...withoutSeq,{...valid,key:older.key}]).size,0);
});

const path='docs/👩‍💻.md',title='개발자 👩‍💻 안내',clipped='a'.repeat(99)+' ';
for(const [example,name,detail] of [
 ['emoji path',path,toolDetail('read_file',{path},codex.checkout)],
 ['emoji web title',title,webDetail({results:[{url:web.url,title}]})],
 ['space at the truncation boundary',clipped,toolDetail('read_file',{path:clipped+'notes.md'},codex.checkout)],
] as const)test('R1: retained work stays visible and searchable with '+example,()=>{
 assert.ok(detail);
 assert.equal(detail.targets[0].name,name);
 assert.ok(detail.label.includes(name));
 for(const owner of [codex,claude]){
  const current:Row={...row(1,owner),detail},next=row(2,owner);
  const view=sessionEventDisplay([owner],[current]);
  assert.equal(view.latest.get(owner.id),current);
  assert.deepEqual(view.labels.get(owner.id),[detail.label]);
  assert.deepEqual(view.desktopTimeline('p',owner).rows,[current]);
  assert.deepEqual(view.mobileTimeline([owner]).rows,[current]);
  assert.equal(sessionEventDisplay([owner],[current,next]).latest.get(owner.id),next);
 }
});

test('R1: identifiers stay strict and blank, control or directional display text is rejected',()=>{
 for(const key of [path,clipped])checkDamaged({key});
 for(const label of ['\u200b','a\u0000b','a\u0085b','a\u061cb','a\u200fb','a\u202eb','a\u2067b']){
  checkDamaged({detail:{label,targets:[]}});
  checkDamaged({detail:{label:'ok',targets:[{...file,name:label}]}});
 }
});

test('R2: latest work and both timelines compare sub-millisecond instants across offsets and receipt orders',()=>{
 for(const [later,earlier] of [
  ['2024-02-29T00:00:00.123900000Z','2024-02-29T00:00:00.123100000Z'],
  ['2024-02-28T19:00:00.1239-05:00','2024-02-29T09:00:00.1231+09:00'],
  ['2024-02-29T09:00:00.123000001+09:00','2024-02-29T00:00:00.123Z'],
 ]){
  for(const newestFirst of [true,false]){
   const newest={...row(newestFirst?1:2),occurredAt:later},past={...row(newestFirst?2:1),occurredAt:earlier};
   const events=newestFirst?[newest,past]:[past,newest];
   const view=sessionEventDisplay([codex],events);
   assert.equal(view.latest.get(codex.id),newest);
   assert.deepEqual(view.mobileTimeline([codex]),{rows:[newest,past],matched:2,omitted:0,recent:[newest,past]});
   assert.deepEqual(view.desktopTimeline('p',codex).rows,[newest,past]);
  }
 }
 const same={...candidate,occurredAt:'2024-02-29T09:00:01.000000000+09:00'};
 const tied=sessionEventDisplay([codex],[older,same]);
 assert.equal(tied.latest.get(codex.id),same);
 assert.deepEqual(tied.mobileTimeline([codex]).rows,[same,older]);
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
 assert.deepEqual(view.desktopTimeline('all',codex).rows,expected);
 assert.deepEqual(view.mobileTimeline([codex]),{rows:expected,matched:36,omitted:1,recent:expected.slice(0,5)});
 const broken={...badKey,sessionId:claude.id,evidence:{...healthy.evidence,historical:null}} as unknown as Row;
 assert.deepEqual(sessionEventDisplay([codex,claude],[older,broken]).mobileTimeline([codex]).rows,[]);
});

test('only owned general events and supported provider hooks reach either surface',()=>{
 const hook=(seq:number,owner:Session,kind:Row['kind']):Row=>({...row(seq,owner),kind,detail:undefined,evidence:{...older.evidence,source:'hook'}});
 const permission=hook(4,claude,'permission.requested'),end=hook(5,codex,'session.ended');
 const rejected=[{...older,projectId:'q'},{...older,evidence:healthy.evidence},{...older,evidence:null},hook(6,codex,'permission.requested'),
  hook(7,claude,'tool.started'),...['agent.progress','usage.observed','quota.exceeded','other','turn.started'].map((kind,i)=>({...row(10+i),kind}))];
 const view=sessionEventDisplay([codex,claude],[older,permission,end,...rejected] as Row[]);
 assert.deepEqual(view.desktopTimeline('all').rows,[end,permission,older]);
 assert.deepEqual(view.mobileTimeline([codex,claude]).rows,[end,permission,older]);
 assert.deepEqual(view.labels.get(codex.id),['target-1']);
 assert.equal(view.latest.get(codex.id),older);
 assert.equal(sessionEventDisplay([codex,codex],[older]).labels.size,0);
 assert.equal(sessionEventDisplay([{...codex,provider:'work'}],[older]).latest.size,0);
});

const activity=(seq:number,kind:Row['kind'],owner=codex):Row=>{
 const event=row(seq,owner);
 const hook=kind==='permission.requested'||kind==='session.ended';
 return {...event,kind,detail:undefined,evidence:hook?{...event.evidence,source:'hook'}:event.evidence};
};

test('activity kinds have identical counts and occurrence/seq order for the same received scope',()=>{
 const events=[
  activity(1,'session.observed'),activity(2,'tool.started'),activity(3,'tool.completed'),
  activity(4,'turn.started'),activity(5,'turn.returned'),activity(6,'turn.interrupted'),
  activity(7,'permission.requested',claude),activity(8,'session.ended',claude),
  activity(9,'usage.observed'),activity(10,'quota.exceeded'),activity(11,'agent.progress'),
  {...activity(12,'tool.started'),occurredAt:at(2)},activity(13,'usage.observed',claude),
 ].reverse();
 const before=structuredClone(events),sessions=[codex,claude],view=sessionEventDisplay(sessions,events);
 for(const [kind,expected] of [
  ['all',[10,9,8,7,6,5,4,3,12,2,1]],['request',[12,2]],['result',[3]],['permission',[7]],
  ['turn',[6,5,4]],['session',[8,1]],['usage',[10,9]],
 ] as const){
  const pc=view.desktopTimeline('p',undefined,kind),mobile=view.mobileTimeline(sessions,kind);
  for(const list of [pc,mobile]){
   assert.deepEqual(list.rows.map(e=>e.seq),expected,kind);
   assert.equal(list.matched,expected.length);
   assert.equal(list.omitted,0);
  }
  assert.deepEqual(mobile.recent.map(e=>e.seq),[8,7,6,5,4]);
 }
 assert.equal(view.desktopTimeline('p',codex,'permission').matched,0);
 assert.equal(view.desktopTimeline('other',codex,'request').matched,0);
 assert.equal(view.mobileTimeline([claude],'request').matched,0);
 assert.deepEqual(events,before);
});

test('activity filtering precedes the 35-row limit and cannot hide damaged or colliding partners',()=>{
 const results=Array.from({length:36},(_,i)=>activity(i+100,'tool.completed'));
 const damaged=[
  {...row(40),occurredAt:'invalid'},row(41),row(42),
  {...activity(43,'turn.started',claude),key:'k41'},{...activity(44,'agent.progress'),seq:42},
 ];
 for(const count of [35,36]){
  const requests=Array.from({length:count},(_,i)=>row(i+1));
  const view=sessionEventDisplay([codex,claude],[...requests,...damaged,...results]);
  assert.equal(view.latest.has(codex.id),false);
  for(const list of [view.desktopTimeline('p',codex,'request'),view.mobileTimeline([codex],'request')]){
   assert.deepEqual(list.rows,requests.toReversed().slice(0,35));
   assert.equal(list.matched,count);
   assert.equal(list.omitted,count-35);
  }
  assert.deepEqual(view.mobileTimeline([codex],'request').recent,results.slice(-5).reverse());
 }
});

test('activity control describes the received window and only offers the seven activity groups',()=>{
 const html=renderToStaticMarkup(createElement(ActivityKindFilter,{value:'turn',counts:{matched:36,omitted:1},onChange:()=>assert.fail()}));
 assert.match(html,/<label>활동 종류<select aria-describedby="([^"]+)".*<p id="\1">/);
 assert.deepEqual([...html.matchAll(/<option [^>]+>([^<]+)<\/option>/g)].map(m=>m[1]),['전체','요청','결과','권한','턴','세션','사용량·한도']);
 assert.match(html,/<option value="turn" selected="">턴/);
 assert.match(html,/받은 기록 · 발생 시각 최신순 · 최대 35건/);
 assert.match(html,/일치 36건 · 표시 35건 · 생략 1건/);
 assert.doesNotMatch(html,/aria-live|autofocus|<form|<button/);
});
