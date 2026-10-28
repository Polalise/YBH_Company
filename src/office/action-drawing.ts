import type {Point} from './geometry.ts';
import type {Sprite,AssetBatch} from './assets.ts';
import type {Species} from './appearance.ts';
import type {WorkFrame} from './action-cycle.ts';
import {drawSprite} from './sprites.ts';
import {registeredSprite} from './design-furniture.ts';
import {spritePoint} from './contact-rig.ts';
import {solveArm,arcReach} from './arm-rig.ts';

const colors:Record<Species,string>={cat:'#e6ac59',dog:'#c39160',bear:'#916647',rabbit:'#efe2c6',fox:'#db8e41','red-panda':'#ac6c48',deer:'#c39760',sheep:'#eee3ce',penguin:'#45454a',wolf:'#95908c',tiger:'#db913f',hamster:'#c79155',pig:'#ecb7a8',hedgehog:'#bc9770',otter:'#99735b','raccoon-dog':'#a88a61'};
function limb(ctx:CanvasRenderingContext2D,rig:ReturnType<typeof solveArm>,unit:number,dir:number,color:string){
 const {shoulder:a,hand:b,elbow}=rig;
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(elbow.x,elbow.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle='#b9a68e';ctx.lineWidth=unit*.12;ctx.stroke();
 const gradient=ctx.createLinearGradient(a.x,a.y,b.x,b.y+unit*.08);gradient.addColorStop(0,'#fff2db');gradient.addColorStop(1,'#dfcbb1');ctx.strokeStyle=gradient;ctx.lineWidth=unit*.095;ctx.stroke();
 ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(b.x,b.y,unit*.06,unit*.045,dir*-.5,0,Math.PI*2);ctx.fill();ctx.restore();
 return rig;
}
export function drawWorkCup(ctx:CanvasRenderingContext2D,p:Point,u:number){ctx.save();ctx.translate(p.x,p.y);const fill=ctx.createLinearGradient(-u*.07,0,u*.07,0);fill.addColorStop(0,'#ddd0b6');fill.addColorStop(.5,'#fff4da');fill.addColorStop(1,'#cbbda4');ctx.fillStyle=fill;ctx.beginPath();ctx.roundRect(-u*.07,-u*.08,u*.14,u*.13,u*.025);ctx.fill();ctx.strokeStyle='#efe2ca';ctx.lineWidth=u*.025;ctx.beginPath();ctx.ellipse(u*.085,-u*.02,u*.035,u*.04,0,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#8c613a';ctx.beginPath();ctx.ellipse(0,-u*.08,u*.06,u*.025,0,0,Math.PI*2);ctx.fill();ctx.restore();}
export const coffeeHome=(target:Point,unit:number)=>({x:target.x-unit*.105,y:target.y+unit*.23});
export function drawWorkBody(ctx:CanvasRenderingContext2D,s:Sprite,at:Point,unit:number,flip:boolean,look:number){
 const neck=s.asset.landmarks?.neck;if(!neck||!look)return drawSprite(ctx,s,at,unit,flip);
 const pivot=spritePoint(s,neck,at,unit,flip),cut=pivot.y;
 ctx.save();ctx.beginPath();ctx.rect(-10000,cut,20000,20000);ctx.clip();const rect=drawSprite(ctx,s,at,unit,flip);ctx.restore();
 ctx.save();ctx.beginPath();ctx.rect(-10000,-10000,20000,10000+cut);ctx.clip();ctx.translate(pivot.x,pivot.y);ctx.rotate(look);drawSprite(ctx,s,{x:at.x-pivot.x,y:at.y-pivot.y},unit,flip);ctx.restore();return rect;
}
export function standingWorkPose(s:Sprite,at:Point,unit:number,flip:boolean,frame:WorkFrame,target:Point,seconds:number){
 const dir=flip?-1:1,near=spritePoint(s,s.asset.landmarks!.near!,at,unit,flip),far=spritePoint(s,s.asset.landmarks!.far!,at,unit,flip);
 const rest={x:near.x+dir*unit*.04,y:near.y+unit*.28},farRest={x:far.x-dir*unit*.035,y:far.y+unit*.25},chest={x:near.x+dir*unit*.08,y:near.y+unit*.12};
 const home=coffeeHome(target,unit),cupAt=arcReach(near,home,chest,frame.cup),bookAt=arcReach(near,target,chest,frame.book);
 let goal=target;
 if(frame.action==='shelf')goal=bookAt;
 if(frame.action==='coffee'&&['take','hold','return'].includes(frame.phase))goal=cupAt;
 if(frame.action==='coffee'&&frame.phase==='release')goal=home;
 if(frame.action==='board')goal={x:target.x-dir*unit*.025,y:target.y+unit*.055};
 // Looking at a high screen only raises a bent forearm beside the torso.
 // A viewing gesture must never stretch toward the screen itself.
 if(frame.mode==='view')goal={x:near.x+dir*unit*.22,y:near.y-unit*.06};
 if(frame.phase==='contact'&&!['shelf','coffee'].includes(frame.action))goal={x:goal.x+Math.sin(seconds*8)*unit*.025,y:goal.y+Math.sin(seconds*13)*unit*.012};
 const requestedHand=arcReach(near,rest,goal,frame.reach),farHand=arcReach(far,farRest,{x:chest.x-dir*unit*.22,y:chest.y-unit*.015},frame.book);
 return{chest,cupAt,bookAt,goal,arm:solveArm(near,requestedHand,unit,dir),farArm:solveArm(far,farHand,unit,-dir)};
}
export function drawStandingWork(ctx:CanvasRenderingContext2D,s:Sprite,at:Point,unit:number,flip:boolean,species:Species,frame:WorkFrame,target:Point,batch:AssetBatch|null,seconds:number){
 const dir=flip?-1:1,{cupAt,bookAt,arm,farArm}=standingWorkPose(s,at,unit,flip,frame,target,seconds),{hand,elbow}=arm;
 limb(ctx,farArm,unit,-dir,colors[species]);const rect=drawWorkBody(ctx,s,at,unit,flip,frame.look);
 limb(ctx,arm,unit,dir,colors[species]);
 if(frame.mode==='operate'&&frame.action==='board'&&frame.reach>.15){ctx.save();ctx.lineWidth=unit*.025;ctx.strokeStyle='#507d68';ctx.beginPath();ctx.moveTo(hand.x-dir*unit*.02,hand.y+unit*.035);ctx.lineTo(hand.x+dir*unit*.035,hand.y-unit*.065);ctx.stroke();ctx.restore();}
 if(frame.action==='shelf'&&frame.book>.02){
  const book=batch?.sprites.get('furniture/open-book-v1');if(book)drawSprite(ctx,registeredSprite(book,[512,829]),bookAt,unit*.42,flip);
  ctx.save();ctx.fillStyle=colors[species];for(const h of [hand,farArm.hand]){ctx.beginPath();ctx.ellipse(h.x,h.y,unit*.05,unit*.035,0,0,Math.PI*2);ctx.fill();}ctx.restore();
 }
 if(frame.action==='coffee')drawWorkCup(ctx,cupAt,unit);
 const prop=frame.action==='coffee'?{kind:'cup',position:cupAt}:frame.action==='shelf'&&frame.book>.02?{kind:'book',position:bookAt}:undefined;
 return{rect,hand,elbow,target,painted:true,action:frame.action,phase:frame.phase,contact:frame.phase==='contact',distance:Math.hypot(hand.x-target.x,hand.y-target.y)/unit,arm,farArm,prop};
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
  const h=coffeeHome(target,unit);ctx.strokeStyle='#9e7047';ctx.lineWidth=unit*.018;ctx.beginPath();ctx.moveTo(h.x,h.y-unit*.13);ctx.lineTo(h.x,h.y-unit*.08);ctx.stroke();ctx.strokeStyle='#e6d8c1';for(let i=0;i<2;i++){const y=((seconds*.6+i*.3)%1)*unit*.12;ctx.beginPath();ctx.arc(h.x+i*unit*.03,h.y-unit*.19-y,unit*.018,0,Math.PI);ctx.stroke();}
 }
 ctx.restore();
}
