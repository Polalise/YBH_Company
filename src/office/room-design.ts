import designs from './room-designs.json';
export type Point={x:number;y:number};
export type Box=Point&{width:number;height:number};
export type Item=Point&{id:string;key:string;role:string;dx?:number;dy?:number;scale?:number;flip?:boolean;depth?:number;support?:string;pivot?:[number,number]};
export type Obstacle=Box&{id:string};
export type Station={id:string;label:string;at:Point;approach:Point;owner?:string;pose:'type'|'read'|'sit'|'stand';facing:'se'|'sw'|'ne'|'nw';dx?:number;dy?:number};
export type Study={id:string;name:string;intent:string;size:[number,number];items:Item[];obstacles:Obstacle[];stations:Station[];entry:Point;notes:string};
const point=(x:number,y:number)=>({x,y});
export const studies=designs as Study[];
let preview:Study[]|undefined;
export const activeStudies=()=>preview??studies;
export function setPreviewStudies(value:Study[]|undefined){preview=value?structuredClone(value):undefined;}
export const bodyRadius=.25;
function inside(r:Box,p:Point){return p.x>r.x-bodyRadius&&p.x<r.x+r.width+bodyRadius&&p.y>r.y-bodyRadius&&p.y<r.y+r.height+bodyRadius;}
export function free(r:Study,p:Point,ignore?:string){return p.x>=bodyRadius-1e-7&&p.y>=bodyRadius-1e-7&&p.x<=r.size[0]-bodyRadius+1e-7&&p.y<=r.size[1]-bodyRadius+1e-7&&!r.obstacles.some(b=>b.id!==ignore&&inside(b,p));}
export function clear(r:Study,a:Point,b:Point,ignore?:string){const steps=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/.04);for(let i=0;i<=steps;i++){const t=steps?i/steps:0;if(!free(r,point(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t),ignore))return false;}return true;}
export function route(r:Study,target:Point):Point[]{
 const grid=.1,w=Math.round(r.size[0]/grid)+1,h=Math.round(r.size[1]/grid)+1,key=(p:Point)=>Math.round(p.y/grid)*w+Math.round(p.x/grid),decode=(k:number)=>point((k%w)*grid,Math.floor(k/w)*grid);
 const start=key(r.entry),end=key(target),queue=[start],parents=new Map<number,number>([[start,-1]]);
 for(let i=0;i<queue.length;i++){
  const k=queue[i];if(k===end){const result:Point[]=[];let at=end;while(at!==-1){result.push(decode(at));at=parents.get(at)!;}result.reverse();if(!clear(r,r.entry,result[0])||!clear(r,result.at(-1)!,target))throw Error('Off-grid connector blocked '+r.id);return[r.entry,...result,target];}
  const p=decode(k);for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){const q=point(p.x+dx*grid,p.y+dy*grid),next=key(q);if(next<0||next>=w*h||parents.has(next)||!clear(r,p,q))continue;parents.set(next,k);queue.push(next);}
 }
 throw Error(`No route ${r.id} to ${JSON.stringify(target)}`);
}
export function inspectStudy(r:Study){
 const overlaps=[];for(let i=0;i<r.obstacles.length;i++)for(const b of r.obstacles.slice(i+1)){const a=r.obstacles[i];if(a.x<b.x+b.width-1e-7&&a.x+a.width>b.x+1e-7&&a.y<b.y+b.height-1e-7&&a.y+a.height>b.y+1e-7)overlaps.push([a.id,b.id]);}
 const paths=r.stations.map(s=>{const path=route(r,s.approach);if(!clear(r,s.approach,s.at,s.owner))throw Error('Station connector blocked '+r.id+'/'+s.id);return{id:s.id,approach:path,seatConnector:[s.approach,s.at],ignoredOwner:s.owner??null};});
 if(overlaps.length)throw Error('Overlapping footprints '+r.id+': '+JSON.stringify(overlaps));
 for(const b of r.obstacles)if(b.x<0||b.y<0||b.x+b.width>r.size[0]||b.y+b.height>r.size[1])throw Error('Footprint outside room '+r.id+'/'+b.id);
 return{room:r.id,footprints:r.obstacles.length,overlaps,paths};
}
