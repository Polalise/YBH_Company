import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PageResumeGate,type PageAvailability} from '../src/page-lifecycle.ts';
test('hidden/offline gates coalesce resume bursts, recheck availability and cancel all late callbacks on disposal',t=>{
 t.mock.timers.enable({apis:['setTimeout','Date'],now:10000});let hidden=false,online=true;const states:PageAvailability[]=[],gate=new PageResumeGate(()=>({hidden,online}),s=>states.push(s));
 gate.pause('hidden');for(let i=0;i<50;i++)gate.resume();t.mock.timers.tick(100);assert.equal(states.filter(s=>s.active).length,1);assert.equal(states.at(-1)!.revision,1);
 hidden=true;gate.pause('hidden');gate.resume();t.mock.timers.tick(2000);assert.equal(states.filter(s=>s.active).length,1);hidden=false;online=false;gate.resume();assert.equal(states.at(-1)!.reason,'offline');
 online=true;gate.resume();hidden=true;t.mock.timers.tick(100);assert.equal(states.at(-1)!.active,false);hidden=false;gate.resume();gate.dispose();t.mock.timers.tick(5000);assert.equal(states.filter(s=>s.active).length,1);t.mock.timers.reset();
});
