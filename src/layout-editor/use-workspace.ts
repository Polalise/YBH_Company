import {useEffect,useRef,useState} from 'react';
import {readWorkspace,sameWorkspace,nextWorkspace,workspaceKey,type LayoutWorkspace,type LayoutPreset} from './workspace.ts';

// Web Locks serializes participating tabs before the storage revision check.
// A source SHA identifies the build's canonical layout; no observer/API state is read.
export function useLayoutWorkspace(source:string){
 const expected=useRef<LayoutWorkspace|null>(null),[state,setState]=useState<LayoutWorkspace|null>(null),[conflict,setConflict]=useState(false),[problem,setProblem]=useState(''),[busy,setBusy]=useState(false);
 const pending=useRef(false);
 const read=()=>readWorkspace(localStorage.getItem(workspaceKey(source)),source);
 useEffect(()=>{
  if(!source)return;
  const changed=(event:StorageEvent)=>{try{if(event.storageArea===localStorage&&(event.key===workspaceKey(source)||event.key===null)){const latest=read();if(expected.current&&!sameWorkspace(expected.current,latest))setConflict(true);}}catch{setConflict(true);setProblem('공유 편집 기록을 읽지 못했습니다. 현재 초안을 유지합니다.');}};
  try{const current=read();expected.current=current;setState(current);setConflict(false);setProblem('');if(!navigator.locks)setProblem('이 브라우저는 탭 간 편집 잠금을 지원하지 않습니다. 지원 브라우저에서 다시 여세요.');}
  catch{expected.current=null;setState(null);setProblem('공유 편집 기록을 읽지 못했습니다. 브라우저 저장 설정을 확인하세요. 현재 초안은 유지합니다.');}
  window.addEventListener('storage',changed);return()=>window.removeEventListener('storage',changed);
 },[source]);
 async function commit(action:(current:LayoutWorkspace)=>void,presets?:(current:LayoutWorkspace)=>LayoutPreset[]):Promise<boolean>{
  if(!source||!expected.current||!navigator.locks||pending.current||conflict||problem)return false;
  pending.current=true;setBusy(true);
  try{return await navigator.locks.request(workspaceKey(source),{mode:'exclusive',ifAvailable:true},lock=>{
   if(!lock){setProblem('다른 탭이 적용 중입니다. 잠시 뒤 편집 기준을 다시 확인하세요.');return false;}
   const latest=read();if(!expected.current||!sameWorkspace(latest,expected.current)){setConflict(true);return false;}
   const next=nextWorkspace(latest,crypto.randomUUID(),presets?.(latest));
   localStorage.setItem(workspaceKey(source),JSON.stringify(next));expected.current=next;setState(next);action(next);return true;
  });}catch(e){setProblem(e instanceof Error?e.message:'공유 편집 기록을 갱신하지 못했습니다. 현재 초안을 유지합니다.');return false;}
  finally{pending.current=false;setBusy(false);}
 }
 function refresh(){try{if(!navigator.locks)throw Error('지원 브라우저에서 다시 여세요.');const current=read();expected.current=current;setState(current);setConflict(false);setProblem('');return true;}catch{setProblem('공유 편집 기준을 확인하지 못했습니다. 현재 초안을 유지합니다.');return false;}}
 return {state,conflict,problem,busy,ready:!!state&&!conflict&&!problem&&!busy,commit,refresh};
}
