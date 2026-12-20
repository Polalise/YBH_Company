import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {DEMO_ROOMS,DEMO_NOTICE,demoFrame,demoBrief,demoBriefText} from '../src/demo/model.ts';
import {allSpecies} from '../shared/appearance.ts';
const clock=Date.parse('2026-11-01T00:00:00.000Z');
test('fixed synthetic scenes cover twelve rooms/species with unique bounded references and zero source paths',()=>{
 const species=new Set<string>();
 for(let index=0;index<DEMO_ROOMS.length;index++){const frame=demoFrame(index,clock);assert.equal(frame.synthetic,true);assert.equal(frame.room,DEMO_ROOMS[index]);assert.equal(frame.sessions.length,index===5?6:4);assert.equal(new Set(frame.sessions.map(s=>s.id)).size,frame.sessions.length);for(const session of frame.sessions){assert.equal(session.checkout,'');assert.match(session.id,/^synthetic-/);assert.equal(session.lastEventAt,'2026-11-01T00:00:00.000Z');species.add(frame.appearances[session.id]);}assert.deepEqual(demoFrame(index,clock),frame);}
 assert.deepEqual([...species].sort(),[...allSpecies].sort());
});
test('brief is rebuilt only from allowed scenario/session identity and keeps synthetic token subsets',()=>{
 const frame=demoFrame(2,clock),brief=demoBrief(2,frame.sessions[1].id,clock),text=demoBriefText(2,frame.sessions[1].id,clock);
 assert.equal(brief.synthetic,true);assert.equal(brief.modelCalls,0);assert.equal(brief.toolCalls,0);assert.equal(brief.notice,DEMO_NOTICE);assert.equal(brief.source,'bundled-fixed-fixture');assert(brief.tokens.cachedInput<=brief.tokens.input);assert(brief.tokens.reasoningOutput<=brief.tokens.output);assert(text.startsWith(DEMO_NOTICE));
 for(const id of ['real-session','CANARY_PRIVATE_SOURCE','synthetic-editing-1','__proto__'])assert.throws(()=>demoBrief(2,id,clock));
 for(const position of [-1,12,1.1,NaN,Infinity])assert.throws(()=>demoFrame(position,clock));for(const at of [-1,Infinity,NaN,253402300799001])assert.throws(()=>demoFrame(0,at));
 assert.equal(JSON.stringify(brief).includes('checkout'),false);assert.equal(JSON.stringify(brief).includes('CANARY_PRIVATE_SOURCE'),false);
});
test('demo entry is a separate synthetic source with no state, provider or API transport imports',async()=>{
 const source=await readFile(new URL('../src/demo/main.tsx',import.meta.url),'utf8');assert(source.includes('DEMO_NOTICE'));assert.doesNotMatch(source,/\b(?:fetch|EventSource|WebSocket|indexedDB|localStorage)\s*(?:\(|\.)/);assert.doesNotMatch(source,/from\s+['"][^'"]*(?:server|execution|collector|use-history-handoff|TaskBoard)/);
});
