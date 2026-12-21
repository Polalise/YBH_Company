import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,appendFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import type {Session,OfficeConfig,Observation} from '../shared/contracts.ts';
import {EMPTY_DIRECTORY,type Employee} from '../shared/directory.ts';
import {profileSessions} from '../src/directory-state.ts';
import {eventLocation} from '../src/mobile/state.ts';
import {SessionWorkbench} from '../src/SessionWorkbench.tsx';
import type {HistoryController} from '../src/use-history-handoff.ts';
import {normalize,reduce} from '../server/normalize.ts';
import {usageSample} from '../server/usage.ts';
import {usageFresh} from '../shared/usage.ts';
import {quotaAssessment} from '../src/usage-state.ts';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {UsageDetails} from '../src/UsageDetails.tsx';
import {roomId} from '../src/rooms.ts';
import {Collector} from '../server/collector.ts';
import {Store} from '../server/store.ts';
const at='2026-10-29T00:00:00.000Z',now=Date.parse(at);
const session:Session={id:'s',provider:'codex',projectId:'p',checkout:'fixture',version:'fixture',phase:'returned',activity:'neutral',activeTools:{},summary:'응답 반환',lastEventAt:at,lastObservedAt:at,lastOutcome:'failed',turnId:'turn'};
const context={session,key:'usage-key',file:'rollout-fixture.jsonl',offset:10,historical:true};
const payload={type:'token_count',info:{total_token_usage:{input_tokens:100,cached_input_tokens:80,output_tokens:20,reasoning_output_tokens:4,total_tokens:120},last_token_usage:{total_tokens:10}},rate_limits:{limit_id:'codex',primary:{used_percent:25,window_minutes:10080,resets_at:now/1000+3600},secondary:null,credits:{balance:'secret'},account_id:'secret',normal_model_slug:'untrusted'}};
const record=(p:unknown,t=at)=>({timestamp:t,type:'event_msg',payload:p});
const renderUsage=(value:Session)=>renderToStaticMarkup(createElement(UsageDetails,{session:value,observing:true}));
const usage=usageSample(payload,{occurredAt:at,observedAt:at,file:'sample-only.jsonl',lineOffset:8765});
const quotaError={code:'usage_limit_exceeded' as const,turnId:'turn',occurredAt:at,observedAt:at,file:'error-only.jsonl',lineOffset:9876,key:'quota'};
const unsupported=['claude','work',undefined,null,{},['codex'],'Codex','codex ','codex\n'];

const guarded=(provider:Session['provider'],manualProfile?:Session['manualProfile']):Session=>({
  ...session,provider,manualProfile,activity:'reading',
  get usage():never{throw Error('unexpected usage access');},
  get quotaError():never{throw Error('unexpected quota access');},
});
for(const mobile of [false,true])test('F1 workbench avoids unsupported getters on '+(mobile?'mobile':'desktop'),()=>{
  for(const provider of ['claude','work',undefined] as const){
    const value=guarded(provider),sessions=[value];
    const html=renderToStaticMarkup(createElement(SessionWorkbench,{session:value,sessions,visibleSessions:sessions,
      projects:[],events:[],board:undefined,workspace:'fixture',support:undefined,observing:true,
      history:{} as HistoryController,active:false,mobile,composition:{current:false},
      onSelect:()=>assert.fail(),onTaskOpen:()=>false,onResultOpen:()=>false}));
    assert.match(html,/사용량·한도 근거/);
    if(provider==='claude')assert.match(html,/자료실/);
  }
});
test('F1 mobile event location only needs recorded activity and stage',()=>{
  assert.equal(eventLocation({activity:'editing',occurredAt:at} as Observation,guarded('claude')),'개발실');
});
test('F1 profile attachment and removal skip unsupported evidence and preserve Codex evidence',()=>{
  const employee:Employee={id:'e',name:'Test',role:'role',source:'manual',updatedAt:at,species:'fox'};
  for(const provider of ['claude','work',undefined] as const){
    const raw=guarded(provider),attached=profileSessions([raw],EMPTY_DIRECTORY,new Map([['s',employee]]))[0];
    assert.equal(attached.manualProfile?.id,'e');
    const removed=profileSessions([guarded(provider,attached.manualProfile)],EMPTY_DIRECTORY)[0];
    assert.equal(removed.manualProfile,undefined);
    for(const copy of [attached,removed]){
      assert.equal('usage' in copy,false);assert.equal('quotaError' in copy,false);
      assert.equal(copy.activeTools,session.activeTools);
    }
  }
  const [codex]=profileSessions([{...session,usage,quotaError}],EMPTY_DIRECTORY,new Map([['s',employee]]));
  assert.equal(codex.usage,usage);assert.equal(codex.quotaError,quotaError);
});
for(const [kind,clock] of [['array',[new Date().toISOString()]],['object',{toString:null}],['invalid day','2026-02-30T00:00:00Z']] as const)
  test('F2 invalid sample clocks never become recent or hide independent quota evidence: '+kind,()=>{
    const sample={...usage,occurredAt:clock,observedAt:clock,limits:{primary:{resetsAt:clock}}};
    const html=renderUsage({...session,usage:sample,quotaError} as Session);
    assert.doesNotMatch(html,/최근 제공자 기록|dateTime=|예정 시각 지남/);
    assert.match(html,/기록 <time>미제공<\/time>/);
    assert.match(html,/error-only\.jsonl/);
  });
test('F3 quota comparison retains sub-millisecond order across offsets',()=>{
  const value={...session,quotaError:{...quotaError,occurredAt:'2026-10-29T00:00:00.123100000Z'}};
  const check=(lastEventAt:string)=>quotaAssessment({...value,lastEventAt},true,now+124);
  assert.match(check('2026-10-29T00:00:00.123900000Z'),/이후 실행/);
  assert.match(check('2026-10-29T09:00:00.123100001+09:00'),/이후 실행/);
  assert.match(check('2026-10-29T09:00:00.1231+09:00'),/범위 미확인/);
  assert.match(check('2026-10-29T00:00:00.123099999Z'),/범위 미확인/);
});
test('F3 a quota error one nanosecond in the future is not fresh',()=>{
  const value={...session,quotaError:{...quotaError,occurredAt:'2026-10-29T00:00:00.000000001Z'}};
  assert.match(quotaAssessment(value,true,now),/수집 미확인/);
  assert.match(quotaAssessment(value,true,now+1),/범위 미확인/);
});
test('F4 invalid quota calendar days are unavailable in both assessment and detail',()=>{
  const value={...session,quotaError:{...quotaError,occurredAt:'2026-02-30T00:00:00Z'}};
  assert.match(quotaAssessment(value,true,now),/수집 미확인/);
  assert.match(renderUsage(value),/usage_limit_exceeded<\/p><p>미제공<\/p>/);
});

test('unsupported providers never read usage or quota getters',()=>{
  for(const provider of unsupported){
    const value={...session,provider,get usage():never{throw Error('usage accessed');},get quotaError():never{throw Error('quota accessed');}} as Session;
    assert.match(renderUsage(value),/지원하지 않습니다|공급자 미확인/);
    assert.doesNotMatch(quotaAssessment(value,true,now),/한도 오류 기록/);
  }
});
test('usage numbers, origin and clocks require an exact Codex rollout sample',()=>{
  const valid=renderUsage({...session,usage});
  assert.match(valid,/기록 당시 사용 25%/);
  assert.match(valid,/sample-only\.jsonl · byte 8765/);
  assert.ok(valid.includes(at));
  assert.match(renderUsage(session),/제공된 사용량 기록 없음/);
  for(const source of [undefined,null,{},['codex-rollout'],'Codex-rollout','codex-rollout ','other']){
    const html=renderUsage({...session,usage:{...usage,source}} as Session);
    assert.doesNotMatch(html,/기록 당시 사용|usage-tokens|sample-only|byte 8765|<time|제공된 사용량 기록 없음/);
    assert.match(html,/표본 출처 미확인/);
  }
});
test('only an exact Codex quota code exposes the error file, time and turn',()=>{
  const invalid=[...unsupported.map(provider=>({...session,provider,usage,quotaError})),
    ...[undefined,null,{},['usage_limit_exceeded'],'UsageLimitExceeded','usage_limit_exceeded ','other'].map(code=>({...session,quotaError:{...quotaError,code}}))];
  for(const value of invalid){
    const html=renderUsage(value as Session);
    assert.doesNotMatch(html,/<summary>한도 오류 근거|usage_limit_exceeded|error-only|byte 9876|턴 식별자 일치|sample-only|기록 당시 사용/);
    assert.ok(!html.includes(new Date(at).toLocaleString('ko-KR')));
    assert.doesNotMatch(quotaAssessment(value as Session,true,now),/한도 오류 기록/);
  }
});
test('Codex quota evidence remains independent of absent or mismatched usage provenance',()=>{
  for(const sample of [undefined,{...usage,source:'other'}]){
    const value={...session,usage:sample,quotaError} as Session;
    const html=renderUsage(value);
    assert.match(html,/error-only\.jsonl · byte 9876/);
    assert.ok(html.includes(new Date(at).toLocaleString('ko-KR')));
    assert.match(html,/턴 식별자 일치/);
    assert.doesNotMatch(html,/sample-only/);
    assert.match(quotaAssessment(value,true,now),/범위 미확인/);
    assert.match(quotaAssessment({...value,turnId:'next'},true,now),/연결 미확인/);
    assert.match(quotaAssessment({...value,lastEventAt:new Date(now+1).toISOString()},true,now+1),/이후 실행/);
    assert.match(quotaAssessment(value,false,now),/수집 미확인/);
    assert.match(quotaAssessment(value,true,now-1),/과거/);
    assert.match(quotaAssessment(value,true,now+300001),/과거/);
    assert.match(quotaAssessment({...value,projectionRecovery:{source:'fixture',untilAt:at,untilOffset:1}},true,now),/수집 미확인/);
  }
});
test('invalid clocks and damaged turn identifiers do not establish a fresh match',()=>{
  for(const turnId of [undefined,'',' ','bad\nid',42,{}]){
    const value={...session,turnId,quotaError:{...quotaError,turnId}} as Session;
    assert.match(quotaAssessment(value,true,now),/연결 미확인/);
    assert.doesNotMatch(renderUsage(value),/턴 식별자 일치/);
  }
  for(const clock of ['invalid',[at],{toString:null}]){
    assert.match(quotaAssessment({...session,lastEventAt:clock,quotaError} as Session,true,now),/수집 미확인/);
    assert.match(quotaAssessment({...session,quotaError:{...quotaError,occurredAt:clock}} as Session,true,now),/수집 미확인/);
  }
});
test('native usage copies only supported numeric metadata without totals or billing inference',()=>{
  const e=normalize(record(payload),context)!;assert.equal(e.kind,'usage.observed');
  assert.deepEqual(e.usage?.tokens,{input:100,cachedInput:80,output:20,reasoningOutput:4,total:120});assert.equal(e.usage?.limits?.primary?.usedPercent,25);
  assert.equal(e.usage?.limits?.secondary,undefined);assert.equal(e.usage?.accountScope,'unknown');assert.equal(e.usage?.modelScope,'unknown');assert.equal(JSON.stringify(e).includes('secret'),false);
  const next=reduce(session,e);assert.deepEqual({...next,usage:undefined},{...session,usage:undefined});assert.equal(roomId(next),'neutral');
  assert.strictEqual(reduce(next,e),next);assert.equal(reduce(next,{...e,occurredAt:'2025-01-01T00:00:00Z'}).usage,next.usage);
  const sameTime={...e,usage:{...e.usage!,lineOffset:11,tokens:{total:130}}};assert.equal(reduce(next,sameTime).usage?.tokens?.total,130);
});
test('missing, null, malformed, extreme values and unknown windows stay unavailable rather than zero',()=>{
  const base={occurredAt:at,observedAt:at,file:'f',lineOffset:0};
  assert.equal(usageSample({info:null,rate_limits:null},base).status,'unavailable');
  const sample=usageSample({info:{total_token_usage:{input_tokens:-1,output_tokens:Infinity,total_tokens:'42'}},rate_limits:{limit_id:'bad<script>',primary:{used_percent:101,window_minutes:1e9,resets_at:1e17}}},base);
  assert.equal(sample.tokens,undefined);assert.equal(sample.limits?.primary,undefined);assert.equal(sample.limits?.bucket,undefined);
  const zero=usageSample({info:{total_token_usage:{total_tokens:0}},rate_limits:{primary:{used_percent:0}}},base);assert.equal(zero.tokens?.total,0);assert.equal(zero.limits?.primary?.usedPercent,0);
  assert.equal(normalize(record(payload,'invalid'),context),undefined);
});
test('metadata freshness follows provider time, not rereads; missing windows and passed resets never prove recovery',()=>{
  const sample=normalize(record(payload),context)!.usage!;
  assert.equal(usageFresh(sample,now,true),true);assert.equal(usageFresh(sample,now+300001,true),false);assert.equal(usageFresh(sample,now-1,true),false);assert.equal(usageFresh(sample,now,false),false);
  const full=structuredClone(payload);full.rate_limits.primary.used_percent=100;full.rate_limits.primary.resets_at=now/1000-1;
  const next=reduce(session,normalize(record(full),context)!);assert.equal(roomId(next),'neutral');assert.match(quotaAssessment(next,true,now),/오류 근거 없음/);
});
test('only native typed usage-limit errors are evidence; quoted errors, tool results and 429-like errors are excluded',()=>{
  for(const code of ['RateLimitExceeded','rate_limit_exceeded','ContextWindowExceeded','Other',null])assert.equal(normalize(record({type:'error',codex_error_info:code,message:'UsageLimitExceeded'}),context),undefined);
  assert.equal(normalize({type:'response_item',timestamp:at,payload:{type:'message',role:'user',content:[{text:'UsageLimitExceeded'}]}},context),undefined);
  for(const code of ['UsageLimitExceeded','usage_limit_exceeded']){
    const e=normalize(record({type:'error',codex_error_info:code,message:'secret error body',turn_id:'turn'}),context)!;
    assert.equal(e.kind,'quota.exceeded');assert.equal(JSON.stringify(e).includes('secret'),false);const s=reduce(session,e);assert.equal(s.phase,session.phase);assert.equal(s.lastOutcome,'failed');assert.match(quotaAssessment(s,true,now),/범위 미확인/);assert.equal(roomId(s),'neutral');
  }
});
test('unlinked, stale, resumed, other-turn errors and unknown account/model scope cannot put an employee in charging',()=>{
  const error=normalize(record({type:'error',codex_error_info:'usage_limit_exceeded',turn_id:'turn'}),context)!;
  const s=reduce({...session,lastEventAt:new Date(now-1000).toISOString()},error);
  assert.match(quotaAssessment(s,true,now),/범위 미확인/);assert.match(quotaAssessment({...s,turnId:'other'},true,now),/연결 미확인/);
  assert.match(quotaAssessment({...s,quotaError:{...s.quotaError!,turnId:undefined}},true,now),/연결 미확인/);
  assert.match(quotaAssessment(s,false,now),/수집 미확인/);assert.match(quotaAssessment(s,true,now+300001),/과거/);
  const resumed=reduce(s,normalize(record({type:'task_started',turn_id:'new'},new Date(now+1000).toISOString()),context)!);assert.match(quotaAssessment(resumed,true,now+1000),/연결 미확인/);
  const sameTurn=reduce(s,normalize(record({type:'task_started',turn_id:'turn'},new Date(now+1000).toISOString()),context)!);assert.match(quotaAssessment(sameTurn,true,now+1000),/이후 실행/);
});
test('collector stores usage without activity changes, snapshot growth, duplicate accumulation or restart loss',async t=>{
  const root=await mkdtemp(path.join(tmpdir(),'office-usage-')),home=path.join(root,'home'),checkout=path.join(root,'project');await mkdir(path.join(home,'sessions'),{recursive:true});await mkdir(checkout);
  const store=new Store(':memory:');t.after(async()=>{store.close();await rm(root,{recursive:true,force:true});});
  const config:OfficeConfig={workspaceRoot:root,projects:[{id:'p',name:'fixture',root:checkout,floor:1,color:'#000',enabled:true}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:200000}};
  const file=path.join(home,'sessions','rollout-usage.jsonl'),line=(r:unknown)=>JSON.stringify(r)+'\n';
  const initial=line({type:'session_meta',payload:{id:'s',cwd:checkout,timestamp:at}})+line(record({type:'task_started',turn_id:'turn'}))+line(record(payload));await writeFile(file,initial);
  let collector=new Collector(config,store,()=>{},home,path.join(root,'claude'));await collector.poll();
  const before=collector.sessions.get('s')!;assert.equal(before.usage?.tokens?.total,120);assert.equal(before.lastEventAt,at);assert.equal(collector.snapshot().events.length,1);const seq=store.seq;assert.equal(seq,1);
  await collector.poll();assert.equal(store.seq,seq);assert.equal(collector.sessions.get('s')!.usage?.tokens?.total,120);
  await collector.stop();collector=new Collector(config,store,()=>{},home,path.join(root,'claude'));await collector.poll();assert.equal(store.seq,seq);assert.equal(collector.sessions.get('s')!.usage?.tokens?.total,120);
  await appendFile(file,line(record({...payload,info:{total_token_usage:{total_tokens:150}}},new Date(now+1000).toISOString())));await collector.poll();assert.equal(collector.sessions.get('s')!.usage?.tokens?.total,150);assert.equal(collector.sessions.get('s')!.lastEventAt,at);assert.equal(collector.snapshot().events.length,1);assert.equal(store.seq,1);
  const originalSave=store.save.bind(store);let failed=false;
  t.mock.method(store,'save',(value:Session)=>{if(value.usage?.tokens?.total===200&&!failed){failed=true;throw new Error('synthetic storage failure');}return originalSave(value);});
  await appendFile(file,line(record({...payload,info:{total_token_usage:{total_tokens:200}}},new Date(now+2000).toISOString())));await collector.poll();assert.equal(collector.sessions.get('s')!.usage?.tokens?.total,150);assert.equal(collector.observer.status,'error');await collector.poll();assert.equal(collector.sessions.get('s')!.usage?.tokens?.total,200);assert.equal(store.seq,1);
  await writeFile(file,line({type:'session_meta',payload:{id:'s',cwd:checkout,timestamp:at}}));await collector.poll();assert.equal(collector.sessions.get('s')!.usage,undefined);await collector.stop();
});
