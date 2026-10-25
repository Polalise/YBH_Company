import { useEffect,useRef } from 'react';
import type { Activity,Session } from '../shared/contracts.ts';
import { activityLabels } from '../shared/contracts.ts';
import { actorBob,visibleSessions,recentActivity,processingMotion } from './office-state.ts';
import { roomId,roomsForView,roomDefinitions,type OfficeView } from './rooms.ts';
type Actor={x:number;y:number;waypoints:{x:number;y:number}[];target:string};
export function Office({sessions,selected,onSelect,reduced,view='all',observing=true}:{sessions:Session[];selected:string|null;onSelect:(id:string)=>void;reduced:boolean;view?:OfficeView;observing?:boolean}){
  const ref=useRef<HTMLCanvasElement>(null),latest=useRef({sessions,selected,onSelect,reduced,view,observing}),actors=useRef(new Map<string,Actor>()),hits=useRef<{id:string;x:number;y:number}[]>([]);
  latest.current={sessions,selected,onSelect,reduced,view,observing};
  useEffect(()=>{actors.current.clear();},[view]);
  useEffect(()=>{const canvas=ref.current!;const ctx=canvas.getContext('2d')!;let frame=0,last=0,width=800,height=540;
    let inViewport=true;const visibility=new IntersectionObserver(entries=>{inViewport=entries[0].isIntersecting;});visibility.observe(canvas);
    const resize=new ResizeObserver(entries=>{width=entries[0].contentRect.width;height=entries[0].contentRect.height;const dpr=Math.min(devicePixelRatio||1,2);canvas.width=width*dpr;canvas.height=height*dpr;});resize.observe(canvas);
    const draw=(time:number)=>{const dt=Math.min((time-last)/1000,.04)||.016;last=time;const {selected,reduced}=latest.current;const rooms=roomsForView(latest.current.view);const sessions=visibleSessions(latest.current.sessions,selected).filter(s=>latest.current.view==='all'||rooms.some(r=>r.id===roomId(s)));const dpr=Math.min(devicePixelRatio||1,2);ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);const worldW=12,worldH=Math.ceil(rooms.length/3)*4.6;const scale=Math.min((width-40)/((worldW+worldH)*31),(height-100)/((worldW+worldH)*15.5+70));const origin={x:width/2-(worldW-worldH)*15.5*scale,y:75*scale+(height-((worldW+worldH)*15.5+70)*scale)/2};
      const p=(x:number,y:number,z=0)=>({x:origin.x+(x-y)*31*scale,y:origin.y+((x+y)*15.5-z)*scale});
      const poly=(points:{x:number;y:number}[],fill:string,stroke?:string)=>{ctx.beginPath();points.forEach((v,i)=>i?ctx.lineTo(v.x,v.y):ctx.moveTo(v.x,v.y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.7*scale;ctx.stroke();}};
      const tile=(x:number,y:number,w:number,h:number,color:string,z=0)=>poly([p(x,y,z),p(x+w,y,z),p(x+w,y+h,z),p(x,y+h,z)],color);
      const box=(x:number,y:number,w:number,h:number,z:number,color:string,top:string)=>{poly([p(x,y+h),p(x+w,y+h),p(x+w,y+h,z),p(x,y+h,z)],color);poly([p(x+w,y),p(x+w,y+h),p(x+w,y+h,z),p(x+w,y,z)],color);tile(x,y,w,h,top,z);};
      const ellipse=(x:number,y:number,rx:number,ry:number,color:string)=>{ctx.beginPath();ctx.ellipse(x,y,rx*scale,ry*scale,0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();};
      const plant=(x:number,y:number)=>{box(x-.17,y-.17,.34,.34,10,'#9d8168','#b9a18b');const q=p(x,y,25);ellipse(q.x,q.y,9,10,'#6f947c');ellipse(q.x-7*scale,q.y+3*scale,5,8,'#89ac91');ellipse(q.x+6*scale,q.y-3*scale,5,8,'#799e82');};
      const monitor=(x:number,y:number)=>{box(x,y,.65,.12,29,'#3d4e5d','#526779');const q=p(x+.1,y,24);ctx.fillStyle='#a9c8d8';ctx.fillRect(q.x,q.y-13*scale,14*scale,10*scale);ctx.fillStyle='#edf5f8';ctx.fillRect(q.x+3*scale,q.y-10*scale,7*scale,1.5*scale);};
      ctx.save();ctx.shadowColor='#899aaa45';ctx.shadowBlur=25*scale;ctx.shadowOffsetY=18*scale;tile(-.1,-.1,worldW+.2,worldH+.2,'#c1cbd5',-9);ctx.restore();
      box(-.1,-.1,worldW+.2,worldH+.2,0,'#bcc7d1','#eef0ed');
      rooms.forEach(r=>{
        const x=r.x,y=r.y;tile(x+.15,y+.15,3.7,3.85,r.color);
        poly([p(x+.15,y+.15),p(x+3.85,y+.15),p(x+3.85,y+.15,25),p(x+.15,y+.15,25)],'#f6f7f7');
        if(r.id==='reading'){
          for(let k=0;k<3;k++){box(x+.35+k*.98,y+.35,.8,.35,36,'#a68b6e','#d2b58e');const q=p(x+.4+k*.98,y+.78,20);ctx.fillStyle=['#7b98aa','#a0ae8a','#c98f71'][k];ctx.fillRect(q.x,q.y-8*scale,15*scale,9*scale);}
        }else if(r.id==='meeting'){
          box(x+.9,y+1.1,1.9,1.1,18,'#a8a6be','#f8f8fc');
          for(const dx of [.6,3])box(x+dx,y+1.4,.45,.5,10,'#8e93b4','#b3b5cc');
        }else if(r.id==='executing'){
          for(let k=0;k<3;k++){box(x+.6+k*.9,y+.55,.65,.65,35,'#3c4c5c','#637382');const q=p(x+.7+k*.9,y+1.23,29);ctx.fillStyle='#a2cbb5';ctx.fillRect(q.x,q.y,10*scale,2*scale);}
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
      rooms.forEach((r,index)=>{const label=p(r.x+1.9,r.y+3.65),text=width<500?String(roomDefinitions.findIndex(d=>d.id===r.id)+1):`${roomDefinitions.findIndex(d=>d.id===r.id)+1} ${r.name}`;ctx.font=`500 ${Math.max(11,11*scale)}px system-ui, sans-serif`;ctx.textAlign='center';const tw=ctx.measureText(text).width,pad=width<500?6:10*scale;ctx.fillStyle='#fffffff0';ctx.beginPath();ctx.roundRect(label.x-tw/2-pad,label.y-9,tw+pad*2,21,5);ctx.fill();ctx.fillStyle='#435566';ctx.fillText(text,label.x,label.y+6);});
      const present=new Set(sessions.map(s=>s.id));for(const id of actors.current.keys())if(!present.has(id))actors.current.delete(id);
      sessions.forEach(s=>{const room=rooms.find(r=>r.id===roomId(s));const local=sessions.filter(other=>roomId(other)===roomId(s)).findIndex(other=>other.id===s.id);const target=room?{x:room.x+1+(local%3)*.75,y:room.y+2.7+Math.floor(local/3)*.38}:{x:5.1+(local%4)*.7,y:4.35};const targetKey=`${room?.id||'neutral'}:${local}:${latest.current.view}`;let a=actors.current.get(s.id);if(!a){a={...target,waypoints:[],target:targetKey};actors.current.set(s.id,a);}if(a.target!==targetKey){a.target=targetKey;a.waypoints=[{x:a.x,y:4.35},{x:target.x,y:4.35},target];}if(reduced){a.x=target.x;a.y=target.y;a.waypoints=[];}else if(a.waypoints.length){const to=a.waypoints[0],dx=to.x-a.x,dy=to.y-a.y,d=Math.hypot(dx,dy),step=dt*2.5;if(d<step){a.x=to.x;a.y=to.y;a.waypoints.shift();}else{a.x+=dx/d*step;a.y+=dy/d*step;}}});
      hits.current=[];
      [...sessions].sort((a,b)=>{const aa=actors.current.get(a.id)!,bb=actors.current.get(b.id)!;return aa.x+aa.y-bb.x-bb.y;}).forEach(s=>{
        const a=actors.current.get(s.id)!,q=p(a.x,a.y),idx=sessions.findIndex(x=>x.id===s.id),chosen=s.id===selected,fresh=recentActivity(s);
        const moving=a.waypoints.length>0,muted=reduced||document.hidden||!inViewport;
        const feedback=processingMotion(s,time,muted,Date.now(),latest.current.observing),thinking=feedback.state==='processing';
        const bob=actorBob(s,moving,time,muted)*scale,shirt=['#688ab9','#719b85','#a08aac','#b9966c'][idx%4];
        ellipse(q.x,q.y+2*scale,10,4,'#5c6c7b30');
        if(chosen){ctx.beginPath();ctx.ellipse(q.x,q.y+1*scale,14*scale,6*scale,0,0,Math.PI*2);ctx.strokeStyle='#336ab1';ctx.lineWidth=2*scale;ctx.stroke();}
        ctx.fillStyle=shirt;ctx.beginPath();ctx.roundRect(q.x-7*scale,q.y-22*scale+bob,14*scale,18*scale,4*scale);ctx.fill();
        ctx.fillStyle='#445367';ctx.fillRect(q.x-5*scale,q.y-6*scale,4*scale,7*scale);ctx.fillRect(q.x+1*scale,q.y-6*scale,4*scale,7*scale);
        ctx.save();ctx.translate(q.x,q.y-29*scale+bob);ctx.rotate(!moving?feedback.tilt:0);
        ellipse(0,0,8,8,'#e7c4a5');ctx.fillStyle='#594b43';ctx.beginPath();ctx.arc(0,-2*scale,8*scale,Math.PI,Math.PI*2);ctx.fill();
        if(thinking&&!moving){ctx.strokeStyle=shirt;ctx.lineWidth=3*scale;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(6*scale,14*scale);ctx.lineTo(9*scale,9*scale);ctx.lineTo(5*scale,(4+feedback.hand)*scale);ctx.stroke();ellipse(5*scale,(4+feedback.hand)*scale,2.5,2.5,'#e7c4a5');}
        ctx.restore();
        ellipse(q.x+10*scale,q.y-27*scale,3.2,3.2,s.lastOutcome==='failed'?'#b35353':fresh&&s.phase==='active'?'#4b896c':'#8996a3');
        if(feedback.state){
          // A compact thought bubble carries no invented reasoning text. Labels live in the roster and inspector too.
          const size=Math.max(scale,.65),x=q.x+12*size,y=q.y-51*size;
          ellipse(x-10*size,y+14*size,1.7,1.7,'#ffffff');ellipse(x-6*size,y+10*size,2.4,2.4,'#ffffff');
          ctx.fillStyle=thinking?'#ffffff':'#edf1f5';ctx.beginPath();ctx.roundRect(x-16*size,y-4*size,32*size,19*size,9*size);ctx.fill();
          feedback.dots.forEach((pulse,i)=>{ctx.globalAlpha=thinking ? .45+pulse*.55 : .65;ctx.beginPath();ctx.arc(x+(i-1)*8*size,y+(6-(thinking&&!muted?pulse*2:0))*size,2*size,0,Math.PI*2);ctx.fillStyle=thinking?'#336ab1':'#657486';ctx.fill();});ctx.globalAlpha=1;
        }
        hits.current.push({id:s.id,x:q.x,y:q.y-17*scale});
        if(chosen){ctx.font=`600 ${Math.max(11,11*scale)}px system-ui`;ctx.textAlign='center';ctx.fillStyle='#243c58';
          const label=feedback.state==='processing'?'요청 처리 중':feedback.state==='unconfirmed'?'활동 확인 대기':s.stage?.source==='manual'?'수동 지정':activityLabels[s.activity];
          ctx.fillText(`세션 ${s.id.slice(-4)} · ${label}`,q.x,q.y-(feedback.state?76*Math.max(scale,.65):48*scale));}
      });
      frame=requestAnimationFrame(draw);
    };frame=requestAnimationFrame(draw);return()=>{cancelAnimationFrame(frame);resize.disconnect();visibility.disconnect();};
  },[]);
  return <canvas ref={ref} className="office-canvas" aria-label="실제 관측된 세션의 사무실. 공간별 역할은 아래 안내에서 확인하고, 세션 목록에서도 선택할 수 있습니다." onClick={e=>{const r=e.currentTarget.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;const hit=hits.current.find(h=>Math.hypot(h.x-x,h.y-y)<24);if(hit)onSelect(hit.id);}}/>;
}

export function RoomGuide({view='all',meetingCount=0}:{view?:OfficeView;meetingCount?:number}){
  const rooms=roomsForView(view);
  return <section className="room-guide" aria-labelledby="room-guide-heading">
    <h3 id="room-guide-heading">공간별 역할</h3>
    <ol className="room-guide-list" role="list">
      {rooms.map((room,index)=><li key={room.id}>
        <span className="room-guide-number" aria-hidden="true">{roomDefinitions.findIndex(d=>d.id===room.id)+1}</span>
        <div><h4>{room.name}</h4><p>{room.description}</p>{room.id==='meeting'&&<p>수동 검토 연결 {meetingCount}개 · 실시간 참석 미확인</p>}</div>
      </li>)}
    </ol>
  </section>;
}
