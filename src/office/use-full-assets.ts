import {useEffect,useMemo,useState} from 'react';
import {OfficeAssets,type AssetBatch,type Resolution} from './assets.ts';
export function useFullAssets(keys:string[]){
 const [attempt,setAttempt]=useState(0),[resolution]=useState<Resolution>(()=>devicePixelRatio>1?'2x':'1x'),loader=useMemo(()=>new OfficeAssets(undefined,'/office-assets/full-v3'),[attempt]);
 const signature=keys.join('|'),[state,setState]=useState<{signature:string;loader:OfficeAssets;batch:AssetBatch;done:boolean}|null>(null);
 const failed=state?.loader===loader&&state.batch.errors.size>0;
 useEffect(()=>{let current=true;
  // An error remains actionable until explicit retry. Snapshot/key churn must
  // not hide the retry button or repeatedly hammer a failing image endpoint.
  if(failed)return;
  // Keep the last complete scene while newly required poses decode. Never expose
  // a null batch between SSE updates or the walk-cycle request and its response.
  void loader.batch(keys,resolution).then(batch=>{if(current){setState({signature,loader,batch,done:true});void loader.retain(keys,resolution).catch(()=>{});}});
  return()=>{current=false;};
 },[signature,resolution,loader,failed]);
 const active=state?.signature===signature&&state.loader===loader?state:null;
 return {batch:state?.batch||null,resolution,status:failed?'degraded':!active?.done?'loading':'ready',retry:()=>setAttempt(n=>n+1)};
}
