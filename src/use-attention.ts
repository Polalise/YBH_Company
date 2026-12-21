import {permissionNotification} from './permission-attention.ts';
import {useEffect,useRef,useState} from 'react';
import type {Snapshot} from '../shared/contracts.ts';
import {alertable,AttentionLedger,attentionLabels,attentionStorageKey,parseAttention,withinAttentionLimits,type AttentionIncident,type AttentionKind} from './attention-state.ts';

export function useAttention(){
  const ledger=useRef<AttentionLedger|null>(null),scope=useRef(''),audio=useRef<AudioContext|null>(null),open=useRef<(i:AttentionIncident)=>void>(()=>{});
  const baseline=useRef(true),sessionIds=useRef(new Set<string>()),lastSaved=useRef('');
  const [,render]=useState(0),[storageError,setStorageError]=useState(false),[deliveryError,setDeliveryError]=useState('');
  const [permission,setPermission]=useState<NotificationPermission|'unsupported'>(()=>typeof Notification==='undefined'?'unsupported':Notification.permission);
  const [soundReady,setSoundReady]=useState(false);
  useEffect(()=>{const permissionChanged=()=>setPermission(typeof Notification==='undefined'?'unsupported':Notification.permission),changed=()=>{baseline.current=true;permissionChanged();};document.addEventListener('visibilitychange',changed);window.addEventListener('focus',permissionChanged);return()=>{document.removeEventListener('visibilitychange',changed);window.removeEventListener('focus',permissionChanged);void audio.current?.close().catch(()=>{});audio.current=null;};},[]);
  const save=()=>{if(!ledger.current)return;const raw=JSON.stringify(ledger.current.saved);if(raw===lastSaved.current)return;lastSaved.current=raw;try{localStorage.setItem(attentionStorageKey(scope.current),raw);setStorageError(false);}catch{setStorageError(true);}render(n=>n+1);};
  const deliver=(incidents:AttentionIncident[])=>{
    let play=false;
    for(const incident of incidents){if(!alertable(incident,!document.hidden))continue;
      const pref=ledger.current!.saved.preferences[incident.kind];play ||= pref.sound;
      if(pref.browser&&typeof Notification!=='undefined'&&Notification.permission==='granted')try{
        const message=permissionNotification(incident)||{title:`DevSpace · ${attentionLabels[incident.kind]}`,body:`${incident.projectName}${incident.sessionName?` · ${incident.sessionName}`:''}`,tag:incident.id};
        const notification=new Notification(message.title,{body:message.body,tag:message.tag,silent:true});
        const origin=ledger.current;
        notification.onclick=()=>{notification.close();if(ledger.current!==origin)return;window.focus();open.current(incident);};setTimeout(()=>notification.close(),8000);
      }catch{setDeliveryError('이 브라우저에서 알림을 표시하지 못했습니다. 사건 목록에서 확인하세요.');}
    }
    if(play){const ctx=audio.current;
      if(ctx?.state==='running')try{const gain=ctx.createGain(),osc=ctx.createOscillator();osc.frequency.value=660;gain.gain.setValueAtTime(.04,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.18);osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+.18);osc.onended=()=>{osc.disconnect();gain.disconnect();};}catch{setDeliveryError('알림 소리를 재생하지 못했습니다. 사건 목록은 계속 사용할 수 있습니다.');}
      else{setSoundReady(false);setDeliveryError('소리가 준비되지 않았습니다. 알림 설정에서 소리를 다시 준비하세요.');}
    }
  };
  const receive=(snapshot:Snapshot,live:boolean,connected?:boolean)=>{
    if(!ledger.current||scope.current!==snapshot.workspaceRoot){scope.current=snapshot.workspaceRoot;lastSaved.current='';let raw=null;try{raw=localStorage.getItem(attentionStorageKey(scope.current));}catch{setStorageError(true);}ledger.current=new AttentionLedger(parseAttention(raw));}
    sessionIds.current=new Set(withinAttentionLimits(snapshot)?snapshot.sessions.map(s=>s?.id):[]);
    const incidents=ledger.current.snapshot(snapshot,live&&!baseline.current&&!document.hidden);baseline.current=false;
    if(connected!==undefined)incidents.push(...ledger.current.connection(connected&&snapshot.observer.status==='watching',Date.now(),!document.hidden));
    deliver(incidents);save();
  };
  const disconnected=()=>{if(!ledger.current)return;deliver(ledger.current.connection(false,Date.now(),!document.hidden));save();};
  const requestPermission=async()=>{try{if(typeof Notification==='undefined')return;setPermission(await Notification.requestPermission());}catch{setDeliveryError('브라우저 알림 권한을 요청하지 못했습니다. 목록에서 확인할 수 있습니다.');}};
  const prepareSound=async()=>{try{audio.current??=new AudioContext();await audio.current.resume();setSoundReady(audio.current.state==='running');setDeliveryError('');return audio.current.state==='running';}catch{setDeliveryError('이 브라우저에서 소리를 준비하지 못했습니다.');return false;}};
  return {saved:ledger.current?.saved,storageError,deliveryError,permission,soundReady,receive,disconnected,requestPermission,prepareSound,
    sessionAvailable:(id:string)=>sessionIds.current.has(id),
    setOpen:(handler:(i:AttentionIncident)=>void)=>{open.current=handler;},
    acknowledge:(id:string,value:boolean)=>{ledger.current?.acknowledge(id,value);save();},
    setPreference:async(kind:AttentionKind,channel:'browser'|'sound',value:boolean)=>{if(!ledger.current)return;if(channel==='sound'&&value&&!await prepareSound())return;ledger.current.saved.preferences[kind][channel]=value;save();}};
}
export type AttentionController=ReturnType<typeof useAttention>;
