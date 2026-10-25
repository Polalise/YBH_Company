import {test} from 'node:test';
import assert from 'node:assert/strict';
import {layoutFor,stationsFor,sceneWalkable,sceneClearSegment,roomCapacity} from '../src/office/layout.ts';
import {OfficeNavigation,findPath} from '../src/office/navigation.ts';
import {sceneSessions} from '../src/office/runtime.ts';
import type {Session} from '../shared/contracts.ts';

test('purpose views pack their own rooms; every station is reachable without crossing furniture',()=>{
  for(const view of ['all','verification','work','collaboration','reading','executing']){
    const layout=layoutFor(view);
    for(const r of layout.rooms)for(const s of stationsFor(r.id)){
      const goal={x:r.x+s.x,y:r.y+s.y};
      assert.ok(sceneWalkable(layout,goal),`${view}/${r.id}/${s.id} blocked`);
      const route=findPath(layout.entry,goal,[],layout);assert.ok(route,`${view}/${r.id}/${s.id} unreachable`);
      let before=layout.entry;for(const p of route!){assert.ok(sceneClearSegment(layout,before,p));before=p;}
    }
    for(const a of layout.rooms)for(const b of layout.rooms)if(a!==b)assert.ok(a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y,'overlapping rooms');
  }
  assert.equal(layoutFor('verification').rooms.length,3);
  assert.notDeepEqual(layoutFor('all').rooms.find(r=>r.id==='executing'),layoutFor('verification').rooms.find(r=>r.id==='executing'));
  assert.equal(layoutFor('executing').rooms[0].width,8);
});

test('six server reservations survive reordering/view changes and release on departure',()=>{
  const nav=new OfficeNavigation(layoutFor('all'));
  const list=['a','b','c','d','e','f'].map(id=>({id,room:'executing'}));nav.sync(list);
  assert.equal(nav.agents.size,6);assert.equal(roomCapacity('executing'),6);
  const slots=new Map([...nav.agents].map(([id,a])=>[id,a.slot]));
  nav.sync([...list].reverse());nav.setLayout(layoutFor('verification'));nav.sync(list);
  for(const [id,a]of nav.agents){assert.equal(a.slot,slots.get(id));assert.ok(sceneWalkable(layoutFor('verification'),a));}
  nav.sync([...list.slice(1),{id:'g',room:'executing'}]);assert.equal(nav.agents.get('g')!.slot,0);
  nav.sync([{id:'b',room:'review'}]);
  for(let i=0;i<1400;i++){const a=nav.agents.get('b')!,before={x:a.x,y:a.y};nav.step(.04);assert.ok(sceneClearSegment(layoutFor('verification'),before,a));}
  const b=nav.agents.get('b')!;assert.ok(Math.hypot(b.x-b.goal.x,b.y-b.goal.y)<.001);
});

test('server overflow keeps the selected session and never allocates a seventh overlapping station',()=>{
  const now=Date.now(),sessions=Array.from({length:9},(_,i)=>({id:'server-'+i,projectId:'test',checkout:'test',version:'fixture',summary:'',lastObservedAt:new Date(now).toISOString(),activity:'executing',phase:'active',lastEventAt:new Date(now).toISOString(),activeTools:{shell:'executing'}} as Session));
  const list=sceneSessions(sessions,'server-8','verification',now);assert.equal(list.length,6);assert.ok(list.some(s=>s.id==='server-8'));
  const nav=new OfficeNavigation(layoutFor('verification'));nav.sync(list.map(s=>({id:s.id,room:'executing'})));
  assert.equal(nav.agents.size,6);assert.equal(new Set([...nav.agents.values()].map(a=>`${a.x},${a.y}`)).size,6);
});

test('opposing transfers in the new verification floor remain on the floor and never overlap',()=>{
  const layout=layoutFor('verification'),nav=new OfficeNavigation(layout);
  nav.sync([{id:'a',room:'executing'},{id:'b',room:'review'}]);
  nav.sync([{id:'a',room:'review'},{id:'b',room:'executing'}]);
  for(let i=0;i<1800;i++){
    const before=new Map([...nav.agents].map(([id,a])=>[id,{x:a.x,y:a.y}]));nav.step(.04);
    for(const [id,a]of nav.agents)assert.ok(sceneClearSegment(layout,before.get(id)!,a));
    const [a,b]=[...nav.agents.values()];assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=.38-.0001);
  }
  for(const a of nav.agents.values())assert.ok(Math.hypot(a.x-a.goal.x,a.y-a.goal.y)<.001);
  assert.equal(sceneWalkable(layout,{x:4,y:10}),false,'The L-shaped cutout must not be walkable');
});
