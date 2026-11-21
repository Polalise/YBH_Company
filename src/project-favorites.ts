import type {Project,Session} from '../shared/contracts.ts';
import {pinnableProjects,type ProjectPinSnapshot} from './project-pins.ts';

export type FavoriteSnapshot=ProjectPinSnapshot&{sessions?:readonly Session[]};
export interface SessionBookmark {id:string;provider:'codex'|'claude'|'work';projectId:string}
export interface ProjectAppearance {projectId:string;name?:string;color?:string}
export interface ProjectFavorites {version:1;scope:string;pins:string[];bookmarks:SessionBookmark[];appearances:ProjectAppearance[]}
export const FAVORITE_BOOKMARK_LIMIT=30,FAVORITE_BYTES=64*1024;
const object=(value:unknown):value is Record<string,unknown>=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const safe=(value:unknown,max:number):value is string=>typeof value==='string'&&value.length>0&&value.length<=max&&value.trim()===value&&!/[\p{Cc}\p{Cf}]/u.test(value);
const projectId=(value:unknown):value is string=>safe(value,200)&&/^[a-z0-9_-]+$/.test(value)&&value!=='all';
export const bookmarkKey=(value:SessionBookmark)=>JSON.stringify([value.provider,value.projectId,value.id]);
export function favoriteScope(snapshot:FavoriteSnapshot|undefined,origin:string):string|undefined{
 const generation=snapshot?.directory?.generation;if(!snapshot||!safe(snapshot.workspaceRoot,4096)||!safe(generation,200))return;
 try{const url=new URL(origin);if(!['http:','https:'].includes(url.protocol)||url.origin!==origin)return;}catch{return;}
 return JSON.stringify([origin,snapshot.workspaceRoot,generation]);
}
export function favoriteStorageKey(scope:string){if(!safe(scope,8192))throw Error('즐겨찾기 연결 범위를 확인하지 못했습니다.');return 'devspace:project-favorites:v1:'+encodeURIComponent(scope);}
export const emptyFavorites=(scope:string):ProjectFavorites=>({version:1,scope,pins:[],bookmarks:[],appearances:[]});
export function parseFavorites(raw:string|null,scope:string):ProjectFavorites{
 favoriteStorageKey(scope);if(raw===null)return emptyFavorites(scope);
 if(new TextEncoder().encode(raw).length>FAVORITE_BYTES)throw Error('저장된 즐겨찾기 크기를 확인하지 못했습니다.');
 let value:unknown;try{value=JSON.parse(raw);}catch{throw Error('저장된 즐겨찾기 형식을 확인하지 못했습니다.');}
 if(!object(value)||Object.keys(value).some(k=>!['version','scope','pins','bookmarks','appearances'].includes(k))||value.version!==1||value.scope!==scope||!Array.isArray(value.pins)||value.pins.length>20||value.pins.some(id=>!projectId(id))||new Set(value.pins).size!==value.pins.length||!Array.isArray(value.bookmarks)||value.bookmarks.length>FAVORITE_BOOKMARK_LIMIT||!Array.isArray(value.appearances)||value.appearances.length>100)throw Error('저장된 즐겨찾기의 범위·상한을 확인하지 못했습니다.');
 const bookmarks=new Set<string>(),appearances=new Set<string>();
 for(const entry of value.bookmarks){if(!object(entry)||Object.keys(entry).some(k=>!['id','provider','projectId'].includes(k))||!safe(entry.id,1000)||!['codex','claude','work'].includes(entry.provider as string)||!projectId(entry.projectId))throw Error('세션 북마크 형식을 확인하지 못했습니다.');const key=bookmarkKey(entry as unknown as SessionBookmark);if(bookmarks.has(key))throw Error('중복 세션 북마크를 확인하지 못했습니다.');bookmarks.add(key);}
 for(const entry of value.appearances){if(!object(entry)||Object.keys(entry).some(k=>!['projectId','name','color'].includes(k))||!projectId(entry.projectId)||appearances.has(entry.projectId)||entry.name!==undefined&&!safe(entry.name,60)||entry.color!==undefined&&(typeof entry.color!=='string'||!/^#[a-f0-9]{6}$/i.test(entry.color)))throw Error('개인 표시 이름·색을 확인하지 못했습니다.');appearances.add(entry.projectId);}
 return value as unknown as ProjectFavorites;
}
export function favoriteSessions(snapshot:FavoriteSnapshot|undefined):Session[]{
 if(!snapshot||!Array.isArray(snapshot.sessions)||snapshot.sessions.length>5000)return [];
 const projects=new Set(pinnableProjects(snapshot).map(p=>p.id)),counts=new Map<string,number>();
 for(const s of snapshot.sessions)if(s&&safe(s.id,1000))counts.set(s.id,(counts.get(s.id)||0)+1);
 return snapshot.sessions.filter(s=>s&&safe(s.id,1000)&&counts.get(s.id)===1&&projects.has(s.projectId)&&['codex','claude','work'].includes(s.provider as string));
}
export function bookmarkAvailable(bookmark:SessionBookmark,snapshot:FavoriteSnapshot|undefined):Session|undefined{return favoriteSessions(snapshot).find(s=>s.id===bookmark.id&&s.provider===bookmark.provider&&s.projectId===bookmark.projectId);}
export function cleanFavorites(value:ProjectFavorites,snapshot:FavoriteSnapshot):ProjectFavorites{
 const projects=new Set(pinnableProjects(snapshot).map(p=>p.id));
 return {...value,pins:value.pins.filter(id=>projects.has(id)),appearances:value.appearances.filter(p=>projects.has(p.projectId)),bookmarks:value.bookmarks.filter(b=>projects.has(b.projectId))};
}
export function toggleBookmark(value:ProjectFavorites,bookmark:SessionBookmark,snapshot:FavoriteSnapshot):ProjectFavorites{
 const key=bookmarkKey(bookmark),exists=value.bookmarks.some(b=>bookmarkKey(b)===key);
 if(exists)return {...value,bookmarks:value.bookmarks.filter(b=>bookmarkKey(b)!==key)};
 if(!bookmarkAvailable(bookmark,snapshot))throw Error('현재 목록의 유일한 세션 참조를 확인하지 못했습니다.');
 if(value.bookmarks.length>=FAVORITE_BOOKMARK_LIMIT)throw Error('세션 북마크는 최대 30개입니다.');
 return {...value,bookmarks:[...value.bookmarks,{id:bookmark.id,provider:bookmark.provider,projectId:bookmark.projectId}]};
}
export function setProjectAppearance(value:ProjectFavorites,project:Project,name:string,color:string):ProjectFavorites{
 const title=name.trim().normalize('NFC');if(title&&!safe(title,60)||color&&!/^#[a-f0-9]{6}$/i.test(color))throw Error('개인 이름은 60자 이내, 색은 #RRGGBB로 입력하세요.');
 const existing=value.appearances.filter(p=>p.projectId!==project.id);
 if(!title&&!color)return {...value,appearances:existing};
 if(existing.length>=100)throw Error('개인 표시 설정의 상한을 확인하세요.');
 return {...value,appearances:[...existing,{projectId:project.id,...(title?{name:title}:{}),...(color?{color}: {})}]};
}
/** Display grouping only: exact project and recorded checkout, never host/session identity. */
export function checkoutZones(snapshot:FavoriteSnapshot|undefined){
 const groups=new Map<string,{projectId:string;checkout:string|null;count:number}>();
 for(const s of favoriteSessions(snapshot)){const checkout=safe(s.checkout,4096)?s.checkout:null,key=JSON.stringify([s.projectId,checkout]);const group=groups.get(key)||{projectId:s.projectId,checkout,count:0};group.count++;groups.set(key,group);}
 return [...groups.values()];
}
