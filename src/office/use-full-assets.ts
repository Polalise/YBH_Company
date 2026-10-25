import {useEffect,useMemo,useState} from 'react';
import {OfficeAssets,type AssetBatch,type Resolution} from './assets.ts';
export function useFullAssets(keys:string[]){
 const [attempt,setAttempt]=useState(0),[resolution]=useState<Resolution>(()=>devicePixelRatio>1?'2x':'1x'),loader=useMemo(()=>new OfficeAssets(undefined,'/office-assets/full-v3'),[attempt]);
 const signature=keys.join('|'),[state,setState]=useState<{signature:string;loader:OfficeAssets;batch:AssetBatch;done:boolean}|null>(null);
 useEffect(()=>{let current=true;
  setState(old=>({signature,loader,batch:{sprites:new Map(old?.loader===loader?[...old.batch.sprites].filter(([k])=>keys.includes(k)):[]),errors:new Map()},done:false}));
  void loader.retain(keys,resolution).catch(()=>{}).then(()=>loader.batch(keys,resolution)).then(batch=>{if(current)setState({signature,loader,batch,done:true});});
  return()=>{current=false;};
 },[signature,resolution,loader]);
 const active=state?.signature===signature&&state.loader===loader?state:null;
 return {batch:active?.batch||null,resolution,status:!active?.done?'loading':active.batch.errors.size?'degraded':'ready',retry:()=>setAttempt(n=>n+1)};
}
