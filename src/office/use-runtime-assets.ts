import {useEffect,useMemo,useState} from 'react';
import {OfficeAssets,type AssetBatch,type Resolution} from './assets.ts';
import {runtimeAssetKeys} from './runtime.ts';
const productionKeys=[...runtimeAssetKeys,...['developer-desk','task-chair-se','low-cabinet','monitor','keyboard-mouse'].map(n=>`furniture/${n}-v1`)];
export function useRuntimeAssets(){
  const [retry,setRetry]=useState(0);
  const [resolution]=useState<Resolution>(()=>devicePixelRatio>1?'2x':'1x');
  const loader=useMemo(()=>new OfficeAssets(undefined,'/office-assets/production-v2'),[retry]);
  const [loaded,setLoaded]=useState<{loader:OfficeAssets;batch:AssetBatch}|null>(null);
  useEffect(()=>{let current=true;void loader.batch(productionKeys,resolution).then(batch=>{if(current)setLoaded({loader,batch});});return()=>{current=false;};},[loader,resolution]);
  const batch=loaded?.loader===loader?loaded.batch:null;
  return {batch,resolution,status:!batch?'loading':batch.errors.size?'degraded':'ready',retry:()=>setRetry(n=>n+1)};
}
