import {useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {allSpecies,appearanceNames,type Species} from './office/appearance.ts';
import {useFullAssets} from './office/use-full-assets.ts';
import {architectureKeys,furnitureKeys,fullKey} from './office/full-assets.ts';
import {rasterRoom,drawSprite,seatedOffset} from './office/sprites.ts';
import {project} from './office/geometry.ts';
import {interactionSeatFor} from './office/world.ts';
import {roomDefinitions} from './rooms.ts';
import './design-proof.css';
function Preview({room,species,pose='read',animated=false,compact=false}:{room:string;species:Species;pose?:string;animated?:boolean;compact?:boolean}){
 const ref=useRef<HTMLCanvasElement>(null),names=['idle-front','idle-back','read-0','read-1','type-0','type-1',...(species==='fox'?[]:['sit','wait']),...['front','back'].flatMap(side=>[0,1,2,3].map(n=>`walk-${side}-${n}`))];
 const keys=[...architectureKeys,...(['reading','editing'].includes(room)?furnitureKeys(room):[`rooms/${room}/assembly-v3`]),...names.map(n=>fullKey(species,n))],assets=useFullAssets(keys);
 useEffect(()=>{const canvas=ref.current!,ctx=canvas.getContext('2d')!;let request=0,inside=true;
  const draw=(time:number)=>{request=0;if(document.hidden||!inside)return;const width=compact?320:700,height=compact?260:500,unit=compact?40:64,dpr=Math.min(devicePixelRatio||1,2);
   if(canvas.width!==width*dpr||canvas.height!==height*dpr){canvas.width=width*dpr;canvas.height=height*dpr;}
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);const origin={x:width/2,y:compact?58:100},batch=assets.batch;
   if(batch){const jobs=rasterRoom(ctx,batch,origin,unit,room,0)||[];jobs.sort((a,b)=>a.depth-b.depth);
    const seated=!pose.startsWith('walk')&&pose!=='idle',position=seated?interactionSeatFor(room):{x:.5,y:3.75},p=project(position,unit),at={x:origin.x+p.x,y:origin.y+p.y};
    const name=pose.startsWith('walk')?pose+'-'+(animated?Math.floor(time/115)%4:0):pose==='idle'?'idle-front':pose==='sit'?(species==='fox'?'type-0':'sit'):pose+'-'+(animated?Math.floor(time/400)%2:0);
    const sprite=batch.sprites.get(fullKey(species,name));let i=0;while(i<jobs.length&&jobs[i].depth<=position.x+position.y)jobs[i++].draw();
    if(sprite){const offset=seated?seatedOffset(room):{x:0,y:0};drawSprite(ctx,sprite,{x:at.x+offset.x*unit,y:at.y+offset.y*unit},unit,pose==='walk-back'?false:sprite.asset.nativeFacing==='sw');canvas.dataset.frame=name;}
    while(i<jobs.length)jobs[i++].draw();
   }
   if(animated)request=requestAnimationFrame(draw);
  };
  const start=()=>{if(!request)request=requestAnimationFrame(draw);},observer=new IntersectionObserver(([entry])=>{inside=entry.isIntersecting;if(inside)start();});observer.observe(canvas);
  const visibility=()=>{if(!document.hidden)start();};document.addEventListener('visibilitychange',visibility);start();
  return()=>{cancelAnimationFrame(request);observer.disconnect();document.removeEventListener('visibilitychange',visibility);};
 },[assets.batch,room,species,pose,animated,compact]);
 return <div className="proof-preview" data-status={assets.status}><canvas ref={ref} style={{aspectRatio:compact?'320/260':'700/500'}} aria-label={`${room} ${appearanceNames[species]} ${pose} 합성 예시`}/>{assets.status==='loading'&&<p>이미지 불러오는 중</p>}{assets.status==='degraded'&&<button onClick={assets.retry}>이미지 다시 불러오기</button>}</div>;
}
function Proof(){
 const [room,setRoom]=useState('reading'),[species,setSpecies]=useState<Species>('cat'),[pose,setPose]=useState('read'),[animated,setAnimated]=useState(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches);
 const mode=new URLSearchParams(location.search).get('grid');
 return <main><h1>디자인 동작 검증</h1><p>합성 예시 · 실제 세션이나 실행 기록이 아닙니다. 관측 서버·DB에 연결하지 않습니다.</p>
 {!mode&&<><div className="proof-controls"><label>공간<select value={room} onChange={e=>setRoom(e.target.value)}>{roomDefinitions.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label><label>직원<select value={species} onChange={e=>setSpecies(e.target.value as Species)}>{allSpecies.map(s=><option key={s} value={s}>{appearanceNames[s]}</option>)}</select></label><label>자세<select value={pose} onChange={e=>setPose(e.target.value)}>{[['idle','서기'],['read','착석 · 읽기'],['type','착석 · 타이핑'],['sit','착석 · 대기'],['walk-front','앞 방향 보행'],['walk-back','뒤 방향 보행']].map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><label><input type="checkbox" checked={animated} onChange={e=>setAnimated(e.target.checked)}/> 프레임 재생</label></div><Preview room={room} species={species} pose={pose} animated={animated}/></>}
 {mode==='rooms'&&<div className="proof-grid">{roomDefinitions.map(r=><section key={r.id}><h2>{r.name}</h2><Preview room={r.id} species="cat" pose={['lounge','quota','input'].includes(r.id)?'sit':'read'} compact/></section>)}</div>}
 {mode==='species'&&<div className="proof-grid species">{allSpecies.map(s=><section key={s}><h2>{appearanceNames[s]}</h2><Preview room="reading" species={s} pose="type" compact/></section>)}</div>}
 <nav><a href="/design-proof.html">한 장면 검증</a><a href="/design-proof.html?grid=rooms">12개 공간</a><a href="/design-proof.html?grid=species">16종 직원</a><a href="/">실제 관측 화면</a></nav></main>;
}
createRoot(document.getElementById('root')!).render(<Proof/>);
