import {FILE_DIFF_LIMITS,validFileDiffHunks,type FileDiffHold,type FileDiffHunk,type TaskFileDiff} from '../shared/task-file-diff.ts';
export type GitRead=(root:string,args:string[],maxBuffer?:number)=>Promise<Buffer>;
const oid=/^([a-f0-9]{40}|[a-f0-9]{64})$/;
const unavailable=(reason:FileDiffHold):TaskFileDiff=>({state:'unavailable',reason});
/** Parse only bounded positions, discard all source lines and optional hunk function names. */
export function parseFileDiffHunks(patch:string,oldLines:number,newLines:number):FileDiffHunk[]{
 if(Buffer.byteLength(patch)>FILE_DIFF_LIMITS.patchBytes||patch.includes('\0'))throw Error('Unsupported diff');
 const hunks:FileDiffHunk[]=[];let oldCount=0,newCount=0,active:FileDiffHunk|undefined;
 const finish=()=>{if(active&&(oldCount!==active.oldLines||newCount!==active.newLines))throw Error('Incomplete hunk');};
 for(const line of patch.split('\n')){
  const match=/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(line);
  if(match){finish();active={oldStart:Number(match[1]),oldLines:Number(match[2]??1),newStart:Number(match[3]),newLines:Number(match[4]??1)};oldCount=0;newCount=0;hunks.push(active);if(hunks.length>FILE_DIFF_LIMITS.hunks)throw Error('Too many hunks');}
  else if(active){if(line.startsWith('-'))oldCount++;else if(line.startsWith('+'))newCount++;else if(line.startsWith(' ')){oldCount++;newCount++;}else if(line!==''&&!line.startsWith('\\ '))throw Error('Unsupported hunk');}
 }
 finish();
 if(!validFileDiffHunks(hunks,oldLines,newLines))throw Error('Invalid hunk range');
 return hunks;
}
async function blob(git:GitRead,root:string,commit:string,relativePath:string):Promise<{oid?:string;lines:number}>{
 const row=(await git(root,['ls-tree','-z',commit,'--',':(literal)'+relativePath])).toString('utf8');
 if(!row)return {lines:0};
 const match=/^(100644|100755) blob ([a-f0-9]{40}|[a-f0-9]{64})\t/.exec(row);
 if(!match||row.slice(match[0].length)!==relativePath+'\0')throw Error('Unsupported file');
 const size=Number((await git(root,['cat-file','-s',match[2]])).toString('utf8').trim());if(!Number.isSafeInteger(size)||size<0||size>FILE_DIFF_LIMITS.bytes)throw Error('File bound');
 const bytes=await git(root,['cat-file','blob',match[2]],FILE_DIFF_LIMITS.bytes+1);if(bytes.length!==size||bytes.includes(0))throw Error('Unsupported bytes');
 const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes),lines=text?text.split('\n').length:0;if(lines>FILE_DIFF_LIMITS.lines)throw Error('Line bound');
 return {oid:match[2],lines};
}
async function singleMergeBase(git:GitRead,root:string,observedBase:string,head:string):Promise<string|undefined>{
 try{if((await git(root,['config','--get-regexp','^(extensions[.]partialclone|remote[.].*[.]promisor)$'])).length)return;}catch(error){if((error as {code?:unknown}).code!==1)return;}
 try{
  if((await git(root,['rev-parse','--is-shallow-repository'])).toString('utf8').trim()!=='false')return;
  const bases=(await git(root,['merge-base','--all',observedBase,head])).toString('utf8').trim().split('\n');
  return bases.length===1&&oid.test(bases[0])?bases[0]:undefined;
 }catch{return;}
}
/** One explicitly selected HEAD blob against the single local merge base. No fetch, working-tree diff driver or rename inference. */
export async function inspectTaskFileDiff(git:GitRead,root:string,input:{path:string;head:string;headBlob?:string;observedBase?:string}):Promise<TaskFileDiff>{
 const {path,head,headBlob,observedBase}=input;
 if(!oid.test(head)||!headBlob||!oid.test(headBlob)||!observedBase||!oid.test(observedBase))return unavailable('file-or-pr-unconfirmed');
 const base=await singleMergeBase(git,root,observedBase,head);if(!base)return unavailable('local-history-unavailable');
 try{
  const old=await blob(git,root,base,path),next=await blob(git,root,head,path);
  if(next.oid!==headBlob)return unavailable('file-or-pr-unconfirmed');if(!next.lines)return unavailable('bounded-diff-unavailable');
  const patch=(await git(root,['diff','--no-ext-diff','--no-textconv','--no-color','--no-renames','--no-relative','--unified=0','--inter-hunk-context=0','--diff-algorithm=myers','--output-indicator-new=+','--output-indicator-old=-','--output-indicator-context= ','--src-prefix=a/','--dst-prefix=b/',base,head,'--',':(literal)'+path],FILE_DIFF_LIMITS.patchBytes+1)).toString('utf8');
  const hunks=parseFileDiffHunks(patch,old.lines,next.lines);
  if(!hunks.length&&old.oid!==next.oid)return unavailable('bounded-diff-unavailable');
  return {state:'ready',basis:'local-merge-base',observedBase,base,head,headBlob,...(old.oid?{baseBlob:old.oid}:{}),oldLines:old.lines,newLines:next.lines,hunks};
 }catch{return unavailable('bounded-diff-unavailable');}
}
