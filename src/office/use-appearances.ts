import {useEffect,useState} from 'react';
import {appearanceStorageKey,parseRegistry,registerSessions,recordSpecies,validSpecies,type AppearanceRegistry,type Species} from './appearance.ts';
export function useAppearances(ids:string[],ready:boolean){
 const [registry,setRegistry]=useState<AppearanceRegistry|null>(()=>{try{return parseRegistry(localStorage.getItem(appearanceStorageKey));}catch{return null;}}),[saveError,setSaveError]=useState(false);
 const signature=JSON.stringify(ids.slice().sort());
 useEffect(()=>{if(!ready)return;setRegistry(old=>{if(old&&ids.every(id=>validSpecies(old.records[id])))return old;return registerSessions(ids,old);});},[signature,ready]);
 useEffect(()=>{if(!registry)return;try{localStorage.setItem(appearanceStorageKey,JSON.stringify(registry));setSaveError(false);}catch{setSaveError(true);}},[registry]);
 return {registry,saveError,species:(id:string)=>recordSpecies(id,registry),setSpecies:(id:string,species:Species)=>setRegistry(old=>({...registerSessions(ids,old),records:{...registerSessions(ids,old).records,[id]:species}}))};
}
