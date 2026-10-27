import test from 'node:test';
import assert from 'node:assert/strict';
import {keyboardTray,texturedFloor} from '../src/office/architecture.ts';
import type {Sprite,AssetBatch} from '../src/office/assets.ts';
test('material planes sample bounded source patches with atlas offsets and unchanged destination coordinates',()=>{
 const calls:number[][]=[];
 const ctx={save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){},clip(){},transform(){},stroke(){},drawImage(_image:unknown,...args:number[]){calls.push(args);}} as unknown as CanvasRenderingContext2D;
 const sprite={asset:{bounds:{left:0,top:0,width:1024,height:1024}},image:{},resolution:'1x',crop:{x:256,y:128,w:256,h:256}} as Sprite;
 const batch={sprites:new Map([['floor/oak-room-floor-v1',sprite],['furniture/developer-desk-v1',sprite]]),errors:new Map()} as AssetBatch;
 texturedFloor(ctx,batch,(x,y)=>({x:x*36-y*18,y:x*18+y*18}),{x:0,y:0,width:4,height:4},true);
 keyboardTray(ctx,batch,{x:100,y:100},36);
 assert.equal(calls.length,4);
 for(const [sx,sy,sw,sh,dx,dy,dw,dh]of calls){assert.equal(sx,256+dx);assert.equal(sy,128+dy);assert.equal(sw,dw);assert.equal(sh,dh);assert.ok(dx>=0&&dy>=0&&dx+dw<=256&&dy+dh<=256);}
 assert.ok(calls.slice(1).every(([, ,sw,sh])=>sw<30&&sh<30),'small tray material must not transform the full 256px source');
});
