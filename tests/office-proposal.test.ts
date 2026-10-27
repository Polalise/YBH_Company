import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rooms,entrance,doorOutside,wallsFor,tripTo,tripPosition,corridorClear,roomSegmentClear} from '../src/proposal/layout.ts';

test('one connected proposal floor reaches all 40 workpoints through open doors without changing local furniture',()=>{
 let points=0;
 for(const [i,r]of rooms.entries()){
  for(const other of rooms.slice(i+1)){const a=r.origin,b=other.origin;assert(!(a.x<b.x+other.size[0]&&a.x+r.size[0]>b.x&&a.y<b.y+other.size[1]&&a.y+r.size[1]>b.y),r.id+' overlaps '+other.id);}
  const front=wallsFor(r).filter(w=>w.axis==='x'&&w.y===r.size[1]);assert.equal(front.length,2);
  assert(Math.abs(front[1].x-(front[0].x+front[0].length)-1.6)<.001);
  for(let i=0;i<r.stations.length;i++){
   const t=tripTo(r.id,i),last=t.path.at(-1)!;assert.deepEqual(t.path[0],entrance);assert(Math.hypot(last.x-r.origin.x-r.stations[i].at.x,last.y-r.origin.y-r.stations[i].at.y)<1e-6);assert(t.length>0);points++;
  }
  assert.equal(tripTo(r.id),tripTo(r.id),'immutable trip reused for camera renders');
 }
 assert.equal(points,40);
});
test('closed walls reject arbitrary room crossings while the declared doorway admits a body-sized actor',()=>{
 const r=rooms.find(r=>r.id==='reading')!,h=r.size[1];
 assert.equal(roomSegmentClear(r,{x:1.2,y:h+.6},{x:1.2,y:h-.3}),true);
 assert.equal(roomSegmentClear(r,{x:4,y:h+.6},{x:4,y:h-.3}),false);
 assert.equal(corridorClear(doorOutside(r),{x:r.origin.x+3,y:r.origin.y+3}),false);
});
test('trip interpolation stays on the verified polyline and clamps arrival to the actual workpoint',()=>{
 const trip=tripTo('executing');
 for(let d=0;d<trip.length;d+=.11){const at=tripPosition(trip,d);assert(trip.path.some((a,i)=>{const b=trip.path[i+1];if(!b)return false;const cross=Math.abs((b.x-a.x)*(at.y-a.y)-(b.y-a.y)*(at.x-a.x));return cross<1e-6&&at.x>=Math.min(a.x,b.x)-1e-6&&at.x<=Math.max(a.x,b.x)+1e-6&&at.y>=Math.min(a.y,b.y)-1e-6&&at.y<=Math.max(a.y,b.y)+1e-6;}));}
 const last=trip.path.at(-1)!;assert.deepEqual(tripPosition(trip,trip.length+100),{...last,facing:'se'});
});
