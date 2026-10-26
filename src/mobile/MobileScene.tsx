import {useEffect,useMemo,useRef,useState} from 'react';
import {RefreshCw,ZoomIn,ZoomOut} from 'lucide-react';
import type {Session} from '../../shared/contracts.ts';
import type {Species} from '../office/appearance.ts';
import {OfficeAssets,type AssetBatch} from '../office/assets.ts';
import {rasterRoom} from '../office/sprites.ts';
import {mobileState,observedRoom,roomName,sessionLabel,spriteUrl,stationRoom} from './state.ts';
import type {SceneRecovery} from './use-mobile.ts';

type Props={sessions:Session[];species:(id:string)=>Species;selected:string|null;observing:boolean;now:number;reduced:boolean;onSelect:(id:string)=>void;recovery:SceneRecovery};
type SceneBatch={images:Map<string,HTMLImageElement>;building:AssetBatch};
const slots=[{x:92,y:135},{x:246,y:135},{x:175,y:235}];
const architectureKeys=['architecture/oak-floor-v1','architecture/cream-wall-left-v2','architecture/cream-wall-right-v2'];
const image=(url:string)=>new Promise<HTMLImageElement>((resolve,reject)=>{const img=new Image(),timer=setTimeout(()=>{img.src='';reject(Error('오피스 그림 요청 시간 초과'));},10000);img.onload=()=>{clearTimeout(timer);img.decode().then(()=>resolve(img),()=>reject(Error('오피스 그림을 해석하지 못했습니다.')));};img.onerror=()=>{clearTimeout(timer);reject(Error('필수 오피스 그림을 불러오지 못했습니다.'));};img.src=url;});

export function MobileScene({sessions,species,selected,observing,now,reduced,onSelect,recovery}:Props){
 const canvas=useRef<HTMLCanvasElement>(null),latest=useRef({sessions,species,observing,now}),[zoom,setZoom]=useState(1),[batch,setBatch]=useState<SceneBatch|null>(null),[loading,setLoading]=useState(true),[inView,setInView]=useState(true),[hidden,setHidden]=useState(document.hidden);
 const retry=recovery.attempt,error=recovery.failure,status=error?'error':loading?'loading':'ready';
 latest.current={sessions,species,observing,now};
 const signature=[...new Set(sessions.map(s=>`${species(s.id)}:${stationRoom(s)}`))].sort().join('|');
 const loader=useMemo(()=>new OfficeAssets({json:async url=>{const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(10000)});if(!response.ok)throw Error(`건축 메타데이터 HTTP ${response.status}`);return response.json();},image:url=>image(retry?`${url}?retry=${retry}`:url)}),[retry]);
 const urls=useMemo(()=>{const wanted=new Set<string>();for(const s of sessions){const animal=species(s.id),station=stationRoom(s);for(const pose of ['idle-front','sit','wait','read-0','read-1','type-0','type-1'])wanted.add(spriteUrl(animal,pose));if(station!=='neutral'){wanted.add(`/office-assets/mobile-v1/workstations/${station}-front.png`);wanted.add('/office-assets/mobile-v1/workstations/shared-chair.png');}}return [...wanted].sort();},[signature]);
 useEffect(()=>{
  if(error)return;
  let active=true;setLoading(true);
  Promise.all([Promise.all(urls.map(async url=>[url,await image(retry?`${url}?retry=${retry}`:url)] as const)),loader.batch(architectureKeys,'2x')]).then(([images,building])=>{if(!active)return;if(building.errors.size)throw Error('오피스 벽·바닥 그림을 불러오지 못했습니다.');setBatch({images:new Map(images),building});setLoading(false);}).catch(reason=>{if(!active)return;recovery.fail(reason instanceof Error?reason.message:'오피스 그림 로딩 실패');setLoading(false);});
  return()=>{active=false;};
 },[urls,loader,retry,error]);
 useEffect(()=>{const change=()=>setHidden(document.hidden);document.addEventListener('visibilitychange',change);const observer=new IntersectionObserver(([entry])=>setInView(entry.isIntersecting));if(canvas.current)observer.observe(canvas.current);return()=>{document.removeEventListener('visibilitychange',change);observer.disconnect();};},[]);
 const stopped=reduced||!observing||hidden||!inView||status!=='ready';
 useEffect(()=>{
  if(!batch||!canvas.current)return;let frame=0,ticker:number|undefined,disposed=false;
  const draw=(time:number)=>{if(disposed||!canvas.current)return;cancelAnimationFrame(frame);clearTimeout(ticker);frame=0;const el=canvas.current,{sessions:people,species:appearance,observing:connected,now:clock}=latest.current,w=el.clientWidth,h=el.clientHeight,dpr=Math.min(devicePixelRatio,2);
   if(el.width!==Math.round(w*dpr)||el.height!==Math.round(h*dpr)){el.width=Math.round(w*dpr);el.height=Math.round(h*dpr);}const ctx=el.getContext('2d');if(!ctx)return;
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);ctx.save();ctx.scale(w/350,w/350);ctx.translate(175,155);ctx.scale(zoom,zoom);ctx.translate(-175,-155);
   const actors:Record<string,unknown>[]=[],step=stopped?0:Math.floor(time/420)%2;
   for(const [i,s]of people.entries()){
    const p=people.length===1?{x:175,y:193}:slots[i],state=mobileState(s,connected,clock),station=stationRoom(s),animal=appearance(s.id);
    rasterRoom(ctx,batch.building,{x:p.x,y:p.y-60},20,'reading',0)?.sort((a,b)=>a.depth-b.depth).forEach(job=>job.draw());
    const chair=station==='neutral'?undefined:batch.images.get('/office-assets/mobile-v1/workstations/shared-chair.png');if(chair)ctx.drawImage(chair,p.x-42,p.y-90,84,84);
    const pose=state.kind==='processing'?'wait':station==='neutral'?'idle-front':state.animate?(station==='reading'?'read-':'type-')+(stopped?0:step):'sit';
    const sprite=batch.images.get(spriteUrl(animal,pose))||batch.images.get(spriteUrl(animal,'idle-front'));if(sprite)ctx.drawImage(sprite,p.x-48,p.y-124,96,96);
    const desk=station==='neutral'?undefined:batch.images.get(`/office-assets/mobile-v1/workstations/${station}-front.png`);if(desk)ctx.drawImage(desk,p.x-64,p.y-67,128,128);
    actors.push({id:s.id,room:observedRoom(s),species:animal,pose,animate:station!=='neutral'&&state.animate&&!stopped});
   }
   ctx.restore();el.dataset.actors=JSON.stringify(actors);el.dataset.frame=String(step);el.dataset.animated=String(!stopped&&actors.some(a=>a.animate));el.dataset.drawCount=String(Number(el.dataset.drawCount||0)+1);
   if(!stopped&&actors.some(a=>a.animate))ticker=window.setTimeout(()=>{frame=requestAnimationFrame(draw);},Math.max(40,420-time%420));
  };
  draw(performance.now());const resize=new ResizeObserver(()=>draw(performance.now()));resize.observe(canvas.current);
  return()=>{disposed=true;cancelAnimationFrame(frame);clearTimeout(ticker);resize.disconnect();};
 },[batch,signature,selected,stopped,zoom,sessions.map(s=>`${s.id}:${observedRoom(s)}:${mobileState(s,observing,now).kind}`).join('|')]);
 return <section className="mo-scene" aria-label="관측된 직원의 오피스"><div className="mo-scene-caption"><span>{observing?'최근 관측 오피스':'마지막 관측 · 동작 정지'}</span><span>화면 {sessions.length}명</span></div><canvas ref={canvas} data-ready={status==='ready'} aria-label="관측된 직원과 작업 공간" onClick={event=>{const box=event.currentTarget.getBoundingClientRect(),x=(((event.clientX-box.left)/box.width*350)-175)/zoom+175,y=(((event.clientY-box.top)/box.width*350)-155)/zoom+155;const match=sessions.find((_,i)=>{const p=sessions.length===1?{x:175,y:193}:slots[i];return x>=p.x-48&&x<=p.x+48&&y>=p.y-124&&y<=p.y-28;});if(match)onSelect(match.id);}}/>
  <div className="mo-scene-labels">{sessions.map((s,i)=>{const p=sessions.length===1?{x:175,y:193}:slots[i];return <button type="button" key={s.id} style={{left:`clamp(22%, ${(175+(p.x-175)*zoom)/350*100}%, 78%)`,top:`min(${(155+(p.y+24-155)*zoom)/300*100}%, calc(100% - 48px))`}} onClick={()=>onSelect(s.id)} aria-label={`${sessionLabel(s)} · ${roomName(observedRoom(s))} 상세 보기`}><span className={`mo-dot mo-${mobileState(s,observing,now).kind}`}/><span>{sessionLabel(s)}<small>{roomName(observedRoom(s))}</small></span></button>;})}</div>
  {status==='loading'&&<p className="mo-scene-message" role="status">{batch?'새 직원 그림을 불러오는 중':'오피스 그림을 불러오는 중'}</p>}
  {status==='error'&&<div className="mo-scene-error" role="alert"><p>{error}</p><button type="button" onClick={recovery.retry}><RefreshCw size={15}/>오피스 그림 다시 불러오기</button></div>}
  <div className="mo-zoom"><button type="button" aria-label="오피스 축소" disabled={zoom<=.85} onClick={()=>setZoom(z=>Math.max(.85,z-.15))}><ZoomOut size={17}/></button><button type="button" aria-label="오피스 확대" disabled={zoom>=1.3} onClick={()=>setZoom(z=>Math.min(1.3,z+.15))}><ZoomIn size={17}/></button></div>
 </section>;
}
