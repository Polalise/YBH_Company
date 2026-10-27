import {test} from 'node:test';
import assert from 'node:assert/strict';
import {studies,inspectStudy,route,type Study} from '../scripts/room-studies-v2-layout.ts';

test('revised room proposals give every declared work point a floor path and remove atomic room furniture',()=>{
 assert.equal(studies.length,12);let points=0;
 for(const r of studies){
  assert(!r.items.some(i=>i.key.startsWith('rooms/')),r.id+' still uses an indivisible room assembly');
  assert.equal(new Set(r.items.map(i=>i.id)).size,r.items.length,r.id+' duplicate item');
  for(const i of r.items)if(i.support)assert(r.items.some(parent=>parent.id===i.support),r.id+'/'+i.id+' has no support');
  const result=inspectStudy(r);points+=result.paths.length;
  assert.equal(result.paths.length,r.stations.length);assert.deepEqual(result.overlaps,[]);
  for(const station of r.stations)if(station.pose!=='stand')assert(station.owner&&r.obstacles.some(b=>b.id===station.owner),r.id+'/'+station.id+' has no seat footprint');
 }
 assert.equal(points,40);
 assert.deepEqual(studies.find(r=>r.id==='executing')!.stations.map(s=>s.id).sort(),['computer-1','computer-2','rack-1','rack-2','bench','console'].sort());
});

test('a path cannot squeeze an actor through a narrower gap or walk through a full barrier',()=>{
 const base:Study={id:'negative',name:'negative',size:[4,4],items:[],obstacles:[],stations:[],entry:{x:1,y:3.5},intent:'',notes:''};
 const blocked={...base,obstacles:[{id:'left',x:0,y:2,width:1.9,height:.3},{id:'right',x:2.1,y:2,width:1.9,height:.3}]};
 assert.throws(()=>route(blocked,{x:1,y:1}),/No route/);
 const passable={...base,obstacles:[{id:'left',x:0,y:2,width:1.6,height:.3},{id:'right',x:2.4,y:2,width:1.6,height:.3}]};
 assert(route(passable,{x:1,y:1}).length>2);
});

test('the final seat connector may ignore its own chair but cannot ignore unrelated furniture',()=>{
 const r=structuredClone(studies.find(r=>r.id==='editing')!);
 const s=r.stations[0],seat=r.obstacles.find(b=>b.id===s.owner)!;
 assert.doesNotThrow(()=>inspectStudy(r));
 // An unowned object over the seat must fail even though the chair is owned.
 r.obstacles.push({...seat,id:'foreign-obstacle'});
 assert.throws(()=>inspectStudy(r),/connector blocked|Overlapping footprints|No route/);
});
