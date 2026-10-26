import {useEffect,useState} from 'react';

export function useMobileViewport(){
 const [mobile,setMobile]=useState(()=>matchMedia('(max-width: 680px)').matches);
 useEffect(()=>{const query=matchMedia('(max-width: 680px)'),change=()=>setMobile(query.matches);query.addEventListener('change',change);return()=>query.removeEventListener('change',change);},[]);
 return mobile;
}
export function useObservationClock(){
 const [now,setNow]=useState(Date.now);
 useEffect(()=>{const tick=()=>{if(!document.hidden)setNow(Date.now());};const timer=setInterval(tick,5000);document.addEventListener('visibilitychange',tick);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick);};},[]);
 return now;
}
