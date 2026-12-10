import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Observation, Session } from '../shared/contracts.ts';
import { actorBob,visibleSessions,processingState,processingMotion,sessionActivity,sessionActivityEvidence } from '../src/office-state.ts';
const now=Date.parse('2026-10-21T05:00:00Z');
const session=(id:string,phase:Session['phase'],age=0):Session=>({id,phase,projectId:'office',checkout:'office',version:'test',activity:'reading',summary:'',lastEventAt:new Date(now-age).toISOString(),lastObservedAt:new Date(now).toISOString(),activeTools:{}});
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

test('session strip handles Work, recovery, disconnect, stale failures and end states',()=>{
  const failure: Session = {...stripSession,lastOutcome:'failed'};
  assert.equal(sessionActivity({...failure,provider:'work'},false,now,[]).kind,'metadata');
  assert.equal(sessionActivity({...failure,projectionRecovery:{source:'synthetic',untilOffset:10,untilAt:failure.lastEventAt}},true,now,[]).kind,'recovering');
  assert.equal(sessionActivity(failure,false,now,[]).kind,'unconfirmed');
  assert.equal(sessionActivity(failure,true,now+120000,[]).kind,'history');
  assert.equal(sessionActivity(failure,true,now,[]).kind,'failed');
  assert.equal(sessionActivity({...failure,phase:'returned'},true,now,[]).kind,'returned');
  assert.equal(sessionActivity({...failure,phase:'interrupted'},true,now,[]).kind,'interrupted');
  assert.equal(sessionActivity({...failure,phase:'unknown'},true,now,[]).kind,'unconfirmed');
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
