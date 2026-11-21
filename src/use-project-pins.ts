import {useCallback,useEffect,useRef,useState} from 'react';
import {emptyProjectPins,reconcileProjectPins,toggleProjectPin,canOpenProjectPin,type ProjectPinSnapshot} from './project-pins.ts';
import {favoriteScope,favoriteStorageKey,parseFavorites,emptyFavorites,cleanFavorites,toggleBookmark as toggleSavedBookmark,setProjectAppearance,bookmarkAvailable,bookmarkKey,type FavoriteSnapshot,type ProjectFavorites,type SessionBookmark} from './project-favorites.ts';
export function useProjectPins(){
 const current=useRef(emptyProjectPins()),[state,setState]=useState(current.current);
 const source=useRef<FavoriteSnapshot|undefined>(undefined),saved=useRef<ProjectFavorites|null>(null),[favorites,setFavorites]=useState<ProjectFavorites|null>(null),[storageMessage,setStorageMessage]=useState(''),[connectionOrigin]=useState(()=>typeof location==='undefined'?'':location.origin);
 const publish=useCallback((next:ProjectFavorites,snapshot:FavoriteSnapshot)=>{saved.current=next;setFavorites(next);const reconciled=reconcileProjectPins(current.current,snapshot);current.current={...reconciled,ids:next.pins.filter(id=>reconciled.available.includes(id))};setState(current.current);},[]);
 const clear=useCallback(()=>{source.current=undefined;saved.current=null;current.current=emptyProjectPins();setState(current.current);setFavorites(null);setStorageMessage('');},[]);
 const receive=useCallback((snapshot:FavoriteSnapshot)=>{
  source.current=snapshot;const scope=favoriteScope(snapshot,connectionOrigin);
  if(!scope||!Array.isArray(snapshot.projects)||snapshot.projects.length>200){current.current=reconcileProjectPins(current.current,snapshot);setState(current.current);saved.current=null;setFavorites(null);setStorageMessage('연결 범위·자료 세대를 확인하지 못해 지속 즐겨찾기를 복원하지 않습니다. 유효한 현재 탭 핀만 사용할 수 있습니다.');return;}
  let next:ProjectFavorites,canStore=true;
  if(saved.current?.scope===scope){next=saved.current;try{parseFavorites(localStorage.getItem(favoriteStorageKey(scope)),scope);}catch{canStore=false;}}
  else try{next=parseFavorites(localStorage.getItem(favoriteStorageKey(scope)),scope);setStorageMessage('');}catch{next=emptyFavorites(scope);canStore=false;setStorageMessage('브라우저 저장을 확인하지 못해 이번 화면에서만 유지합니다. 기존 저장값은 덮어쓰지 않습니다.');}
  const cleaned=cleanFavorites(next,snapshot);publish(cleaned,snapshot);
  if(canStore&&JSON.stringify(cleaned)!==JSON.stringify(next))try{localStorage.setItem(favoriteStorageKey(scope),JSON.stringify(cleaned));}catch{setStorageMessage('브라우저에 변경을 저장하지 못해 이번 화면에서만 유지합니다.');}
 },[connectionOrigin,publish]);
 const change=useCallback((snapshot:FavoriteSnapshot|undefined,update:(value:ProjectFavorites,latest:FavoriteSnapshot)=>ProjectFavorites)=>{
  const scope=favoriteScope(snapshot,connectionOrigin),latest=source.current;if(!snapshot||!latest||!scope||favoriteScope(latest,connectionOrigin)!==scope||saved.current?.scope!==scope||current.current.scope===null)return false;
  let base=saved.current,canStore=true;
  try{const raw=localStorage.getItem(favoriteStorageKey(scope));base=cleanFavorites(raw===null?saved.current:parseFavorites(raw,scope),latest);}catch{canStore=false;}
  try{const next=parseFavorites(JSON.stringify(update(base,latest)),scope);publish(next,latest);if(canStore){try{localStorage.setItem(favoriteStorageKey(scope),JSON.stringify(next));setStorageMessage('');}catch{setStorageMessage('브라우저에 저장하지 못해 이번 화면에서만 유지합니다.');}}else setStorageMessage('브라우저 저장 형식을 확인하지 못해 이번 화면에서만 유지합니다. 기존 저장값은 덮어쓰지 않습니다.');return true;}
  catch(e){setStorageMessage(e instanceof Error?e.message:'즐겨찾기를 변경하지 못했습니다.');return false;}
 },[connectionOrigin,publish]);
 const toggle=useCallback((id:string,snapshot:ProjectPinSnapshot|undefined)=>{if(!favoriteScope(snapshot,connectionOrigin)){const latest=source.current;if(!latest||current.current.scope===null||reconcileProjectPins(current.current,snapshot).scope!==current.current.scope)return false;current.current=toggleProjectPin(current.current,id,latest);setState(current.current);return true;}return change(snapshot,(value,latest)=>({...value,pins:toggleProjectPin({...current.current,ids:value.pins},id,latest).ids}));},[change,connectionOrigin]);
 const bookmark=useCallback((entry:SessionBookmark,snapshot:FavoriteSnapshot|undefined)=>change(snapshot,(value,latest)=>toggleSavedBookmark(value,entry,latest)),[change]);
 const appearance=useCallback((id:string,name:string,color:string,snapshot:FavoriteSnapshot|undefined)=>change(snapshot,(value,latest)=>{const projects=latest.projects.filter(p=>p.id===id);if(projects.length!==1)throw Error('현재 프로젝트 참조를 확인하지 못했습니다.');return setProjectAppearance(value,projects[0],name,color);}),[change]);
 const canOpen=useCallback((id:string,snapshot:ProjectPinSnapshot|undefined)=>canOpenProjectPin(current.current,id,snapshot),[]);
 const canOpenBookmark=useCallback((entry:SessionBookmark,snapshot:FavoriteSnapshot|undefined)=>{const scope=favoriteScope(snapshot,connectionOrigin),latest=source.current,value=saved.current;return !!scope&&!!latest&&value?.scope===scope&&favoriteScope(latest,connectionOrigin)===scope&&value.bookmarks.some(b=>bookmarkKey(b)===bookmarkKey(entry))&&!!bookmarkAvailable(entry,latest);},[connectionOrigin]);
 useEffect(()=>{const changed=(event:StorageEvent)=>{const snapshot=source.current,scope=saved.current?.scope;if(!snapshot||!scope||current.current.scope===null)return;try{if(event.storageArea!==localStorage||event.key!==favoriteStorageKey(scope)&&event.key!==null)return;publish(cleanFavorites(parseFavorites(event.newValue,scope),snapshot),snapshot);setStorageMessage('');}catch{setStorageMessage('다른 탭의 즐겨찾기 형식을 확인하지 못해 현재 화면을 유지합니다.');}};window.addEventListener('storage',changed);return()=>window.removeEventListener('storage',changed);},[publish]);
 return {state,clear,receive,toggle,canOpen,canOpenBookmark,favorites,storageMessage,connectionOrigin,bookmark,appearance};
}
export type ProjectPinsController=ReturnType<typeof useProjectPins>;
