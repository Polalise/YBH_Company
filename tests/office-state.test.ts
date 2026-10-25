import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Session } from '../shared/contracts.ts';
import { actorBob,visibleSessions,processingState,processingMotion } from '../src/office-state.ts';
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
