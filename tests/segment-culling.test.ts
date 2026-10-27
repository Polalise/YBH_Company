import test from 'node:test';
import assert from 'node:assert/strict';
import {sceneWalkable,sceneClearSegment,layoutFor,type SceneLayout} from '../src/office/layout.ts';
import type {Point} from '../src/office/geometry.ts';

// Unculled reference: the pre-optimization collision contract, with identical
// sample spacing, endpoint inclusion and point predicates.
function reference(layout:SceneLayout,a:Point,b:Point,actors:Point[]){
 const steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/.025));
 for(let i=0;i<=steps;i++)if(!sceneWalkable(layout,{x:a.x+(b.x-a.x)*i/steps,y:a.y+(b.y-a.y)*i/steps},actors))return false;
 return true;
}
test('segment blocker culling preserves narrow, tangent, fractional and zero-length collisions',()=>{
 const layout:SceneLayout={key:'culling',rooms:[],bounds:{x:0,y:0,width:4,height:4},entry:{x:.5,y:.5},outline:[{x:0,y:0},{x:4,y:0},{x:4,y:4},{x:0,y:4}],obstacles:[{x:1.42,y:.8,width:.025,height:1.4}]};
 const points=[{x:.5,y:.5},{x:1.2,y:1.2},{x:.82,y:1.2},{x:1.2,y:1.58},{x:2.2,y:2.2},{x:.22,y:2},{x:3.78,y:3.78},{x:-.1,y:2}];
 for(const a of points)for(const b of points)for(const actors of [[],[{x:.82,y:1.2}],[{x:1.2,y:.82}],[{x:3.4,y:3.4},{x:2,y:2}]])assert.equal(sceneClearSegment(layout,a,b,actors),reference(layout,a,b,actors),JSON.stringify({a,b,actors}));
 layout.obstacles=[];assert.equal(sceneClearSegment(layout,{x:1.2,y:1.2},{x:1.2,y:1.2},[{x:.82,y:1.2}]),reference(layout,{x:1.2,y:1.2},{x:1.2,y:1.2},[{x:.82,y:1.2}]));
});
test('authored floor and focused-room segments match the unculled sampler across changing blockers',()=>{
 let seed=173;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};
 for(const view of ['all','work','executing'] as const){const layout=layoutFor(view),b=layout.bounds;
  for(let i=0;i<450;i++){
   const a={x:b.x+random()*b.width,y:b.y+random()*b.height},end=i%3?{x:a.x+(random()-.5)*.6,y:a.y+(random()-.5)*.6}:{x:b.x+random()*b.width,y:b.y+random()*b.height};
   const actors=[{x:a.x+(random()-.5),y:a.y+(random()-.5)},{x:end.x+(random()-.5),y:end.y+(random()-.5)}];
   assert.equal(sceneClearSegment(layout,a,end,actors),reference(layout,a,end,actors));
  }
 }
});
