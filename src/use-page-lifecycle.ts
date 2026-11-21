import {useEffect,useState} from 'react';
import {PageResumeGate,type PageAvailability} from './page-lifecycle.ts';
export function usePageLifecycle(){
 const [state,setState]=useState<PageAvailability>(()=>({active:!document.hidden&&navigator.onLine,reason:document.hidden?'hidden':navigator.onLine?'foreground':'offline',revision:0}));
 useEffect(()=>{const gate=new PageResumeGate(()=>({hidden:document.hidden,online:navigator.onLine}),setState),visibility=()=>document.hidden?gate.pause('hidden'):gate.resume(),offline=()=>gate.pause('offline'),online=()=>gate.resume(),hide=()=>gate.pause('hidden'),show=(e:PageTransitionEvent)=>{if(e.persisted)gate.resume();};document.addEventListener('visibilitychange',visibility);window.addEventListener('offline',offline);window.addEventListener('online',online);window.addEventListener('pagehide',hide);window.addEventListener('pageshow',show);return()=>{gate.dispose();document.removeEventListener('visibilitychange',visibility);window.removeEventListener('offline',offline);window.removeEventListener('online',online);window.removeEventListener('pagehide',hide);window.removeEventListener('pageshow',show);};},[]);
 return state;
}
