import type {NavigationTarget} from './navigation-focus.ts';
export type NavigationActionId=Exclude<NavigationTarget,'history-session'>;
export interface NavigationAction {readonly id:NavigationActionId;readonly label:string;readonly keywords:string}
export const NAVIGATION_ACTION_QUERY_LIMIT=80;
const actions:readonly NavigationAction[]=Object.freeze([
 {id:'project',label:'프로젝트 선택 제어로 초점 이동',keywords:'프로젝트 project select focus'},
 {id:'session-search',label:'세션 검색 제어로 초점 이동',keywords:'세션 직원 검색 session employee search focus'},
 {id:'task-board',label:'현재 보이는 작업 보드로 초점 이동',keywords:'작업 카드 보드 task card board focus'},
 {id:'attention',label:'보관 주의 사건 영역으로 초점 이동',keywords:'보관 주의 사건 주의함 attention incident focus'},
 {id:'history-region',label:'현재 보이는 과거 활동 조회·인계 영역으로 초점 이동',keywords:'기록 과거 활동 조회 인계 history handoff focus'},
].map(action=>Object.freeze(action as NavigationAction)));
export type NavigationActionSearch={kind:'ready';actions:readonly NavigationAction[]}|{kind:'invalid';actions:readonly [];reason:'type'|'length'|'controls'};
/** Fixed native focus actions only. Never searches sessions, projects, history, files or executable commands. */
export function searchNavigationActions(query:unknown):NavigationActionSearch{
 if(typeof query!=='string')return {kind:'invalid',actions:[],reason:'type'};
 if(query.length>NAVIGATION_ACTION_QUERY_LIMIT)return {kind:'invalid',actions:[],reason:'length'};
 if(/[\p{Cc}\p{Cf}]/u.test(query))return {kind:'invalid',actions:[],reason:'controls'};
 const words=query.normalize('NFC').toLowerCase().trim().split(/\s+/u).filter(Boolean);
 return {kind:'ready',actions:actions.filter(action=>{const text=(action.label+' '+action.keywords).normalize('NFC').toLowerCase();return words.every(word=>text.includes(word));})};
}
