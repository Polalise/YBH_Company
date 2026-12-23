import type {EvidenceFile,TaskFileEvidence} from './task-evidence.ts';
export const FILE_DIFF_LIMITS={bytes:32768,lines:1500,hunks:50,patchBytes:65536} as const;
export interface FileDiffHunk {oldStart:number;oldLines:number;newStart:number;newLines:number}
export type FileDiffHold='file-or-pr-unconfirmed'|'local-history-unavailable'|'bounded-diff-unavailable';
export type TaskFileDiff={state:'unavailable';reason:FileDiffHold}|{state:'ready';basis:'local-merge-base';observedBase:string;base:string;head:string;headBlob:string;baseBlob?:string;oldLines:number;newLines:number;hunks:FileDiffHunk[]};
/** Local one-off reply. It carries positions and Git object IDs only, never file text. */
export interface TaskFileDiffReceipt {version:1;taskId:string;taskRevision:number;captureId:string;path:string;diff:TaskFileDiff}
const plain=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const only=(v:Record<string,unknown>,keys:string[])=>Object.keys(v).every(k=>keys.includes(k));
const sha=(v:unknown):v is string=>typeof v==='string'&&/^([a-f0-9]{40}|[a-f0-9]{64})$/.test(v);
const count=(v:unknown,min=0):v is number=>Number.isSafeInteger(v)&&Number(v)>=min&&Number(v)<=FILE_DIFF_LIMITS.lines;
export function validFileDiffHunks(value:unknown,oldLines:number,newLines:number):value is FileDiffHunk[]{
 if(!Array.isArray(value)||value.length>FILE_DIFF_LIMITS.hunks)return false;
 let oldEnd=0,newEnd=0;
 for(const h of value as unknown[]){
  if(!plain(h)||!only(h,['oldStart','oldLines','newStart','newLines'])||!count(h.oldStart)||!count(h.oldLines)||!count(h.newStart)||!count(h.newLines)||h.oldLines+h.newLines===0)return false;
  if(h.oldLines>0&&(h.oldStart<1||h.oldStart+h.oldLines-1>oldLines)||h.newLines>0&&(h.newStart<1||h.newStart+h.newLines-1>newLines)||h.oldStart<oldEnd||h.newStart<newEnd||h.oldStart>oldLines||h.newStart>newLines)return false;
  oldEnd=h.oldStart+h.oldLines;newEnd=h.newStart+h.newLines;
 }
 return true;
}
export function isTaskFileDiffReceipt(value:unknown,capture:TaskFileEvidence,file:EvidenceFile,taskRevision:number):value is TaskFileDiffReceipt{
 if(!plain(value)||!only(value,['version','taskId','taskRevision','captureId','path','diff'])||value.version!==1||value.taskId!==capture.taskId||value.taskRevision!==taskRevision||value.captureId!==capture.id||value.path!==file.path||!plain(value.diff))return false;
 const d=value.diff;
 if(d.state==='unavailable')return only(d,['state','reason'])&&['file-or-pr-unconfirmed','local-history-unavailable','bounded-diff-unavailable'].includes(d.reason as string);
 return d.state==='ready'&&only(d,['state','basis','observedBase','base','head','headBlob','baseBlob','oldLines','newLines','hunks'])&&d.basis==='local-merge-base'&&file.matchesCommit&&sha(d.observedBase)&&sha(d.base)&&d.head===capture.head&&sha(d.headBlob)&&d.headBlob===file.commitBlob&&(d.baseBlob===undefined||sha(d.baseBlob))&&count(d.oldLines)&&count(d.newLines,1)&&validFileDiffHunks(d.hunks,d.oldLines,d.newLines)&&(d.hunks.length?d.baseBlob!==d.headBlob:d.baseBlob===d.headBlob&&d.oldLines===d.newLines);
}
export function fileDiffLineUrl(repository:string,commit:string,relativePath:string,start:number,lines:number):string|undefined{
 if(!/^[a-z0-9_.-]+\/[a-z0-9_.-]+$/i.test(repository)||!sha(commit)||!relativePath||relativePath.split('/').some(p=>!p||p==='.'||p==='..'||/[\\\p{Cc}\p{Cf}]/u.test(p))||!count(start,1)||!count(lines,1)||start+lines-1>FILE_DIFF_LIMITS.lines)return;
 return 'https://github.com/'+repository+'/blob/'+commit+'/'+relativePath.split('/').map(encodeURIComponent).join('/')+'#L'+start+(lines>1?'-L'+(start+lines-1):'');
}
