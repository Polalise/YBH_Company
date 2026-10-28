import {test} from 'node:test';
import assert from 'node:assert/strict';
import {solveArm,armLengths} from '../src/office/arm-rig.ts';
import fs from 'node:fs';
import {standingWorkPose} from '../src/office/action-drawing.ts';
import {propContact} from '../src/office/contact-rig.ts';
import {workFrame} from '../src/office/action-cycle.ts';
import {stationsFor,layoutFor,sceneWalkable} from '../src/office/layout.ts';
import {studies} from '../scripts/room-studies-v2-layout.ts';
import type {AssetBatch,Sprite} from '../src/office/assets.ts';

test('fixed upper arm and forearm bend without changing proportions at any reach or zoom',()=>{
 for(const unit of [.5,18,36,108])for(const side of [-1,1])for(let i=0;i<360;i+=5)for(const radius of [0,.005,.05,.15,.28,.345,.5,3]){
  const shoulder={x:17,y:29},goal={x:17+Math.cos(i*Math.PI/180)*radius*unit,y:29+Math.sin(i*Math.PI/180)*radius*unit};
  const r=solveArm(shoulder,goal,unit,side);
  assert(Math.abs(Math.hypot(r.elbow.x-17,r.elbow.y-29)/unit-armLengths.upper)<1e-10);
  assert(Math.abs(Math.hypot(r.hand.x-r.elbow.x,r.hand.y-r.elbow.y)/unit-armLengths.fore)<1e-10);
  assert(Math.hypot(r.hand.x-17,r.hand.y-29)<=unit*.345+1e-10);
  if(radius>=.015&&radius<=.345)assert(Math.hypot(r.hand.x-goal.x,r.hand.y-goal.y)<1e-10);
  else assert(r.clamped||r.folded);
 }
});

test('all sixteen bodies reach every standing prop through a full cycle without lengthening or losing contact',()=>{
 const assets=[...JSON.parse(fs.readFileSync('public/office-assets/full-v3/catalog.json','utf8')).assets,...JSON.parse(fs.readFileSync('public/office-assets/room-studies-v2/catalog.json','utf8')).assets];
 const batch={sprites:new Map(assets.map(asset=>[asset.key,{asset} as Sprite])),errors:new Map()} as AssetBatch;
 const bodies=[...batch.sprites.values()].filter(s=>s.asset.key.includes('/work-body-'));
 const p=(x:number,y:number)=>({x:(x-y)*Math.sqrt(3)/2,y:(x+y)/2});let combinations=0;
 for(const room of studies)for(const st of stationsFor(room.id).filter(s=>s.use==='inspect')){
  const binding=propContact({id:room.id,x:0,y:0},st,batch,p,1);if(!binding)continue;
  assert(sceneWalkable(layoutFor(room.id),st),room.id+'/'+st.id+' body intersects furniture');
  for(const body of bodies){combinations++;
   for(let i=0;i<=850;i++){
    const seconds=i*.012,frame=workFrame(binding.action,binding.action==='monitor'?'view':'operate',seconds),pose=standingWorkPose(body,p(st.x,st.y),1,st.facing==='nw',frame,binding.target,seconds);
    const key=room.id+'/'+st.id+'/'+body.asset.key+'/'+frame.phase;
    assert(!pose.arm.clamped&&!pose.arm.folded,key+' unreachable near hand');assert(!pose.farArm.clamped&&!pose.farArm.folded,key+' unreachable far hand');
    if(frame.mode==='operate'&&frame.reach===1)assert(Math.hypot(pose.arm.hand.x-pose.goal.x,pose.arm.hand.y-pose.goal.y)<1e-9,key+' missed prop');
   }
  }
 }
 assert.equal(combinations,192);
});
