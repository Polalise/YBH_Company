import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import sharp from 'sharp';
import {contactBinding,contactPhase,spritePoint} from '../src/office/contact-rig.ts';
import {contactPose} from '../src/office/interactions.ts';
import {stationsFor} from '../src/office/layout.ts';
import {allSpecies} from '../src/office/appearance.ts';
import type {Sprite} from '../src/office/assets.ts';
import type {Session} from '../shared/contracts.ts';
import {designFor} from '../src/office/design-furniture.ts';

test('each species has intact desk/reach silhouettes and anatomical desk registration independent of antlers',async()=>{
 const catalog=JSON.parse(await fs.readFile('public/office-assets/full-v3/catalog.json','utf8'));
 for(const species of allSpecies)for(const pose of ['desk-back','reach-back','sit-back']){
  const a=catalog.assets.find((a:any)=>a.species===species&&a.pose===pose);assert(a);
  if(pose!=='reach-back')assert.deepEqual(a.landmarks.pelvis,a.pivot);
  const {data,info}=await sharp(a.normalized).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++)if(data[(y*info.width+x)*4+3]>200)assert(x>1&&y>1&&x<info.width-2&&y<info.height-2,species+'/'+pose+' clipped');
  const sprite={asset:a} as Sprite,at={x:100,y:150};
  if(pose==='desk-back')for(const flip of [false,true])assert.deepEqual(spritePoint(sprite,a.landmarks.pelvis,at,45,flip),at);
 }
});
test('prop bindings follow actual workstations, including pen, standing keyboard and reachable controls',()=>{
 for(const room of ['reading','editing','input','searching','executing','review','testing','production','lounge'])for(const s of stationsFor(room)){
  const binding=contactBinding(room,s);
  if(s.seat&&['read','type','draw'].includes(s.use??''))assert.equal(binding?.action,s.use);
  if(s.id.startsWith('standing-wait')||s.id==='console')assert.equal(binding,undefined);
 }
 assert.equal(contactBinding('lounge',stationsFor('lounge').find(s=>s.id==='coffee')!)?.action,'coffee');
 assert.equal(contactBinding('executing',stationsFor('executing').find(s=>s.id==='bench')!)?.action,'type');
});
test('motion reduction freezes wrist phase; missing tools and disconnected observation suppress active pen use',()=>{
 assert.equal(contactPhase(1234,false),0);assert.notEqual(contactPhase(1234,true),contactPhase(1334,true));
 const s={phase:'active',activity:'executing',lastEventAt:new Date().toISOString(),activeTools:{draw:'executing'}} as unknown as Session;
 const pen=stationsFor('production')[0];assert.equal(contactPose(s,pen),'draw');assert.equal(contactPose(s,pen,false),'sit');assert.equal(contactPose({...s,activeTools:{}},pen),'sit');
});
test('backless meeting seats paint before every occupant so empty cushions cannot cover their pelvis',()=>{
 for(const room of ['planning','meeting','quota'])for(const station of stationsFor(room)){
  const item=designFor(room)!.items.find(i=>i.id===station.id)!;
  assert.equal(item.key,'furniture/contact-meeting-stool-v1');
  assert(station.depth!>(item.depth??item.x+item.y),room+'/'+station.id+' seat covers occupant');
 }
});
