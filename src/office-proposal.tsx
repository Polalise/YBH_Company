import {useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ArrowLeft,Maximize2,Minus,Plus,Play,Pause,RotateCcw,Download} from 'lucide-react';
import {loadProposalAssets} from './proposal/assets.ts';
import {rooms,tripTo,type Trip} from './proposal/layout.ts';
import {paintProposal} from './proposal/scene.ts';
import type {AssetBatch} from './office/assets.ts';
import {unproject} from './office/geometry.ts';
import './office-proposal.css';
const roomRoles:Record<string,string>={reading:'문서·근거 확인',editing:'코드·파일 작성',input:'요청·선택 확인',planning:'작업 계획 정리',searching:'외부 자료 검색',executing:'명령·빌드 확인',review:'정적 검사·리뷰',testing:'테스트·재현',meeting:'산출물 공동 검토',production:'문서·디자인 제작',lounge:'휴식·대화',quota:'한도 대기 공간'};

function Proposal(){
 const [batch,setBatch]=useState<AssetBatch|null>(null),[error,setError]=useState(''),[attempt,setAttempt]=useState(0);
 const [focus,setFocus]=useState('all'),[target,setTarget]=useState('reading'),[people,setPeople]=useState(true),[paths,setPaths]=useState(false),[zoom,setZoom]=useState(1),[pan,setPan]=useState({x:0,y:0});
 const [trip,setTrip]=useState<Trip|null>(null),[distance,setDistance]=useState(0),[running,setRunning]=useState(false),[clock,setClock]=useState(0);
 const [size,setSize]=useState({width:1000,height:700}),[reduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
 const canvasRef=useRef<HTMLCanvasElement>(null),stageRef=useRef<HTMLDivElement>(null),drag=useRef<{x:number;y:number;pan:{x:number;y:number};moved:boolean}|null>(null),report=useRef<ReturnType<typeof paintProposal>|null>(null);
 const selected=rooms.find(r=>r.id===target)!;
 useEffect(()=>{let current=true;setError('');setBatch(null);loadProposalAssets().then(b=>{if(current)setBatch(b);}).catch(e=>{if(current)setError(e instanceof Error?e.message:'에셋을 불러오지 못했습니다.');});return()=>{current=false;};},[attempt]);
 useEffect(()=>{const observer=new ResizeObserver(([entry])=>setSize({width:entry.contentRect.width,height:entry.contentRect.height}));observer.observe(stageRef.current!);return()=>observer.disconnect();},[]);
 useEffect(()=>{
  if(!running||!trip)return;let frame=0,last=0,progress=distance;
  const tick=(time:number)=>{if(!last)last=time;if(time-last>=45){const delta=Math.min((time-last)/1000,.15);last=time;if(!document.hidden){progress=Math.min(trip.length,progress+delta*6);setDistance(progress);setClock(time);if(progress>=trip.length){setRunning(false);return;}}}frame=requestAnimationFrame(tick);};
  frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
 },[running,trip]);
 useEffect(()=>{
  const canvas=canvasRef.current;if(!canvas||!batch)return;const dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(size.width*dpr);canvas.height=Math.round(size.height*dpr);const ctx=canvas.getContext('2d')!;ctx.setTransform(dpr,0,0,dpr,0,0);
  report.current=paintProposal(ctx,size.width,size.height,batch,{focus,target,people,paths,zoom,pan,trip,distance,time:clock});
  canvas.dataset.scene=JSON.stringify(report.current);canvas.dataset.ready='true';
 },[batch,size,focus,target,people,paths,zoom,pan,trip,distance,clock]);
 const reset=()=>{setZoom(1);setPan({x:0,y:0});};
 const select=(id:string)=>{setTarget(id);setFocus(id);setRunning(false);setTrip(null);setDistance(0);reset();};
 const overview=()=>{setFocus('all');reset();};
 const start=()=>{
  if(running){setRunning(false);return;}
  if(trip&&distance<trip.length){setRunning(true);return;}
  const next=tripTo(target);setTrip(next);setDistance(reduced?next.length:0);setPeople(true);setPaths(true);overview();setRunning(!reduced);
 };
 const changeZoom=(delta:number)=>setZoom(z=>Math.max(.65,Math.min(3,z+delta)));
 const save=()=>{if(!batch)return;const canvas=document.createElement('canvas');canvas.width=2560;canvas.height=1800;paintProposal(canvas.getContext('2d')!,2560,1800,batch,{focus,target,people,paths,zoom:1,pan:{x:0,y:0},trip,distance,time:clock});canvas.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`office-proposal-${focus}.png`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},'image/png');};
 return <div className="proposal-app">
  <header className="proposal-header"><a className="proposal-brand" href="#office" onClick={e=>{e.preventDefault();overview();}}>YBH WORKS</a><h1>사무실 구현 시안</h1><span className="proposal-example">예시 직원 · 실제 관측 아님</span></header>
  <aside className="proposal-directory" aria-label="공간 선택"><h2>공간</h2><button className={focus==='all'?'active':''} aria-label="전체층 보기" aria-pressed={focus==='all'} onClick={overview}><Maximize2 size={16}/>전체층</button><nav aria-label="방별 확대">{rooms.map((r,i)=><button key={r.id} className={focus===r.id?'active':''} aria-pressed={focus===r.id} aria-label={`${r.name} 확대`} onClick={()=>select(r.id)}><span className="proposal-number">{String(i+1).padStart(2,'0')}</span>{r.name}</button>)}</nav><p>방을 선택하면 같은 배치를 확대합니다.</p></aside>
  <main className="proposal-main">
   <div className="proposal-heading"><div><h2>{focus==='all'?'하나로 연결된 사무실':selected.name}</h2><p>{focus==='all'?'중앙 미팅 공간과 양쪽 작업실, 입구 앞 응대·휴게 구역':selected.intent}</p></div><div className="proposal-toggles"><label><input type="checkbox" checked={people} onChange={e=>{setPeople(e.target.checked);if(!e.target.checked)setRunning(false);}}/>직원 표시</label><label><input type="checkbox" checked={paths} onChange={e=>setPaths(e.target.checked)}/>동선 보기</label></div></div>
   <div className="proposal-stage" ref={stageRef}>
    <canvas ref={canvasRef} aria-label="사무실 배치. 방 목록으로 확대하고 화살표 키로 이동할 수 있습니다." tabIndex={0}
     onKeyDown={e=>{const moves:Record<string,[number,number]>={ArrowLeft:[40,0],ArrowRight:[-40,0],ArrowUp:[0,40],ArrowDown:[0,-40]};if(moves[e.key]){e.preventDefault();const [x,y]=moves[e.key];setPan(p=>({x:p.x+x,y:p.y+y}));}else if(e.key==='+'||e.key==='='){e.preventDefault();changeZoom(.2);}else if(e.key==='-'){e.preventDefault();changeZoom(-.2);}else if(e.key==='Escape'){e.preventDefault();reset();}}}
     onWheel={e=>{if(e.ctrlKey){e.preventDefault();changeZoom(e.deltaY<0?.1:-.1);}}}
     onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);drag.current={x:e.clientX,y:e.clientY,pan,moved:false};}}
     onPointerMove={e=>{const d=drag.current;if(!d)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;if(Math.hypot(dx,dy)>4)d.moved=true;if(d.moved)setPan({x:d.pan.x+dx,y:d.pan.y+dy});}}
     onPointerUp={e=>{const d=drag.current;drag.current=null;if(!d||d.moved||!report.current)return;const box=e.currentTarget.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;const hit=report.current.labels.find(l=>x>=l.x&&x<=l.x+l.width&&y>=l.y&&y<=l.y+l.height);if(hit){select(hit.id);return;}const {unit,origin}=report.current.camera,at=unproject({x:x-origin.x,y:y-origin.y},unit);const room=rooms.find(r=>at.x>=r.origin.x&&at.x<=r.origin.x+r.size[0]&&at.y>=r.origin.y&&at.y<=r.origin.y+r.size[1]);if(room)select(room.id);}} onPointerCancel={()=>{drag.current=null;}}/>
    {!batch&&<div className="proposal-loading" role={error?'alert':'status'}>{error?<><p>{error}</p><button onClick={()=>setAttempt(n=>n+1)}>다시 불러오기</button></>:<p>가구와 공간을 불러오는 중</p>}</div>}
    <div className="proposal-camera" aria-label="화면 확대 조절"><button aria-label="축소" onClick={()=>changeZoom(-.2)} disabled={zoom<=.65}><Minus size={17}/></button><output aria-label="확대 배율">{Math.round(zoom*100)}%</output><button aria-label="확대" onClick={()=>changeZoom(.2)} disabled={zoom>=3}><Plus size={17}/></button><button aria-label="화면 맞추기" onClick={reset}><RotateCcw size={17}/></button></div>
    {focus!=='all'&&<button className="proposal-back" onClick={overview}><ArrowLeft size={16}/>전체층으로</button>}
   </div>
   {focus==='all'&&<nav className="proposal-room-guide" aria-label="전체층 방 안내">{rooms.map((r,i)=><button key={r.id} aria-label={`${i+1} ${r.name} 열기`} onClick={()=>select(r.id)}><span className="proposal-guide-number">{i+1}</span><span><strong>{r.name}</strong><span className="proposal-guide-role">{roomRoles[r.id]}</span></span></button>)}</nav>}
   <section className="proposal-details" aria-label="선택 공간 안내"><div><h3>{selected.name}</h3><p>{selected.notes}</p><p className="proposal-route-status" role="status">{trip?(distance>=trip.length?`${selected.name} 작업점에 도착했습니다.`:running?`${selected.name}으로 이동하는 예시입니다.`:'이동 예시가 멈춰 있습니다.'):selected.stations.map(s=>s.label).join(' · ')}</p></div><button className="proposal-play" disabled={!batch} onClick={start}>{running?<Pause size={16}/>:<Play size={16}/ >}{running?'이동 멈춤':trip&&distance<trip.length?'이동 계속':'입구에서 이동'}</button></section>
   <footer className="proposal-footer"><span>12개 방 · 38개 작업점 · 실제 PNG 에셋 배치</span><button className="proposal-save" disabled={!batch} onClick={save}><Download size={13}/>시안 PNG 저장</button><span>끌어서 이동 · + / − 확대</span></footer>
  </main>
 </div>;
}
createRoot(document.getElementById('root')!).render(<Proposal/>);
