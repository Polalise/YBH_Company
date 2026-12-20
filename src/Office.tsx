import { useEffect,useRef,useState } from 'react';
import type { Activity,Session } from '../shared/contracts.ts';
import { actorBob,recentActivity,processingMotion,visibleSessions,sessionActivities,type SessionActivities,type SessionActivity } from './office-state.ts';
import { SceneSessionList,SessionActivityStatus } from './SessionActivityStrip.tsx';
import { sessionLabel } from './mobile/state.ts';
import {useFullAssets} from './office/use-full-assets.ts';
import {fullAssetKeys,fullKey} from './office/full-assets.ts';
import {recordSpecies,type Species,type AppearanceRegistry} from './office/appearance.ts';
import {sceneCaption,sceneSessions} from './office/runtime.ts';
import {canFocusSelection,selectionCamera,takeCameraRequest,type CameraFocusScope} from './office/selection-camera.ts';
import {drawSprite,type FurnitureJob} from './office/sprites.ts';
import {ContactMotion,contactPose,contactFrame,roundAttention} from './office/interactions.ts';
import {propContact,spritePoint,drawContact} from './office/contact-rig.ts';
import {WorkClocks,workMode,workFrame,workSeed,type WorkFrame} from './office/action-cycle.ts';
import {drawStandingWork,drawWorkReaction,drawWorkCup,coffeeHome,drawSeatedAttention} from './office/action-drawing.ts';
import {drawDeskWork} from './office/desk-drawing.ts';
import {OfficeNavigation} from './office/navigation.ts';
import {anchoredOverlay} from './office/overlays.ts';
import {isRoomView} from './office/world.ts';
import {layoutFor,stationsFor,roomCapacity} from './office/layout.ts';
import {designFurniture,designFor,contactItems} from './office/design-furniture.ts';
import {activeStudies} from './office/room-design.ts';
import {createDatasetWriter} from './office/dataset-cache.ts';
import {connectedFloorBase,roomArchitecture} from './office/architecture.ts';
import {COS30,contains,type Rect} from './office/geometry.ts';
import { roomId,roomsForView,roomDefinitions,type OfficeView } from './rooms.ts';
export function Office({sessions,selected,onSelect,reduced,view='all',observing=true,appearanceRegistry=null,idPrefix='',onAssetError,seatedCycles=false,activities,now,showCaptions=true,canvasLabel="실제 관측된 세션의 사무실. 공간별 역할은 아래 안내에서 확인하고, 세션 목록에서도 선택할 수 있습니다."}:{sessions:Session[];selected:string|null;onSelect:(id:string)=>void;reduced:boolean;view?:OfficeView;observing?:boolean;appearanceRegistry?:AppearanceRegistry|null;idPrefix?:string;onAssetError?:(message:string)=>void;seatedCycles?:boolean;activities?:SessionActivities;now?:number;showCaptions?:boolean;canvasLabel?:string}){
  const [movingSpecies,setMovingSpecies]=useState<Species[]>([]);
  const movingSignature=useRef('');
  const workClocks=useRef(new WorkClocks()),hintRef=useRef('');
  const [selectedHint,setSelectedHint]=useState(''),[hoveredHint,setHoveredHint]=useState('');
  const [camera,setCamera]=useState({zoom:1,x:0,y:0});
  const focusRequest=useRef<CameraFocusScope|null>(null);
  const cameras=useRef(new Map<string,typeof camera>()),cameraView=useRef(view);
  const gesture=useRef<{x:number;y:number;dragged:boolean}|null>(null),suppressClick=useRef(false);
  const zoomBy=(amount:number)=>{focusRequest.current=null;setCamera(c=>({...c,zoom:Math.max(.5,Math.min(3,Math.round((c.zoom+amount)*100)/100))}));};
  const resetCamera=()=>{focusRequest.current=null;setCamera({zoom:1,x:0,y:0});};
  useEffect(()=>{if(cameraView.current!==view){cameras.current.set(cameraView.current,camera);cameraView.current=view;setCamera(cameras.current.get(view)||{zoom:1,x:0,y:0});}},[view]);
  const visible=sceneSessions(sessions,selected,view,now);
  const states=activities??sessionActivities(sessions,observing,now??Date.now(),new Map());
  const runtime=useFullAssets(fullAssetKeys(visible,view,appearanceRegistry,movingSpecies,true));
  useEffect(()=>{if(runtime.status==='degraded')onAssetError?.('방의 가구·직원 그림을 불러오지 못했습니다.');},[runtime.status,onAssetError]);
  const ref=useRef<HTMLCanvasElement>(null),latest=useRef({sessions,selected,onSelect,reduced,view,observing,appearanceRegistry,batch:runtime.batch,camera,now,states,showCaptions}),navigation=useRef(new OfficeNavigation()),actors={current:navigation.current.agents},hits=useRef<{id:string;x:number;y:number;rect?:Rect;label?:string}[]>([]);
  latest.current={sessions,selected,onSelect,reduced,view,observing,appearanceRegistry,batch:runtime.batch,camera,now,states,showCaptions};
  const contacts=useRef(new ContactMotion()),contactRooms=useRef(new Map<string,string>());
  const invalidate=useRef<(()=>void)|null>(null);

  useEffect(()=>{invalidate.current?.();},[sessions,selected,reduced,view,observing,appearanceRegistry,runtime.batch,camera,now,activities,showCaptions]);
  useEffect(()=>{const canvas=ref.current!;if(document.hidden){canvas.width=1;canvas.height=1;}const wheel=(event:WheelEvent)=>{if(event.ctrlKey||event.metaKey){event.preventDefault();zoomBy(event.deltaY>0?-.1:.1);}};canvas.addEventListener('wheel',wheel,{passive:false});const ctx=canvas.getContext('2d')!,dataset=createDatasetWriter(canvas);let frame=0,last=0,width=800,height=540;
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(draw);};invalidate.current=schedule;
    let inViewport=true;const visibility=new IntersectionObserver(entries=>{inViewport=entries[0].isIntersecting;if(!inViewport)focusRequest.current=null;if(inViewport)schedule();});visibility.observe(canvas);
    const visibilityChanged=()=>{focusRequest.current=null;if(document.hidden){cancelAnimationFrame(frame);frame=0;canvas.width=1;canvas.height=1;hits.current=[];}else{const dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);schedule();}};document.addEventListener('visibilitychange',visibilityChanged);
    const resize=new ResizeObserver(entries=>{focusRequest.current=null;const rect=entries[0].contentRect,valid=rect.width>40&&rect.height>100;if(valid){width=rect.width;height=rect.height;}if(document.hidden){cancelAnimationFrame(frame);frame=0;canvas.width=1;canvas.height=1;hits.current=[];return;}if(!valid)return;const dpr=Math.min(devicePixelRatio||1,2);if(canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr)){canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);}schedule();});resize.observe(canvas);
    const draw=(time:number)=>{frame=0;if(document.hidden||!inViewport){focusRequest.current=null;return;}const dt=Math.min((time-last)/1000,.04)||.016;last=time;const {selected,reduced}=latest.current;const layout=layoutFor(latest.current.view),rooms=roomsForView(latest.current.view);const sessions=sceneSessions(latest.current.sessions,selected,latest.current.view,latest.current.now);const dpr=Math.min(devicePixelRatio||1,2);ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);const focused=isRoomView(latest.current.view),worldW=layout.bounds.width,worldH=layout.bounds.height;const scale=latest.current.camera.zoom*Math.min(focused?64/36:Infinity,(width-40)/((worldW+worldH)*COS30*36),(height-100)/((worldW+worldH)*18+70));const origin={x:width/2-(worldW-worldH)*COS30*18*scale,y:75*scale+(height-((worldW+worldH)*18+70)*scale)/2};
      origin.x=width/2+(origin.x-width/2)+latest.current.camera.x;origin.y=height/2+(origin.y-height/2)+latest.current.camera.y;
      const p=(x:number,y:number,z=0)=>({x:origin.x+((x-(focused?rooms[0].x:0))-(y-(focused?rooms[0].y:0)))*COS30*36*scale,y:origin.y+(((x-(focused?rooms[0].x:0))+(y-(focused?rooms[0].y:0)))*18-z)*scale});
      const worldProjection=(x:number,y:number,z=0)=>p(x,y,z*36);
      const poly=(points:{x:number;y:number}[],fill:string,stroke?:string)=>{ctx.beginPath();points.forEach((v,i)=>i?ctx.lineTo(v.x,v.y):ctx.moveTo(v.x,v.y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.7*scale;ctx.stroke();}};
      const tile=(x:number,y:number,w:number,h:number,color:string,z=0)=>poly([p(x,y,z),p(x+w,y,z),p(x+w,y+h,z),p(x,y+h,z)],color);
      const ellipse=(x:number,y:number,rx:number,ry:number,color:string)=>{ctx.beginPath();ctx.ellipse(x,y,rx*scale,ry*scale,0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();};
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
        furnitureJobs.push(...roomArchitecture(ctx,latest.current.batch,worldProjection,r));
        furnitureJobs.push(...designFurniture(ctx,latest.current.batch,worldProjection,r,36*scale,true));
      });
      navigation.current.setLayout(layout);
      navigation.current.sync(sessions.map(s=>({id:s.id,room:roomId(s)})));
      const present=new Set(sessions.map(s=>s.id));contacts.current.retain(present);
      workClocks.current.retain(present);
      for(const id of contactRooms.current.keys())if(!present.has(id))contactRooms.current.delete(id);
      const contactHolds=new Set([...actors.current.values()].filter(a=>Math.hypot(a.x-a.goal.x,a.y-a.goal.y)>.001&&Math.hypot(contacts.current.offset(a.id).x,contacts.current.offset(a.id).y)>.001).map(a=>a.id));
      const navigationMoving=navigation.current.step(dt,reduced||!latest.current.observing,contactHolds);
      let contactMoving=false;
      const contactStates=new Map(sessions.map(s=>{
        const a=actors.current.get(s.id)!,station=stationsFor(a.room)[a.slot],arrived=a.room!=='neutral'&&Math.hypot(a.x-a.goal.x,a.y-a.goal.y)<.001;
        const target=arrived&&station.seat?{x:station.seat.x-station.x,y:station.seat.y-station.y}:{x:0,y:0};
        const direct=arrived&&contactRooms.current.has(s.id)&&contactRooms.current.get(s.id)!==a.room;
        const motion=contacts.current.sample(s.id,layout.key,target,dt,reduced||!latest.current.observing||direct);contactRooms.current.set(s.id,a.room);
        contactMoving||=motion.moving;
        const seated=arrived&&!!station.seat&&!motion.moving,ground={x:a.x+motion.offset.x,y:a.y+motion.offset.y};
        const facing=arrived?station.facing:contactHolds.has(a.id)?Math.abs(motion.offset.x)>Math.abs(motion.offset.y)?motion.offset.x>0?'nw':'se':motion.offset.y>0?'ne':'sw':a.facing;
        const room=layout.rooms.find(r=>r.id===a.room),depth=seated&&station.depth!==undefined&&room?room.x+room.y+station.depth:ground.x+ground.y;
        return[s.id,{station,arrived,seated,ground,facing,depth,transition:motion.moving?'contact':null}] as const;
      }));
      const movingNow=[...new Set([...actors.current.values()].filter(a=>((a.route.length&&!a.blocked)||contactStates.get(a.id)?.transition)&&sessions.some(s=>s.id===a.id)).map(a=>recordSpecies(a.id,latest.current.appearanceRegistry)))].sort();
      if(movingSignature.current!==movingNow.join('|')){movingSignature.current=movingNow.join('|');setMovingSpecies(movingNow);}
      const renderedProps:{kind:string;position:{x:number;y:number};owner:string}[]=[];
      // The empty coffee fixture has one separate cup, also when unoccupied.
      for(const room of layout.rooms){const station=stationsFor(room.id).find(s=>s.id==='coffee');if(!station)continue;
        const holder=sessions.some(s=>{const c=contactStates.get(s.id)!;return actors.current.get(s.id)!.room===room.id&&c.arrived&&c.station.id==='coffee'&&latest.current.batch?.sprites.has(fullKey(recordSpecies(s.id,latest.current.appearanceRegistry),'work-body'));});
        const binding=propContact(room,station,latest.current.batch,p,36*scale);if(!holder&&binding){const position=coffeeHome(binding.target,36*scale);renderedProps.push({kind:'cup',position,owner:room.id});furnitureJobs.push({depth:room.x+room.y+6.92,draw:()=>drawWorkCup(ctx,position,36*scale,latest.current.batch)});}
      }
      const renderedActors:{id:string;room:string;species:Species;pose:string;seated:boolean;station:string;stationLabel:string;interaction:string;ground:{x:number;y:number};anchor:{x:number;y:number};rect:Rect;contact?:ReturnType<typeof drawContact>|ReturnType<typeof drawStandingWork>|ReturnType<typeof drawDeskWork>;gesture?:WorkFrame}[]=[];
      furnitureJobs.sort((a,b)=>a.depth-b.depth);let furnitureIndex=0;
      const paintFurniture=(depth:number)=>{while(furnitureIndex<furnitureJobs.length&&furnitureJobs[furnitureIndex].depth<=depth)furnitureJobs[furnitureIndex++].draw();};
      const indicators:{id:string;session:Session;rect:Rect;anchor:{x:number;y:number};dotAnchor:{x:number;y:number};color:string;feedback:ReturnType<typeof processingMotion>;muted:boolean}[]=[];
      hits.current=[];
      const actorDepth=(id:string)=>contactStates.get(id)!.depth;
      [...sessions].sort((a,b)=>actorDepth(a.id)-actorDepth(b.id)).forEach(s=>{
        const a=actors.current.get(s.id)!;paintFurniture(actorDepth(s.id));const q=p(a.x,a.y),idx=sessions.findIndex(x=>x.id===s.id),chosen=s.id===selected,fresh=recentActivity(s);
        const moving=a.route.length>0&&!a.blocked,muted=reduced||document.hidden||!inViewport||!latest.current.observing;
        const state=latest.current.states.get(s)!;
        const motion=processingMotion(s,time,muted,latest.current.now,latest.current.observing);
        const feedback=motion.state==='processing'&&state.kind!=='processing'?{...motion,state:undefined}:motion;
        const thinking=feedback.state==='processing';
        const {station,arrived,seated,ground,facing,transition}=contactStates.get(s.id)!;
        const standingStation=arrived&&!seated&&station.use==='inspect';
        const bob=seated||transition||standingStation?0:actorBob(s,moving,time,muted)*scale,shirt=['#688ab9','#719b85','#a08aac','#b9966c'][idx%4];
        const floorPoint=p(ground.x,ground.y),foot={x:floorPoint.x+(seated?station.dx??0:0)*36*scale,y:floorPoint.y+(seated?station.dy??0:0)*36*scale};
        // Ground decoration belongs to the floor; pose registration belongs to
        // the figure. Raising seated feet must never raise the floor shadow.
        if(!seated)ellipse(floorPoint.x,floorPoint.y+2*scale,10,4,'#5c6c7b30');
        if(chosen){ctx.beginPath();ctx.ellipse(floorPoint.x,floorPoint.y+1*scale,14*scale,6*scale,0,0,Math.PI*2);ctx.strokeStyle='#336ab1';ctx.lineWidth=2*scale;ctx.stroke();}
        const species=recordSpecies(s.id,latest.current.appearanceRegistry),workPose=contactPose(s,station,latest.current.observing),rear=facing==='ne'||facing==='nw';
        const deskSeat=seated&&rear&&['read','type','draw'].includes(station.use??'');
        const mode=workMode(s,station,latest.current.observing),seconds=workClocks.current.sample(s.id,a.room+'/'+station.id+'/'+mode,dt,!muted&&arrived&&mode!=='wait');
        const pose=deskSeat?'desk-body':seated?contactFrame(species,workPose,time,!muted&&fresh&&s.phase==='active',rear):(moving||transition)&&!muted?'walk-'+(rear?'back':'front')+'-'+Math.floor(time/115)%4:standingStation?'work-body':'idle-'+(rear?'back':'front');
        const sprite=latest.current.batch?.sprites.get(fullKey(species,pose))||latest.current.batch?.sprites.get(fullKey(species,seated?contactFrame(species,'sit',0,false,rear):rear?'idle-back':'idle-front'))||latest.current.batch?.sprites.get(fullKey(species,'idle-front'));
        const flip=sprite?(['se','ne'].includes(facing)!==['se','ne'].includes(sprite.asset.nativeFacing||'sw')):false;
        const actorUnit=36*scale*(deskSeat?1.25:1),attention=seated&&!deskSeat&&roundAttention(s,a.room,latest.current.observing);
        const contactRoom=layout.rooms.find(r=>r.id===a.room),binding=contactRoom&&(deskSeat||standingStation)?propContact(contactRoom,station,latest.current.batch,p,36*scale):undefined;
        const gesture=binding?workFrame(binding.action,mode,seconds,reduced,workSeed(s.id)):undefined,rigged=standingStation&&sprite?.asset.landmarks?.near&&gesture&&binding;
        if(rigged)drawWorkReaction(ctx,binding.target,36*scale,gesture,flip?-1:1,seconds);
        const deskRig=deskSeat&&sprite?.asset.landmarks?.near&&gesture&&binding?drawDeskWork(ctx,sprite,foot,actorUnit,flip,species,gesture,binding.target,latest.current.batch):undefined;
        const rig=rigged?drawStandingWork(ctx,sprite!,foot,actorUnit,flip,species,gesture,binding.target,latest.current.batch,seconds):undefined;
        if(rig?.prop)renderedProps.push({...rig.prop,owner:s.id});
        const actorRect=rig?.rect??deskRig?.rect??(sprite?attention?drawSeatedAttention(ctx,sprite,foot,actorUnit,flip,muted?.02:Math.sin(time/1100+workSeed(s.id)%7)*.035):drawSprite(ctx,sprite,{x:foot.x,y:foot.y+bob},actorUnit,flip):undefined);
        const hand=sprite?.asset.landmarks?.hand,contact=rig??(deskRig?(mode==='wait'?undefined:deskRig):(binding&&deskSeat&&hand&&sprite?drawContact(ctx,species,spritePoint(sprite,hand,foot,actorUnit,flip),binding,36*scale,time,!muted&&fresh&&s.phase==='active',seatedCycles&&gesture?.mode==='operate'?gesture.reach:1):undefined));
        const hint=binding&&mode!=='wait'?workFrame(binding.action,mode,0,true).label:'';
        if(chosen&&hintRef.current!==s.id+'/'+hint){hintRef.current=s.id+'/'+hint;setSelectedHint(hint);}
        if(actorRect)renderedActors.push({id:s.id,room:a.room,species,pose:sprite!.asset.key.split('/').at(-1)!.replace(/-v3$/,''),seated,station:arrived?station.id:'moving',stationLabel:arrived?station.label:'이동 중',interaction:transition?'접점 이동':attention?'look':seated?workPose:arrived?station.use??'waiting':'walking',ground,anchor:foot,rect:actorRect,contact,gesture});
        if(!actorRect){ctx.fillStyle=shirt;ctx.beginPath();ctx.roundRect(q.x-7*scale,q.y-22*scale+bob,14*scale,18*scale,4*scale);ctx.fill();
        ctx.fillStyle='#445367';ctx.fillRect(q.x-5*scale,q.y-6*scale,4*scale,7*scale);ctx.fillRect(q.x+1*scale,q.y-6*scale,4*scale,7*scale);
        ctx.save();ctx.translate(q.x,q.y-29*scale+bob);ctx.rotate(!moving?feedback.tilt:0);
        ellipse(0,0,8,8,'#e7c4a5');ctx.fillStyle='#594b43';ctx.beginPath();ctx.arc(0,-2*scale,8*scale,Math.PI,Math.PI*2);ctx.fill();
        if(thinking&&!moving){ctx.strokeStyle=shirt;ctx.lineWidth=3*scale;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(6*scale,14*scale);ctx.lineTo(9*scale,9*scale);ctx.lineTo(5*scale,(4+feedback.hand)*scale);ctx.stroke();ellipse(5*scale,(4+feedback.hand)*scale,2.5,2.5,'#e7c4a5');}
        ctx.restore();}
        indicators.push({id:s.id,session:s,anchor:{x:foot.x,y:foot.y-48*scale},dotAnchor:{x:foot.x+20*scale,y:foot.y-28*scale},rect:actorRect||{x:q.x-8*scale,y:q.y-37*scale,width:16*scale,height:38*scale},color:s.lastOutcome==='failed'?'#b35353':fresh&&s.phase==='active'?'#4b896c':'#8996a3',feedback,muted});
        const hoverAction=canShowOfficeAction(state)?hint:'';
        hits.current.push({id:s.id,x:q.x,y:q.y-17*scale,label:hoverAction||state.label,rect:actorRect?{x:actorRect.x-(Math.max(44,actorRect.width)-actorRect.width)/2,y:actorRect.y,width:Math.max(44,actorRect.width),height:Math.max(44,actorRect.height)}:undefined});
      });
      paintFurniture(Infinity);dataset.put('workProps',JSON.stringify(renderedProps));
      // Paint UI after depth compositing, reserving every character silhouette.
      const blocked:Rect[]=indicators.map(i=>i.rect),overlays:{id:string;kind:string;rect:Rect}[]=[];
      const canvasBox=canvas.getBoundingClientRect();
      const reserveElement=(element:Element)=>{
        const box=element.getBoundingClientRect();
        blocked.push({x:box.left-canvasBox.left,y:box.top-canvasBox.top,width:box.width,height:box.height});
      };
      const cameraControls=canvas.parentElement?.querySelector('.office-camera');
      if(cameraControls)reserveElement(cameraControls);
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
      if(latest.current.showCaptions){
        canvas.parentElement?.querySelectorAll('.office-asset-note,.office-capacity-note').forEach(reserveElement);
        for(const i of [...orderedIndicators].reverse()){
          const name=sessionLabel(i.session),state=latest.current.states.get(i.session)!;
          const status=`${state.symbol} ${state.label}`;
          ctx.font='12px system-ui, sans-serif';
          const statusWidth=ctx.measureText(status).width;
          ctx.font='600 13px system-ui, sans-serif';
          const textWidth=Math.max(statusWidth,Math.min(160,ctx.measureText(name).width));
          const rect=sceneCaption(i.rect,Math.ceil(textWidth)+16,40,blocked,screen);
          if(!rect)continue;
          blocked.push(rect);overlays.push({id:i.id,kind:'session-caption',rect});
          const chosen=i.id===selected;
          ctx.beginPath();ctx.roundRect(rect.x,rect.y,rect.width,rect.height,6);
          ctx.fillStyle=chosen?'#edf3fa':'#fff';ctx.fill();
          ctx.strokeStyle=chosen?'#336ab1':'#b4c1ce';ctx.lineWidth=chosen?2:1;ctx.stroke();
          ctx.textAlign='left';ctx.fillStyle='#243243';
          let shortName=name;
          if(ctx.measureText(name).width>textWidth){
            const characters=Array.from(name.slice(0,160));
            while(characters.length&&ctx.measureText(characters.join('')+'…').width>textWidth)characters.pop();
            shortName=characters.join('')+'…';
          }
          ctx.fillText(shortName,rect.x+8,rect.y+16);
          ctx.font='12px system-ui, sans-serif';ctx.fillStyle='#42576c';
          ctx.fillText(status,rect.x+8,rect.y+32);
          hits.current.push({id:i.id,x:rect.x+rect.width/2,y:rect.y+rect.height/2,rect,label:`${name} · ${state.label}`});
        }
      }
      dataset.put('overlays',JSON.stringify(overlays));
      dataset.put('actors',JSON.stringify(renderedActors));
      dataset.put('layout',layout.key);
      if(focusRequest.current){const request=takeCameraRequest(focusRequest)!;const selectedGround=contactStates.get(selected||'')?.ground;const next=selectionCamera(request,latest.current,sessions,selectedGround?p(selectedGround.x,selectedGround.y):undefined,{width,height});if(next)setCamera(next);}
      // Room placement is fixed per cached layout and the items come from the active studies (replaced only by setPreviewStudies), so both identities are the cache key.
      const studies=activeStudies();dataset.putKeyed('furniture',[layout,studies],()=>JSON.stringify(rooms.flatMap(r=>contactItems(r.id).map(item=>({...item,room:r.id,x:r.x+item.x,y:r.y+item.y})))));
      dataset.putKeyed('rooms',[layout],()=>JSON.stringify(rooms.map(({id,x,y,width,height})=>({id,x,y,width,height}))));
      if(latest.current.observing&&!reduced&&!document.hidden&&inViewport&&(sessions.some(s=>s.phase==='active'&&recentActivity(s))||navigationMoving||contactMoving))schedule();
    };schedule();return()=>{focusRequest.current=null;cancelAnimationFrame(frame);canvas.width=1;canvas.height=1;hits.current=[];canvas.removeEventListener('wheel',wheel);invalidate.current=null;document.removeEventListener('visibilitychange',visibilityChanged);resize.disconnect();visibility.disconnect();};
  },[]);
  const chosenSession=visible.find(s=>s.id===selected);
  const eligible=sessions.filter(s=>roomsForView(view).some(r=>r.id===roomId(s)));
  const serverOverflow=Math.max(0,visibleSessions(eligible,selected,Date.now()).filter(s=>roomId(s)==='executing').length-roomCapacity('executing'));
  return <div className={`office-renderer ${isRoomView(view)?'reading-focus':''}`} data-asset-status={runtime.status} data-asset-resolution={runtime.resolution}>{runtime.status==='loading'&&!runtime.batch&&<p className="office-asset-note" role="status">사무실 이미지를 불러오는 중입니다.</p>}{serverOverflow>0&&<p className="office-capacity-note" role="status">서버실 작업 지점 6곳 사용 · 추가 {serverOverflow}명은 세션 목록에서 선택할 수 있습니다.</p>}<div className="office-camera" role="group" aria-label="사무실 확대와 이동"><button type="button" aria-label="사무실 축소" disabled={camera.zoom<=.5} onClick={()=>zoomBy(-.25)}>−</button><output aria-label="사무실 배율">{Math.round(camera.zoom*100)}%</output><button type="button" aria-label="사무실 확대" disabled={camera.zoom>=3} onClick={()=>zoomBy(.25)}>+</button><button type="button" onClick={resetCamera}>화면 맞춤</button><button type="button" onBlur={()=>{focusRequest.current=null;}} aria-label="선택 세션 위치로 화면 이동" title="현재 화면에 표시된 선택 세션만 이동 · 자동 추적 없음" aria-disabled={!canFocusSelection(sessions,visible,selected)} onClick={()=>{if(!canFocusSelection(sessions,visible,selected))return;focusRequest.current={selected,view,sessions,camera};invalidate.current?.();}}>선택 위치</button><span id={idPrefix+"office-camera-help"}>드래그로 이동 · Ctrl+휠로 확대</span></div><canvas ref={ref} title={hoveredHint||undefined} onPointerLeave={()=>setHoveredHint('')} tabIndex={0} aria-describedby={idPrefix+"office-camera-help"} onKeyDown={e=>{if(['+','=','-','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(e.key)){e.preventDefault();focusRequest.current=null;if(e.key==='Home')resetCamera();else if(['+','=','-'].includes(e.key))zoomBy(e.key==='-'?-.25:.25);else setCamera(c=>({...c,x:c.x+(e.key==='ArrowLeft'?40:e.key==='ArrowRight'?-40:0),y:c.y+(e.key==='ArrowUp'?40:e.key==='ArrowDown'?-40:0)}));}}}
      onPointerDown={e=>{focusRequest.current=null;if(e.button!==0)return;gesture.current={x:e.clientX,y:e.clientY,dragged:false};suppressClick.current=false;e.currentTarget.setPointerCapture(e.pointerId);}}
      onPointerMove={e=>{focusRequest.current=null;const g=gesture.current;if(!g){const r=e.currentTarget.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,hit=[...hits.current].reverse().find(h=>h.rect?contains(h.rect,{x,y}):Math.hypot(h.x-x,h.y-y)<24);setHoveredHint(hit?.label??'');return;}const dx=e.clientX-g.x,dy=e.clientY-g.y;if(Math.hypot(dx,dy)>3||g.dragged){g.dragged=true;suppressClick.current=true;setCamera(c=>({...c,x:Math.max(-2000,Math.min(2000,c.x+dx)),y:Math.max(-2000,Math.min(2000,c.y+dy))}));g.x=e.clientX;g.y=e.clientY;}}}
      onPointerUp={()=>{gesture.current=null;}} onPointerCancel={()=>{gesture.current=null;}} className="office-canvas" aria-label={canvasLabel} onClick={e=>{if(suppressClick.current){suppressClick.current=false;return;}const r=e.currentTarget.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;const hit=[...hits.current].reverse().find(h=>h.rect?contains(h.rect,{x,y}):Math.hypot(h.x-x,h.y-y)<24);if(hit)onSelect(hit.id);}}/>{chosenSession&&<OfficeSelectionNote session={chosenSession} state={states.get(chosenSession)!} action={hintRef.current.startsWith(chosenSession.id+'/')?selectedHint:''} onSelect={onSelect}/>}{showCaptions&&<SceneSessionList sessions={visible} activities={states} selected={selected} onSelect={onSelect} label="장면에 표시된 세션"/>}{runtime.status==='degraded'&&<div className="office-asset-note" role="alert"><span>일부 사무실 이미지를 불러오지 못해 기본 표시를 유지합니다.</span><button onClick={runtime.retry}>이미지 다시 불러오기</button></div>}</div>;
}

function canShowOfficeAction(state:SessionActivity){
  return state.kind==='requesting'||state.kind==='input';
}

function OfficeSelectionNote({session,state,action,onSelect}:{session:Session;state:SessionActivity;action:string;onSelect:(id:string)=>void}){
  return <p className="office-selection-note" role="status">
    선택: {sessionLabel(session)} · <SessionActivityStatus state={state}/>
    {action&&canShowOfficeAction(state)&&<> · <span className="office-action-hint">{action}</span></>}
    {' · '}<button type="button" onClick={()=>onSelect(session.id)}>생각·활동 상세 보기</button>
  </p>;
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
