import {studies,type Study,type Item,type Point} from '../office/room-design.ts';
import {authoredStations} from '../office/station-model.ts';
import {contactBinding} from '../office/contact-rig.ts';
export const footprintId=(item:Item)=>item.id==='coffee-station'?'coffee-counter':item.id;
export function requiredFootprint(room:Study,item:Item){
 const original=studies.find(r=>r.id===room.id)!,base=original.items.find(i=>i.id===item.id)!,box=original.obstacles.find(o=>o.id===footprintId(base));if(!box)return;
 const scale=(item.scale??1)/(base.scale??1),mirror=!!item.flip!==!!base.flip;
 const corners=[{x:box.x,y:box.y},{x:box.x+box.width,y:box.y+box.height}].map(p=>{const x=(p.x-base.x)*scale,y=(p.y-base.y)*scale;return{x:item.x+(mirror?y:x),y:item.y+(mirror?x:y)};});
 return{x:Math.min(...corners.map(p=>p.x)),y:Math.min(...corners.map(p=>p.y)),width:Math.abs(corners[1].x-corners[0].x),height:Math.abs(corners[1].y-corners[0].y)};
}
export function transformGroup(designs:Study[],roomId:string,itemId:string,change:{x:number;y:number}|{mirror:true}){
 const next=structuredClone(designs),room=next.find(r=>r.id===roomId)!;let root=room.items.find(i=>i.id===itemId)!;
 while(root.support)root=room.items.find(i=>i.id===root.support)!;
 const ids=new Set([root.id]);if(root.id==='round-table')for(const item of room.items.filter(i=>i.id.startsWith('round-seat-')))ids.add(item.id);
 for(let i=0;i<room.items.length;i++)for(const item of room.items)if(item.support&&ids.has(item.support))ids.add(item.id);
 const stations=room.stations.filter(s=>ids.has(s.id)||!!s.owner&&ids.has(s.owner)||ids.has(contactBinding(room.id,authoredStations(room,room.stations.length).find(st=>st.id===s.id)!)?.item||''));
 for(const st of stations)if(st.owner)ids.add(st.owner);
 const boxes=new Set(room.items.filter(i=>ids.has(i.id)).map(footprintId)),origin={x:root.x,y:root.y},mirror='mirror' in change;
 const map=(p:Point)=>mirror?{x:origin.x+p.y-origin.y,y:origin.y+p.x-origin.x}:{x:p.x+(change as Point).x-origin.x,y:p.y+(change as Point).y-origin.y};
 const face={ne:'nw',nw:'ne',se:'sw',sw:'se'} as const;
 for(const item of room.items.filter(i=>ids.has(i.id))){const p=map(item);if(item.depth!==undefined)item.depth+=p.x+p.y-item.x-item.y;item.x=p.x;item.y=p.y;if(mirror){item.flip=!item.flip;if(item.dx!==undefined)item.dx=-item.dx;}}
 for(const box of room.obstacles.filter(b=>boxes.has(b.id))){const a=map(box),b=map({x:box.x+box.width,y:box.y+box.height});box.x=Math.min(a.x,b.x);box.y=Math.min(a.y,b.y);box.width=Math.abs(b.x-a.x);box.height=Math.abs(b.y-a.y);}
 for(const st of stations){st.at=map(st.at);st.approach=map(st.approach);if(mirror){st.facing=face[st.facing];if(st.dx!==undefined)st.dx=-st.dx;}}
 return next;
}
