import test from 'node:test';
import assert from 'node:assert/strict';
import type {Observation,Session} from '../shared/contracts.ts';
import {reduce} from '../server/normalize.ts';
import {allSpecies} from '../src/office/appearance.ts';
import {sessionActivities,sessionActivityEvidence} from '../src/office-state.ts';
import {eventLocation,locationLabel,mobileSessionCounts,mobileState,portraitUrl,safeTargetUrl,sceneCast,spriteUrl,stationRoom} from '../src/mobile/state.ts';
const now=Date.parse('2026-10-26T14:00:00Z');
const make=(id:string,extra:Partial<Session>={}):Session=>({id,projectId:'test',checkout:'',version:'test',phase:'active',activity:'reading',summary:'test',lastEventAt:new Date(now-1000).toISOString(),lastObservedAt:new Date(now).toISOString(),activeTools:{tool:'reading'},...extra});
test('mobile never counts Work metadata, returned/stale/future/disconnected records as active work',()=>{
 for(const s of [make('work',{provider:'work'}),make('returned',{phase:'returned',activeTools:{}}),make('old',{lastEventAt:new Date(now-120001).toISOString()}),make('future',{lastEventAt:new Date(now+60000).toISOString()}),make('stopped',{phase:'interrupted'})])assert.equal(mobileState(s,true,now).active,false);
 assert.equal(mobileState(make('live'),false,now).animate,false);
 assert.equal(mobileState(make('work',{provider:'work'}),false,now).kind,'metadata');
});
test('mobile separates tool motion, between-tool processing, input, failure, and response return',()=>{
 assert.equal(mobileState(make('typing'),true,now).animate,true);
 const processing=mobileState(make('between',{activeTools:{}}),true,now);assert.equal(processing.kind,'processing');assert.equal(processing.active,true);assert.equal(processing.animate,false);
 assert.equal(mobileState(make('question',{activity:'input',activeTools:{}}),true,now).kind,'input');
 assert.equal(mobileState(make('failed',{lastOutcome:'failed',activeTools:{}}),true,now).kind,'failed');
 assert.equal(mobileState(make('reply',{phase:'returned',activeTools:{}}),true,now).kind,'returned');
});
test('mobile counts a recent tool failure after the response returns while the badge stays waiting',()=>{
 const occurredAt=new Date(now-10000).toISOString();
 const running=make('recent-failure',{provider:'codex',turnId:'current',lastEventAt:occurredAt});
 const failure:Observation={
  key:'failure',sessionId:running.id,projectId:running.projectId,turnId:'current',kind:'tool.completed',
  toolId:'tool',activity:'reading',outcome:'failed',occurredAt,observedAt:occurredAt,summary:'Synthetic tool failure',
  evidence:{source:'rollout',file:'fixture.jsonl',lineOffset:0,historical:false},
 };
 const response:Observation={...failure,key:'response',kind:'turn.returned',activity:'neutral',toolId:undefined,
  outcome:undefined,occurredAt:new Date(now-1000).toISOString()};
 const failed=reduce(running,failure),returned=reduce(failed,response);
 const activities=(session:Session,events:Observation[],time=now,observing=true)=>
  sessionActivities([session],observing,time,sessionActivityEvidence([session],events));
 const expected={active:0,failed:1,waiting:0};
 assert.deepEqual(mobileSessionCounts(activities(failed,[failure])),expected);
 const afterReturn=activities(returned,[failure,response]);
 assert.equal(afterReturn.get(returned)?.kind,'waiting');
 assert.deepEqual(mobileSessionCounts(afterReturn),expected);
 for(const withoutRecentFailure of [
  activities(returned,[response]),
  activities(returned,[failure,response],Date.parse(occurredAt)+120000),
  activities(returned,[failure,response],now,false),
  activities(returned,[{...failure,turnId:'previous'},response]),
  activities(returned,[{...failure,projectId:'other'},response]),
  activities({...returned,lastOutcome:'succeeded'},[failure,response]),
 ])assert.deepEqual(mobileSessionCounts(withoutRecentFailure),{active:0,failed:0,waiting:1});
});
test('mobile recovery projections cannot animate, count as active, or claim the previous room',()=>{
 const recovering=make('recovery',{projectionRecovery:{source:'fixture',untilOffset:1024,untilAt:new Date(now).toISOString()}});
 assert.equal(mobileState(recovering,true,now).active,false);assert.equal(mobileState(recovering,true,now).label,'기록 재확인 중');assert.equal(locationLabel(recovering,true,now),'작업 위치 재확인 중');assert.equal(stationRoom(recovering),'neutral');assert.deepEqual(sceneCast([recovering],null,true,now),[]);
});
test('mobile place labels keep manual/unknown/history distinct and use existing testing room contract',()=>{
 assert.equal(locationLabel(make('build',{activity:'executing'}),true,now),'서버실에서 작업 중');
 assert.equal(locationLabel(make('test',{activity:'executing',stage:{stage:'testing',source:'command',occurredAt:new Date(now).toISOString()}}),true,now),'실험실에서 작업 중');
 assert.equal(locationLabel(make('manual',{stage:{stage:'production',source:'manual',occurredAt:new Date(now).toISOString()}}),true,now),'수동 지정 · 제작 스튜디오');
 assert.equal(locationLabel(make('work',{provider:'work'}),true,now),'작업 위치 미확인');
 assert.equal(locationLabel(make('offline'),false,now),'마지막 관측 · 자료실');
 assert.equal(stationRoom(make('meeting',{activity:'planning'})),'neutral');
 assert.equal(stationRoom(make('input',{activity:'input'})),'neutral');
 const event={activity:'editing',occurredAt:new Date(now-500).toISOString()} as Observation;
 assert.equal(eventLocation(event,make('current-server',{activity:'executing',stage:{stage:'integration',source:'command',occurredAt:new Date(now).toISOString()}})),'개발실');
});
test('mobile scene has no synthetic occupants, caps rooms, preserves selected identity, and never changes species for missing new art',()=>{
 assert.deepEqual(sceneCast([],null,true,now),[]);
 const list=[make('a'),make('b'),make('c',{activity:'editing'}),make('d',{activity:'executing'}),make('work',{provider:'work',activity:'neutral'}),make('chosen',{activity:'searching'})];
 const cast=sceneCast(list,'chosen',true,now);assert.equal(cast.length,3);assert.equal(cast[0].id,'chosen');assert.equal(cast.some(s=>s.provider==='work'),false);
 for(const animal of allSpecies){assert.match(portraitUrl(animal),new RegExp(`/${animal}[-/]`));assert.match(spriteUrl(animal,'wait'),new RegExp(`/${animal}/`));}
 assert.equal(safeTargetUrl('javascript:alert(1)'),undefined);assert.equal(safeTargetUrl('not-a-url'),undefined);assert.equal(safeTargetUrl('https://example.com/file'),'https://example.com/file');
});
