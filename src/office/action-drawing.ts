import type {Point} from './geometry.ts';
import type {Sprite,AssetBatch} from './assets.ts';
import type {Species} from './appearance.ts';
import type {WorkFrame} from './action-cycle.ts';
import {drawSprite} from './sprites.ts';
import {registeredSprite} from './design-furniture.ts';
import {spritePoint} from './contact-rig.ts';
import {solveArm,arcReach} from './arm-rig.ts';
import {part,plushArm,paw,marker,markerGrip} from './material-hands.ts';

export function drawWorkCup(ctx:CanvasRenderingContext2D,p:Point,u:number,batch:AssetBatch|null=null){part(ctx,batch,'parts/cup-v1',p,u*.11);}
// Button [486,738], cup handle [482,785], at the counter's .7 scale.
export const coffeeHome=(target:Point,unit:number)=>({x:target.x+unit*.0109375,y:target.y+unit*.128515625});
export function drawWorkBody(ctx:CanvasRenderingContext2D,s:Sprite,at:Point,unit:number,flip:boolean,look:number,bow=0){
 const neck=s.asset.landmarks?.neck;if(!neck||!look&&!bow)return drawSprite(ctx,s,at,unit,flip);
 const pivot=spritePoint(s,neck,at,unit,flip),cut=pivot.y;
 ctx.save();ctx.beginPath();ctx.rect(-10000,cut,20000,20000);ctx.clip();const rect=drawSprite(ctx,s,at,unit,flip);ctx.restore();
 ctx.save();ctx.beginPath();ctx.rect(-10000,-10000,20000,10000+cut);ctx.clip();ctx.translate(pivot.x,pivot.y);ctx.rotate(look);ctx.translate(0,unit*.025*bow);ctx.scale(1,1-.05*bow);drawSprite(ctx,s,{x:at.x-pivot.x,y:at.y-pivot.y},unit,flip);ctx.restore();return rect;
}
export function drawSeatedAttention(ctx:CanvasRenderingContext2D,s:Sprite,at:Point,unit:number,flip:boolean,look:number){
 const b=s.asset.bounds,neck:[number,number]=[b.left+b.width/2,b.top+b.height*.55];
 return drawWorkBody(ctx,{...s,asset:{...s.asset,landmarks:{hand:s.asset.landmarks?.hand??neck,...s.asset.landmarks,neck}}},at,unit,flip,look);
}
export function standingWorkPose(s:Sprite,at:Point,unit:number,flip:boolean,frame:WorkFrame,target:Point,seconds:number){
 const dir=flip?-1:1,near=spritePoint(s,s.asset.landmarks!.near!,at,unit,flip),far=spritePoint(s,s.asset.landmarks!.far!,at,unit,flip);
 const rest={x:near.x+dir*unit*.04,y:near.y+unit*.28},farRest={x:far.x-dir*unit*.035,y:far.y+unit*.25},chest={x:(near.x+far.x)/2+dir*unit*.08,y:near.y+unit*.045};
 const home=coffeeHome(target,unit),cupAt=arcReach(near,home,{x:near.x+dir*unit*.1,y:near.y+unit*.1},frame.cup);
 const bookGrip=arcReach(near,target,{x:chest.x+dir*unit*.08,y:chest.y+unit*.025},frame.book),bookAt={x:bookGrip.x-dir*unit*.08*frame.book,y:bookGrip.y-unit*.025*frame.book};
 let goal=target;
 if(frame.action==='shelf')goal=bookGrip;
 if(frame.action==='coffee'&&['take','hold','return'].includes(frame.phase))goal=cupAt;
 if(frame.action==='coffee'&&frame.phase==='release')goal=home;
 if(frame.action==='board')goal=markerGrip(target,unit,dir);
 // Looking at a high screen only raises a bent forearm beside the torso.
 // A viewing gesture must never stretch toward the screen itself.
 if(frame.mode==='view')goal={x:near.x+dir*unit*.22,y:near.y-unit*.06};
 if(frame.phase==='contact'&&!['shelf','coffee'].includes(frame.action))goal={x:goal.x+Math.sin(seconds*8)*unit*.025,y:goal.y+Math.sin(seconds*13)*unit*.012};
 const requestedHand=arcReach(near,rest,goal,frame.reach),farHand=arcReach(far,farRest,{x:chest.x-dir*unit*.11,y:chest.y-unit*.02},frame.book);
 return{chest,cupAt,bookAt,goal,arm:solveArm(near,requestedHand,unit,dir),farArm:solveArm(far,farHand,unit,-dir)};
}
export function drawStandingWork(ctx:CanvasRenderingContext2D,s:Sprite,at:Point,unit:number,flip:boolean,species:Species,frame:WorkFrame,target:Point,batch:AssetBatch|null,seconds:number){
 const dir=flip?-1:1,{cupAt,bookAt,arm,farArm}=standingWorkPose(s,at,unit,flip,frame,target,seconds),{hand,elbow}=arm;
 plushArm(ctx,batch,farArm,unit);paw(ctx,batch,species,farArm.hand,unit,Math.atan2(farArm.hand.y-farArm.elbow.y,farArm.hand.x-farArm.elbow.x));
 const rect=drawWorkBody(ctx,s,at,unit,flip,frame.look,frame.action==='shelf'?frame.book:0);
 plushArm(ctx,batch,arm,unit);
 const angle=Math.atan2(hand.y-elbow.y,hand.x-elbow.x),tool=frame.mode==='operate'&&frame.action==='board'&&frame.reach>.15;
 const grasp=frame.action==='coffee'&&frame.reach>.95&&['take','hold','return'].includes(frame.phase),bookHolding=frame.action==='shelf'&&frame.book>.02;
 const tip=tool?{x:hand.x+dir*unit*.075,y:hand.y-unit*.075}:undefined;
 if(tip)marker(ctx,batch,species,tip,unit,dir);
 else if(!grasp&&!bookHolding)paw(ctx,batch,species,hand,unit,angle);
 if(frame.action==='shelf'&&frame.book>.02){
  const open=Math.max(0,Math.min(1,(frame.book-.72)/.28));
  if(open<1){ctx.save();ctx.globalAlpha=1-open;part(ctx,batch,'parts/closed-book-v1',bookAt,unit*.28);ctx.restore();}
  const book=batch?.sprites.get('furniture/open-book-v1');if(open>0&&book){ctx.save();ctx.globalAlpha=open;drawSprite(ctx,registeredSprite(book,[512,829]),bookAt,unit*.38,flip);ctx.restore();}
  paw(ctx,batch,species,hand,unit,0);
  // The far hand stays behind the torso while reaching. Only the supporting
  // hand joins the foreground once the open book is held in front of the body.
  if(frame.book>.95)paw(ctx,batch,species,farArm.hand,unit,0);
 }
 if(frame.action==='coffee'){
  drawWorkCup(ctx,cupAt,unit,batch);
  if(grasp)paw(ctx,batch,species,hand,unit,0,'grip');
 }
 const prop=frame.action==='coffee'?{kind:'cup',position:cupAt}:frame.action==='shelf'&&frame.book>.02?{kind:'book',position:bookAt}:undefined;
 return{rect,hand,elbow,target,painted:true,action:frame.action,phase:frame.phase,contact:frame.phase==='contact',distance:Math.hypot(hand.x-target.x,hand.y-target.y)/unit,tip,farForeground:bookHolding&&frame.book>.95,grasp,arm,farArm,prop};
}
export function drawWorkReaction(ctx:CanvasRenderingContext2D,target:Point,unit:number,frame:WorkFrame,dir:number,seconds:number){
 if(frame.mode==='wait')return;
 ctx.save();ctx.lineWidth=unit*.02;
 if(frame.phase==='contact'&&frame.action!=='shelf'){
  ctx.strokeStyle=`rgba(196,143,61,${.25+frame.reaction*.5})`;ctx.fillStyle='rgba(239,196,114,.18)';ctx.beginPath();ctx.ellipse(target.x,target.y,unit*.105,unit*.065,-dir*.45,0,Math.PI*2);ctx.fill();ctx.stroke();
 }
 if(frame.mode==='view'||frame.phase==='check'){
  ctx.strokeStyle='#d7ac62';const sweep=(frame.reaction-.5)*unit*.1;ctx.beginPath();ctx.moveTo(target.x-unit*.12,target.y+sweep);ctx.lineTo(target.x+unit*.12,target.y+sweep-dir*unit*.08);ctx.stroke();
 }
 if(frame.action==='shelf'&&frame.book>.02){ctx.fillStyle='#886745';ctx.fillRect(target.x-unit*.03,target.y-unit*.12,unit*.065,unit*.2);}
 if(frame.action==='coffee'&&frame.phase==='brew'){
  const h=coffeeHome(target,unit);ctx.strokeStyle='#9e7047';ctx.lineWidth=unit*.018;ctx.beginPath();ctx.moveTo(h.x-unit*.045,h.y-unit*.065);ctx.lineTo(h.x-unit*.045,h.y-unit*.045);ctx.stroke();ctx.strokeStyle='#e6d8c1';for(let i=0;i<2;i++){const y=((seconds*.6+i*.3)%1)*unit*.12;ctx.beginPath();ctx.arc(h.x+i*unit*.03,h.y-unit*.19-y,unit*.018,0,Math.PI);ctx.stroke();}
 }
 ctx.restore();
}
