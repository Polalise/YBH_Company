import {useEffect,useState} from 'react';
export function useSmallLandscape(){
 const query='(min-width: 540px) and (max-height: 500px)';
 const [landscape,setLandscape]=useState(()=>matchMedia(query).matches);
 useEffect(()=>{const media=matchMedia(query),change=()=>setLandscape(media.matches);change();media.addEventListener('change',change);return()=>media.removeEventListener('change',change);},[]);
 return landscape;
}
export type SceneRecovery={attempt:number;failure:string;fail:(message:string)=>void;retry:()=>void};
export function useSceneRecovery():SceneRecovery{
 const [attempt,setAttempt]=useState(0),[failure,setFailure]=useState('');
 return {attempt,failure,fail:setFailure,retry:()=>{setFailure('');setAttempt(n=>n+1);}};
}

export function useMobileViewport(){
 const read=()=>matchMedia('(max-width: 680px)').matches||(navigator.maxTouchPoints>0||matchMedia('(pointer: coarse)').matches)&&matchMedia('(max-width: 1024px)').matches;
 const [mobile,setMobile]=useState(read);
 useEffect(()=>{const queries=['(max-width: 680px)','(max-width: 1024px)','(pointer: coarse)'].map(q=>matchMedia(q));let settle:ReturnType<typeof setTimeout>|undefined;const change=()=>{clearTimeout(settle);settle=setTimeout(()=>setMobile(read()),75);};queries.forEach(q=>q.addEventListener('change',change));return()=>{clearTimeout(settle);queries.forEach(q=>q.removeEventListener('change',change));};},[]);
 return mobile;
}
export function useObservationClock(){
 const [now,setNow]=useState(Date.now);
 useEffect(()=>{const tick=()=>{if(!document.hidden)setNow(Date.now());};const timer=setInterval(tick,5000);document.addEventListener('visibilitychange',tick);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick);};},[]);
 // The timer requests periodic renders; a fresh SSE render must use its own
 // wall clock rather than treating new records as future-dated for five seconds.
 return Math.max(now,Date.now());
}
