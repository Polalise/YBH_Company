import {useEffect,useRef,useState} from 'react';
import type {Species} from '../office/appearance.ts';
import {newSpecies,portraitUrl} from './state.ts';
import {Picture} from './picture.tsx';

export function WaitingPortrait({animal,animate,reduced,retry,onError}:{animal:Species;animate:boolean;reduced:boolean;retry:number;onError:()=>void}){
 const root=useRef<HTMLDivElement>(null),[frame,setFrame]=useState(0),[visible,setVisible]=useState(false),[hidden,setHidden]=useState(document.hidden);
 const authored=newSpecies.has(animal),moving=animate&&!reduced&&visible&&!hidden&&authored;
 useEffect(()=>{const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting));if(root.current)observer.observe(root.current);const update=()=>setHidden(document.hidden);document.addEventListener('visibilitychange',update);return()=>{observer.disconnect();document.removeEventListener('visibilitychange',update);};},[]);
 useEffect(()=>{setFrame(0);if(!moving)return;let index=0,timer:ReturnType<typeof setTimeout>;const frames=[0,1,0,2],durations=[2600,160,2200,650];const next=()=>{index=(index+1)%frames.length;setFrame(frames[index]);timer=setTimeout(next,durations[index]);};timer=setTimeout(next,durations[0]);return()=>clearTimeout(timer);},[moving,animal]);
 const base='/office-assets/mobile-waiting-v1';
 return <div ref={root} className="mo-wait-portrait" data-species={animal} data-frame={moving?frame:0} data-animated={moving}>
  <Picture className="mo-wait-shadow" src={`${base}/shadow.png`} alt="" retry={retry} onError={onError}/>
  <Picture className="mo-wait-cushion" src={`${base}/cushion.png`} alt="" retry={retry} onError={onError}/>
  {authored?<>{[0,1,2].map(i=><span className={`mo-wait-frame mo-wait-frame-${i}`} key={i}><Picture className="mo-wait-animal" src={`${base}/${animal}/${animate?'think-'+i:'sit'}.png`} alt="" retry={retry} onError={onError}/></span>)}</>:<Picture className="mo-wait-animal" src={portraitUrl(animal)} alt="" retry={retry} onError={onError}/>}
 </div>;
}
