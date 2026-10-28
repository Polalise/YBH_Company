import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import sharp from 'sharp';
import {studies} from '../scripts/room-studies-v2-layout.ts';import {stationsFor} from '../src/office/layout.ts';
import {contactBinding,propContact} from '../src/office/contact-rig.ts';import {deskWorkPose} from '../src/office/desk-drawing.ts';
import {workFrame} from '../src/office/action-cycle.ts';import type {AssetBatch,Sprite} from '../src/office/assets.ts';
import {roundAttention} from '../src/office/interactions.ts';
import type {Session} from '../shared/contracts.ts';
const assets=[...JSON.parse(fs.readFileSync('public/office-assets/full-v3/catalog.json','utf8')).assets,...JSON.parse(fs.readFileSync('public/office-assets/room-studies-v2/catalog.json','utf8')).assets];
const batch={sprites:new Map(assets.map(asset=>[asset.key,{asset} as Sprite])),errors:new Map()} as AssetBatch;
const project=(x:number,y:number)=>({x:(x-y)*Math.sqrt(3)/2,y:(x+y)/2});
test('contact pixels belong to actual opaque prop surfaces, including the board nib through its whole contact sweep',async()=>{
 for(const room of studies)for(const st of stationsFor(room.id)){
  const binding=contactBinding(room.id,st);if(!binding)continue;const item=room.items.find(i=>i.id===binding.item)!,asset=assets.find(a=>a.key===item.key)!;
  const file=asset.normalized??asset.file,{data,info}=await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true}),factor=info.width/asset.frame[0];
  const points=[binding.point];if(binding.action==='board')for(const dx of [-.025,0,.025])for(const dy of [-.012,0,.012])points.push([binding.point[0]+dx*256/item.scale!,binding.point[1]+dy*256/item.scale!]);
  for(const [x,y]of points){const px=Math.round(x*factor),py=Math.round(y*factor);assert(data[(py*info.width+px)*4+3]>180,room.id+'/'+st.id+' contact lies outside actual prop');}
 }
});
test('sixteen armless seated bodies contact supported books, keys and pen glass with fixed lengths and stable pelvis',()=>{
 let n=0;for(const room of studies)for(const st of stationsFor(room.id).filter(s=>s.seat&&['read','type','draw'].includes(s.use??''))){
  const binding=propContact({id:room.id,x:0,y:0},st,batch,project,1)!,floor=project(st.seat!.x,st.seat!.y),at={x:floor.x+(st.dx??0),y:floor.y+(st.dy??0)};
  for(const body of [...batch.sprites.values()].filter(s=>s.asset.key.includes('/desk-body-'))){n++;assert.deepEqual(body.asset.pivot,[256,360]);
   for(let i=0;i<500;i++){const frame=workFrame(binding.action,binding.action==='read'?'view':'operate',i*.02),pose=deskWorkPose(body,at,1.25,false,frame,binding.target);
    assert(!pose.arm.clamped&&!pose.arm.folded,room.id+'/'+body.asset.key+' near arm');assert(!pose.farArm.clamped&&!pose.farArm.folded,room.id+'/'+body.asset.key+' far arm');
    if(pose.amount===1)assert(Math.hypot(pose.arm.hand.x-pose.goal.x,pose.arm.hand.y-pose.goal.y)<1e-8);
   }
  }
 }assert.equal(n,192);
});
test('screen, marker and coffee controls stay clear of each native head silhouette',async()=>{
 const bodies=await Promise.all([...batch.sprites.values()].filter(s=>s.asset.key.includes('/work-body-')).map(async sprite=>({sprite,...await sharp((sprite.asset as any).normalized).ensureAlpha().raw().toBuffer({resolveWithObject:true})})));
 for(const room of studies)for(const st of stationsFor(room.id).filter(s=>s.use==='inspect')){
  const binding=propContact({id:room.id,x:0,y:0},st,batch,project,1);if(!binding||!['board','search','coffee'].includes(binding.action))continue;const at=project(st.x,st.y),flip=st.facing==='nw';
  for(const {sprite,data,info}of bodies){const x=Math.round((binding.target.x-at.x)*256*(flip?-1:1)+sprite.asset.pivot[0]),y=Math.round((binding.target.y-at.y)*256+sprite.asset.pivot[1]);
   if(x<0||x>=info.width||y<0||y>=info.height||y>=sprite.asset.landmarks!.neck![1])continue;
   assert(data[(y*info.width+x)*4+3]<80,room.id+'/'+(sprite.asset as any).species+' head hides contact');
  }
 }
});

test('round-table attention requires observed activity and never invents rest-room or conversation evidence',()=>{
 const active={phase:'active',lastEventAt:new Date().toISOString(),activeTools:{plan:'planning'}} as unknown as Session;
 for(const room of ['planning','meeting']){assert(roundAttention(active,room));assert(!roundAttention(active,room,false));assert(!roundAttention({...active,activeTools:{}},room));assert(!roundAttention({...active,phase:'returned'},room));}
 for(const room of ['quota','lounge','reading'])assert(!roundAttention(active,room));
});
