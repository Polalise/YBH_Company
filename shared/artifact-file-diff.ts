import type {ArtifactFileEvidence} from './artifact-file-evidence.ts';
import type {FilePullRequestEvidence} from './file-pr-evidence.ts';
export interface FileDiffHunk {oldStart:number;oldLines:number;newStart:number;newLines:number}
export type ArtifactFileDiff={state:'unavailable';reason:'file-or-pr-unconfirmed'|'local-history-unavailable'|'bounded-diff-unavailable'}|{state:'ready';basis:'local-merge-base';observedBase:string;base:string;head:string;relativePath:string;headBlob:string;baseBlob?:string;oldLines:number;newLines:number;hunks:FileDiffHunk[]};
const sha=(v:unknown)=>typeof v==='string'&&/^([a-f0-9]{40}|[a-f0-9]{64})$/.test(v);
const count=(v:unknown,min=0,max=1500)=>Number.isSafeInteger(v)&&Number(v)>=min&&Number(v)<=max;
export function validArtifactFileDiff(v:any,file:ArtifactFileEvidence,pr:FilePullRequestEvidence):v is ArtifactFileDiff{
 if(!v||typeof v!=='object'||Array.isArray(v))return false;
 if(v.state==='unavailable')return Object.keys(v).length===2&&['file-or-pr-unconfirmed','local-history-unavailable','bounded-diff-unavailable'].includes(v.reason);
 if(v.state!=='ready'||v.basis!=='local-merge-base'||pr.previous||pr.headComparison!=='same'||file.headFile.state!=='same-bytes'||!sha(v.base)||v.head!==file.head||v.observedBase!==pr.observedBase||!sha(v.observedBase)||v.headBlob!==file.headFile.blob||v.relativePath!==file.relativePath||(v.baseBlob!==undefined&&!sha(v.baseBlob))||!count(v.oldLines)||!count(v.newLines,1)||v.newLines!==file.lines||!Array.isArray(v.hunks)||v.hunks.length>50)return false;
 let oldEnd=0,newEnd=0;
 for(const h of v.hunks){if(!h||!count(h.oldStart)||!count(h.oldLines)||!count(h.newStart)||!count(h.newLines)||h.oldLines+h.newLines===0||(h.oldLines>0&&(h.oldStart<1||h.oldStart+h.oldLines-1>v.oldLines))||(h.newLines>0&&(h.newStart<1||h.newStart+h.newLines-1>v.newLines))||h.oldStart<oldEnd||h.newStart<newEnd||h.oldStart>v.oldLines||h.newStart>v.newLines)return false;oldEnd=h.oldStart+h.oldLines;newEnd=h.newStart+h.newLines;}
 return true;
}
export function fileDiffLineUrl(repository:string,commit:string,relativePath:string,start:number,lines:number):string|undefined{
 if(!/^[a-z0-9_.-]+\/[a-z0-9_.-]+$/i.test(repository)||!sha(commit)||!relativePath||relativePath.split('/').some(p=>!p||p==='.'||p==='..'||/[\\\p{Cc}\p{Cf}]/u.test(p))||!count(start,1)||!count(lines,1)||start+lines-1>1500)return;
 return 'https://github.com/'+repository+'/blob/'+commit+'/'+relativePath.split('/').map(encodeURIComponent).join('/')+'#L'+start+(lines>1?'-L'+(start+lines-1):'');
}
