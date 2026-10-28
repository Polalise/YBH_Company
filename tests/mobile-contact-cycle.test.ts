import {test} from 'node:test';
import assert from 'node:assert/strict';
import {drawContact} from '../src/office/contact-rig.ts';
const noop=()=>{};
const ctx=new Proxy({createLinearGradient:()=>({addColorStop:noop})},{get:(target,key)=>Reflect.get(target,key)??noop}) as unknown as CanvasRenderingContext2D;
test('mobile seated pen lift keeps its length and native wrist attachment while leaving the display',()=>{
 for(const unit of [18,36,108]){
  const hand={x:40,y:50},contact={target:{x:40+unit*.12,y:50-unit*.04},action:'draw' as const},original=structuredClone({hand,contact});
  let penLength=0;
  for(const engagement of [0,.1,.25,.5,.75,1]){
   const result=drawContact(ctx,'cat',hand,contact,unit,1000,false,engagement);assert(result.painted);if(!result.painted)continue;
   assert(result.tip);const length=Math.hypot(result.tip.x-result.hand.x,result.tip.y-result.hand.y)/unit;
   if(!penLength)penLength=length;else assert(Math.abs(length-penLength)<1e-10,'pen must translate rather than stretch to the display');
   if(engagement===0){assert.deepEqual(result.hand,hand);assert(Math.hypot(result.tip.x-contact.target.x,result.tip.y-contact.target.y)>unit*.05);}
   if(engagement===1)assert.deepEqual(result.tip,contact.target);
   assert.deepEqual({hand,contact},original,'wrist/prop registration must not drift');
  }
 }
});
