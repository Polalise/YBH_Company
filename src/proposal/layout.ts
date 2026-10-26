import {studies,inspectStudy,bodyRadius,type Study,type Point,type Box} from '../../scripts/room-studies-v2-layout.ts';
import type {WallSegment} from '../office/floor-plan.ts';
export type PlacedStudy=Study&{origin:Point};
const origins:Record<string,Point>={
 planning:{x:0,y:0},review:{x:9.3,y:0},testing:{x:18.1,y:0},executing:{x:28.3,y:0},
 searching:{x:0,y:10},reading:{x:0,y:18.8},editing:{x:29.1,y:10},production:{x:29.5,y:18.8},
 meeting:{x:13.8,y:11},input:{x:8.5,y:28.3},lounge:{x:18,y:28.3},quota:{x:27,y:28.3},
};
export const rooms:PlacedStudy[]=studies.map(r=>({...r,origin:origins[r.id]}));
export const floorBounds:Box={x:-1,y:-1,width:38.3,height:37.3};
export const entrance={x:3.5,y:32};
export const elevator={x:1.4,y:30.4};
export const elevatorFootprint:Box={x:.1,y:29,width:2.5,height:2};
export const doorway={centre:1.2,width:1.6};
const add=(a:Point,b:Point)=>({x:a.x+b.x,y:a.y+b.y});
export const doorOutside=(r:PlacedStudy)=>add(r.origin,{x:doorway.centre,y:r.size[1]+.6});
export const doorInside=(r:PlacedStudy)=>add(r.origin,{x:doorway.centre,y:r.size[1]-.3});
export function wallsFor(r:Study):WallSegment[]{
 const [w,h]=r.size,left=doorway.centre-doorway.width/2,right=doorway.centre+doorway.width/2;
 return[{axis:'x',x:0,y:0,length:w,height:.85},{axis:'y',x:0,y:0,length:h,height:.85},
 {axis:'y',x:w,y:0,length:h,height:.2},{axis:'x',x:0,y:h,length:left,height:.2},{axis:'x',x:right,y:h,length:w-right,height:.2}];
}
type Line={a:Point;b:Point};
const line=(x:number,y:number,xx:number,yy:number):Line=>({a:{x,y},b:{x:xx,y:yy}});
export const corridorLines:Line[]=[line(0,8.5,36.3,8.5),line(8.9,8.5,8.9,26.9),line(25.8,8.5,25.8,35.3),line(8.9,19.2,25.8,19.2),line(3.5,26.9,36.3,26.9),line(3.5,26.9,3.5,35.3),line(3.5,35.3,35.3,35.3)];
for(const r of rooms){
 const d=doorOutside(r);
 if(['planning','review','testing','executing'].includes(r.id))corridorLines.push(line(d.x,d.y,d.x,8.5));
 else if(['searching','reading'].includes(r.id))corridorLines.push(line(d.x,d.y,8.9,d.y));
 else if(['editing','production'].includes(r.id))corridorLines.push(line(25.8,d.y,d.x,d.y));
 else if(r.id==='meeting')corridorLines.push(line(d.x,d.y,d.x,19.2));
 else corridorLines.push(line(d.x,d.y,d.x,35.3));
}
const key=(p:Point)=>`${p.x.toFixed(4)},${p.y.toFixed(4)}`;
const on=(l:Line,p:Point)=>Math.abs((l.b.x-l.a.x)*(p.y-l.a.y)-(l.b.y-l.a.y)*(p.x-l.a.x))<1e-6&&p.x>=Math.min(l.a.x,l.b.x)-1e-6&&p.x<=Math.max(l.a.x,l.b.x)+1e-6&&p.y>=Math.min(l.a.y,l.b.y)-1e-6&&p.y<=Math.max(l.a.y,l.b.y)+1e-6;
function graphRoute(to:Point):Point[]{
 const nodes=new Map<string,Point>();const put=(p:Point)=>nodes.set(key(p),p);
 put(entrance);put(to);corridorLines.forEach(l=>{put(l.a);put(l.b);});
 for(const h of corridorLines.filter(l=>l.a.y===l.b.y))for(const v of corridorLines.filter(l=>l.a.x===l.b.x)){const p={x:v.a.x,y:h.a.y};if(on(h,p)&&on(v,p))put(p);}
 const edges=new Map<string,{to:string;cost:number}[]>();
 for(const l of corridorLines){const points=[...nodes.values()].filter(p=>on(l,p)).sort((a,b)=>a.x-b.x||a.y-b.y);for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],ka=key(a),kb=key(b),cost=Math.hypot(b.x-a.x,b.y-a.y);edges.set(ka,[...edges.get(ka)??[],{to:kb,cost}]);edges.set(kb,[...edges.get(kb)??[],{to:ka,cost}]);}}
 const scores=new Map([[key(entrance),0]]),parents=new Map<string,string>(),open=[key(entrance)],done=new Set<string>();
 while(open.length){open.sort((a,b)=>scores.get(a)!-scores.get(b)!);const at=open.shift()!;if(done.has(at))continue;if(at===key(to)){const route=[nodes.get(at)!];let current=at;while(parents.has(current)){current=parents.get(current)!;route.push(nodes.get(current)!);}return route.reverse();}done.add(at);for(const e of edges.get(at)??[]){const cost=scores.get(at)!+e.cost;if(cost<(scores.get(e.to)??Infinity)){scores.set(e.to,cost);parents.set(e.to,at);open.push(e.to);}}}
 throw Error('Disconnected corridor '+key(to));
}
function intersects(b:Box,p:Point){return p.x>b.x-bodyRadius+1e-6&&p.x<b.x+b.width+bodyRadius-1e-6&&p.y>b.y-bodyRadius+1e-6&&p.y<b.y+b.height+bodyRadius-1e-6;}
export function corridorClear(a:Point,b:Point){const steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/.04));for(let i=0;i<=steps;i++){const t=i/steps,p={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};if(intersects(elevatorFootprint,p)||rooms.some(r=>intersects({x:r.origin.x,y:r.origin.y,width:r.size[0],height:r.size[1]},p)))return false;}return true;}
export function roomSegmentClear(r:PlacedStudy,a:Point,b:Point,ignore?:string){
 const walls=wallsFor(r).map(w=>({x:w.x-.05,y:w.y-.05,width:w.axis==='x'?w.length+.1:.1,height:w.axis==='y'?w.length+.1:.1}));
 const boxes=[...walls,...r.obstacles.filter(o=>o.id!==ignore)],steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/.04));
 for(let i=0;i<=steps;i++){const t=i/steps,p={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};if(boxes.some(o=>intersects(o,p)))return false;}return true;
}
export type Trip={room:string;station:string;path:Point[];length:number};
const tripCache=new Map<string,Trip>();
export function tripTo(roomId:string,stationIndex=0):Trip{
 const cacheKey=`${roomId}/${stationIndex}`;const cached=tripCache.get(cacheKey);if(cached)return cached;
 const r=rooms.find(r=>r.id===roomId);if(!r)throw Error('Unknown room '+roomId);
 const station=r.stations[stationIndex];if(!station)throw Error('Unknown station');
 const local=inspectStudy(r).paths[stationIndex],corridor=graphRoute(doorOutside(r));
 for(let i=1;i<corridor.length;i++)if(!corridorClear(corridor[i-1],corridor[i]))throw Error('Hall crosses a room '+r.id);
 const doorPath=[{x:doorway.centre,y:r.size[1]+.6},{x:doorway.centre,y:r.size[1]-.3},r.entry,...local.approach];
 for(let i=1;i<doorPath.length;i++)if(!roomSegmentClear(r,doorPath[i-1],doorPath[i]))throw Error('Entry crosses architecture '+r.id);
 if(!roomSegmentClear(r,station.approach,station.at,station.owner))throw Error('Seat crosses architecture '+r.id);
 const path=[...corridor,...doorPath.map(p=>add(p,r.origin)),...local.seatConnector.map(p=>add(p,r.origin))];
 const compact=path.filter((p,i)=>i===0||Math.hypot(p.x-path[i-1].x,p.y-path[i-1].y)>.001);
 const trip={room:roomId,station:station.id,path:compact,length:compact.reduce((n,p,i)=>i?n+Math.hypot(p.x-compact[i-1].x,p.y-compact[i-1].y):0,0)};tripCache.set(cacheKey,trip);return trip;
}
export function tripPosition(trip:Trip,distance:number){
 let remaining=Math.max(0,distance);for(let i=1;i<trip.path.length;i++){const a=trip.path[i-1],b=trip.path[i],d=Math.hypot(b.x-a.x,b.y-a.y);if(remaining<=d){const t=d?remaining/d:1;return{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,facing:Math.abs(b.x-a.x)>Math.abs(b.y-a.y)?b.x>a.x?'se' as const:'nw' as const:b.y>a.y?'sw' as const:'ne' as const};}remaining-=d;}
 return{...trip.path.at(-1)!,facing:'se' as const};
}
