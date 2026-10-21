import { useEffect,useRef } from 'react';
import type { Activity,Session } from '../shared/contracts.ts';
import { activityLabels } from '../shared/contracts.ts';
import { actorBob,visibleSessions,recentActivity } from './office-state.ts';
const rooms=[
  {id:'reading',name:'자료실',description:'파일과 문서를 읽고 필요한 내용을 찾는 곳이에요.',x:0,y:0,color:'#e7d6bd'},
  {id:'planning',name:'회의실',description:'작업 순서를 정리하고 해결 방법을 계획하는 곳이에요.',x:4,y:0,color:'#e1e5f0'},
  {id:'executing',name:'서버실',description:'명령을 실행하고 테스트·빌드 결과를 확인하는 곳이에요.',x:8,y:0,color:'#dbe1e7'},
  {id:'editing',name:'개발실',description:'코드와 파일을 만들거나 수정하는 곳이에요.',x:0,y:4.6,color:'#e2e8ef'},
  {id:'searching',name:'정보검색실',description:'웹 등 외부 자료에서 필요한 정보를 찾아보는 곳이에요.',x:4,y:4.6,color:'#d9eee6'},
  {id:'input',name:'사용자 자리',description:'작업에 필요한 답변이나 선택을 사용자에게 요청하는 곳이에요.',x:8,y:4.6,color:'#e3ecf6'},
];
type Actor={x:number;y:number;waypoints:{x:number;y:number}[];target:string};
export function Office({sessions,selected,onSelect,reduced}:{sessions:Session[];selected:string|null;onSelect:(id:string)=>void;reduced:boolean}){
  const ref=useRef<HTMLCanvasElement>(null),latest=useRef({sessions,selected,onSelect,reduced}),actors=useRef(new Map<string,Actor>()),hits=useRef<{id:string;x:number;y:number}[]>([]);
  latest.current={sessions,selected,onSelect,reduced};
  useEffect(()=>{const canvas=ref.current!;const ctx=canvas.getContext('2d')!;let frame=0,last=0,width=800,height=540;
    const resize=new ResizeObserver(entries=>{width=entries[0].contentRect.width;height=entries[0].contentRect.height;const dpr=Math.min(devicePixelRatio||1,2);canvas.width=width*dpr;canvas.height=height*dpr;});resize.observe(canvas);
    const draw=(time:number)=>{const dt=Math.min((time-last)/1000,.04)||.016;last=time;const {selected,reduced}=latest.current;const sessions=visibleSessions(latest.current.sessions,selected);const dpr=Math.min(devicePixelRatio||1,2);ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);const scale=Math.min(width/820,height/535);const origin={x:width/2-45*scale,y:75*scale+(height-535*scale)/2};
      const p=(x:number,y:number,z=0)=>({x:origin.x+(x-y)*31*scale,y:origin.y+((x+y)*15.5-z)*scale});
      const poly=(points:{x:number;y:number}[],fill:string,stroke?:string)=>{ctx.beginPath();points.forEach((v,i)=>i?ctx.lineTo(v.x,v.y):ctx.moveTo(v.x,v.y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.7*scale;ctx.stroke();}};
      const tile=(x:number,y:number,w:number,h:number,color:string,z=0)=>poly([p(x,y,z),p(x+w,y,z),p(x+w,y+h,z),p(x,y+h,z)],color);
      const box=(x:number,y:number,w:number,h:number,z:number,color:string,top:string)=>{poly([p(x,y+h),p(x+w,y+h),p(x+w,y+h,z),p(x,y+h,z)],color);poly([p(x+w,y),p(x+w,y+h),p(x+w,y+h,z),p(x+w,y,z)],color);tile(x,y,w,h,top,z);};
      const ellipse=(x:number,y:number,rx:number,ry:number,color:string)=>{ctx.beginPath();ctx.ellipse(x,y,rx*scale,ry*scale,0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();};
      const plant=(x:number,y:number)=>{box(x-.17,y-.17,.34,.34,10,'#9d8168','#b9a18b');const q=p(x,y,25);ellipse(q.x,q.y,9,10,'#6f947c');ellipse(q.x-7*scale,q.y+3*scale,5,8,'#89ac91');ellipse(q.x+6*scale,q.y-3*scale,5,8,'#799e82');};
      const monitor=(x:number,y:number)=>{box(x,y,.65,.12,29,'#3d4e5d','#526779');const q=p(x+.1,y,24);ctx.fillStyle='#a9c8d8';ctx.fillRect(q.x,q.y-13*scale,14*scale,10*scale);ctx.fillStyle='#edf5f8';ctx.fillRect(q.x+3*scale,q.y-10*scale,7*scale,1.5*scale);};
      // A fixed isometric scene is drawn from logical floor coordinates; no generated background.
      ctx.save();ctx.shadowColor='#899aaa45';ctx.shadowBlur=25*scale;ctx.shadowOffsetY=18*scale;tile(-.1,-.1,12.2,9.1,'#c1cbd5',-9);ctx.restore();box(-.1,-.1,12.2,9.1,0,'#bcc7d1','#eef0ed');
      rooms.forEach(r=>{tile(r.x+.15,r.y+.15,3.7,3.85,r.color);for(let k=1;k<4;k++){const a=p(r.x+.15,r.y+k),b=p(r.x+3.85,r.y+k);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle='#ffffff45';ctx.lineWidth=scale;ctx.stroke();}});
      poly([p(0,0),p(12,0),p(12,0,41),p(0,0,41)],'#f6f7f7');poly([p(0,0),p(0,9),p(0,9,41),p(0,0,41)],'#d6dfe4');
      for(let k=0;k<3;k++){box(.35+k*.98,.35,.8,.35,45,'#a68b6e','#d2b58e');for(let shelf=0;shelf<3;shelf++){const q=p(.4+k*.98,.78,10+shelf*12);ctx.fillStyle=['#7b98aa','#a0ae8a','#c98f71'][shelf];ctx.fillRect(q.x,q.y-7*scale,15*scale,6*scale);}}
      box(4.7,.45,2,.18,40,'#aab6c2','#eef4f6');const board=p(5.2,.65,31);ctx.strokeStyle='#8a9cab';ctx.lineWidth=1.5*scale;for(let k=0;k<3;k++){ctx.beginPath();ctx.moveTo(board.x,board.y+k*5*scale);ctx.lineTo(board.x+(20-k*4)*scale,board.y+k*5*scale);ctx.stroke();}
      box(5.15,1.6,1.8,.9,18,'#a7b4c5','#f8f8f5');for(let k=0;k<2;k++)box(5.25+k*.95,2.8,.5,.48,9,'#7893b8','#90a9cc');
      for(let k=0;k<3;k++){box(8.6+k*.9,.55,.65,.65,42,'#3c4c5c','#637382');const q=p(8.7+k*.9,1.23,31);for(let j=0;j<4;j++){ctx.fillStyle=j%2?'#87afbe':'#a2cbb5';ctx.fillRect(q.x,q.y+j*6*scale,10*scale,2*scale);}}
      for(const x of [.6,2.2]){box(x,5.2,1.3,.8,18,'#b19d82','#d4b895');monitor(x+.3,5.45);box(x+.4,6.5,.55,.5,8,'#6c85a5','#8aa0bb');}
      box(4.65,5.2,2.35,.8,18,'#95b4a7','#eef7f2');monitor(5.1,5.4);monitor(6.2,5.4);box(5.2,6.6,.6,.5,8,'#719b89','#8eb4a1');
      tile(8.65,5.15,2.2,2.2,'#c0d7ee');box(9,5.5,1.5,.7,18,'#a3b7cb','#f8fafc');monitor(9.5,5.75);box(9.4,6.7,.6,.5,8,'#759ac3','#90b2d6');
      plant(3.35,.5);plant(7.6,.55);plant(11.4,3.1);plant(.5,8);plant(7.7,8);
      // The elevator is an entrance, not an invented source of agents.
      box(11.15,7.7,.7,.7,28,'#7f91a3','#abbac7');
      const q=p(11.4,8.4,20);ctx.fillStyle='#d5e0e8';ctx.fillRect(q.x-3*scale,q.y,12*scale,20*scale);
      rooms.forEach((r,index)=>{const label=p(r.x+1.9,r.y+3.65),text=width<500?String(index+1):`${index+1} ${r.name}`;ctx.font=`500 ${Math.max(11,11*scale)}px system-ui, sans-serif`;ctx.textAlign='center';const tw=ctx.measureText(text).width,pad=width<500?6:10*scale;ctx.fillStyle='#fffffff0';ctx.beginPath();ctx.roundRect(label.x-tw/2-pad,label.y-9,tw+pad*2,21,5);ctx.fill();ctx.fillStyle='#435566';ctx.fillText(text,label.x,label.y+6);});
      const present=new Set(sessions.map(s=>s.id));for(const id of actors.current.keys())if(!present.has(id))actors.current.delete(id);
      sessions.forEach(s=>{const room=rooms.find(r=>r.id===s.activity);const local=sessions.filter(other=>other.activity===s.activity).findIndex(other=>other.id===s.id);const target=room?{x:room.x+1+(local%3)*.75,y:room.y+2.7+Math.floor(local/3)*.38}:{x:5.1+(local%4)*.7,y:4.35};const targetKey=`${room?.id||'neutral'}:${local}`;let a=actors.current.get(s.id);if(!a){a={...target,waypoints:[],target:targetKey};actors.current.set(s.id,a);}if(a.target!==targetKey){a.target=targetKey;a.waypoints=[{x:a.x,y:4.35},{x:target.x,y:4.35},target];}if(reduced){a.x=target.x;a.y=target.y;a.waypoints=[];}else if(a.waypoints.length){const to=a.waypoints[0],dx=to.x-a.x,dy=to.y-a.y,d=Math.hypot(dx,dy),step=dt*2.5;if(d<step){a.x=to.x;a.y=to.y;a.waypoints.shift();}else{a.x+=dx/d*step;a.y+=dy/d*step;}}});
      hits.current=[];[...sessions].sort((a,b)=>{const aa=actors.current.get(a.id)!,bb=actors.current.get(b.id)!;return aa.x+aa.y-bb.x-bb.y;}).forEach(s=>{const a=actors.current.get(s.id)!,q=p(a.x,a.y),idx=sessions.findIndex(x=>x.id===s.id),chosen=s.id===selected;const fresh=recentActivity(s);ellipse(q.x,q.y+2*scale,10,4,'#5c6c7b30');if(chosen){ctx.beginPath();ctx.ellipse(q.x,q.y+1*scale,14*scale,6*scale,0,0,Math.PI*2);ctx.strokeStyle='#336ab1';ctx.lineWidth=2*scale;ctx.stroke();}const moving=a.waypoints.length>0;const bob=actorBob(s,moving,time,reduced||document.hidden)*scale;const shirt=['#688ab9','#719b85','#a08aac','#b9966c'][idx%4];ctx.fillStyle=shirt;ctx.beginPath();ctx.roundRect(q.x-7*scale,q.y-22*scale+bob,14*scale,18*scale,4*scale);ctx.fill();ctx.fillStyle='#445367';ctx.fillRect(q.x-5*scale,q.y-6*scale,4*scale,7*scale);ctx.fillRect(q.x+1*scale,q.y-6*scale,4*scale,7*scale);ellipse(q.x,q.y-29*scale+bob,8,8,'#e7c4a5');ctx.fillStyle='#594b43';ctx.beginPath();ctx.arc(q.x,q.y-31*scale+bob,8*scale,Math.PI,Math.PI*2);ctx.fill();ellipse(q.x+10*scale,q.y-27*scale,3.2,3.2,s.lastOutcome==='failed'?'#b35353':fresh&&s.phase==='active'?'#4b896c':'#8996a3');hits.current.push({id:s.id,x:q.x,y:q.y-17*scale});if(chosen){ctx.font=`600 ${Math.max(11,11*scale)}px system-ui`;ctx.textAlign='center';ctx.fillStyle='#243c58';ctx.fillText(`세션 ${s.id.slice(-4)} · ${activityLabels[s.activity]}`,q.x,q.y-48*scale);}});
      frame=requestAnimationFrame(draw);
    };frame=requestAnimationFrame(draw);return()=>{cancelAnimationFrame(frame);resize.disconnect();};
  },[]);
  return <canvas ref={ref} className="office-canvas" aria-label="실제 관측된 세션의 사무실. 공간별 역할은 아래 안내에서 확인하고, 세션 목록에서도 선택할 수 있습니다." onClick={e=>{const r=e.currentTarget.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;const hit=hits.current.find(h=>Math.hypot(h.x-x,h.y-y)<24);if(hit)onSelect(hit.id);}}/>;
}

export function RoomGuide(){
  return <section className="room-guide" aria-labelledby="room-guide-heading">
    <h3 id="room-guide-heading">공간별 역할</h3>
    <ol className="room-guide-list" role="list">
      {rooms.map((room,index)=><li key={room.id}>
        <span className="room-guide-number" aria-hidden="true">{index+1}</span>
        <div><h4>{room.name}</h4><p>{room.description}</p></div>
      </li>)}
    </ol>
  </section>;
}
