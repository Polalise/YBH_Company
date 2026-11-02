import {checkLabels,type GitHubCheck} from '../shared/github.ts';
export const CHECK_DISPLAY_STEP=10,CHECK_DISPLAY_MAX=100;
export type CheckEntryWindow={available:false}|{available:true;total:number;shown:number;hidden:number;moreLimit:number};
const text=(v:unknown,max:number,min=0)=>typeof v==='string'&&v.length>=min&&v.length<=max&&!/[\p{Cc}\p{Cf}]/u.test(v);
const link=(v:unknown)=>{if(v===undefined)return true;if(typeof v!=='string'||!v||/[\p{Cc}\p{Cf}]/u.test(v))return false;try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash;}catch{return false;}};
/** Display bounds for the received list, not a new check aggregation or execution verdict. */
export function checkEntryWindow(entries:readonly GitHubCheck[],limit:number):CheckEntryWindow{
 if(!Array.isArray(entries)||entries.length>CHECK_DISPLAY_MAX||!Number.isSafeInteger(limit)||limit<CHECK_DISPLAY_STEP||limit>CHECK_DISPLAY_MAX||limit%CHECK_DISPLAY_STEP!==0||!entries.every(e=>e&&text(e.name,300,1)&&text(e.status,60)&&(e.conclusion===undefined||text(e.conclusion,60))&&typeof e.state==='string'&&Object.prototype.hasOwnProperty.call(checkLabels,e.state)&&link(e.url)))return {available:false};
 const shown=Math.min(entries.length,limit);return {available:true,total:entries.length,shown,hidden:entries.length-shown,moreLimit:Math.min(CHECK_DISPLAY_MAX,limit+CHECK_DISPLAY_STEP)};
}
