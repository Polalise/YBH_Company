import {test} from 'node:test';
import assert from 'node:assert/strict';
import {anchoredOverlay} from '../src/office/overlays.ts';
import {OfficeNavigation} from '../src/office/navigation.ts';
import {clearSegment,roomSlots,roomPosition} from '../src/office/world.ts';
import {rasterRoom} from '../src/office/sprites.ts';
import type {AssetBatch,Sprite} from '../src/office/assets.ts';

test('room captions stay on their anchors during actor crossings, pan and zoom; clipped captions do not follow the viewport',()=>{
 const bounds={x:0,y:0,width:800,height:500},anchor={x:200,y:250};
 const label=anchoredOverlay(anchor,100,21,[],bounds)!;
 assert.equal(anchoredOverlay(anchor,100,21,[label],bounds),null);
 assert.deepEqual(anchoredOverlay(anchor,100,21,[{x:350,y:200,width:40,height:60}],bounds),label);
 const pan=anchoredOverlay({x:270,y:285},100,21,[],bounds)!;assert.equal(pan.x-label.x,70);assert.equal(pan.y-label.y,35);
 assert.equal(anchoredOverlay({x:-20,y:100},100,21,[],bounds),null);
 assert.equal(anchoredOverlay({x:820,y:250},100,21,[],bounds),null);
});

test('new reading/development seats remain reachable through continuous collision-free transfers',()=>{
 for(const [from,to] of [['reading','editing'],['editing','executing'],['executing','reading'],['reading','lounge'],['lounge','editing']]){
  const nav=new OfficeNavigation();nav.sync([{id:'worker',room:from}]);nav.sync([{id:'worker',room:to}]);
  for(let i=0;i<1000;i++){const a=nav.agents.get('worker')!,before={x:a.x,y:a.y};nav.step(.04);assert.ok(clearSegment(before,a),`${from}->${to}`);}
  const a=nav.agents.get('worker')!,r=roomPosition(to),seat=roomSlots(to)[0];assert.ok(Math.hypot(a.x-r.x-seat.x,a.y-r.y-seat.y)<.001,`${from}->${to} stuck`);
 }
});

test('foreground walls and intact furniture occlude rear-corridor actors, while seated occupants render after their chair',()=>{
 const calls:unknown[]=[],ctx={getTransform:()=>({a:2}),drawImage:(...args:unknown[])=>calls.push(args[0]),save(){},translate(){},scale(){},restore(){}} as unknown as CanvasRenderingContext2D;
 const sprite=(key:string):Sprite=>({asset:{key,frame:[1024,1024],pivot:[512,896],bounds:{left:0,top:0,width:1024,height:1024}},image:{id:key},crop:{x:0,y:0,w:256,h:256},resolution:'1x',pivot:[128,224]} as unknown as Sprite);
 const keys=['architecture/oak-floor-v1','architecture/cream-wall-left-v2','architecture/cream-wall-right-v2','rooms/executing/assembly-v3'];
 const batch={sprites:new Map(keys.map(key=>[key,sprite(key)])),errors:new Map()} as AssetBatch;
 const jobs=rasterRoom(ctx,batch,{x:0,y:0},64,'executing',12)!;
 const rear={id:'rear'},occupant={id:'occupant'};
 const scene=[...jobs,{depth:11.5,draw:()=>calls.push(rear)},{depth:15.25,draw:()=>calls.push(occupant)}].sort((a,b)=>a.depth-b.depth);
 for(const job of scene)job.draw();
 const assembly=calls.indexOf(batch.sprites.get(keys[3])!.image);
 assert.ok(calls.indexOf(rear)<assembly);assert.ok(assembly<calls.indexOf(occupant));
 assert.ok(calls.indexOf(rear)<calls.indexOf(batch.sprites.get(keys[1])!.image));
});

test('connected library tabletop and props remain behind the seated actor so the head cannot be erased',()=>{
 const calls:string[]=[],ctx={save(){},translate(){},scale(){},restore(){},beginPath(){},ellipse(){},fill(){},drawImage:(image:{id:string})=>calls.push(image.id)} as unknown as CanvasRenderingContext2D;
 const keys=['reading-desk','reading-chair-se','low-bookcase','desk-lamp','open-book','plant'].map(id=>'furniture/'+id+'-v1');
 const sprite=(key:string):Sprite=>({asset:{key,frame:[1024,1024],pivot:[512,896],bounds:{left:0,top:0,width:1024,height:1024}},image:{id:key},crop:{x:0,y:0,w:256,h:256},resolution:'1x',pivot:[128,224]} as unknown as Sprite);
 const batch={sprites:new Map(keys.map(key=>[key,sprite(key)])),errors:new Map()} as AssetBatch;
 const jobs=rasterRoom(ctx,batch,{x:0,y:0},64,'reading',0,false)!;
 const seat=roomSlots('reading')[0];
 jobs.push({depth:seat.x+seat.y,draw:()=>calls.push('seated-head-and-torso')});
 for(const job of jobs.sort((a,b)=>a.depth-b.depth))job.draw();
 for(const id of ['reading-desk','desk-lamp','open-book'])assert(calls.indexOf('furniture/'+id+'-v1')<calls.indexOf('seated-head-and-torso'));
});
