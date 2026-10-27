import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import sharp from 'sharp';
import {workMode,workFrame,workSeed,WorkClocks} from '../src/office/action-cycle.ts';
import {stationsFor} from '../src/office/layout.ts';import {allSpecies} from '../src/office/appearance.ts';import type {Session} from '../shared/contracts.ts';
const active={phase:'active',activity:'executing',activeTools:{run:'executing'},lastEventAt:new Date().toISOString()} as unknown as Session;
test('waiting, viewing and manipulating depend on observed tool eligibility and station purpose',()=>{
 const rack=stationsFor('executing').find(s=>s.id==='rack-1')!,monitor=stationsFor('executing').find(s=>s.id==='console')!;
 assert.equal(workMode(active,rack),'operate');assert.equal(workMode(active,monitor),'view');
 for(const s of [{...active,activeTools:{}},{...active,phase:'returned'},{...active,lastEventAt:'2000-01-01T00:00:00Z'}] as Session[])assert.equal(workMode(s,rack),'wait');
 assert.equal(workMode(active,rack,false),'wait');assert.equal(workMode({...active,activity:'input'},rack),'view');
});
test('a full cycle visibly reaches, contacts, withdraws and checks, rather than holding an extended arm',()=>{
 for(const action of ['rack','search','board','type'] as const){const frames=Array.from({length:1000},(_,i)=>workFrame(action,'operate',i*.02));
  for(const phase of ['reach','contact','release','check'])assert(frames.some(f=>f.phase===phase),action+'/'+phase);
  assert(frames.some(f=>f.reach===0));assert(frames.some(f=>f.reach===1));assert(frames.every(f=>f.reach>=0&&f.reach<=1));
 }
});
test('shelf book returns to its slot and coffee has distinct press, brew, take and return phases',()=>{
 const shelf=Array.from({length:740},(_,i)=>workFrame('shelf','operate',i*.01));assert(shelf.some(f=>f.phase==='check'&&f.book===1));assert(shelf.some(f=>f.phase==='return'&&f.book>0&&f.book<1));assert.equal(workFrame('shelf','operate',7.4).book,0);
 const coffee=Array.from({length:820},(_,i)=>workFrame('coffee','operate',i*.01));for(const phase of ['contact','brew','take','hold','return','release'])assert(coffee.some(f=>f.phase===phase));assert(coffee.some(f=>f.cup===1));assert.equal(workFrame('coffee','operate',8.2).cup,0);
});
test('reduced motion gives a static contact and verb; waiting cannot manufacture props or reaction',()=>{
 assert.deepEqual(workFrame('rack','operate',1,true),workFrame('rack','operate',100,true));
 for(const action of ['shelf','coffee','monitor','board'] as const){const f=workFrame(action,'wait',3);assert.equal(f.phase,'idle');assert.equal(f.reach+f.book+f.cup+f.reaction+f.look,0);assert(f.label.startsWith('대기'));}
 const view=workFrame('monitor','view',3,true);assert(view.label.startsWith('열람'));assert(view.reach>0&&view.reach<1);assert.equal(view.phase,'scan');
});
test('work clocks pause offscreen, reset on eligibility changes and do not inherit other employees timing',()=>{
 const c=new WorkClocks();assert.equal(c.sample('a','rack/operate',.04,true),.04);assert.equal(c.sample('a','rack/operate',10,false),.04);assert.equal(c.sample('b','rack/operate',.04,true),.04);assert.equal(c.sample('a','rack/wait',.04,false),0);c.retain(new Set(['b']));assert.equal(c.sample('a','rack/operate',0,true),0);assert.equal(workSeed('worker'),workSeed('worker'));assert.notEqual(workSeed('worker'),workSeed('other'));
});
test('rig bodies preserve all sixteen native silhouettes, sleeve sockets, feet and master alpha',async()=>{
 const catalog=JSON.parse(await fs.readFile('public/office-assets/full-v3/catalog.json','utf8'));
 for(const species of allSpecies){const a=catalog.assets.find((a:any)=>a.species===species&&a.pose==='work-body');assert(a);assert.deepEqual(a.pivot,[256,448]);for(const key of ['near','far','neck','hand'])assert(a.landmarks[key].every(Number.isFinite));assert(Math.abs(a.landmarks.near[1]-344)<.01);
  const {data,info}=await sharp(a.normalized).ensureAlpha().raw().toBuffer({resolveWithObject:true});for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++)if(data[(y*info.width+x)*4+3]>=200)assert(x>1&&y>1&&x<510&&y<510,species+' clipped');
 }
});
