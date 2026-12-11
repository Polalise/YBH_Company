import {test} from 'node:test';
import assert from 'node:assert/strict';
import {overlaps,placeOverlay} from '../src/office/overlays.ts';
import {clearSegment,walkable,floorRoomIds,roomPosition,occupiedSlots} from '../src/office/world.ts';
import {findPath} from '../src/office/navigation.ts';
import {sceneCaption} from '../src/office/runtime.ts';

test('session captions stay beside their actor or give way to the scene list',()=>{
  const bounds={x:8,y:8,width:342,height:334};
  const actor={x:146,y:144,width:52,height:64};
  const below={x:112,y:213,width:120,height:40};
  const above={x:112,y:99,width:120,height:40};
  assert.deepEqual(sceneCaption(actor,120,40,[actor],bounds),below);
  assert.deepEqual(sceneCaption(actor,120,40,[actor,below],bounds),above);
  assert.equal(sceneCaption(actor,120,40,[actor,below,above],bounds),null);
  assert.equal(sceneCaption({...actor,x:-30},120,40,[],bounds),null);
});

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
