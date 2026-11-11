import type {ArtifactFileEvidence} from '../shared/artifact-file-evidence.ts';
import type {FilePullRequestEvidence} from '../shared/file-pr-evidence.ts';
import type {ArtifactFileDiff,FileDiffHunk} from '../shared/artifact-file-diff.ts';
import {artifactGitRead as git} from './artifact-file-evidence.ts';
const oid=/^([a-f0-9]{40}|[a-f0-9]{64})$/;
const unavailable=(reason:'file-or-pr-unconfirmed'|'local-history-unavailable'|'bounded-diff-unavailable'):ArtifactFileDiff=>({state:'unavailable',reason});
/** Parse only bounded positions, discard all source lines and optional hunk function names. */
export function parseFileDiffHunks(patch:string,oldLines:number,newLines:number):FileDiffHunk[]{
 if(Buffer.byteLength(patch)>65536||patch.includes('\0'))throw Error('Unsupported diff');
 const hunks:FileDiffHunk[]=[];let oldCount=0,newCount=0,active:FileDiffHunk|undefined;
 const finish=()=>{if(active&&(oldCount!==active.oldLines||newCount!==active.newLines))throw Error('Incomplete hunk');};
 for(const line of patch.split('\n')){
  const match=/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(?:.*)$/.exec(line);
  if(match){finish();active={oldStart:Number(match[1]),oldLines:match[2]===undefined?1:Number(match[2]),newStart:Number(match[3]),newLines:match[4]===undefined?1:Number(match[4])};oldCount=0;newCount=0;hunks.push(active);if(hunks.length>50)throw Error('Too many hunks');}
  else if(active){if(line.startsWith('-'))oldCount++;else if(line.startsWith('+'))newCount++;else if(line.startsWith(' ')){oldCount++;newCount++;}else if(line!==''&&!line.startsWith('\\ No newline at end of file'))throw Error('Unsupported hunk');}
 }
 finish();
 let oldEnd=0,newEnd=0;
 for(const h of hunks){if(![h.oldStart,h.oldLines,h.newStart,h.newLines].every(Number.isSafeInteger)||h.oldLines+h.newLines===0||h.oldStart<oldEnd||h.newStart<newEnd||h.oldStart>oldLines||h.newStart>newLines||h.oldLines>0&&(h.oldStart<1||h.oldStart+h.oldLines-1>oldLines)||h.newLines>0&&(h.newStart<1||h.newStart+h.newLines-1>newLines))throw Error('Invalid hunk range');oldEnd=h.oldStart+h.oldLines;newEnd=h.newStart+h.newLines;}
 return hunks;
}
async function blob(root:string,commit:string,relativePath:string):Promise<{oid?:string;lines:number}>{
 const row=await git(root,['ls-tree','-z',commit,'--',':(literal)'+relativePath]);
 if(!row)return {lines:0};
 const match=/^(100644|100755) blob ([a-f0-9]{40}|[a-f0-9]{64})\t/.exec(row);
 if(!match||row.slice(match[0].length)!==relativePath+'\0')throw Error('Unsupported file');
 const size=Number(await git(root,['cat-file','-s',match[2]]));if(!Number.isSafeInteger(size)||size<0||size>32768)throw Error('File bound');
 const bytes:Buffer=await git(root,['cat-file','blob',match[2]],true);if(bytes.length!==size||bytes.includes(0))throw Error('Unsupported bytes');
 const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes),lines=text?text.split('\n').length:0;if(lines>1500)throw Error('Line bound');
 return {oid:match[2],lines};
}
export async function inspectArtifactFileDiff(file:ArtifactFileEvidence,pr:FilePullRequestEvidence):Promise<ArtifactFileDiff>{
 if(pr.previous||pr.headComparison!=='same'||pr.observedHead!==file.head||!oid.test(pr.observedBase||'')||file.headFile.state!=='same-bytes'||!oid.test(file.headFile.blob||''))return unavailable('file-or-pr-unconfirmed');
 const root=file.checkout;
 try{
  // No lazy fetch, replacement refs, working-tree diff drivers, or renamed path inference.
  if(await git(root,['config','--get-regexp','^(extensions[.]partialclone|remote[.].*[.]promisor)$'],false,true)||await git(root,['rev-parse','--is-shallow-repository'])!=='false')return unavailable('local-history-unavailable');
  const bases=(await git(root,['merge-base','--all',pr.observedBase!,file.head])).split('\n');if(bases.length!==1||!oid.test(bases[0]))return unavailable('local-history-unavailable');
  const base=bases[0],old=await blob(root,base,file.relativePath),head=await blob(root,file.head,file.relativePath);if(head.oid!==file.headFile.blob||head.lines!==file.lines)return unavailable('file-or-pr-unconfirmed');
  const patch=await git(root,['diff','--no-ext-diff','--no-textconv','--no-color','--no-renames','--no-relative','--unified=0','--inter-hunk-context=0','--diff-algorithm=myers','--output-indicator-new=+','--output-indicator-old=-','--output-indicator-context= ','--src-prefix=a/','--dst-prefix=b/',base,file.head,'--',':(literal)'+file.relativePath]);
  const hunks=parseFileDiffHunks(patch,old.lines,head.lines);
  if(!hunks.length&&old.oid!==head.oid)return unavailable('bounded-diff-unavailable');
  return {state:'ready',basis:'local-merge-base',observedBase:pr.observedBase!,base,head:file.head,relativePath:file.relativePath,headBlob:head.oid!,...(old.oid?{baseBlob:old.oid}:{}),oldLines:old.lines,newLines:head.lines,hunks};
 }catch{return unavailable('bounded-diff-unavailable');}
}
