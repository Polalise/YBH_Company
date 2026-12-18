import {useEffect,useRef,useState} from 'react';
import type {Directory,Employee,ProjectNote} from '../shared/directory.ts';
import type {Species} from '../shared/appearance.ts';
import {directoryEditable,noteDraftUnavailable,receiveDirectory,receiveDirectoryMutation,type DirectoryScope} from './directory-state.ts';
import {memoryDue} from '../shared/memory-policy.ts';
import {DIRECTORY_PROFILE_HEADERS} from '../shared/employee-profile.ts';
const DIRECTORY_TIMEOUT_MS=10000;

export async function postDirectory(request:unknown,signal:AbortSignal){
 const deadline=AbortSignal.any([signal,AbortSignal.timeout(DIRECTORY_TIMEOUT_MS)]);
 let response:Response;
 try{
  response=await fetch('/api/directory',{method:'POST',headers:{...DIRECTORY_PROFILE_HEADERS,'Content-Type':'application/json','X-Office-Intent':'manual'},body:JSON.stringify(request),signal:deadline});
 }catch{throw Error('저장 여부를 확인하지 못했습니다. 최신 저장 목록을 확인하기 전에는 다시 저장하지 않습니다.');}
 try{return {response,raw:await response.text()};}
 catch{throw Error('저장 응답을 끝까지 읽지 못했습니다. 최신 저장 목록을 확인해 주세요.');}
}

type EmployeeInput={
 id?:string;name:string;role:string;species:Species;profileBasis?:'fictional'|'user-reported';
 principles?:string;commitments?:string;experience?:string;provenance?:string;
 personality:string;speakingStyle:string;
};
const employeeInput=(entry?:Employee):EmployeeInput=>{
 const profile=entry?.profile;
 return {
  id:entry?.id,name:entry?.name??'',role:entry?.role??'',species:entry?.species??'cat',
  profileBasis:profile?.basis??'user-reported',principles:profile?.principles??'',commitments:profile?.commitments??'',
  experience:profile?.experience??'',provenance:profile?.provenance??'',
  personality:profile?.personality??'',speakingStyle:profile?.speakingStyle??'',
 };
};
export type NoteInput={
 id?:string;projectId:string;employeeId:string;title:string;text:string;provenance:string;
 memoryKind:string;memorySubject:string;memoryCheck:string;occurredOn:string;learnedOn:string;
 validFrom:string;validThrough:string;correction:string;correcting:boolean;
 visibility:string;forgetOn:string;policyOnly:boolean;
};
function noteInput(projectId:string,entry?:ProjectNote,policyOnly=false):NoteInput{
 const record=entry?.memory;
 return {
  id:entry?.id,projectId,employeeId:entry?.employeeId||'',title:policyOnly?'':entry?.title||'',text:policyOnly?'':entry?.text||'',
  provenance:record?'':entry?.provenance||'',memoryKind:record?.kind||'',memorySubject:record?.subject||'',
  memoryCheck:'reported',occurredOn:record?.occurredOn||'',learnedOn:'',
  validFrom:record?.validFrom||'',validThrough:record?.validThrough||'',correction:'',correcting:!!record,
  visibility:entry?.policy?.visibility??(entry?'public':'team'),forgetOn:entry?.policy?.forgetOn??'',policyOnly,
 };
}
type Draft=({kind:'employee';value:EmployeeInput}|{kind:'note';value:NoteInput;sourceForgetOn?:string})&{scope:DirectoryScope;generation:string;revision:number;dirty:boolean};
export function useDirectory(directory:Directory,getScope:()=>DirectoryScope|undefined,onSaved:(scope:DirectoryScope,directory:Directory)=>Directory|undefined,onRefreshed:(scope:DirectoryScope,directory:Directory,signal:AbortSignal)=>Promise<Directory|undefined>){
 const [draft,setDraft]=useState<Draft|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[feedback,setFeedback]=useState(''),[uncertain,setUncertain]=useState(false);
 const pending=useRef<AbortController|null>(null);useEffect(()=>()=>pending.current?.abort(),[]);
 const canEdit=directoryEditable(location.hostname)&&!!directory.generation,conflict=!!draft&&(draft.scope!==getScope()||draft.revision!==directory.revision);
 const unavailable=(candidate:Draft|null)=>candidate?.kind==='note'&&noteDraftUnavailable(directory,{
  id:candidate.value.id,generation:candidate.generation,revision:candidate.revision,forgetOn:candidate.sourceForgetOn,
 });
 const removed=unavailable(draft);
 useEffect(()=>{if(removed)setDraft(current=>current===draft?null:current);},[removed,draft]);
 const deadline=draft?.kind==='note'&&draft.sourceForgetOn;
 useEffect(()=>{
  if(!deadline||removed)return;
  let timer:ReturnType<typeof setTimeout>;
  const expire=()=>{
   const remaining=Date.parse(deadline)-Date.now();
   if(remaining>0){timer=setTimeout(expire,Math.min(remaining,2147483647));return;}
   setDraft(current=>current?.kind==='note'&&current.sourceForgetOn===deadline?null:current);
  };
  expire();
  return()=>clearTimeout(timer);
 },[deadline,removed]);
 const discard=()=>!draft?.dirty||confirm('작성 중인 수동 입력을 버리고 다른 항목을 열까요?');
 const openEmployee=(entry?:Employee)=>{const scope=getScope();if(!scope||!canEdit||busy||!discard())return;setDraft({kind:'employee',value:employeeInput(entry),scope,generation:directory.generation,revision:directory.revision,dirty:false});setError('');setFeedback('');};
 const openNote=(projectId:string,entry?:ProjectNote,policyOnly=false)=>{
  const scope=getScope();if(!scope||!canEdit||busy)return;
  const current=entry&&directory.notes.find(note=>note.id===entry.id);
  if(entry&&(!current||memoryDue(current,Date.now()))||!discard())return;
  setDraft({kind:'note',value:noteInput(current?.projectId??projectId,current,policyOnly),sourceForgetOn:current?.policy?.forgetOn,scope,generation:directory.generation,revision:directory.revision,dirty:false});setError('');setFeedback('');
 };

 const refresh=async()=>{
  const scope=getScope();if(busy||!scope)return;setBusy(true);if(!uncertain)setError('');pending.current=new AbortController();
  const signal=AbortSignal.any([pending.current.signal,AbortSignal.timeout(DIRECTORY_TIMEOUT_MS)]);
  try{
   const response=await fetch('/api/directory',{headers:DIRECTORY_PROFILE_HEADERS,signal});
   if(!response.ok)throw Error();
   const saved=receiveDirectory(await response.json()),accepted=await onRefreshed(scope,saved,signal);
   if(!accepted)return;
   setUncertain(false);setError('');setFeedback('최신 저장 목록을 불러왔습니다. 작성 중인 입력과 대조해 주세요.');
   if(accepted.revision===saved.revision)return accepted;
  }catch{if(getScope()===scope)setError(uncertain?'최신 목록을 읽지 못했습니다. 저장 여부를 확인하기 전에는 다시 저장하지 않습니다.':'최신 목록을 읽지 못했습니다. 연결을 확인해 주세요.');}finally{setBusy(false);}
 };
 const mutate=async(type:string,data:unknown,version?:{generation:string;revision:number})=>{
  const scope=getScope();if(!scope||!canEdit||busy||uncertain)return false;setBusy(true);setError('');setFeedback('');pending.current=new AbortController();
  const request={type,data,generation:version?.generation??directory.generation,revision:version?.revision??directory.revision};
  let outcomeUncertain=true;
  try{
   const {response,raw}=await postDirectory(request,pending.current.signal);
   let value:any;try{value=JSON.parse(raw);}catch{throw Error('저장 응답을 확인하지 못했습니다. 최신 저장 목록을 확인해 주세요.');}
   if(!response.ok){outcomeUncertain=response.status>=500;throw Error(typeof value.error==='string'?value.error:response.status===405?'외부 관제는 조회 전용입니다. 로컬 화면에서 수정해 주세요.':'저장하지 못했습니다.');}
   const saved=receiveDirectoryMutation(value,request);
   if(!onSaved(scope,saved))return false;
   setFeedback('수동 기록을 서버에 저장했습니다.');return true;
  }catch(e){if(getScope()===scope){if(outcomeUncertain)setUncertain(true);setError(e instanceof Error?e.message:'저장에 실패했습니다.');}return false;}finally{setBusy(false);}
 };
 return {directory,draft:removed?null:draft,busy,error,feedback,canEdit,conflict,uncertain,refresh,mutate,openEmployee,openNote,
  change:(field:string,value:string)=>setDraft(current=>current?{...current,dirty:true,value:{...current.value,[field]:value}} as Draft:null),
  cancel:()=>{if(!busy&&discard())setDraft(null);},
  reopen:()=>{
   const scope=getScope();if(!scope||!draft||unavailable(draft))return;
   const version={scope,generation:directory.generation,revision:directory.revision,dirty:false};
   if(draft.kind==='employee'){
    const current=directory.employees.find(e=>e.id===draft.value.id);
    setDraft(current?{kind:'employee',value:employeeInput(current),...version}:null);
   }else{
    const current=directory.notes.find(n=>n.id===draft.value.id);
    const successor=current&&directory.notes.some(n=>n.memory?.supersedes===current.id);
    setDraft(current&&!memoryDue(current,Date.now())&&(!successor||draft.value.policyOnly)?{kind:'note',value:noteInput(current.projectId,current,draft.value.policyOnly),sourceForgetOn:current.policy?.forgetOn,...version}:null);
   }
  },
  save:async()=>{
   const scope=getScope();if(!scope||!draft||conflict||unavailable(draft))return;
   const close=()=>{if(getScope()===scope)setDraft(current=>current===draft?null:current);};
   if(draft.kind==='employee'){if(await mutate('employee.save',draft.value,draft))close();return;}
   const {visibility,forgetOn,policyOnly,...value}=draft.value;
   const policy={visibility,...(forgetOn?{forgetOn}:{})};
   const type=policyOnly?'note.policy':value.correcting?'note.correct':'note.save';
   const data=policyOnly?{id:value.id,policy}:value.correcting?value:{...value,policy};
   if(await mutate(type,data,draft))close();
  }
 };
}
export type DirectoryController=ReturnType<typeof useDirectory>;
