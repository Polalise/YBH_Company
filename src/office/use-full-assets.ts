import {useEffect,useRef,useState} from 'react';
import {OfficeAssets,type AssetBatch,type Resolution} from './assets.ts';
import {AssetBatches} from './asset-batches.ts';
type Resources={loader:OfficeAssets;batches:AssetBatches};
export function useFullAssets(keys:string[]){
 const [attempt,setAttempt]=useState(0),[resolution]=useState<Resolution>(()=>devicePixelRatio>1?'2x':'1x'),[resource,setResource]=useState<Resources|null>(null),live=useRef<Resources|null>(null);
 const [visible,setVisible]=useState(()=>!document.hidden);
 useEffect(()=>{const changed=()=>setVisible(!document.hidden);document.addEventListener('visibilitychange',changed);return()=>document.removeEventListener('visibilitychange',changed);},[]);
 const signature=keys.join('|'),[state,setState]=useState<{signature:string;resource:Resources;batch:AssetBatch}|null>(null);
 // Hidden Activity and unmount release IO/cache references. StrictMode and
 // reactivation get a fresh owner, rather than resurrecting a disposed loader.
 useEffect(()=>{if(!visible){setResource(null);setState(null);return;}const loader=new OfficeAssets(undefined,'/office-assets/full-v3','catalog.runtime.json'),next={loader,batches:new AssetBatches(key=>loader.load(key,resolution))};live.current=next;setResource(next);return()=>{if(live.current===next)live.current=null;next.batches.dispose();loader.dispose();setState(null);};},[attempt,resolution,visible]);
 useEffect(()=>{if(!resource||resource!==live.current)return;let current=true;
  void resource.batches.batch(keys).then(batch=>{if(current&&resource===live.current){setState({signature,resource,batch});void resource.loader.retain(keys,resolution).catch(()=>{});}}).catch(()=>{if(current&&resource===live.current)setState({signature,resource,batch:{sprites:new Map(),errors:new Map([['__resource_limit__','장면 에셋을 확인하지 못했습니다.']])}});});
  return()=>{current=false;};
 },[signature,resolution,resource]);
 const active=state?.signature===signature&&state.resource===resource;
 return {batch:state?.batch||null,resolution,status:state?.batch.errors.size?'degraded':!active?'loading':'ready',retry:()=>setAttempt(n=>n+1)};
}
