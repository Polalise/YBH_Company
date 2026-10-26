import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {Session} from '../shared/contracts.ts';
import {stationsFor,layoutFor} from '../src/office/layout.ts';
import {contactPose,contactFrame,ContactMotion} from '../src/office/interactions.ts';
import {OfficeNavigation} from '../src/office/navigation.ts';
import {studies,clear} from '../scripts/room-studies-v2-layout.ts';
import {contactItems} from '../src/office/design-furniture.ts';
const active:Session={id:'test',projectId:'fixture',checkout:'fixture',version:'fixture',summary:'',lastObservedAt:new Date().toISOString(),activity:'editing',phase:'active',lastEventAt:new Date().toISOString(),activeTools:{edit:'editing'}};
test('every supported chair is used; rear chairs never borrow an incompatible front pose',()=>{
 for(const room of ['reading','editing','testing','executing','lounge','quota'])assert.equal(stationsFor(room).filter(s=>s.seat).length,2,room);
 for(const room of ['meeting','planning']){
  const stations=stationsFor(room);assert(stations.slice(0,2).every(s=>s.seat&&s.use==='sit'));assert(stations.slice(2).every(s=>!s.seat));
 }
 assert.equal(stationsFor('production')[0].use,'sit');
 assert.equal(stationsFor('searching')[1].use,'read');
});
test('station props select work posture; input, gaps, stale and disconnected observations stay calm',()=>{
 const desk=stationsFor('editing')[1],reading=stationsFor('searching')[1],table=stationsFor('planning')[0];
 assert.equal(contactPose(active,desk),'type');assert.equal(contactPose(active,reading),'read');assert.equal(contactPose(active,table),'sit');
 for(const s of [{...active,activeTools:{}},{...active,phase:'returned'},{...active,activity:'input'},{...active,lastEventAt:'2000-01-01T00:00:00.000Z'}] as Session[])assert.equal(contactPose(s,desk),'sit');
 assert.equal(contactPose(active,desk,false),'sit');
 assert.equal(contactFrame('cat','type',400,true),'type-1');assert.equal(contactFrame('cat','type',400,false),'type-0');assert.equal(contactFrame('fox','sit',400,true),'type-0');
});
test('contact interpolation stays on the checked own-chair connector; it resets on views and reduction',()=>{
 for(const room of studies)for(const station of stationsFor(room.id).filter(s=>s.seat)){
  const source=room.stations.find(s=>s.id===station.id)!,motion=new ContactMotion();
  motion.sample('a','all',{x:0,y:0},0);
  const target={x:station.seat!.x-station.x,y:station.seat!.y-station.y};let previous={x:station.x,y:station.y};
  for(let i=0;i<8;i++){const sample=motion.sample('a','all',target,.04),point={x:station.x+sample.offset.x,y:station.y+sample.offset.y};assert(clear(room,previous,point,source.owner),room.id);previous=point;}
  assert.deepEqual(previous,station.seat);
  assert.deepEqual(motion.sample('a','focus',{x:0,y:0},0).offset,{x:0,y:0});
  assert.deepEqual(motion.sample('a','focus',target,0,true).offset,target);
  motion.retain(new Set());assert.deepEqual(motion.offset('a'),{x:0,y:0});
 }
});
test('a corridor trip waits for chair exit; releasing the contact hold resumes its existing path',()=>{
 const nav=new OfficeNavigation(layoutFor('all'));nav.sync([{id:'a',room:'reading'}]);nav.sync([{id:'a',room:'editing'}]);
 const a=nav.agents.get('a')!,before={x:a.x,y:a.y};nav.step(.04,false,new Set(['a']));assert.deepEqual({x:a.x,y:a.y},before);
 nav.step(.04);assert.notDeepEqual({x:a.x,y:a.y},before);
});
test('keyboard contact correction keeps desk/chair geometry and never moves cabinet or reading props',()=>{
 for(const room of studies){
  const items=contactItems(room.id);
  for(const source of room.items){
   const actual=items.find(i=>i.id===source.id)!,desk=room.items.find(i=>i.id===source.support),keyboard=source.key==='furniture/keyboard-mouse-v1'&&desk?.key==='furniture/developer-desk-v1';
   if(keyboard){assert.equal(actual.x,source.x);assert.equal(actual.y,source.y);assert(actual.dx!<source.dx!,'keyboard must reach the native hand position');}
   else assert.deepEqual(actual,source);
  }
 }
});
