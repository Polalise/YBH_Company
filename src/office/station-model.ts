import type {Point} from './geometry.ts';
import {free,route,type Study} from './room-design.ts';
export type Station=Point&{id:string;label:string;pose:'type'|'inspect'|'sit';facing:'se'|'sw'|'ne'|'nw';use?:'read'|'type'|'draw'|'sit'|'inspect';seat?:Point;dx?:number;dy?:number;depth?:number};
export function authoredStations(design:Study,limit=design.id==='executing'?6:4):Station[]{
 const result:Station[]=design.stations.slice(0,limit).map((s,i)=>{
  const goal=s.owner?s.approach:s.at,desk=design.items.find(i=>i.id===s.id),owner=design.items.find(i=>i.id===s.owner);
  const seated=!!s.owner,rear=['ne','nw'].includes(s.facing),use=seated?(desk?.role.includes('제작')?'draw':s.pose==='read'?'read':s.pose==='type'?'type':'sit'):'inspect';
  const backless=owner?.key==='furniture/contact-meeting-stool-v1';
  return{...goal,id:s.id,label:s.label,pose:seated?'type':'inspect',use,facing:s.facing,seat:seated?s.at:undefined,dx:s.dx,dy:s.dy,depth:seated?(backless?s.at.x+s.at.y+.01:rear?(owner?.depth??s.at.x+s.at.y)-.01:Math.max(s.at.x+s.at.y,desk?.depth??0,owner?.depth??0)+.1):undefined};
 });
 return result;
}

export function completeStations(design:Study):Station[]{
 const room=design.id,result=authoredStations(design);
 // Preserve four reservations without inventing more furniture or workstations.
 for(let y=.8;result.length<(room==='executing'?6:4)&&y<design.size[1]-.5;y+=.75)for(let x=design.size[0]-.75;x>.5&&result.length<4;x-=.75){
  const at={x,y};if(!free(design,at)||Math.hypot(x-design.entry.x,y-design.entry.y)<1.5||result.some(s=>Math.hypot(s.x-x,s.y-y)<1.2||s.seat&&Math.hypot(s.seat.x-x,s.seat.y-y)<1.6))continue;
  try{route(design,at);}catch{continue;}
  result.push({...at,id:'standing-wait-'+result.length,label:'통로 밖 대기 자리',pose:'sit',use:'sit',facing:y<design.size[1]/2?'sw':'nw'});
 }
 return result;
}
