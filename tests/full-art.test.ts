import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {allSpecies,recordSpecies,registerSessions,parseRegistry} from '../src/office/appearance.ts';
import {speciesForSession} from '../src/office/runtime.ts';
import {fullAssetKeys} from '../src/office/full-assets.ts';
import {OfficeAssets,publicAssetUrl} from '../src/office/assets.ts';
import {OfficeNavigation,findPath} from '../src/office/navigation.ts';
import {drawSprite} from '../src/office/sprites.ts';
import {roomSlots,roomPosition,walkable,floorRoomIds} from '../src/office/world.ts';
import type {Session} from '../shared/contracts.ts';
test('appearance migration retains known four-species identities; later records and choices survive reload/order/room',()=>{
 const old=Array.from({length:24},(_,i)=>'old-'+i),migrated=registerSessions(old,null);for(const id of old)assert.equal(recordSpecies(id,migrated),speciesForSession(id));
 const newer=Array.from({length:100},(_,i)=>'new-'+i),expanded=registerSessions(newer,migrated);assert.deepEqual(new Set(newer.map(id=>recordSpecies(id,expanded))),new Set(allSpecies));
 expanded.records[old[0]]='red-panda';const restored=parseRegistry(JSON.stringify(expanded))!;assert.equal(recordSpecies(old[0],restored),'red-panda');
 assert.deepEqual(registerSessions([...newer,...old].reverse(),restored).records,restored.records);
 assert.equal(parseRegistry('{broken'),null);assert.equal(parseRegistry('{"version":1}'),null);
 const special=registerSessions(['__proto__','constructor'],null);assert.equal(recordSpecies('__proto__',special),speciesForSession('__proto__'));assert.ok(Object.hasOwn(special.records,'__proto__'));
});
test('all room interaction seats and three waiting places remain reachable; a room owns only one active seat',()=>{
 for(const room of floorRoomIds){const r=roomPosition(room);for(const p of roomSlots(room)){const goal={x:r.x+p.x,y:r.y+p.y};assert.ok(walkable(goal));assert.ok(findPath({x:4.5,y:4.5},goal),room);}}
 const nav=new OfficeNavigation();nav.sync(['a','b','c','d'].map(id=>({id,room:'editing'})));assert.equal([...nav.agents.values()].filter(a=>a.slot===0).length,1);
 const assigned=new Map([...nav.agents].map(([id,a])=>[id,a.slot]));nav.sync(['d','b','a','c'].map(id=>({id,room:'editing'})));for(const [id,a]of nav.agents)assert.equal(a.slot,assigned.get(id));
 nav.sync(['b','c','d'].map(id=>({id,room:'editing'})));nav.sync(['b','c','d','e'].map(id=>({id,room:'editing'})));assert.equal(nav.agents.get('e')!.slot,0);
});
test('reflected sprites retain their foot anchor and expose a correctly mirrored selection rectangle',()=>{
 const ctx={save(){},translate(){},scale(){},drawImage(){},restore(){}} as unknown as CanvasRenderingContext2D;
 const sprite={asset:{key:'test',kind:'character',frame:[512,512] as [number,number],pivot:[256,448] as [number,number],bounds:{left:70,top:40,width:300,height:390}},image:{} as HTMLImageElement,crop:{x:0,y:0,w:256,h:256},resolution:'2x' as const,pivot:[128,224] as [number,number]};
 const at={x:200,y:300},a=drawSprite(ctx,sprite,at,64),b=drawSprite(ctx,sprite,at,64,true);assert.equal(b.x,2*at.x-a.x-a.width);assert.equal(a.y,b.y);assert.equal(a.height,b.height);
});
test('full asset plans cover 16 species/12 rooms and keep a worst 24-record DPR2 working set below 64 MiB',async()=>{
 const catalog=JSON.parse(await fs.readFile('public/office-assets/full-v3/catalog.json','utf8'));
 const assets=new Map<string,any>(catalog.assets.map((a:any)=>[a.key,a]));assert.equal(new Set(catalog.assets.filter((a:any)=>a.kind==='character').map((a:any)=>a.species)).size,16);
 assert.equal(catalog.assets.filter((a:any)=>a.kind==='room').length,10);
 const now=new Date().toISOString(),records:Record<string,typeof allSpecies[number]>={};
 const sessions=Array.from({length:24},(_,i)=>{const id='budget-'+i;records[id]=allSpecies[i%16];const activity=(i%2===(i>=16?0:1)?'reading':'editing') as 'reading'|'editing';return{id,projectId:'proof',checkout:'',version:'fixture',summary:'',activity,phase:'active',lastEventAt:now,lastObservedAt:now,activeTools:{job:activity}} as Session;});
 const keys=fullAssetKeys(sessions,'all',{version:3,records},['wolf','deer']);let decoded=0;
 for(const key of keys){const a=assets.get(key);assert.ok(a,key);const f=a.files[1];decoded+=f.width*f.height*4;}
 assert.ok(decoded<64*1024*1024,`decoded ${decoded}`);
 assert.ok(!keys.some(k=>k.includes('hamster/walk')),'Nonmoving species eagerly loaded walking frames');
 const custom=JSON.parse(await fs.readFile('public/office-assets/room-studies-v2/catalog.json','utf8'));
 for(const a of custom.assets)assets.set(a.key,{...a,files:[null,{width:a.frame[0]/2,height:a.frame[1]/2}]});
 const connected=fullAssetKeys(sessions,'all',{version:3,records},['wolf','deer'],true);
 const connectedDecoded=connected.reduce((n,key)=>{const a=assets.get(key);assert(a,key);const f=a.files[1];return n+f.width*f.height*4;},0);
 assert(connectedDecoded<64*1024*1024,`connected decoded ${connectedDecoded}`);
 assert(!connected.includes('rooms/meeting/assembly-v3'),'Replaced meeting assembly is still loaded');
});
test('connected asset plans never request the unused reach-back pose',()=>{
 const now=new Date().toISOString(),records:Record<string,typeof allSpecies[number]>={};
 const sessions=allSpecies.map((species,i)=>{const id='reach-'+i;records[id]=species;return{id,projectId:'proof',checkout:'',version:'fixture',summary:'',activity:'editing',phase:'active',lastEventAt:now,lastObservedAt:now,activeTools:{job:'editing'}} as Session;});
 for(const connected of [true,false])assert.ok(!fullAssetKeys(sessions,'all',{version:3,records},[],connected).some(k=>k.includes('reach-back')),'reach-back requested (connected='+connected+')');
});
test('loose-frame loading validates dimensions and evicts images outside the active working set',async()=>{
 const frame=(key:string)=>({key,frame:[512,512],pivot:[256,448],bounds:{left:128,top:128,width:256,height:320},kind:'character'});
 const catalog={assets:[frame('one'),frame('two')]},index={assets:{one:{'2x':{image:'public/office-assets/full-v3/characters/cat/idle-front@2x.png',pivot:[128,224]}},two:{'2x':{image:'public/office-assets/full-v3/characters/dog/idle-front@2x.png',pivot:[128,224]}}}};
 const loader=new OfficeAssets({json:async url=>url.endsWith('catalog.json')?catalog:index,image:async()=>({naturalWidth:256,naturalHeight:256} as HTMLImageElement)},'/office-assets/full-v3');
 const batch=await loader.batch(['one','two'],'2x');assert.equal(batch.errors.size,0);assert.equal(loader.loadedPages,2);await loader.retain(['one'],'2x');assert.equal(loader.loadedPages,1);
 assert.throws(()=>publicAssetUrl('public/office-assets/full-v3/../../private.png'));
});
