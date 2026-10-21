import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Session } from '../shared/contracts.ts';
import { actorBob,visibleSessions } from '../src/office-state.ts';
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
