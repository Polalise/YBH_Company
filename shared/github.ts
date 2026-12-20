export interface PullRequestRef{owner:string;repository:string;number:number;url:string}
export function parsePullRequest(value:unknown):PullRequestRef{
  if(typeof value!=='string'||value.length>500)throw Error('GitHub PR URL을 확인해 주세요.');
  let url:URL;try{url=new URL(value.trim());}catch{throw Error('GitHub PR URL을 확인해 주세요.');}
  const match=/^\/([a-zA-Z0-9-]+)\/([a-zA-Z0-9_.-]+)\/pull\/([1-9][0-9]{0,8})\/?$/.exec(url.pathname);
  if(url.protocol!=='https:'||url.hostname!=='github.com'||url.port||url.username||url.password||!match||['.','..'].includes(match[2]))throw Error('https://github.com/소유자/저장소/pull/번호 형식만 지원합니다.');
  return {owner:match[1],repository:match[2],number:Number(match[3]),url:`https://github.com/${match[1]}/${match[2]}/pull/${Number(match[3])}`};
}
export type CheckState='none'|'pending'|'failed'|'passed'|'not-run'|'unknown';
export const checkLabels:Record<CheckState,string>={none:'검사 없음',pending:'검사 대기·진행',failed:'검사 실패',passed:'수집한 검사 통과','not-run':'생략·중립 포함',unknown:'검사 미확인'};
export interface GitHubAnnotation{path:string;startLine:number;endLine:number;level:'NOTICE'|'WARNING'|'FAILURE';sourceUrl:string}
export interface GitHubCheck{name:string;status:string;conclusion?:string;url?:string;state:CheckState;annotations?:GitHubAnnotation[];annotationsLimited?:boolean}
export function validCheckAnnotations(value:unknown):value is GitHubAnnotation[]{
 return Array.isArray(value)&&value.length<=20&&value.every(a=>a&&typeof a==='object'&&typeof a.path==='string'&&a.path.length>0&&a.path.length<=1000&&!/[\p{Cc}\p{Cf}\\]/u.test(a.path)&&!a.path.startsWith('/')&&a.path.split('/').every((s:string)=>s&&s!=='.'&&s!=='..')&&Number.isSafeInteger(a.startLine)&&a.startLine>0&&Number.isSafeInteger(a.endLine)&&a.endLine>=a.startLine&&a.endLine<=10000000&&['NOTICE','WARNING','FAILURE'].includes(a.level)&&typeof a.sourceUrl==='string'&&/^https:\/\/github\.com\/[a-zA-Z0-9-]+\/[a-zA-Z0-9_.-]+\/blob\/(?:[a-f0-9]{40}|[a-f0-9]{64})\//.test(a.sourceUrl)&&!/[\p{Cc}\p{Cf}]/u.test(a.sourceUrl)&&!new URL(a.sourceUrl).search);
}
export interface CheckTarget{kind:'head'|'merge';sha:string;verified:boolean;limited:boolean;entries:GitHubCheck[]}
export interface PullRequestEvidence{
  url:string;number:number;repository:string;headSha:string;baseSha:string;baseBranch:string;headBranch:string;
  state:'OPEN'|'CLOSED'|'MERGED';draft:boolean;merged:boolean;mergedAt?:string;mergeSha?:string;
  checks:CheckTarget[];checksState:CheckState;
  review:{decision:'APPROVED'|'CHANGES_REQUESTED'|'REVIEW_REQUIRED'|null;requested:number|null;limited:boolean;currentApprovals:number;previousApprovals:number;changesRequested:number;previousChangesRequested:number};
}
export interface GitHubObservation{
  url:string;state:'ready'|'error';stale:boolean;checkedAt?:string;attemptedAt:string;refreshAfter:string;
  data?:PullRequestEvidence;error?:{code:string;message:string};
}
