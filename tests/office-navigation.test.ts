import {test} from 'node:test';
import assert from 'node:assert/strict';
import {floorRoomIds,roomPosition,standingSlots,walkable,obstacles} from '../src/office/world.ts';
import {OfficeNavigation,findPath} from '../src/office/navigation.ts';
import {roomsForView,roomId} from '../src/rooms.ts';
import {sceneSessions} from '../src/office/runtime.ts';
import type {Session} from '../shared/contracts.ts';
import {roomCapacity,layoutFor,stationsFor,sceneClearSegment,type SceneLayout} from '../src/office/layout.ts';
test('all twelve rooms retain identity and dimensions in purpose and focused views; empty lounges require no inference',()=>{
  const all=roomsForView('all');assert.equal(all.length,12);
  for(const id of floorRoomIds){const a=all.find(r=>r.id===id)!,focus=roomsForView(id)[0];assert.deepEqual({width:a.width,height:a.height},{width:focus.width,height:focus.height});assert.deepEqual({x:focus.x,y:focus.y},{x:0,y:0});}
  for(const r of roomsForView('work'))assert.ok(all.some(a=>a.id===r.id));
  for(const activity of ['neutral','reading','editing','input'] as const)assert.ok(!['lounge','quota'].includes(roomId({activity} as Session)));
});
test('all room entries and reserved standing places have connected obstacle-free routes',()=>{
  const start={x:.5,y:3.25};
  for(const room of floorRoomIds)for(const local of standingSlots){const r=roomPosition(room),goal={x:r.x+local.x,y:r.y+local.y};assert.ok(walkable(goal),room);const route=findPath(start,goal);assert.ok(route,room);let prev=start;for(const point of route){assert.ok(walkable(point));assert.ok(Math.abs(point.x-prev.x)+Math.abs(point.y-prev.y)<=.25001);prev=point;}assert.deepEqual(prev,goal);}
  const wall=obstacles[0];assert.equal(findPath(start,{x:wall.x+.1,y:wall.y+.1}),null);
});

test('authored weighted routes retain deterministic turns, exact ergonomic approaches and collision-free connectors',()=>{
  const layout=layoutFor('all'),at=(id:string)=>{const room=layout.rooms.find(r=>r.id===id)!,station=stationsFor(id)[0];return{x:room.x+station.x,y:room.y+station.y};};
  // Room-local approach coordinates changed in #104; corridor lane costs and
  // frontier ordering did not. Pin the revised approach connectors as well.
  const cases:{from:string;to:string;points:number;turns:number[][]}[]=[
    {from:'entry',to:'reading',points:56,turns:[[3.5,27.5],[1.5,27.5],[1.5,21.75],[3,21.75],[3.15,21.65]]},
    {from:'entry',to:'executing',points:240,turns:[[3.5,27.5],[7.5,27.5],[7.5,25.75],[8,25.75],[8,25.5],[9,25.5],[9,9],[29,9],[29,6.25],[30.25,6.25],[30.25,2.75],[34.35,2.75]]},
    {from:'entry',to:'production',points:149,turns:[[3.5,27.5],[7.5,27.5],[7.5,26.75],[30.25,26.75],[30.25,23.5],[32,23.5],[32.25,23.45]]},
    {from:'editing',to:'reading',points:193,turns:[[31,13],[30,13],[30,18],[21.5,18],[21.5,18.25],[21.25,18.25],[21.25,20],[8,20],[8,25.75],[1.5,25.75],[1.5,21.75],[3,21.75],[3.15,21.65]]},
    {from:'searching',to:'planning',points:87,turns:[[2.5,12],[2.5,12.75],[.75,12.75],[.75,16.25],[-.5,16.25],[-.5,8.5],[.75,8.5],[.75,3.5],[1.09,3.45]]}
  ];
  for(const item of cases){const from=item.from==='entry'?layout.entry:at(item.from),to=at(item.to),route=findPath(from,to,[],layout)!;assert.ok(route);assert.equal(route.length,item.points);assert.deepEqual(route.at(-1),to);let previous=from;
    const turns=route.filter((point,i)=>{assert.ok(sceneClearSegment(layout,previous,point));const prior=previous;previous=point;const next=route[i+1];return !next||Math.abs((point.x-prior.x)*(next.y-point.y)-(point.y-prior.y)*(next.x-point.x))>1e-9;}).map(p=>[Math.round(p.x*1e8)/1e8,Math.round(p.y*1e8)/1e8]);assert.deepEqual(turns,item.turns,`${item.from}→${item.to}`);
  }
});

test('unreachable valid goals exhaust safely, and a later open route is evaluated anew',()=>{
  const layout:SceneLayout={key:'test-barrier',rooms:[],bounds:{x:0,y:0,width:3,height:3},entry:{x:.5,y:.5},outline:[{x:0,y:0},{x:3,y:0},{x:3,y:3},{x:0,y:3}],obstacles:[{x:1.4,y:0,width:.2,height:3}]},to={x:2.5,y:.5};
  assert.equal(findPath(layout.entry,to,[],layout),null);layout.obstacles=[];const route=findPath(layout.entry,to,[],layout)!;assert.ok(route);assert.deepEqual(route.at(-1),to);assert.equal(route.length,8);
});
test('reservations survive reorder, release on departure and route to a changed destination',()=>{
  const n=new OfficeNavigation(),four=['a','b','c','d'].map(id=>({id,room:'reading'}));n.sync(four);
  const before=Object.fromEntries([...n.agents].map(([id,a])=>[id,a.slot]));n.sync([...four].reverse());assert.deepEqual(Object.fromEntries([...n.agents].map(([id,a])=>[id,a.slot])),before);
  n.sync([{id:'a',room:'editing'},...four.slice(1)]);assert.ok(n.agents.get('a')!.route.length);
  for(let i=0;i<1400;i++){n.step(.04);for(const a of n.agents.values())assert.ok(walkable(a));}
  assert.ok(Math.hypot(n.agents.get('a')!.x-n.agents.get('a')!.goal.x,n.agents.get('a')!.y-n.agents.get('a')!.goal.y)<.001);
  n.sync([{id:'a',room:'editing'},{id:'e',room:'reading'}]);assert.equal(n.agents.size,2);assert.equal(n.agents.get('e')!.slot,0);
});
test('two crossing room changes avoid actor overlap; reduced motion reaches reserved positions immediately',()=>{
  const n=new OfficeNavigation();n.sync([{id:'a',room:'reading'},{id:'b',room:'editing'}]);n.sync([{id:'a',room:'editing'},{id:'b',room:'reading'}]);
  for(let i=0;i<1600;i++){n.step(.04);const[a,b]=[...n.agents.values()];assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=.38-.0001);}
  assert.ok([...n.agents.values()].every(a=>Math.hypot(a.x-a.goal.x,a.y-a.goal.y)<.001));
  n.sync([{id:'a',room:'input'},{id:'b',room:'input'}]);n.step(0,true);assert.ok([...n.agents.values()].every(a=>a.x===a.goal.x&&a.y===a.goal.y&&!a.route.length));
  n.sync([{id:'a',room:'neutral'}]);n.step(0,true);assert.ok(walkable(n.agents.get('a')!));
});
test('whole-floor capacity retains selected records and a focused room beyond the first 24',()=>{
  const now=Date.now(),sessions=floorRoomIds.slice(0,10).flatMap(room=>Array.from({length:5},(_,i)=>({id:`${room}-${i}`,activity:room==='editing'?'editing':'reading',stage:{stage:room==='review'?'review':room==='testing'?'testing':room==='production'?'production':room==='planning'?'planning':room==='executing'?'integration':room==='input'?'reporting':room==='searching'?'research':'implementation',source:'manual'},phase:'active',lastEventAt:new Date(now).toISOString()} as Session)));
  const chosen=sessions.at(-1)!.id,all=sceneSessions(sessions,chosen,'all',now);assert.ok(all.length<=24);assert.ok(all.some(s=>s.id===chosen));
  const counts=new Map<string,number>();for(const s of all){const room=roomId(s);counts.set(room,(counts.get(room)||0)+1);}assert.ok([...counts].every(([room,n])=>n<=roomCapacity(room)));
});
test('24 simultaneous room changes use safe final placement rather than unapproved crowd walking',()=>{
  const n=new OfficeNavigation(),before=Array.from({length:24},(_,i)=>({id:String(i),room:floorRoomIds[Math.floor(i/4)]}));
  n.sync(before);n.sync(before.map((d,i)=>({...d,room:floorRoomIds[(Math.floor(i/4)+1)%6]})));
  const agents=[...n.agents.values()];assert.equal(agents.length,24);
  for(const a of agents){assert.deepEqual({x:a.x,y:a.y},a.goal);assert.ok(!a.route.length&&!a.via.length);assert.ok(walkable(a));}
  for(let i=0;i<agents.length;i++)for(let j=i+1;j<agents.length;j++)assert.ok(Math.hypot(agents[i].x-agents[j].x,agents[i].y-agents[j].y)>=.38);
});

test('authored batches settle before later one/two-person trips and include existing movers in the budget',()=>{
  const nav=new OfficeNavigation(layoutFor('all')),rooms=['reading','editing','input','planning','searching','executing'];
  const before=Array.from({length:24},(_,i)=>({id:String(i),room:rooms[Math.floor(i/4)]})),after=before.map((d,i)=>({...d,room:rooms[(Math.floor(i/4)+1)%6]}));nav.sync(before);nav.sync(after);
  const settled=()=>{assert.equal(nav.agents.size,24);for(const a of nav.agents.values()){assert.deepEqual({x:a.x,y:a.y},a.goal);assert.equal(a.route.length,0);assert.equal(a.via.length,0);assert.equal(a.blocked,false);}};settled();
  const reservations=new Map([...nav.agents].map(([id,a])=>[id,a.slot]));nav.sync(after.slice().reverse());settled();assert.deepEqual(new Map([...nav.agents].map(([id,a])=>[id,a.slot])),reservations);
  const two=after.map(d=>['0','1'].includes(d.id)?{...d,room:'executing'}:d);nav.sync(two);for(const id of ['0','1'])assert.ok(nav.agents.get(id)!.route.length>0,'two trips must still plan paths');
  // Two old trips plus one new trip exceed the same global animation budget.
  const three=two.map(d=>d.id==='8'?{...d,room:'editing'}:d);nav.sync(three);settled();assert.equal(nav.step(.04),false);
  const one=three.map(d=>d.id==='8'?{...d,room:'planning'}:d);nav.sync(one);assert.ok(nav.agents.get('8')!.route.length>0,'a subsequent small update must not inherit the crowd shortcut');nav.step(0,true);settled();
});

test('two agents swap authored rooms on a populated floor without contact or a stuck trip',()=>{
  const layout=layoutFor('all'),nav=new OfficeNavigation(layout),rooms=['reading','editing','input','planning','searching','executing'];
  const before=Array.from({length:24},(_,i)=>({id:String(i),room:rooms[Math.floor(i/4)]}));nav.sync(before);
  const changed=before.map(d=>d.id==='0'?{...d,room:'editing'}:d.id==='4'?{...d,room:'reading'}:d);nav.sync(changed);let minimum=Infinity;
  for(let frame=0;frame<2400;frame++){nav.step(.04);const agents=[...nav.agents.values()];for(let i=0;i<agents.length;i++)for(let j=i+1;j<agents.length;j++)minimum=Math.min(minimum,Math.hypot(agents[i].x-agents[j].x,agents[i].y-agents[j].y));if(agents.every(a=>Math.hypot(a.x-a.goal.x,a.y-a.goal.y)<.001))break;}
  assert.ok(minimum>=.38-1e-9);for(const a of nav.agents.values()){assert.ok(Math.hypot(a.x-a.goal.x,a.y-a.goal.y)<.001,a.id);assert.equal(a.route.length,0);}
});
test('destination changes between grid points abandon the old route and reach the new reservation',()=>{
  const n=new OfficeNavigation();n.sync([{id:'a',room:'reading'}]);n.sync([{id:'a',room:'editing'}]);
  for(let i=0;i<37;i++)n.step(.04);
  n.sync([{id:'a',room:'input'}]);
  for(let i=0;i<1400;i++){n.step(.04);assert.ok(walkable(n.agents.get('a')!));}
  const a=n.agents.get('a')!;assert.deepEqual({x:a.x,y:a.y},a.goal);assert.equal(a.room,'input');
  assert.deepEqual(findPath({x:.6,y:3.25},{x:.5,y:3.25}),[{x:.5,y:3.25}]);
});
