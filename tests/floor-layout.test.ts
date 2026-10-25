import {test} from 'node:test';
import assert from 'node:assert/strict';
import {layoutFor,localObstacles,stationsFor,sceneWalkable,sceneClearSegment} from '../src/office/layout.ts';
import {findPath,OfficeNavigation} from '../src/office/navigation.ts';
import {floorRoomIds} from '../src/office/world.ts';

test('connected overview preserves the verification station contract and fits all rooms without overlap',()=>{
 const all=layoutFor('all'),verification=layoutFor('verification');
 assert.equal(all.rooms.length,12);
 for(const r of all.rooms){
  for(const other of all.rooms)if(r.id!==other.id)assert(r.x+r.width<=other.x||other.x+other.width<=r.x||r.y+r.height<=other.y||other.y+other.height<=r.y,`${r.id} overlaps ${other.id}`);
  const focused=layoutFor(r.id).rooms[0];assert.equal(r.width,focused.width);assert.equal(r.height,focused.height);
 }
 for(const id of ['executing','review','testing']){
  const a=all.rooms.find(r=>r.id===id)!,v=verification.rooms.find(r=>r.id===id)!;
  assert.equal(a.width,v.width);assert.equal(a.height,v.height);assert.deepEqual(localObstacles(a),localObstacles(v));
 }
 assert.deepEqual(stationsFor('executing').map(s=>s.id),['computer-1','computer-2','rack-1','rack-2','bench','console']);
 const meeting=all.rooms.find(r=>r.id==='meeting')!;
 assert(all.rooms.find(r=>r.id==='reading')!.x<meeting.x);
 assert(all.rooms.find(r=>r.id==='editing')!.x>meeting.x+meeting.width);
 assert(all.rooms.find(r=>r.id==='input')!.y>meeting.y+meeting.height);
});

test('entry reaches every room and all central/server work points without cutting a wall',()=>{
 const layout=layoutFor('all');assert(sceneWalkable(layout,layout.entry));
 for(const room of layout.rooms){
  const stations=stationsFor(room.id),selected=['executing','meeting'].includes(room.id)?stations:stations.slice(0,1);
  for(const s of selected){
   const goal={x:room.x+s.x,y:room.y+s.y};assert(sceneWalkable(layout,goal),`blocked ${room.id}/${s.id}`);
   const route=findPath(layout.entry,goal,[],layout);assert(route,`no entry route ${room.id}/${s.id}`);
   let previous=layout.entry;for(const next of route){assert(sceneClearSegment(layout,previous,next));previous=next;}
  }
 }
});

test('enlarged rooms pack safely in purpose tabs and a view switch retains identity and reserved station',()=>{
 for(const view of ['work','collaboration']){
  const rooms=layoutFor(view).rooms;
  for(const a of rooms)for(const b of rooms)if(a.id!==b.id)assert(a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y);
 }
 const navigation=new OfficeNavigation(layoutFor('all'));
 const destinations=floorRoomIds.map(id=>({id:'record-'+id,room:id}));navigation.sync(destinations);
 const stations=new Map([...navigation.agents.values()].map(a=>[a.id,a.slot]));
 navigation.setLayout(layoutFor('collaboration'));navigation.sync(destinations.filter(d=>['meeting','input','planning'].includes(d.room)));
 for(const a of navigation.agents.values())assert.equal(a.slot,stations.get(a.id));
});
