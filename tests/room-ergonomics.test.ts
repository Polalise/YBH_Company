import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {studies} from '../scripts/room-studies-v2-layout.ts';
import {stationsFor} from '../src/office/layout.ts';
import {contactFrame} from '../src/office/interactions.ts';
import {fullAssetKeys} from '../src/office/full-assets.ts';
import type {Session} from '../shared/contracts.ts';

test('desk users sit at the open long edge, centred in its knee opening and facing the props',()=>{
 let desks=0;
 for(const room of studies)for(const desk of room.items.filter(i=>['furniture/reading-desk-v1','furniture/developer-desk-v1'].includes(i.key))){
  const footprint=room.obstacles.find(b=>b.id===desk.id)!,seat=room.stations.find(s=>s.id===desk.id)!;
  assert(Math.abs(seat.at.x-(footprint.x+footprint.width/2))<.01,room.id+'/'+desk.id+' chair is at a short end');
  assert(seat.at.y>footprint.y+footprint.height,room.id+' chair must be outside open working edge');
  assert.equal(seat.facing,'ne');assert.equal(room.items.find(i=>i.id===seat.owner)?.flip,true);
  const props=room.items.filter(i=>i.support===desk.id);assert(props.length);
  assert(props.every(p=>Math.abs(p.dx??0)<.8),'A detached side tray returned');desks++;
 }
 assert.equal(desks,12);
});

test('four-place meeting and quota rooms have four seats; spare standing reservations avoid doors and chair exits',()=>{
 for(const room of studies){
  const stations=stationsFor(room.id);assert.equal(stations.length,room.id==='executing'?6:4);
  assert.equal(new Set(stations.map(s=>s.id)).size,stations.length,room.id+' duplicate reservation');
  if(['planning','meeting','quota'].includes(room.id))assert.equal(stations.filter(s=>s.seat).length,4);
  for(const wait of stations.filter(s=>s.id.startsWith('standing-wait-'))){
   assert(Math.hypot(wait.x-room.entry.x,wait.y-room.entry.y)>=1.5,room.id+' door blocked');
   for(const seat of stations.filter(s=>s.seat))assert(Math.hypot(wait.x-seat.seat!.x,wait.y-seat.seat!.y)>=1.6,room.id+' chair exit blocked');
  }
 }
});

test('rear seated art exists for all species and is retained through processing, return and disconnection',async()=>{
 const catalog=JSON.parse(await fs.readFile('public/office-assets/full-v3/catalog.json','utf8'));
 const rear=catalog.assets.filter((a:any)=>a.pose==='sit-back');assert.equal(rear.length,16);
 for(const a of rear){
  assert.equal(a.nativeFacing,'ne');assert(a.bounds.left>0&&a.bounds.top>0&&a.bounds.left+a.bounds.width<512);
  for(const pose of ['read','type','draw','sit'] as const)assert.equal(contactFrame(a.species,pose,400,true,true),pose==='sit'?'sit-back':'desk-back');
  const now=new Date().toISOString(),base={id:'worker',projectId:'fixture',checkout:'',version:'fixture',summary:'',activity:'editing',phase:'active',lastObservedAt:now,lastEventAt:now,activeTools:{edit:'editing'}} as Session;
  for(const session of [base,{...base,activeTools:{}},{...base,phase:'returned'}] as Session[]){
   const keys=fullAssetKeys([session],'editing',{version:3,records:{worker:a.species}},[],true);
   assert(keys.includes(a.key));assert(!keys.some(k=>k.includes('/type-')||k.includes('/read-')),'Rear chairs must not load front working poses');
  }
 }
});

test('rack and counter users approach the visible operating face with body clearance',()=>{
 for(const id of ['executing','testing','lounge']){
  const room=studies.find(r=>r.id===id)!;
  const pairs=id==='executing'?[['rack-1','rack-1'],['rack-2','rack-2'],['bench','bench'],['console','console']]:id==='testing'?[['rack-check','test-rack']]:[['coffee','coffee-station']];
  for(const [stationId,itemId]of pairs){const station=room.stations.find(s=>s.id===stationId)!,item=room.items.find(i=>i.id===itemId)!;
   assert(station.at.x>item.x);assert(Math.abs(station.at.y-item.y)<=.21,'operating face body clearance');assert.equal(station.facing,'nw');
  }
 }
});
