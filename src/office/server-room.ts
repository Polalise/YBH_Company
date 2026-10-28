import type {AssetBatch} from './assets.ts';
import {project,type Point} from './geometry.ts';
import {drawSprite,type FurnitureJob} from './sprites.ts';
import {stationsFor} from './layout.ts';

// Architecture is drawn by roomArchitecture, just like every other room.
// Keep the six-station furniture registration independent of its wall material.
export function serverFurniture(ctx:CanvasRenderingContext2D,batch:AssetBatch|null,origin:Point,unit:number,depthOffset:number):FurnitureJob[]{
  const p=(x:number,y:number,z=0)=>{const q=project({x,y},unit);return{x:origin.x+q.x,y:origin.y+q.y-z*unit};};
  const jobs:FurnitureJob[]=[];
  const sprite=(name:string,x:number,y:number,depth=x+y,height=0)=>{
    const asset=batch?.sprites.get('furniture/'+name+'-v1');
    if(asset)jobs.push({depth:depthOffset+depth,draw:()=>{drawSprite(ctx,asset,p(x,y,height),unit);}});
  };
  for(const station of stationsFor('executing').slice(0,2)){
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
