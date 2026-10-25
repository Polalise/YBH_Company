import {test} from 'node:test';
import assert from 'node:assert/strict';
import {overlaps,placeOverlay} from '../src/office/overlays.ts';
import {clearSegment,walkable,floorRoomIds,roomPosition,occupiedSlots} from '../src/office/world.ts';
import {findPath} from '../src/office/navigation.ts';

test('captions and statuses avoid all silhouettes, one another and canvas edges at desktop/mobile widths',()=>{
  for(const width of [358,800]){
    const bounds={x:8,y:8,width:width-16,height:450};
    const silhouettes=[{x:width/2-20,y:180,width:40,height:65},{x:width/2+20,y:130,width:40,height:65}];
    const blocked=[...silhouettes];
    for(let i=0;i<16;i++){
      const r=placeOverlay({x:width/2,y:200},i<4?32:70,21,blocked,bounds);
      assert.ok(r);assert.ok(!blocked.some(b=>overlaps(r,b)));assert.ok(r.x>=8&&r.x+r.width<=width-8);blocked.push(r);
    }
  }
  assert.equal(placeOverlay({x:10,y:10},30,20,[],{x:0,y:0,width:10,height:10}),null);
});

test('paths reserve body clearance at racks and full walls; continuous segments cannot cut furniture',()=>{
  for(const room of floorRoomIds){
    const r=roomPosition(room),at=(x:number,y:number)=>({x:r.x+x,y:r.y+y});
    assert.equal(walkable(at(.5,1)),false,'rack/bookcase envelope');
    assert.equal(walkable(at(2,3.15)),false,'desk body clearance');
    assert.equal(walkable(at(.25,3.5)),false,'full left wall');
    assert.equal(clearSegment(at(.5,3.75),at(3.75,.5)),false);
    for(const slot of occupiedSlots){
      const from=at(1.5,3.73),to=at(slot.x,slot.y),route=findPath(from,to);assert.ok(route);
      let prev=from;for(const next of route){assert.ok(clearSegment(prev,next));prev=next;}
    }
  }
});
