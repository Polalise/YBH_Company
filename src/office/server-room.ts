import type {AssetBatch} from './assets.ts';
import {project,type Point} from './geometry.ts';
import {drawSprite,type FurnitureJob} from './sprites.ts';
import {serverStations} from './layout.ts';

// Modular room: architecture can grow while each piece of furniture keeps its scale.
export function serverRoom(ctx:CanvasRenderingContext2D,batch:AssetBatch|null,origin:Point,unit:number,depthOffset:number):FurnitureJob[]{
  const p=(x:number,y:number,z=0)=>{const q=project({x,y},unit);return{x:origin.x+q.x,y:origin.y+q.y-z*unit};};
  const polygon=(points:Point[],color:string)=>{ctx.fillStyle=color;ctx.beginPath();points.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));ctx.closePath();ctx.fill();};
  polygon([p(0,0),p(8,0),p(8,6.5),p(0,6.5)],'#e6d5bb');
  ctx.save();ctx.strokeStyle='#b8a18145';ctx.lineWidth=Math.max(.5,unit/80);
  for(let y=.5;y<6.5;y+=.5){const a=p(0,y),b=p(8,y);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();}ctx.restore();
  const jobs:FurnitureJob[]=[];
  // Segmented cutaway walls participate in the same depth sort as actors.
  for(const side of ['left','back'])for(let i=0;i<(side==='left'?26:32);i++){
    const a=i*.25,b=(i+1)*.25;
    jobs.push({depth:depthOffset+(a+b)/2,draw:()=>{
      const points=side==='left'?[p(0,a),p(0,b),p(0,b,.9),p(0,a,.9)]:[p(a,0),p(b,0),p(b,0,.9),p(a,0,.9)];polygon(points,'#f5f0e6');
    }});
  }
  const sprite=(name:string,x:number,y:number,depth=x+y,height=0)=>{
    const asset=batch?.sprites.get('furniture/'+name+'-v1');
    if(asset)jobs.push({depth:depthOffset+depth,draw:()=>{drawSprite(ctx,asset,p(x,y,height),unit);}});
  };
  for(const station of serverStations.slice(0,2)){
    const x=station.x,y=station.y,desk=p(x+1.5,y-.3),k=unit/64;
    sprite('task-chair-se',x,y,x+y-.01);
    const pieces=[['developer-desk',desk],['monitor',{x:desk.x+20*k,y:desk.y-88*k}],['keyboard-mouse',{x:desk.x-25*k,y:desk.y-70*k}]] as const;
    jobs.push({depth:depthOffset+x+y+.8,draw:()=>{for(const [name,at] of pieces){const asset=batch?.sprites.get('furniture/'+name+'-v1');if(asset)drawSprite(ctx,asset,at,unit);}}});
  }
  sprite('server-rack',1.25,4.1);sprite('server-rack',3.75,4.1);
  sprite('low-cabinet',7.25,5.2);sprite('keyboard-mouse',7.25,5.2,12.46,.85);
  sprite('low-cabinet',7.4,1.3);sprite('monitor',7.4,1.3,8.71,.85);
  sprite('plant',7.3,6);
  return jobs;
}
