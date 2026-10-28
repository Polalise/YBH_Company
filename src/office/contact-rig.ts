import type {Study} from './room-design.ts';
import type {AssetBatch,Sprite} from './assets.ts';
import type {Point} from './geometry.ts';
import type {Station} from './layout.ts';
import type {Species} from './appearance.ts';
import {designFor} from './design-furniture.ts';

export type ContactAction='type'|'read'|'draw'|'board'|'shelf'|'rack'|'search'|'coffee'|'monitor';
type Binding={item:string;point:[number,number];action:ContactAction};
// Points measured on the native prop masters: keyboard keys, open page,
// tablet glass, lower board writing area and reachable rack/counter controls.
export function contactBinding(room:string,station:Station):Binding|undefined{
 if(station.seat){
  if(station.use==='type')return{item:station.id+'-lower',point:[530,830],action:'type'};
  if(station.use==='read')return{item:station.id+'-lower',point:[550,852],action:'read'};
  if(station.use==='draw')return{item:station.id+'-display',point:[780,1060],action:'draw'};
  return;
 }
 if(station.id==='board-check')return{item:'board',point:[780,1000],action:'board'};
 if(station.id==='shelf')return{item:'shelf-2',point:[660,710],action:'shelf'};
 if(station.id==='search')return{item:'kiosk',point:[480,740],action:'search'};
 if(station.id==='coffee')return{item:'coffee-station',point:[486,738],action:'coffee'};
 if(station.id==='bench')return{item:'bench-prop',point:[530,830],action:'type'};
 if(station.id==='console')return{item:'console-prop',point:[512,760],action:'monitor'};
 if(station.id.startsWith('rack'))return{item:station.id==='rack-check'?'test-rack':station.id,point:[580,820],action:'rack'};
}
export function spritePoint(sprite:Sprite,point:[number,number],at:Point,unit:number,flip=false):Point{
 return{x:at.x+(point[0]-sprite.asset.pivot[0])*unit/256*(flip?-1:1),y:at.y+(point[1]-sprite.asset.pivot[1])*unit/256};
}
export function propContact(room:{id:string;x:number;y:number},station:Station,batch:AssetBatch|null,project:(x:number,y:number)=>Point,unit:number,design?:Study){
 const binding=contactBinding(room.id,station),item=(design??designFor(room.id))?.items.find(i=>i.id===binding?.item),sprite=item&&batch?.sprites.get(item.key);
 if(!binding||!item||!sprite)return;
 const at=project(room.x+item.x,room.y+item.y);at.x+=(item.dx??0)*unit;at.y+=(item.dy??0)*unit;
 const pivot=item.pivot??sprite.asset.pivot;
 const target={x:at.x+(binding.point[0]-pivot[0])*unit*(item.scale??1)/256*(item.flip?-1:1),y:at.y+(binding.point[1]-pivot[1])*unit*(item.scale??1)/256};
 return{target,action:binding.action};
}
const fur:Record<Species,string>={cat:'#e6ac59',dog:'#c39160',bear:'#916647',rabbit:'#efe2c6',fox:'#db8e41','red-panda':'#ac6c48',deer:'#c39760',sheep:'#eee3ce',penguin:'#45454a',wolf:'#95908c',tiger:'#db913f',hamster:'#c79155',pig:'#ecb7a8',hedgehog:'#bc9770',otter:'#99735b','raccoon-dog':'#a88a61'};
export function contactPhase(time:number,animate:boolean){return animate?Math.sin(time/180):0;}
// Only the wrist/forearm moves; pelvis, head, seat and feet never bob during
// typing. The authored paw is covered by the cuff before painting the new paw.
export function drawContact(ctx:CanvasRenderingContext2D,species:Species,hand:Point,contact:{target:Point;action:ContactAction},unit:number,time:number,animate:boolean,engagement=1){
 const phase=contactPhase(time,animate),{action}=contact,target={...contact.target};
 if(action==='type')target.y+=phase*unit*.012;
 if(action==='read')target.x+=phase*unit*.035;
 if(action==='draw'||action==='board'){target.x+=phase*unit*.045;target.y+=Math.cos(time/230)*(animate?unit*.02:0);}
 const tool=action==='draw'||action==='board',operatingPaw=action==='board'?{x:target.x-unit*.03,y:target.y+unit*.06}:tool?{x:target.x-unit*.08,y:target.y-unit*.12}:target;
 // Only the short wrist contact changes; the authored upper arm, torso and
 // seated pelvis keep their original geometry. The pen translates with the paw.
 const amount=Math.max(0,Math.min(1,engagement)),paw=amount===1?operatingPaw:{x:hand.x+(operatingPaw.x-hand.x)*amount,y:hand.y+(operatingPaw.y-hand.y)*amount};
 const tip=amount===1?target:{x:target.x+paw.x-operatingPaw.x,y:target.y+paw.y-operatingPaw.y};
 const distance=Math.hypot(hand.x-paw.x,hand.y-paw.y)/unit;
 // A wrong registration must be visible to the audit, never hidden by a long arm.
 if(distance>.8)return{hand,target,distance,painted:false,action};
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 const mid={x:(hand.x+paw.x)/2,y:(hand.y+paw.y)/2+unit*.02};
 ctx.beginPath();ctx.moveTo(hand.x,hand.y);ctx.quadraticCurveTo(mid.x,mid.y,paw.x,paw.y);
 ctx.strokeStyle='#bba88e';ctx.lineWidth=unit*.125;ctx.stroke();
 const shade=ctx.createLinearGradient(hand.x,hand.y-unit*.06,paw.x,paw.y+unit*.06);shade.addColorStop(0,'#fff4df');shade.addColorStop(1,'#dfccb1');ctx.strokeStyle=shade;ctx.lineWidth=unit*.105;ctx.stroke();
 ctx.fillStyle=fur[species];ctx.beginPath();ctx.ellipse(paw.x,paw.y,unit*.065,unit*.045,-.45,0,Math.PI*2);ctx.fill();
 if(tool){ctx.strokeStyle=action==='draw'?'#465365':'#507d68';ctx.lineWidth=unit*.025;ctx.beginPath();ctx.moveTo(paw.x-unit*.035,paw.y-unit*.045);ctx.lineTo(tip.x,tip.y);ctx.stroke();}
 if(action==='draw'&&animate&&amount>.95){ctx.strokeStyle='#609083';ctx.lineWidth=unit*.012;ctx.beginPath();ctx.moveTo(target.x-unit*.06,target.y+unit*.015);ctx.lineTo(target.x,target.y);ctx.stroke();}
 ctx.restore();return{hand:paw,target,distance:Math.hypot(paw.x-target.x,paw.y-target.y)/unit,painted:true,action,engagement:amount,tip:tool?tip:undefined};
}
