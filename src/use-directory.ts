import {useEffect,useRef,useState} from 'react';
import type {Directory,Employee,ProjectNote} from '../shared/directory.ts';
import type {Species} from '../shared/appearance.ts';
import {directoryEditable,receiveDirectory,receiveDirectoryMutation} from './directory-state.ts';
type EmployeeInput={id?:string;name:string;role:string;species:Species;profileBasis?:'fictional'|'user-reported';principles?:string;commitments?:string;experience?:string;provenance?:string};
const employeeInput=(entry?:Employee):EmployeeInput=>({...(entry?{id:entry.id,name:entry.name,role:entry.role,species:entry.species}:{name:'',role:'',species:'cat' as const}),profileBasis:entry?.profile?.basis??'user-reported',principles:entry?.profile?.principles??'',commitments:entry?.profile?.commitments??'',experience:entry?.profile?.experience??'',provenance:entry?.profile?.provenance??''});
export type NoteInput={
 id?:string;projectId:string;employeeId:string;title:string;text:string;provenance:string;
 memoryKind:string;memorySubject:string;memoryCheck:string;occurredOn:string;learnedOn:string;
 validFrom:string;validThrough:string;correction:string;correcting:boolean;
};
function noteInput(projectId:string,entry?:ProjectNote):NoteInput{
 const record=entry?.memory;
 return {
  id:entry?.id,projectId,employeeId:entry?.employeeId||'',title:entry?.title||'',text:entry?.text||'',
  provenance:record?'':entry?.provenance||'',memoryKind:record?.kind||'',memorySubject:record?.subject||'',
  memoryCheck:'reported',occurredOn:record?.occurredOn||'',learnedOn:'',
  validFrom:record?.validFrom||'',validThrough:record?.validThrough||'',correction:'',correcting:!!record,
 };
}
type Draft=({kind:'employee';value:EmployeeInput}|{kind:'note';value:NoteInput})&{generation:string;revision:number;dirty:boolean};
export function useDirectory(directory:Directory,onSaved:(directory:Directory)=>void){
 const [draft,setDraft]=useState<Draft|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[feedback,setFeedback]=useState(''),[uncertain,setUncertain]=useState(false);
 const pending=useRef<AbortController|null>(null);useEffect(()=>()=>pending.current?.abort(),[]);
 const canEdit=directoryEditable(location.hostname)&&!!directory.generation,conflict=!!draft&&(draft.generation!==directory.generation||draft.revision!==directory.revision);
 const discard=()=>!draft?.dirty||confirm('작성 중인 수동 입력을 버리고 다른 항목을 열까요?');
 const openEmployee=(entry?:Employee)=>{if(!canEdit||busy||!discard())return;setDraft({kind:'employee',value:employeeInput(entry),generation:directory.generation,revision:directory.revision,dirty:false});setError('');setFeedback('');};
 const openNote=(projectId:string,entry?:ProjectNote)=>{if(!canEdit||busy||!discard())return;setDraft({kind:'note',value:noteInput(projectId,entry),generation:directory.generation,revision:directory.revision,dirty:false});setError('');setFeedback('');};

 const refresh=async()=>{if(busy)return;setBusy(true);setError('');pending.current=new AbortController();try{const response=await fetch('/api/directory',{signal:AbortSignal.any([pending.current.signal,AbortSignal.timeout(10000)])});if(!response.ok)throw Error();const saved=receiveDirectory(await response.json());onSaved(saved);setUncertain(false);setFeedback('최신 저장 목록을 불러왔습니다. 작성 중인 입력과 대조해 주세요.');return saved;}catch{setError('최신 목록을 읽지 못했습니다. 연결을 확인해 주세요.');}finally{setBusy(false);}};
 const mutate=async(type:string,data:unknown,version?:{generation:string;revision:number})=>{
  if(!canEdit||busy||uncertain)return false;setBusy(true);setError('');setFeedback('');pending.current=new AbortController();
  const request={type,data,generation:version?.generation??directory.generation,revision:version?.revision??directory.revision};
  try{let response:Response;try{response=await fetch('/api/directory',{method:'POST',headers:{'Content-Type':'application/json','X-Office-Intent':'manual'},body:JSON.stringify(request),signal:pending.current.signal});}catch{setUncertain(true);throw Error('저장 여부를 확인하지 못했습니다. 최신 저장 목록을 확인하기 전에는 다시 저장하지 않습니다.');}
   let raw:string;try{raw=await response.text();}catch{setUncertain(true);throw Error('저장 응답을 끝까지 읽지 못했습니다. 최신 저장 목록을 확인해 주세요.');}
   let value:any;try{value=JSON.parse(raw);}catch{setUncertain(true);throw Error('저장 응답을 확인하지 못했습니다. 최신 저장 목록을 확인해 주세요.');}
   if(!response.ok){if(response.status>=500)setUncertain(true);throw Error(typeof value.error==='string'?value.error:response.status===405?'외부 관제는 조회 전용입니다. 로컬 화면에서 수정해 주세요.':'저장하지 못했습니다.');}
   let saved:Directory;try{saved=receiveDirectoryMutation(value,request);}catch(e){setUncertain(true);throw e;}onSaved(saved);setFeedback('수동 기록을 서버에 저장했습니다.');return true;
  }catch(e){setError(e instanceof Error?e.message:'저장에 실패했습니다.');return false;}finally{setBusy(false);}
 };
 return {directory,draft,busy,error,feedback,canEdit,conflict,uncertain,refresh,mutate,openEmployee,openNote,
  change:(field:string,value:string)=>setDraft(current=>current?{...current,dirty:true,value:{...current.value,[field]:value}} as Draft:null),
  cancel:()=>{if(!busy&&discard())setDraft(null);},
  reopen:()=>{
   if(!draft)return;
   const version={generation:directory.generation,revision:directory.revision,dirty:false};
   if(draft.kind==='employee'){
    const current=directory.employees.find(e=>e.id===draft.value.id);
    setDraft(current?{kind:'employee',value:employeeInput(current),...version}:null);
   }else{
    const current=directory.notes.find(n=>n.id===draft.value.id);
    const successor=current&&directory.notes.some(n=>n.memory?.supersedes===current.id);
    setDraft(current&&!successor?{kind:'note',value:noteInput(current.projectId,current),...version}:null);
   }
  },
  save:async()=>{
   if(!draft||conflict)return;
   const type=draft.kind==='employee'?'employee.save':draft.value.correcting?'note.correct':'note.save';
   if(await mutate(type,draft.value,draft))setDraft(null);
  }
 };
}
export type DirectoryController=ReturnType<typeof useDirectory>;
