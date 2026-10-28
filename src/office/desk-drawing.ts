import type {AssetBatch,Sprite} from './assets.ts';
import type {Point} from './geometry.ts';
import type {Species} from './appearance.ts';
import type {WorkFrame} from './action-cycle.ts';
import {spritePoint} from './contact-rig.ts';
import {solveArm,arcReach} from './arm-rig.ts';
import {drawWorkBody} from './action-drawing.ts';
import {plushArm,paw,marker,markerGrip} from './material-hands.ts';

export function deskWorkPose(s:Sprite,at:Point,unit:number,flip:boolean,frame:WorkFrame,target:Point){
 const dir=flip?-1:1,near=spritePoint(s,s.asset.landmarks!.near!,at,unit,flip),far=spritePoint(s,s.asset.landmarks!.far!,at,unit,flip);
 const active=frame.mode==='operate'||frame.mode==='view'&&frame.action==='read',amount=active?(frame.action==='read'?1:frame.reach):0;
 const tool=frame.action==='draw',goal=tool?markerGrip(target,unit,dir):{x:target.x+dir*unit*.055,y:target.y};
 const pulse=frame.mode==='operate'&&frame.phase==='contact'?Math.sin(frame.progress*Math.PI*24)*unit*.006:0;
 goal.y+=pulse;
 const farGoal={x:target.x-dir*unit*.15,y:target.y-unit*.025-pulse};
 const nearRest={x:near.x+dir*unit*.025,y:near.y+unit*.22},farRest={x:far.x-dir*unit*.02,y:far.y+unit*.22};
 return{amount,goal,arm:solveArm(near,arcReach(near,nearRest,goal,amount),unit,dir),farArm:solveArm(far,arcReach(far,farRest,farGoal,tool?0:amount),unit,-dir)};
}
export function drawDeskWork(ctx:CanvasRenderingContext2D,s:Sprite,at:Point,unit:number,flip:boolean,species:Species,frame:WorkFrame,target:Point,batch:AssetBatch|null){
 const {amount,arm,farArm}=deskWorkPose(s,at,unit,flip,frame,target),dir=flip?-1:1;
 plushArm(ctx,batch,farArm,unit);paw(ctx,batch,species,farArm.hand,unit,-Math.PI/6);
 const rect=drawWorkBody(ctx,s,at,unit,flip,frame.look,frame.action==='read'&&frame.mode==='view'?.5:0);
 plushArm(ctx,batch,arm,unit);
 const tip=frame.action==='draw'?{x:arm.hand.x+dir*unit*.075,y:arm.hand.y-unit*.075}:undefined;
 if(tip&&amount>.15)marker(ctx,batch,species,tip,unit,dir);else paw(ctx,batch,species,arm.hand,unit,-Math.PI/6);
 return{rect,hand:arm.hand,target,tip,action:frame.action,phase:frame.phase,painted:true,distance:tip?Math.hypot(tip.x-target.x,tip.y-target.y)/unit:Math.hypot(arm.hand.x-target.x,arm.hand.y-target.y)/unit,engagement:amount,arm,farArm};
}
