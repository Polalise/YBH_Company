import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {favoriteScope,favoriteStorageKey,emptyFavorites,parseFavorites,cleanFavorites,bookmarkAvailable,toggleBookmark,setProjectAppearance,checkoutZones,type FavoriteSnapshot} from '../src/project-favorites.ts';
import {ProjectFavorites} from '../src/ProjectFavorites.tsx';
import {useProjectPins,type ProjectPinsController} from '../src/use-project-pins.ts';
import type {Project,Session} from '../shared/contracts.ts';
const at='2026-11-22T00:00:00Z',project=(id:string):Project=>({id,name:'같은 이름',root:'F:/private/'+id,floor:1,enabled:true,color:'#336ab1',exists:true,sessionCount:1});
const session=(id:string,projectId='p',provider:Session['provider']='codex'):Session=>({id,projectId,provider,title:'현재 표시 제목',checkout:'F:/private/checkout',phase:'active',activity:'reading',summary:'BODY_CANARY',version:'fixture',lastEventAt:at,lastObservedAt:at,activeTools:{}});
const snapshot=():FavoriteSnapshot=>({workspaceRoot:'F:/fixture',projects:[project('p'),project('q')],sessions:[session('s'),session('other','q','claude')],directory:{generation:'g1',revision:1,employees:[],links:[],notes:[]}});
const origin='http://127.0.0.1:4350',scope=favoriteScope(snapshot(),origin)!;
const storageKey=favoriteStorageKey(scope),bookmark={id:'s',provider:'codex',projectId:'p'} as const;

function withFavoriteStorage(run:(storage:Map<string,string>,failNextWrite:()=>void)=>void){
 const keys=['location','localStorage'] as const;
 const descriptors=keys.map(key=>Object.getOwnPropertyDescriptor(globalThis,key));
 const storage=new Map([[storageKey,JSON.stringify(emptyFavorites(scope))]]);
 let failWrite=false;
 Object.defineProperty(globalThis,'location',{configurable:true,value:{origin}});
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:(key:string)=>storage.get(key)??null,
  setItem:(key:string,value:string)=>{
   if(failWrite){failWrite=false;throw Error('write blocked');}
   storage.set(key,value);
  },
 }});
 try{run(storage,()=>{failWrite=true;});}
 finally{
  for(const [index,key] of keys.entries()){
   const descriptor=descriptors[index];
   if(descriptor)Object.defineProperty(globalThis,key,descriptor);
   else Reflect.deleteProperty(globalThis,key);
  }
 }
}

function loadedPins(data:FavoriteSnapshot){
 let controller:ProjectPinsController|undefined;
 function Probe(){controller=useProjectPins();return null;}
 renderToStaticMarkup(createElement(Probe));
 assert(controller);
 controller.receive(data);
 return controller;
}

test('a failed pin write survives a snapshot and is saved with the next bookmark edit',()=>withFavoriteStorage((storage,failNextWrite)=>{
 const data=snapshot(),pins=loadedPins(data);
 failNextWrite();
 assert(pins.toggle('p',data));
 assert(pins.canOpen('p',data));
 assert.deepEqual(parseFavorites(storage.get(storageKey)??null,scope).pins,[]);
 pins.receive(snapshot());
 assert(pins.canOpen('p',data));
 assert(pins.bookmark(bookmark,data));
 assert(pins.canOpen('p',data));
 assert(pins.canOpenBookmark(bookmark,data));
 const restored=loadedPins(data);
 assert(restored.canOpen('p',data));
 assert(restored.canOpenBookmark(bookmark,data));
}));

test('a newer valid tab save is the base for the next edit after a failed pin write',()=>withFavoriteStorage((storage,failNextWrite)=>{
 const data=snapshot(),pins=loadedPins(data);
 failNextWrite();
 assert(pins.toggle('p',data));
 storage.set(storageKey,JSON.stringify({...emptyFavorites(scope),pins:['q']}));
 assert(pins.bookmark(bookmark,data));
 assert.deepEqual(parseFavorites(storage.get(storageKey)??null,scope),{...emptyFavorites(scope),pins:['q'],bookmarks:[bookmark]});
}));

test('corrupt storage stays untouched while the tab keeps its unsaved edits',()=>withFavoriteStorage((storage,failNextWrite)=>{
 const data=snapshot(),pins=loadedPins(data);
 failNextWrite();
 assert(pins.toggle('p',data));
 storage.set(storageKey,'{');
 pins.receive(snapshot());
 assert(pins.bookmark(bookmark,data));
 assert(pins.canOpen('p',data));
 assert(pins.canOpenBookmark(bookmark,data));
 assert.equal(storage.get(storageKey),'{');
}));
test('favorite scopes separate exact origins/workspaces/generations and never use display names as identity',()=>{
 const base=snapshot();assert(scope);assert.notEqual(scope,favoriteScope(base,'http://127.0.0.1:4351'));assert.notEqual(scope,favoriteScope({...base,workspaceRoot:'F:/other'},origin));assert.notEqual(scope,favoriteScope({...base,directory:{...base.directory!,generation:'g2'}},origin));
 const named=structuredClone(base);named.projects.forEach(p=>p.name='renamed');assert.equal(favoriteScope(named,origin),scope);assert.equal(favoriteScope(base,'javascript:bad'),undefined);assert.equal(favoriteScope(base,origin+'/path'),undefined);assert.equal(favoriteScope({...base,workspaceRoot:'bad\u200b'},origin),undefined);assert.equal(favoriteScope({...base,directory:undefined},origin),undefined);
});
test('pins/bookmarks/personal appearance round-trip without retaining source titles, paths or output bodies',()=>{
 const source=snapshot();let value={...emptyFavorites(scope),pins:['p']};value=toggleBookmark(value,{id:'s',provider:'codex',projectId:'p'},source);value=setProjectAppearance(value,source.projects[0],'개인 이름','#aabbcc');
 const raw=JSON.stringify(value),restored=parseFavorites(raw,scope);assert.deepEqual(restored,value);assert.doesNotMatch(raw,/BODY_CANARY|현재 표시 제목|private|checkout/);assert.equal(restored.appearances[0].name,'개인 이름');assert(favoriteStorageKey(scope).startsWith('devspace:project-favorites:v1:'));
 assert.deepEqual(source,snapshot());
});
test('malformed/cross-scope/overlarge/duplicate records fail closed instead of being rewritten as valid favorites',()=>{
 const valid={...emptyFavorites(scope),pins:['p']};
 for(const change of [(v:any)=>v.version=2,(v:any)=>v.scope='other',(v:any)=>v.extra='private',(v:any)=>v.pins=['p','p'],(v:any)=>v.pins=['../p'],(v:any)=>v.bookmarks=[{id:'s',provider:'work',projectId:'p',raw:'secret'}],(v:any)=>v.appearances=[{projectId:'p',color:'url(secret)'}],(v:any)=>v.appearances=[{projectId:'p',name:'x\u202e'}]]){const v=structuredClone(valid);change(v);assert.throws(()=>parseFavorites(JSON.stringify(v),scope));}
 assert.throws(()=>parseFavorites('{',scope));assert.throws(()=>parseFavorites('x'.repeat(65537),scope));assert.deepEqual(parseFavorites(null,scope),emptyFavorites(scope));
});
test('bookmarks bind provider/project/unique public ID and retain absent references only as unavailable',()=>{
 const source=snapshot(),saved=toggleBookmark(emptyFavorites(scope),{id:'s',provider:'codex',projectId:'p'},source);
 for(const changed of [{...source,sessions:[]},{...source,sessions:[session('s','p','claude')]},{...source,sessions:[session('s','q')]},{...source,sessions:[session('s'),session('s')]}])assert.equal(bookmarkAvailable(saved.bookmarks[0],changed),undefined);
 assert.equal(cleanFavorites(saved,{...source,sessions:[]}).bookmarks.length,1);assert.equal(cleanFavorites(saved,{...source,projects:[project('q')]}).bookmarks.length,0);
 assert.throws(()=>toggleBookmark(emptyFavorites(scope),{id:'missing',provider:'codex',projectId:'p'},source));assert.deepEqual(toggleBookmark(saved,saved.bookmarks[0],{...source,sessions:[]}).bookmarks,[]);
});
test('project removal/ambiguity prunes pins and aliases by ID without merging identically named projects',()=>{
 const source=snapshot(),saved={...emptyFavorites(scope),pins:['p','q'],appearances:[{projectId:'p',name:'개인'}]};
 const changed=cleanFavorites(saved,{...source,projects:[project('q')]});assert.deepEqual(changed.pins,['q']);assert.deepEqual(changed.appearances,[]);
 assert.deepEqual(cleanFavorites(saved,{...source,projects:[project('p'),project('p'),project('q')]}).pins,['q']);assert.deepEqual(saved.pins,['p','q']);
});
test('checkout zones preserve project boundaries and exact recorded spellings without asserting host identity',()=>{
 const source=snapshot();source.sessions=[session('a'),session('b'),session('c','q'),{...session('d'),checkout:''},{...session('e'),checkout:'f:/private/checkout'}];
 const zones=checkoutZones(source);assert.equal(zones.length,4);assert.equal(zones.find(z=>z.projectId==='p'&&z.checkout==='F:/private/checkout')?.count,2);assert(zones.some(z=>z.checkout===null));assert.equal(zones.reduce((sum,z)=>sum+z.count,0),5);
});
test('personal display has explicit bounded reset and does not rename original project metadata',()=>{
 const source=snapshot(),before=structuredClone(source.projects[0]),value=setProjectAppearance(emptyFavorites(scope),source.projects[0],'  개인  ','#AABBCC');assert.equal(value.appearances[0].name,'개인');assert.deepEqual(source.projects[0],before);
 assert.throws(()=>setProjectAppearance(value,source.projects[0],'x'.repeat(61),'#aabbcc'));assert.throws(()=>setProjectAppearance(value,source.projects[0],'x','rgba(0,0,0,0)'));assert.deepEqual(setProjectAppearance(value,source.projects[0],'','').appearances,[]);
});
test('SSR offers explicit controls, labels stored scope as unauthenticated machine metadata and performs no actions',()=>{
 let actions=0;const data=snapshot(),favorites=toggleBookmark(emptyFavorites(scope),{id:'s',provider:'codex',projectId:'p'},data),controller={favorites,connectionOrigin:origin,storageMessage:'',bookmark:()=>{actions++;return true;},appearance:()=>{actions++;return true;}} as unknown as ProjectPinsController;
 const html=renderToStaticMarkup(createElement(ProjectFavorites,{controller,snapshot:data,onOpenBookmark:()=>{actions++;return true;}}));assert.equal(actions,0);assert.match(html,/머신 ID 미제공/);assert.match(html,/북마크 세션 열기/);assert.match(html,/type="color"/);assert.doesNotMatch(html,/BODY_CANARY|<script/);
});
