import {assetRelativePath} from './asset-stage.mjs';
const fail=()=>{throw Error('Working-set catalogue demand refused');};
const dimensions=(w,h)=>Number.isSafeInteger(w)&&Number.isSafeInteger(h)&&w>0&&h>0&&w<=16384&&h<=16384;
/** Match OfficeAssets' current loose-image and always-2x study loading, without loading images. */
export function workingSetFiles(keys,catalog,index,studyCatalog,resolution){
 if(!Array.isArray(keys)||keys.length>4096||!['1x','2x'].includes(resolution)||!Array.isArray(catalog?.assets)||!Array.isArray(studyCatalog?.assets))fail();
 const full=new Map(catalog.assets.map(a=>[a.key,a])),studies=new Map(studyCatalog.assets.map(a=>[a.key,a]));if(full.size!==catalog.assets.length||studies.size!==studyCatalog.assets.length)fail();
 const files=new Map();
 for(const key of keys){
  if(typeof key!=='string')fail();let file,width,height,actualResolution=resolution,source;
  if(key.startsWith('study/')){const a=studies.get(key);if(!a||typeof a.file!=='string'||!/^public\/office-assets\/room-studies-v2\/[a-z-]+@2x\.png$/.test(a.file)||!Array.isArray(a.frame)||a.frame.length!==2)fail();file=a.file;[width,height]=a.frame.map(n=>n/2);actualResolution='2x';source='room-studies-v2';}
  else{const a=full.get(key),selected=index?.assets?.[key]?.[resolution];if(!a||!selected?.image||selected.page||selected.frame)fail();const matches=a.files?.filter(f=>f.file===selected.image);if(matches?.length!==1)fail();({file,width,height}=matches[0]);if(!Array.isArray(a.frame)||width!==a.frame[0]/(resolution==='1x'?4:2)||height!==a.frame[1]/(resolution==='1x'?4:2))fail();if(typeof file!=='string'||!/^public\/office-assets\/(?:full-v3|v1)\/[A-Za-z0-9_/@.-]+\.png$/.test(file))fail();source='full-v3';}
  assetRelativePath(file);if(!dimensions(width,height))fail();const old=files.get(file);if(old){if(old.width!==width||old.height!==height)fail();if(!old.keys.includes(key))old.keys.push(key);}else files.set(file,{file,width,height,keys:[key],resolution:actualResolution,source});
 }
 return [...files.values()].sort((a,b)=>a.file.localeCompare(b.file));
}
