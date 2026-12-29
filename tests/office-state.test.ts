import { test } from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import type { Observation, Session } from '../shared/contracts.ts';
import { normalize, reduce } from '../server/normalize.ts';
import { Store } from '../server/store.ts';
import { roomId } from '../src/rooms.ts';
import { sessionEventDisplay } from '../src/session-events.ts';
import { actorBob,visibleSessions,processingState,processingMotion,sessionActivities,sessionActivity,sessionActivityEvidence } from '../src/office-state.ts';
import {Office} from '../src/Office.tsx';
const now=Date.parse('2026-10-21T05:00:00Z');
const session=(id:string,phase:Session['phase'],age=0):Session=>({id,phase,projectId:'office',checkout:'office',version:'test',activity:'reading',summary:'',lastEventAt:new Date(now-age).toISOString(),lastObservedAt:new Date(now).toISOString(),activeTools:{}});
test('the selected scene note shows processing without a simultaneous wait label',t=>{
  for(const [key,value] of [['devicePixelRatio',1],['document',{hidden:false}]] as const){
    const original=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value,configurable:true});
    t.after(()=>{if(original)Object.defineProperty(globalThis,key,original);else Reflect.deleteProperty(globalThis,key);});
  }
  const sessions=[{...session('scene-processing','active'),title:'Synthetic scene'}];
  const activities=sessionActivities(sessions,true,now,new Map());
  const html=renderToStaticMarkup(createElement(Office,{sessions,activities,now,selected:sessions[0].id,reduced:true,onSelect:()=>{}}));
  const note=html.match(/<p class="office-selection-note"[^>]*>.*?<\/p>/)?.[0];
  assert.ok(note);
  assert.match(note,/data-kind="processing"/);
  assert.match(note,/요청 처리 중/);
  assert.doesNotMatch(note,/활동 확인 대기|office-action-hint/);
  assert.match(note,/생각·활동 상세 보기/);
});
test('scene population includes selected history and recent active records without inflating visible count',()=>{
  const list=[session('history','returned',900000),session('active','active'),session('stale','active',120000),session('returned','returned'),session('future','active',-1000)];
  assert.deepEqual(visibleSessions(list,'history',now).map(s=>s.id),['history','active']);
  assert.deepEqual(visibleSessions(list,null,now).map(s=>s.id),['active']);
});
test('stationary work feedback stops for returned, stale, unknown and reduced motion',()=>{
  assert.notEqual(actorBob(session('active','active'),false,250,false,now),0);
  for(const s of [session('returned','returned'),session('stale','active',120000),session('unknown','unknown')])assert.equal(actorBob(s,false,250,false,now),0);
  assert.equal(actorBob(session('active','active'),true,250,true,now),0);
});

test('processing feedback covers active gaps between tools, without inferring a reasoning event',()=>{
  for(const activity of ['neutral','reading','editing','planning'] as const)assert.equal(processingState({...session('gap','active'),activity},now),'processing');
  assert.equal(processingState({...session('tool','active'),activeTools:{read:'reading'}},now),undefined);
  assert.equal(processingState({...session('question','active'),activity:'input'},now),undefined);
  for(const phase of ['returned','interrupted','unknown'] as const)assert.equal(processingState(session(phase,phase),now),undefined);
  assert.equal(processingState({...session('work','active'),provider:'work'},now),undefined);
});

test('stale and disconnected turn records remain unconfirmed; future or invalid times never animate',()=>{
  assert.equal(processingState(session('recent','active',119999),now),'processing');
  assert.equal(processingState(session('stale','active',120000),now),'unconfirmed');
  assert.equal(processingState(session('lost','active'),now,false),'unconfirmed');
  assert.equal(processingState(session('future','active',-1),now),undefined);
  assert.equal(processingState({...session('bad','active'),lastEventAt:'invalid'},now),undefined);
});

test('thought motion changes over time, while reduced motion retains a static processing indicator',()=>{
  const active=session('working','active');
  const first=processingMotion(active,100,false,now),next=processingMotion(active,700,false,now);
  assert.equal(first.state,'processing');assert.notEqual(first.tilt,next.tilt);assert.notDeepEqual(first.dots,next.dots);
  const reduced=processingMotion(active,100,true,now);assert.equal(reduced.state,'processing');assert.equal(reduced.tilt,0);assert.equal(reduced.hand,0);
  assert.deepEqual(reduced,processingMotion(active,700,true,now));
  const stale=session('stale','active',120000);assert.deepEqual(processingMotion(stale,100,false,now),processingMotion(stale,700,false,now));
  assert.deepEqual(processingMotion(active,100,false,now,false),processingMotion(active,700,false,now,false));
});

const stripSession: Session = {...session('synthetic','active'), provider:'codex', turnId:'turn'};
const toolRequest = (activity: Observation['activity'], toolId = 'call'): Observation => ({
  key:toolId, sessionId:stripSession.id, projectId:stripSession.projectId,
  occurredAt:stripSession.lastEventAt, observedAt:stripSession.lastObservedAt,
  kind:'tool.started', activity, toolId, turnId:'turn', summary:'합성 요청',
  detail:{label:'합성 작업', targets:[{kind:'file',name:'sample.txt'}]},
  evidence:{source:'rollout',file:'sample.jsonl',lineOffset:0,historical:false},
});

test('session strip shows reading, editing, execution, processing and structured input evidence',()=>{
  for (const [activity,label] of [
    ['reading','읽기 요청'], ['editing','수정 요청'], ['executing','실행 요청'], ['input','입력 요청'],
  ] as const) {
    const request = toolRequest(activity);
    const state = sessionActivity({...stripSession, activeTools:{call:activity}}, true, now, [request]);
    assert.equal(state.label,label);
    assert.equal(state.summary,'합성 작업');
    assert.ok(state.symbol);
  }
  assert.equal(sessionActivity(stripSession,true,now,[]).kind,'processing');
});

for (const field of ['key','seq'] as const) {
  test(`session failure evidence follows both timelines when ${field} collides`,()=>{
    const active: Session = {...stripSession,lastOutcome:'failed'};
    const returned: Session = {...active,phase:'returned'};
    const failed = {...toolRequest('executing'),kind:'tool.completed',outcome:'failed',seq:1} as const;
    const success = {...failed,key:field==='key'?failed.key:'other',seq:field==='seq'?failed.seq:2,outcome:'succeeded'} as const;
    const unique = {...failed,key:'unique',seq:3};
    for (const events of [[failed,success],[success,failed,unique]]) {
      const display = sessionEventDisplay([active],events);
      const expected = events.includes(unique) ? [unique] : [];
      assert.deepEqual(display.desktopTimeline('all').rows,expected);
      assert.deepEqual(display.mobileTimeline([active]).rows,expected);
      const evidence = sessionActivityEvidence([active],events);
      const state = sessionActivities([active],true,now,evidence).get(active)!;
      assert.equal(state.kind,expected.length ? 'failed' : 'unconfirmed');
      assert.equal(state.symbol==='!',!!expected.length);
      assert.equal(/실패/.test(state.label+state.summary),!!expected.length);
      assert.equal(!!sessionActivities([returned],true,now,evidence).get(returned)?.recentToolFailure,!!expected.length);
      assert.deepEqual(evidence.get(active.id)??[],expected);
    }
  });
}

test('session strip handles Work, recovery, disconnect, stale failures and end states',()=>{
  const failure: Session = {...stripSession,lastOutcome:'failed'};
  const result: Observation = {...toolRequest('executing'),kind:'tool.completed',outcome:'failed'};
  assert.equal(sessionActivity({...failure,provider:'work'},false,now,[]).kind,'metadata');
  assert.equal(sessionActivity({...failure,projectionRecovery:{source:'synthetic',untilOffset:10,untilAt:failure.lastEventAt}},true,now,[]).kind,'recovering');
  assert.equal(sessionActivity(failure,false,now,[]).kind,'unconfirmed');
  assert.equal(sessionActivity(failure,true,now+120000,[]).kind,'history');
  assert.equal(sessionActivity(failure,true,now,[result]).kind,'failed');
  assert.equal(sessionActivity({...failure,phase:'interrupted'},true,now,[]).kind,'interrupted');
  assert.equal(sessionActivity({...failure,phase:'unknown'},true,now,[]).kind,'unconfirmed');
});

test('session strip shows waiting after a recent return and preserves the return as evidence',()=>{
  const returned: Observation = {...toolRequest('neutral'),kind:'turn.returned'};
  const finished = reduce(stripSession,returned);
  assert.deepEqual(sessionActivity(finished,true,now,[returned]),{
    kind:'waiting',label:'대기',symbol:'○',summary:'응답 반환이 기록됨',
  });
  assert.equal(sessionActivity(finished,true,now+120000,[returned]).kind,'history');
});

function codexRequest(code: string, id = 'outer') {
  const request = normalize({
    type:'response_item',timestamp:stripSession.lastEventAt,
    payload:{type:'custom_tool_call',namespace:'functions',name:'exec',call_id:id,input:code},
  },{session:stripSession,key:id,file:'sample.jsonl',offset:0,historical:false});
  assert.ok(request);
  return request;
}

test('session strip recognizes normalized Codex wrapper reading and input requests outside activeTools',()=>{
  const read = codexRequest('await tools.exec_command({cmd:"Get-Content README.md"})');
  const reading = reduce(stripSession,read);
  assert.deepEqual(reading.activeTools,{});
  const readState = sessionActivity(reading,true,now,[read]);
  assert.equal(readState.label,'읽기 요청');
  assert.match(readState.summary,/README\.md/);

  const input = codexRequest('await tools.request_user_input({questions:[]})','input');
  const asking = reduce(reading,input);
  assert.deepEqual(asking.activeTools,{});
  assert.equal(sessionActivity(asking,true,now,[read,input]).label,'입력 요청');

  const completion: Observation = {...input,kind:'tool.completed',outcome:'unknown'};
  assert.notEqual(sessionActivity(reduce(asking,completion),true,now,[read,input,completion]).kind,'input');
  assert.equal(sessionActivity(reading,true,now+120000,[read]).kind,'history');
});

for(const [command,activity,target,stage] of [
  ['Get-Content A.md','reading','A.md',undefined],
  ['yarn test','executing',undefined,'testing'],
] as const){
  for(const args of [`cmd:null, command:"${command}"`,`command:"${command}", cmd:null`]){
    test(`Codex keeps the command alias with a literal null cmd: ${args}`,()=>{
      const request = codexRequest(`await tools.exec_command({${args}})`);
      const next = reduce(stripSession,request);
      assert.equal(request.activity,activity);
      assert.equal(request.detail?.targets[0]?.name,target);
      assert.equal(next.stage?.stage,stage);
      assert.equal(roomId(next),stage ?? activity);
    });
  }
}

test('uncertain Codex overrides leave the execution request without a file or inferred room stage',()=>{
  const testing = reduce(stripSession,codexRequest('await tools.exec_command({cmd:"yarn test"})'));
  assert.equal(roomId(testing),'testing');
  for(const code of [
    'await tools.exec_command({cmd:"Get-Content A.md", ...options})',
    'await tools.exec_command({cmd:"yarn test", [key]:next})',
    'await tools.exec_command({cmd:"Get-Content A.md", cmd})',
  ]){
    const request = codexRequest(code);
    const next = reduce(testing,request);
    assert.equal(next.stage,undefined,code);
    assert.equal(roomId(next),'executing',code);
    const state = sessionActivity(next,true,now,[request]);
    assert.equal(state.label,'실행 요청',code);
    assert.equal(state.summary,'대상 미제공',code);
  }
});

test('session strip prioritizes a newer Codex input request while a native read remains active',()=>{
  const occurredAt = new Date(now-1000).toISOString();
  const read: Observation = {...toolRequest('reading','native-read'),tool:'command',occurredAt};
  const reading = reduce({...stripSession,lastEventAt:occurredAt},read);
  const input = codexRequest('await tools.request_user_input({questions:[]})','input');
  const asking = reduce(reading,input);
  assert.deepEqual(asking.activeTools,{'native-read':'reading'});
  assert.equal(sessionActivity(asking,true,now,[read,input]).label,'입력 요청');

  const afterInput = {...read,occurredAt:new Date(now+1000).toISOString(),key:'next-read'};
  assert.equal(sessionActivity(reduce(asking,afterInput),true,now+1000,[read,input,afterInput]).label,'읽기 요청');
});

test('session strip stays unconfirmed when hook records displace the latest failure from the snapshot',t=>{
  const store = new Store(':memory:');
  t.after(()=>store.close());
  const result: Observation = {...toolRequest('executing'),kind:'tool.completed',outcome:'failed'};
  const failed = reduce(stripSession,result);
  store.append(result,failed);
  assert.equal(sessionActivity(failed,true,now,store.forSessions([failed.id])).kind,'failed');

  for (let index=1;index<=35;index++) {
    const hook: Observation = {
      ...result,key:`hook-${index}`,kind:'permission.requested',activity:'input',
      occurredAt:new Date(now+index).toISOString(),outcome:undefined,
      evidence:{...result.evidence,source:'hook',lineOffset:index},
    };
    const next = reduce(failed,hook);
    assert.equal(next,failed);
    store.append(hook,next);
  }
  const sessions = store.sessions();
  const events = store.forSessions([failed.id]);
  assert.equal(events.length,35);
  assert.ok(events.every(event=>event.evidence.source==='hook'));
  const owned = sessionActivityEvidence(sessions,events).get(failed.id) ?? [];
  assert.equal(sessionActivity(sessions[0],true,now+35,owned).kind,'unconfirmed');
});

test('session strip does not revive a failure 124 seconds later when fresh reading evidence arrives',()=>{
  const failedAt = new Date(now-124000).toISOString();
  const result: Observation = {
    ...toolRequest('executing'),kind:'tool.completed',outcome:'failed',occurredAt:failedAt,
  };
  const failed = reduce({...stripSession,lastEventAt:failedAt},result);
  const read = codexRequest('await tools.exec_command({cmd:"Get-Content README.md"})');
  const reading = reduce(failed,read);
  assert.equal(reading.lastOutcome,'failed');
  assert.equal(sessionActivity(reading,true,now,[result,read]).label,'읽기 요청');
  assert.equal(sessionActivity(reading,true,now,[result]).kind,'processing');
});

test('session strip preserves concurrent calls and uses only an evidenced target for the current request',()=>{
  const request = toolRequest('executing');
  const running: Session = {...stripSession, activeTools:{call:'executing'}};
  const multiple = sessionActivity({...running,activeTools:{...running.activeTools,read:'reading'}},true,now,[request]);
  assert.equal(multiple.label,'도구 요청 2개');
  assert.match(multiple.summary,/실행 요청.*읽기 요청/);

  for (const event of [
    {...request,detail:undefined}, {...request,detail:{label:'대상 없는 명령',targets:[]}},
    {...request,toolId:'different'}, {...request,turnId:'old'},
  ]) {
    const state = sessionActivity(running,true,now,[event]);
    assert.equal(state.label,'실행 요청');
    assert.equal(state.summary,'대상 미제공');
  }
  const result: Observation = {...request, kind:'tool.completed', outcome:'unknown'};
  assert.equal(sessionActivity(running,true,now,[request,result]).summary,'대상 미제공');
  assert.equal(sessionActivity({...stripSession,lastOutcome:'unknown'},true,now,[request,result]).kind,'processing');
  assert.equal(sessionActivity({...stripSession,activity:'input',lastOutcome:'unknown'},true,now,[]).kind,'unconfirmed');
});

test('session strip target evidence excludes other scopes and ambiguous session IDs',()=>{
  const event = toolRequest('reading');
  assert.deepEqual(sessionActivityEvidence([stripSession],[event,{...event,projectId:'other'},{...event,evidence:{...event.evidence,source:'claude'}}]).get(stripSession.id),[event]);
  assert.equal(sessionActivityEvidence([stripSession,{...stripSession,projectId:'other'}],[event]).size,0);
});
