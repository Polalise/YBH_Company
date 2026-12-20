import {useCallback,useEffect,useRef,useState} from 'react';
import {emptyProjectPins,reconcileProjectPins,toggleProjectPin,canOpenProjectPin,type ProjectPinSnapshot} from './project-pins.ts';
import {favoriteScope,favoriteStorageKey,parseFavorites,emptyFavorites,cleanFavorites,toggleBookmark as toggleSavedBookmark,setProjectAppearance,bookmarkAvailable,bookmarkKey,type FavoriteSnapshot,type ProjectFavorites,type SessionBookmark} from './project-favorites.ts';
export function useProjectPins(){
 const current=useRef(emptyProjectPins()),[state,setState]=useState(current.current);
 const source=useRef<FavoriteSnapshot|undefined>(undefined),saved=useRef<ProjectFavorites|null>(null),[favorites,setFavorites]=useState<ProjectFavorites|null>(null),[storageMessage,setStorageMessage]=useState(''),[connectionOrigin]=useState(()=>typeof location==='undefined'?'':location.origin);
 // Retry against the stored value the failed write was based on.
 const pendingRaw=useRef<string|null|undefined>(undefined);
 const publish=useCallback((next:ProjectFavorites,snapshot:FavoriteSnapshot)=>{saved.current=next;setFavorites(next);const reconciled=reconcileProjectPins(current.current,snapshot);current.current={...reconciled,ids:next.pins.filter(id=>reconciled.available.includes(id))};setState(current.current);},[]);
 const clear=useCallback(()=>{source.current=undefined;saved.current=null;pendingRaw.current=undefined;current.current=emptyProjectPins();setState(current.current);setFavorites(null);setStorageMessage('');},[]);
 const read=useCallback((scope:string)=>{
  const raw=localStorage.getItem(favoriteStorageKey(scope)),stored=parseFavorites(raw,scope);
  const pending=raw===pendingRaw.current&&saved.current?.scope===scope?saved.current:null;
  return {raw,value:pending??stored,pending:pending!==null};
 },[]);
 const write=useCallback((value:ProjectFavorites,raw:string|null)=>{
  pendingRaw.current=raw;
  localStorage.setItem(favoriteStorageKey(value.scope),JSON.stringify(value));
  pendingRaw.current=undefined;
  setStorageMessage('');
 },[]);
 const receive=useCallback((snapshot:FavoriteSnapshot)=>{
  source.current=snapshot;const scope=favoriteScope(snapshot,connectionOrigin);
  if(saved.current?.scope!==scope)pendingRaw.current=undefined;
  if(!scope||!Array.isArray(snapshot.projects)||snapshot.projects.length>200){current.current=reconcileProjectPins(current.current,snapshot);setState(current.current);saved.current=null;pendingRaw.current=undefined;setFavorites(null);setStorageMessage('연결 범위·자료 세대를 확인하지 못해 지속 즐겨찾기를 복원하지 않습니다. 유효한 현재 탭 핀만 사용할 수 있습니다.');return;}
  let stored:ReturnType<typeof read>|undefined;
  try{stored=read(scope);}catch{setStorageMessage('브라우저 저장을 확인하지 못해 이번 화면에서만 유지합니다. 기존 저장값은 덮어쓰지 않습니다.');}
  const next=stored?.value??(saved.current?.scope===scope?saved.current:emptyFavorites(scope));
  const cleaned=cleanFavorites(next,snapshot);publish(cleaned,snapshot);
  if(stored&&!stored.pending){pendingRaw.current=undefined;setStorageMessage('');}
  if(stored&&JSON.stringify(cleaned)!==JSON.stringify(next))try{write(cleaned,stored.raw);}catch{setStorageMessage('브라우저에 변경을 저장하지 못해 이번 화면에서만 유지합니다.');}
 },[connectionOrigin,publish,read,write]);
 const change=useCallback((snapshot:FavoriteSnapshot|undefined,update:(value:ProjectFavorites,latest:FavoriteSnapshot)=>ProjectFavorites)=>{
  const scope=favoriteScope(snapshot,connectionOrigin),latest=source.current;if(!snapshot||!latest||!scope||favoriteScope(latest,connectionOrigin)!==scope||saved.current?.scope!==scope||current.current.scope===null)return false;
  let stored:ReturnType<typeof read>|undefined;
  try{stored=read(scope);}catch{}
  const base=cleanFavorites(stored?.value??saved.current,latest);
  try{const next=parseFavorites(JSON.stringify(update(base,latest)),scope);publish(next,latest);if(stored){try{write(next,stored.raw);}catch{setStorageMessage('브라우저에 저장하지 못해 이번 화면에서만 유지합니다.');}}else setStorageMessage('브라우저 저장 형식을 확인하지 못해 이번 화면에서만 유지합니다. 기존 저장값은 덮어쓰지 않습니다.');return true;}
  catch(e){setStorageMessage(e instanceof Error?e.message:'즐겨찾기를 변경하지 못했습니다.');return false;}
 },[connectionOrigin,publish,read,write]);
 const toggle=useCallback((id:string,snapshot:ProjectPinSnapshot|undefined)=>{if(!favoriteScope(snapshot,connectionOrigin)){const latest=source.current;if(!latest||current.current.scope===null||reconcileProjectPins(current.current,snapshot).scope!==current.current.scope)return false;current.current=toggleProjectPin(current.current,id,latest);setState(current.current);return true;}return change(snapshot,(value,latest)=>({...value,pins:toggleProjectPin({...current.current,ids:value.pins},id,latest).ids}));},[change,connectionOrigin]);
 const bookmark=useCallback((entry:SessionBookmark,snapshot:FavoriteSnapshot|undefined)=>change(snapshot,(value,latest)=>toggleSavedBookmark(value,entry,latest)),[change]);
 const appearance=useCallback((id:string,name:string,color:string,snapshot:FavoriteSnapshot|undefined)=>change(snapshot,(value,latest)=>{const projects=latest.projects.filter(p=>p.id===id);if(projects.length!==1)throw Error('현재 프로젝트 참조를 확인하지 못했습니다.');return setProjectAppearance(value,projects[0],name,color);}),[change]);
 const canOpen=useCallback((id:string,snapshot:ProjectPinSnapshot|undefined)=>canOpenProjectPin(current.current,id,snapshot),[]);
 const canOpenBookmark=useCallback((entry:SessionBookmark,snapshot:FavoriteSnapshot|undefined)=>{const scope=favoriteScope(snapshot,connectionOrigin),latest=source.current,value=saved.current;return !!scope&&!!latest&&value?.scope===scope&&favoriteScope(latest,connectionOrigin)===scope&&value.bookmarks.some(b=>bookmarkKey(b)===bookmarkKey(entry))&&!!bookmarkAvailable(entry,latest);},[connectionOrigin]);
 useEffect(()=>{const changed=(event:StorageEvent)=>{const snapshot=source.current,scope=saved.current?.scope;if(!snapshot||!scope||current.current.scope===null)return;try{if(event.storageArea!==localStorage||event.key!==favoriteStorageKey(scope)&&event.key!==null)return;const stored=read(scope);if(stored.pending)return;pendingRaw.current=undefined;publish(cleanFavorites(stored.value,snapshot),snapshot);setStorageMessage('');}catch{setStorageMessage('다른 탭의 즐겨찾기 형식을 확인하지 못해 현재 화면을 유지합니다.');}};window.addEventListener('storage',changed);return()=>window.removeEventListener('storage',changed);},[publish,read]);
 return {state,clear,receive,toggle,canOpen,canOpenBookmark,favorites,storageMessage,connectionOrigin,bookmark,appearance};
}
export type ProjectPinsController=ReturnType<typeof useProjectPins>;
