import { useEffect,useRef,useState } from 'react';
import type { Activity,Session } from '../shared/contracts.ts';
import { activityLabels } from '../shared/contracts.ts';
import { actorBob,recentActivity,processingMotion,visibleSessions } from './office-state.ts';
import {useFullAssets} from './office/use-full-assets.ts';
import {fullAssetKeys,fullKey,seatedPose} from './office/full-assets.ts';
import {recordSpecies,type Species,type AppearanceRegistry} from './office/appearance.ts';
import {sceneSessions} from './office/runtime.ts';
import {rasterRoom,drawSprite,seatedOffset,type FurnitureJob} from './office/sprites.ts';
import {OfficeNavigation} from './office/navigation.ts';
import {anchoredOverlay} from './office/overlays.ts';
import {isRoomView} from './office/world.ts';
import {layoutFor,stationsFor,roomCapacity} from './office/layout.ts';
import {serverFurniture} from './office/server-room.ts';
import {connectedFloorBase,roomArchitecture,extraFloorFurniture} from './office/architecture.ts';
import {COS30,contains,type Rect} from './office/geometry.ts';
import { roomId,roomsForView,roomDefinitions,type OfficeView } from './rooms.ts';
export function Office({sessions,selected,onSelect,reduced,view='all',observing=true,appearanceRegistry=null}:{sessions:Session[];selected:string|null;onSelect:(id:string)=>void;reduced:boolean;view?:OfficeView;observing?:boolean;appearanceRegistry?:AppearanceRegistry|null}){
  const [movingSpecies,setMovingSpecies]=useState<Species[]>([]);
  const movingSignature=useRef('');
  const [camera,setCamera]=useState({zoom:1,x:0,y:0});
  const cameras=useRef(new Map<string,typeof camera>()),cameraView=useRef(view);
  const gesture=useRef<{x:number;y:number;dragged:boolean}|null>(null),suppressClick=useRef(false);
  const zoomBy=(amount:number)=>setCamera(c=>({...c,zoom:Math.max(.5,Math.min(3,Math.round((c.zoom+amount)*100)/100))}));
  const resetCamera=()=>setCamera({zoom:1,x:0,y:0});
  useEffect(()=>{if(cameraView.current!==view){cameras.current.set(cameraView.current,camera);cameraView.current=view;setCamera(cameras.current.get(view)||{zoom:1,x:0,y:0});}},[view]);
  const visible=sceneSessions(sessions,selected,view);
  const runtime=useFullAssets(fullAssetKeys(visible,view,appearanceRegistry,movingSpecies,true));
  const ref=useRef<HTMLCanvasElement>(null),latest=useRef({sessions,selected,onSelect,reduced,view,observing,appearanceRegistry,batch:runtime.batch,camera}),navigation=useRef(new OfficeNavigation()),actors={current:navigation.current.agents},hits=useRef<{id:string;x:number;y:number;rect?:Rect}[]>([]);
  latest.current={sessions,selected,onSelect,reduced,view,observing,appearanceRegistry,batch:runtime.batch,camera};
  const invalidate=useRef<(()=>void)|null>(null);

  useEffect(()=>{invalidate.current?.();},[sessions,selected,reduced,view,observing,appearanceRegistry,runtime.batch,camera]);
  useEffect(()=>{const canvas=ref.current!;const wheel=(event:WheelEvent)=>{if(event.ctrlKey||event.metaKey){event.preventDefault();zoomBy(event.deltaY>0?-.1:.1);}};canvas.addEventListener('wheel',wheel,{passive:false});const ctx=canvas.getContext('2d')!;let frame=0,last=0,width=800,height=540;
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(draw);};invalidate.current=schedule;
    let inViewport=true;const visibility=new IntersectionObserver(entries=>{inViewport=entries[0].isIntersecting;if(inViewport)schedule();});visibility.observe(canvas);
    const visibilityChanged=()=>{if(!document.hidden)schedule();};document.addEventListener('visibilitychange',visibilityChanged);
    const resize=new ResizeObserver(entries=>{const rect=entries[0].contentRect;if(rect.width<=40||rect.height<=100)return;width=rect.width;height=rect.height;const dpr=Math.min(devicePixelRatio||1,2);if(canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr)){canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);}schedule();});resize.observe(canvas);
    const draw=(time:number)=>{frame=0;if(document.hidden||!inViewport)return;const dt=Math.min((time-last)/1000,.04)||.016;last=time;const {selected,reduced}=latest.current;const layout=layoutFor(latest.current.view),rooms=roomsForView(latest.current.view);const sessions=sceneSessions(latest.current.sessions,selected,latest.current.view);const dpr=Math.min(devicePixelRatio||1,2);ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);const focused=isRoomView(latest.current.view),worldW=layout.bounds.width,worldH=layout.bounds.height;const scale=latest.current.camera.zoom*Math.min(focused?64/36:Infinity,(width-40)/((worldW+worldH)*COS30*36),(height-100)/((worldW+worldH)*18+70));const origin={x:width/2-(worldW-worldH)*COS30*18*scale,y:75*scale+(height-((worldW+worldH)*18+70)*scale)/2};
      origin.x=width/2+(origin.x-width/2)+latest.current.camera.x;origin.y=height/2+(origin.y-height/2)+latest.current.camera.y;
      const p=(x:number,y:number,z=0)=>({x:origin.x+((x-(focused?rooms[0].x:0))-(y-(focused?rooms[0].y:0)))*COS30*36*scale,y:origin.y+(((x-(focused?rooms[0].x:0))+(y-(focused?rooms[0].y:0)))*18-z)*scale});
      const worldProjection=(x:number,y:number,z=0)=>p(x,y,z*36);
      const poly=(points:{x:number;y:number}[],fill:string,stroke?:string)=>{ctx.beginPath();points.forEach((v,i)=>i?ctx.lineTo(v.x,v.y):ctx.moveTo(v.x,v.y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.7*scale;ctx.stroke();}};
      const tile=(x:number,y:number,w:number,h:number,color:string,z=0)=>poly([p(x,y,z),p(x+w,y,z),p(x+w,y+h,z),p(x,y+h,z)],color);
      const box=(x:number,y:number,w:number,h:number,z:number,color:string,top:string)=>{poly([p(x,y+h),p(x+w,y+h),p(x+w,y+h,z),p(x,y+h,z)],color);poly([p(x+w,y),p(x+w,y+h),p(x+w,y+h,z),p(x+w,y,z)],color);tile(x,y,w,h,top,z);};
      const ellipse=(x:number,y:number,rx:number,ry:number,color:string)=>{ctx.beginPath();ctx.ellipse(x,y,rx*scale,ry*scale,0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();};
      const plant=(x:number,y:number)=>{box(x-.17,y-.17,.34,.34,10,'#9d8168','#b9a18b');const q=p(x,y,25);ellipse(q.x,q.y,9,10,'#6f947c');ellipse(q.x-7*scale,q.y+3*scale,5,8,'#89ac91');ellipse(q.x+6*scale,q.y-3*scale,5,8,'#799e82');};
      const monitor=(x:number,y:number)=>{box(x,y,.65,.12,29,'#3d4e5d','#526779');const q=p(x+.1,y,24);ctx.fillStyle='#a9c8d8';ctx.fillRect(q.x,q.y-13*scale,14*scale,10*scale);ctx.fillStyle='#edf5f8';ctx.fillRect(q.x+3*scale,q.y-10*scale,7*scale,1.5*scale);};
      if(!focused&&latest.current.view==='all')connectedFloorBase(ctx,latest.current.batch,worldProjection,layout.bounds,true);
      if(!focused&&latest.current.view!=='all'){ctx.save();ctx.shadowColor='#899aaa45';ctx.shadowBlur=25*scale;ctx.shadowOffsetY=18*scale;poly(layout.outline.map(q=>p(q.x,q.y,-9)),'#c1cbd5');ctx.restore();
      for(let i=0;i<layout.outline.length;i++){const a=layout.outline[i],b=layout.outline[(i+1)%layout.outline.length];poly([p(a.x,a.y),p(b.x,b.y),p(b.x,b.y,-9),p(a.x,a.y,-9)],'#bcc7d1');}}
      if(!focused&&latest.current.view!=='all'){
        // A continuous warm floor makes the widened circulation space visible.
        poly(layout.outline.map(q=>p(q.x,q.y)),'#e8dbc5');
        for(const r of rooms){tile(r.x,r.y+r.height,r.width,1,'#f0e5d3');}
        const arrow=(x:number,y:number,dx:number,dy:number)=>{const a=p(x-dx*.25,y-dy*.25),b=p(x+dx*.25,y+dy*.25),l=p(x+dx*.1-dy*.12,y+dy*.1+dx*.12),r=p(x+dx*.1+dy*.12,y+dy*.1-dx*.12);ctx.strokeStyle='#a99576';ctx.lineWidth=Math.max(1,scale);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.moveTo(l.x,l.y);ctx.lineTo(b.x,b.y);ctx.lineTo(r.x,r.y);ctx.stroke();};
        for(const r of rooms)arrow(r.x+r.width/2,r.y+r.height+.5,1,0);
      }
      const furnitureJobs:FurnitureJob[]=[];
      rooms.forEach(r=>{
        const x=r.x,y=r.y;
        furnitureJobs.push(...roomArchitecture(ctx,latest.current.batch,worldProjection,r));
        if(r.id==='executing'){furnitureJobs.push(...serverFurniture(ctx,latest.current.batch,p(x,y),36*scale,x+y));return;}
        if(r.id==='meeting'){furnitureJobs.push(...extraFloorFurniture(ctx,latest.current.batch,p(x,y),36*scale,r.id,x+y));return;}
        if(latest.current.batch){const jobs=rasterRoom(ctx,latest.current.batch,p(x,y),36*scale,r.id,x+y,false);if(jobs){furnitureJobs.push(...jobs,...extraFloorFurniture(ctx,latest.current.batch,p(x,y),36*scale,r.id,x+y));return;}}
        tile(x+.15,y+.15,3.7,3.85,r.color);
        poly([p(x+.15,y+.15),p(x+3.85,y+.15),p(x+3.85,y+.15,25),p(x+.15,y+.15,25)],'#f6f7f7');
        if(r.id==='lounge'||r.id==='quota'){plant(x+3.5,y+.6);return;}
        if(r.id==='reading'){
          for(let k=0;k<3;k++){box(x+.35+k*.98,y+.35,.8,.35,36,'#a68b6e','#d2b58e');const q=p(x+.4+k*.98,y+.78,20);ctx.fillStyle=['#7b98aa','#a0ae8a','#c98f71'][k];ctx.fillRect(q.x,q.y-8*scale,15*scale,9*scale);}
        }else{
          box(x+.6,y+1,2.5,.85,18,r.id==='production'?'#bb9c89':'#a7b4c5','#f8f8f5');
          if(r.id==='review'){
            const q=p(x+1.8,y+1.4,22);ctx.strokeStyle='#876d40';ctx.lineWidth=2*scale;ctx.beginPath();ctx.arc(q.x,q.y,8*scale,0,Math.PI*2);ctx.moveTo(q.x+6*scale,q.y+6*scale);ctx.lineTo(q.x+13*scale,q.y+13*scale);ctx.stroke();
          }else if(r.id==='production'){
            for(let k=0;k<4;k++){const q=p(x+.85+k*.5,y+1.3,22);ctx.fillStyle=['#d79f83','#98b3c8','#8aaf9a','#b1a0c7'][k];ctx.fillRect(q.x,q.y-7*scale,8*scale,12*scale);}
          }else{monitor(x+1,y+1.2);if(r.id==='testing'||r.id==='searching')monitor(x+2.1,y+1.2);}
          if(r.id==='planning'){box(x+.7,y+.3,2,.15,34,'#aab6c2','#eef4f6');for(let k=0;k<3;k++){const q=p(x+1+k*.5,y+.5,29);ctx.fillStyle='#a5b8d6';ctx.fillRect(q.x,q.y,7*scale,9*scale);}}
          box(x+1.5,y+2.2,.6,.5,8,'#7893b8','#90a9cc');
        }
        plant(x+3.5,y+.6);
      });
      navigation.current.setLayout(layout);
      navigation.current.sync(sessions.map(s=>({id:s.id,room:roomId(s)})));
      const navigationMoving=navigation.current.step(dt,reduced||!latest.current.observing);
      const movingNow=[...new Set([...actors.current.values()].filter(a=>a.route.length&&!a.blocked&&sessions.some(s=>s.id===a.id)).map(a=>recordSpecies(a.id,latest.current.appearanceRegistry)))].sort();
      if(movingSignature.current!==movingNow.join('|')){movingSignature.current=movingNow.join('|');setMovingSpecies(movingNow);}
      const renderedActors:{id:string;species:Species;pose:string;seated:boolean;station:string;stationLabel:string;rect:Rect}[]=[];
      furnitureJobs.sort((a,b)=>a.depth-b.depth);let furnitureIndex=0;
      const paintFurniture=(depth:number)=>{while(furnitureIndex<furnitureJobs.length&&furnitureJobs[furnitureIndex].depth<=depth)furnitureJobs[furnitureIndex++].draw();};
      const indicators:{id:string;rect:Rect;anchor:{x:number;y:number};dotAnchor:{x:number;y:number};color:string;feedback:ReturnType<typeof processingMotion>;muted:boolean}[]=[];
      hits.current=[];
      [...sessions].sort((a,b)=>{const aa=actors.current.get(a.id)!,bb=actors.current.get(b.id)!;return aa.x+aa.y-bb.x-bb.y;}).forEach(s=>{
        const a=actors.current.get(s.id)!;paintFurniture(a.x+a.y);const q=p(a.x,a.y),idx=sessions.findIndex(x=>x.id===s.id),chosen=s.id===selected,fresh=recentActivity(s);
        const moving=a.route.length>0&&!a.blocked,muted=reduced||document.hidden||!inViewport||!latest.current.observing;
        const feedback=processingMotion(s,time,muted,Date.now(),latest.current.observing),thinking=feedback.state==='processing';
        const station=stationsFor(a.room)[a.slot],arrived=a.room!=='neutral'&&Math.hypot(a.x-a.goal.x,a.y-a.goal.y)<.001;
        const seated=arrived&&(['executing','meeting'].includes(a.room)?station.pose==='type':a.slot===0);
        const bob=seated?0:actorBob(s,moving,time,muted)*scale,shirt=['#688ab9','#719b85','#a08aac','#b9966c'][idx%4];
        ellipse(q.x,q.y+2*scale,10,4,'#5c6c7b30');
        if(chosen){ctx.beginPath();ctx.ellipse(q.x,q.y+1*scale,14*scale,6*scale,0,0,Math.PI*2);ctx.strokeStyle='#336ab1';ctx.lineWidth=2*scale;ctx.stroke();}
        const facing=arrived&&['executing','meeting'].includes(a.room)?station.facing:seated?'se':a.facing;
        const species=recordSpecies(s.id,latest.current.appearanceRegistry),workPose=seatedPose(s),rear=facing==='ne'||facing==='nw';
        const pose=seated?(workPose==='sit'?(species==='fox'?'type-0':'sit'):workPose+'-'+(!muted&&fresh&&s.phase==='active'?Math.floor(time/400)%2:0)):moving&&!muted?'walk-'+(rear?'back':'front')+'-'+Math.floor(time/115)%4:'idle-'+(rear?'back':'front');
        const sprite=latest.current.batch?.sprites.get(fullKey(species,pose))||latest.current.batch?.sprites.get(fullKey(species,'idle-front'));
        const flip=sprite?(['se','ne'].includes(facing)!==['se','ne'].includes(sprite.asset.nativeFacing||'sw')):false;
        const seatOffset=seated?seatedOffset(a.room==='executing'?'editing':a.room):{x:0,y:0};
        const actorRect=sprite?drawSprite(ctx,sprite,{x:q.x+seatOffset.x*36*scale,y:q.y+bob+seatOffset.y*36*scale},36*scale,flip):undefined;
        if(actorRect)renderedActors.push({id:s.id,species,pose:sprite!.asset.key.split('/').at(-1)!.replace(/-v3$/,''),seated,station:arrived?station.id:'moving',stationLabel:arrived?station.label:'이동 중',rect:actorRect});
        if(!actorRect){ctx.fillStyle=shirt;ctx.beginPath();ctx.roundRect(q.x-7*scale,q.y-22*scale+bob,14*scale,18*scale,4*scale);ctx.fill();
        ctx.fillStyle='#445367';ctx.fillRect(q.x-5*scale,q.y-6*scale,4*scale,7*scale);ctx.fillRect(q.x+1*scale,q.y-6*scale,4*scale,7*scale);
        ctx.save();ctx.translate(q.x,q.y-29*scale+bob);ctx.rotate(!moving?feedback.tilt:0);
        ellipse(0,0,8,8,'#e7c4a5');ctx.fillStyle='#594b43';ctx.beginPath();ctx.arc(0,-2*scale,8*scale,Math.PI,Math.PI*2);ctx.fill();
        if(thinking&&!moving){ctx.strokeStyle=shirt;ctx.lineWidth=3*scale;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(6*scale,14*scale);ctx.lineTo(9*scale,9*scale);ctx.lineTo(5*scale,(4+feedback.hand)*scale);ctx.stroke();ellipse(5*scale,(4+feedback.hand)*scale,2.5,2.5,'#e7c4a5');}
        ctx.restore();}
        const foot={x:q.x+seatOffset.x*36*scale,y:q.y+seatOffset.y*36*scale};
        indicators.push({id:s.id,anchor:{x:foot.x,y:foot.y-48*scale},dotAnchor:{x:foot.x+20*scale,y:foot.y-28*scale},rect:actorRect||{x:q.x-8*scale,y:q.y-37*scale,width:16*scale,height:38*scale},color:s.lastOutcome==='failed'?'#b35353':fresh&&s.phase==='active'?'#4b896c':'#8996a3',feedback,muted});
        hits.current.push({id:s.id,x:q.x,y:q.y-17*scale,rect:actorRect?{x:actorRect.x-(Math.max(44,actorRect.width)-actorRect.width)/2,y:actorRect.y,width:Math.max(44,actorRect.width),height:Math.max(44,actorRect.height)}:undefined});
      });
      paintFurniture(Infinity);
      // Paint UI after depth compositing, reserving every character silhouette.
      const blocked:Rect[]=indicators.map(i=>i.rect),overlays:{id:string;kind:string;rect:Rect}[]=[];
      const controls=canvas.parentElement?.querySelector('.office-camera')?.getBoundingClientRect(),canvasBox=canvas.getBoundingClientRect();
      if(controls)blocked.push({x:controls.left-canvasBox.left,y:controls.top-canvasBox.top,width:controls.width,height:controls.height});
      const screen={x:8,y:8,width:width-16,height:height-16};
      // Select bubble owners deterministically, then paint the selected one last.
      const bubbleOwners=new Set([...indicators].filter(i=>i.feedback.state).sort((a,b)=>Number(b.id===selected)-Number(a.id===selected)||a.id.localeCompare(b.id)).slice(0,3).map(i=>i.id));
      const orderedIndicators=[...indicators].sort((a,b)=>Number(a.id===selected)-Number(b.id===selected)||a.id.localeCompare(b.id));
      for(const i of orderedIndicators.filter(i=>bubbleOwners.has(i.id))){
        const size=Math.max(scale,.65),w=40*size,h=21*size;
        // Follow the actor's world position, never neighbours or animation bounds.
        const r=anchoredOverlay(i.anchor,w,h,[],screen);if(!r)continue;
        blocked.push(r);overlays.push({id:i.id,kind:'status',rect:r});
        const x=r.x+r.width/2,y=r.y+4*size,thinking=i.feedback.state==='processing';
        ctx.fillStyle=thinking?'#ffffff':'#edf1f5';ctx.beginPath();ctx.roundRect(r.x,r.y,r.width,r.height,9*size);ctx.fill();
        hits.current.push({id:i.id,x:r.x+r.width/2,y:r.y+r.height/2,rect:r});
        i.feedback.dots.forEach((pulse,index)=>{ctx.globalAlpha=thinking?.45+pulse*.55:.65;ctx.beginPath();ctx.arc(x+(index-1)*7*size,y+(6-(thinking&&!i.muted?pulse*2:0))*size,1.8*size,0,Math.PI*2);ctx.fillStyle=thinking?'#336ab1':'#657486';ctx.fill();});ctx.globalAlpha=1;
      }
      // One independent status dot per actor: bubble ownership, selection,
      // neighbours and sprite-frame bounds never change its attachment point.
      for(const i of orderedIndicators){
        const diameter=6.4*Math.max(scale,.65),r=anchoredOverlay(i.dotAnchor,diameter,diameter,[],screen);if(!r)continue;
        blocked.push(r);overlays.push({id:i.id,kind:'status-dot',rect:r});
        ctx.fillStyle=i.color;ctx.beginPath();ctx.arc(i.dotAnchor.x,i.dotAnchor.y,diameter/2,0,Math.PI*2);ctx.fill();
      }
      for(const r of rooms.filter(()=>!focused)){
        const anchor=p(r.x+r.width/2,r.y+r.height+.3),text=width<500?String(roomDefinitions.findIndex(d=>d.id===r.id)+1):`${roomDefinitions.findIndex(d=>d.id===r.id)+1} ${r.name}`;
        ctx.font=`500 ${Math.max(11,11*scale)}px system-ui, sans-serif`;ctx.textAlign='center';const tw=ctx.measureText(text).width,pad=width<500?6:10*scale;
        // Room names belong to world anchors. Never clamp them to the viewport
        // or relocate them in response to a walking actor/status bubble.
        const label=anchoredOverlay(anchor,tw+pad*2,21,blocked,screen);if(!label)continue;
        blocked.push(label);overlays.push({id:r.id,kind:'room',rect:label});
        ctx.fillStyle='#fffffff0';ctx.beginPath();ctx.roundRect(label.x,label.y,label.width,label.height,5);ctx.fill();ctx.fillStyle='#435566';ctx.fillText(text,anchor.x,label.y+15);
      }
      canvas.dataset.overlays=JSON.stringify(overlays);
      canvas.dataset.actors=JSON.stringify(renderedActors);
      canvas.dataset.layout=layout.key;
      canvas.dataset.rooms=JSON.stringify(rooms.map(({id,x,y,width,height})=>({id,x,y,width,height})));
      if(!reduced&&!document.hidden&&inViewport&&(sessions.some(s=>s.phase==='active'&&recentActivity(s))||navigationMoving))schedule();
    };schedule();return()=>{cancelAnimationFrame(frame);canvas.removeEventListener('wheel',wheel);invalidate.current=null;document.removeEventListener('visibilitychange',visibilityChanged);resize.disconnect();visibility.disconnect();};
  },[]);
  const chosenSession=sceneSessions(sessions,selected,view).find(s=>s.id===selected);
  const eligible=sessions.filter(s=>roomsForView(view).some(r=>r.id===roomId(s)));
  const serverOverflow=Math.max(0,visibleSessions(eligible,selected,Date.now()).filter(s=>roomId(s)==='executing').length-roomCapacity('executing'));
  return <div className={`office-renderer ${isRoomView(view)?'reading-focus':''}`} data-asset-status={runtime.status} data-asset-resolution={runtime.resolution}>{runtime.status==='loading'&&!runtime.batch&&<p className="office-asset-note" role="status">사무실 이미지를 불러오는 중입니다.</p>}{serverOverflow>0&&<p className="office-capacity-note" role="status">서버실 작업 지점 6곳 사용 · 추가 {serverOverflow}명은 세션 목록에서 선택할 수 있습니다.</p>}<div className="office-camera" role="group" aria-label="사무실 확대와 이동"><button type="button" aria-label="사무실 축소" disabled={camera.zoom<=.5} onClick={()=>zoomBy(-.25)}>−</button><output aria-label="사무실 배율">{Math.round(camera.zoom*100)}%</output><button type="button" aria-label="사무실 확대" disabled={camera.zoom>=3} onClick={()=>zoomBy(.25)}>+</button><button type="button" onClick={resetCamera}>화면 맞춤</button><span id="office-camera-help">드래그로 이동 · Ctrl+휠로 확대</span></div><canvas ref={ref} tabIndex={0} aria-describedby="office-camera-help" onKeyDown={e=>{if(['+','=','-','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(e.key)){e.preventDefault();if(e.key==='Home')resetCamera();else if(['+','=','-'].includes(e.key))zoomBy(e.key==='-'?-.25:.25);else setCamera(c=>({...c,x:c.x+(e.key==='ArrowLeft'?40:e.key==='ArrowRight'?-40:0),y:c.y+(e.key==='ArrowUp'?40:e.key==='ArrowDown'?-40:0)}));}}}
      onPointerDown={e=>{if(e.button!==0)return;gesture.current={x:e.clientX,y:e.clientY,dragged:false};suppressClick.current=false;e.currentTarget.setPointerCapture(e.pointerId);}}
      onPointerMove={e=>{const g=gesture.current;if(!g)return;const dx=e.clientX-g.x,dy=e.clientY-g.y;if(Math.hypot(dx,dy)>3||g.dragged){g.dragged=true;suppressClick.current=true;setCamera(c=>({...c,x:Math.max(-2000,Math.min(2000,c.x+dx)),y:Math.max(-2000,Math.min(2000,c.y+dy))}));g.x=e.clientX;g.y=e.clientY;}}}
      onPointerUp={()=>{gesture.current=null;}} onPointerCancel={()=>{gesture.current=null;}} className="office-canvas" aria-label="실제 관측된 세션의 사무실. 공간별 역할은 아래 안내에서 확인하고, 세션 목록에서도 선택할 수 있습니다." onClick={e=>{if(suppressClick.current){suppressClick.current=false;return;}const r=e.currentTarget.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;const hit=[...hits.current].reverse().find(h=>h.rect?contains(h.rect,{x,y}):Math.hypot(h.x-x,h.y-y)<24);if(hit)onSelect(hit.id);}}/>{chosenSession&&<p className="office-selection-note" role="status">선택: 세션 {chosenSession.id.slice(-4)} · {activityLabels[chosenSession.activity]} · <button type="button" onClick={()=>onSelect(chosenSession.id)}>생각·활동 상세 보기</button></p>}{runtime.status==='degraded'&&<div className="office-asset-note" role="alert"><span>일부 사무실 이미지를 불러오지 못해 기본 표시를 유지합니다.</span><button onClick={runtime.retry}>이미지 다시 불러오기</button></div>}</div>;
}

export function RoomGuide({view='all',meetingCount=0}:{view?:OfficeView;meetingCount?:number}){
  const rooms=roomsForView(view);
  return <section className="room-guide" aria-labelledby="room-guide-heading">
    <h3 id="room-guide-heading">공간별 역할</h3>
    <ol className="room-guide-list" role="list">
      {rooms.map((room,index)=><li key={room.id}>
        <span className="room-guide-number" aria-hidden="true">{roomDefinitions.findIndex(d=>d.id===room.id)+1}</span>
        <div><h4>{room.name}</h4><p>{room.description}</p>{room.id==='executing'&&<p>컴퓨터 2석 · 랙 점검 2곳 · 정비대 · 모니터링 콘솔. 기물 사용은 활동을 표현하는 연출입니다.</p>}{room.id==='meeting'&&<p>수동 검토 연결 {meetingCount}개 · 실시간 참석 미확인</p>}</div>
      </li>)}
    </ol>
  </section>;
}
