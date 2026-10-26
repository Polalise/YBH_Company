import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rooms,wallsFor,floorBounds} from '../src/proposal/layout.ts';
import {layoutFor,localObstacles,stationsFor,sceneClearSegment} from '../src/office/layout.ts';
import {roomWallSegments} from '../src/office/floor-plan.ts';
import {OfficeNavigation,findPath} from '../src/office/navigation.ts';
import {OfficeAssets} from '../src/office/assets.ts';
test('live overview uses every approved room origin, envelope, wall and furniture footprint',()=>{
 const live=layoutFor('all');assert.deepEqual(live.bounds,floorBounds);
 for(const r of rooms){
  const placed=live.rooms.find(a=>a.id===r.id)!;
  assert.deepEqual({x:placed.x,y:placed.y,width:placed.width,height:placed.height},{...r.origin,width:r.size[0],height:r.size[1]});
  assert.deepEqual(roomWallSegments(placed),wallsFor(r));
  for(const obstacle of r.obstacles)assert(localObstacles(placed).includes(obstacle));
  assert.equal(stationsFor(r.id).length,r.id==='executing'?6:4);
 }
});
test('non-grid room transfers reach the exact registered approach without snapping through furniture',()=>{
 const layout=layoutFor('all'),nav=new OfficeNavigation(layout);
 nav.sync([{id:'worker',room:'editing'}]);nav.sync([{id:'worker',room:'reading'}]);
 const initial=nav.agents.get('worker')!,path=findPath(initial,initial.goal,[],layout);assert(path);assert.deepEqual(path.at(-1),initial.goal);
 for(let i=0;i<2200;i++){const a=nav.agents.get('worker')!,before={x:a.x,y:a.y};nav.step(.04);assert(sceneClearSegment(layout,before,a));}
 const a=nav.agents.get('worker')!;assert.deepEqual({x:a.x,y:a.y},a.goal);assert.equal(a.route.length,0);
});
test('custom furniture keeps its native 2x pivot on DPR1 and recovers from an image failure',async()=>{
 const asset={key:'study/mobile-board',frame:[1536,1536],pivot:[768,1152],bounds:{left:0,top:0,width:1536,height:1536},kind:'furniture',file:'public/office-assets/room-studies-v2/mobile-board@2x.png'};
 let fail=true;const loader=new OfficeAssets({json:async()=>({assets:[asset]}),image:async()=>{if(fail)throw Error('fixture failure');return{naturalWidth:768,naturalHeight:768} as HTMLImageElement;}},'/office-assets/full-v3');
 assert.equal((await loader.batch([asset.key],'1x')).errors.size,1);fail=false;
 const batch=await loader.batch([asset.key],'1x');assert.equal(batch.errors.size,0);assert.deepEqual(batch.sprites.get(asset.key)!.pivot,[384,576]);assert.equal(batch.sprites.get(asset.key)!.resolution,'2x');
});
