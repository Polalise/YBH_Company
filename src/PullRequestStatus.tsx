import {useEffect,useRef,useState} from 'react';
import {ExternalLink,RefreshCw} from 'lucide-react';
import {checkLabels,parsePullRequest,type GitHubObservation,type PullRequestEvidence} from '../shared/github.ts';
import './pull-request.css';
import {ArtifactPullRequestComparison,ArtifactCheckTargetComparison} from './ArtifactPullRequestComparison.tsx';

const date=(at?:string)=>at&&Number.isFinite(Date.parse(at))?new Date(at).toLocaleString('ko-KR'):'확인 이력 없음';
function reviewLabel(review:PullRequestEvidence['review']){
  if(review.decision==='APPROVED')return 'GitHub 승인 판정';if(review.decision==='CHANGES_REQUESTED')return 'GitHub 변경 요청';if(review.decision==='REVIEW_REQUIRED')return 'GitHub 리뷰 대기';
  if(review.changesRequested||review.previousChangesRequested)return '변경 요청 기록';if(review.requested)return '리뷰 요청 대기';if(review.currentApprovals)return '현재 head 승인 기록';if(review.previousApprovals)return '이전 커밋 승인 기록';return review.limited?'리뷰 미확인':'리뷰 기록 없음';
}
export function PullRequestStatus({taskId,url,artifactVersion}:{taskId:string;url:string;artifactVersion?:string}){
  const [observation,setObservation]=useState<GitHubObservation|null>(null),[busy,setBusy]=useState(false),[auto,setAuto]=useState(false),[now,setNow]=useState(Date.now());
  const request=useRef<AbortController|null>(null),loading=useRef(false);
  // aria-disabled preserves native button focus; the synchronous ref blocks every activation while busy.
  const load=async(force:boolean)=>{if(loading.current)return;loading.current=true;setBusy(true);const controller=new AbortController();request.current=controller;
    try{const response=await fetch(`/api/github?taskId=${encodeURIComponent(taskId)}${force?'&refresh=1':''}`,{signal:controller.signal});
      if(!response.ok){let message='GitHub 상태를 읽지 못했습니다.';try{const body=await response.json();if(typeof body.error==='string')message=body.error;}catch{}throw Error(message);}
      const next=await response.json() as GitHubObservation;if(next.url!==url||!['ready','error'].includes(next.state))throw Error('PR 관측 응답의 연결을 확인하지 못했습니다.');
      if(!controller.signal.aborted){setObservation(next);setNow(Date.now());}
    }catch(error){if(controller.signal.aborted)return;setObservation(previous=>({...previous,url,state:'error',stale:true,attemptedAt:new Date().toISOString(),refreshAfter:new Date(Date.now()+10000).toISOString(),error:{code:'network',message:error instanceof Error?error.message:'연결을 확인해 주세요.'}}));}
    finally{if(request.current===controller){loading.current=false;setBusy(false);}}
  };
  const latestLoad=useRef(load);latestLoad.current=load;
  useEffect(()=>()=>{request.current?.abort();},[]);
  useEffect(()=>{if(!observation)return;const timer=setInterval(()=>setNow(Date.now()),10000);return()=>clearInterval(timer);},[!!observation]);
  useEffect(()=>{if(!auto)return;const update=()=>{if(!document.hidden)void latestLoad.current(false);};update();const timer=setInterval(update,60000);document.addEventListener('visibilitychange',update);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',update);};},[auto]);
  const data=observation?.data,stale=!!observation&&(observation.stale||!observation.checkedAt||now-Date.parse(observation.checkedAt)>=60000),previous=stale||busy;
  let safeUrl:string|undefined;try{safeUrl=parsePullRequest(url).url;}catch{}
  return <section className="pr-status" aria-label="GitHub PR 관측">
    <div className="pr-heading"><h4>GitHub PR · 관측 결과</h4>{safeUrl?<a href={safeUrl} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">PR 원문<ExternalLink size={14}/></a>:<span>PR URL 확인 필요</span>}</div>
    <div className="pr-controls"><button type="button" className="board-link" aria-disabled={busy} aria-busy={busy} onClick={()=>void load(true)}><RefreshCw size={15}/>{busy?'GitHub 조회 중…':'GitHub 상태 새로고침'}</button><label><input type="checkbox" checked={auto} onChange={e=>setAuto(e.target.checked)}/>화면이 보일 때 60초마다 조회</label></div>
    <p className="pr-caption" role="status">{busy?'조회 중 · 기존 결과는 이전 조회입니다.':!observation?'아직 조회하지 않았습니다.':previous?'마지막 확인 결과 · 최신 상태 미확인':'확인 시각 기준 결과'} · {date(observation?.checkedAt)}</p>
    {observation?.error&&<p className="pr-error" role="status">{observation.error.message} · 다음 원격 조회 가능 시각 {date(observation.refreshAfter)}</p>}
    <ArtifactPullRequestComparison artifactVersion={artifactVersion} url={url} observation={observation} busy={busy} now={now}/>
    {data&&<>
      <dl className="pr-facts"><div><dt>PR</dt><dd>{data.repository} #{data.number} · {data.state==='MERGED'?'머지됨':data.state==='CLOSED'?'닫힘':data.draft?'초안':'열림'}</dd></div><div><dt>확인한 head</dt><dd><code>{data.headSha}</code><small>{data.headBranch} → {data.baseBranch}</small></dd></div>
        <div><dt>검사</dt><dd>{previous?'이전 조회 · ':''}{checkLabels[data.checksState]}</dd></div><div><dt>리뷰</dt><dd>{previous?'이전 조회 · ':''}{reviewLabel(data.review)}</dd></div><div><dt>머지</dt><dd>{data.merged?`머지됨 · ${date(data.mergedAt)}`:data.state==='CLOSED'?'머지 없이 닫힘':'미머지'}{data.mergeSha&&<code>{data.mergeSha}</code>}</dd></div><div><dt>배포</dt><dd>연동 없음 · 머지와 별도</dd></div></dl>
      <p className="pr-caption">리뷰 요청 {data.review.requested===null?'미확인':`${data.review.requested}건`} · 현재 head 승인 {data.review.currentApprovals}건 · 이전 커밋 승인 {data.review.previousApprovals}건 · 변경 요청 {data.review.changesRequested}건{data.review.previousChangesRequested?` · 이전 커밋 변경 요청 ${data.review.previousChangesRequested}건`:''}{data.review.limited?' · 일부 리뷰만 확인':''}. GitHub의 승인 유지 정책과 개별 리뷰의 대상 SHA를 구분합니다.</p>
      <details><summary>검사별 결론과 검증 SHA</summary>{data.checks.map((target,index)=><div className="pr-check-target" key={`${target.kind}-${index}`}><h5>{target.kind==='head'?'head commit':'가상 merge commit'} · {target.verified?'확인한 head/base와 연결 확인':'head/base 관계 미확인'}</h5><code>{target.sha||'SHA 미확인'}</code><ArtifactCheckTargetComparison artifactVersion={artifactVersion} url={url} observation={observation} busy={busy} now={now} targetIndex={index}/>{target.limited&&<p className="pr-caption">검사 일부만 확인했습니다. 전체 통과로 판단하지 않습니다.</p>}{target.entries.length?<ul>{target.entries.map((check,i)=><li key={i}><strong>{check.name}</strong><span>{check.status}{check.conclusion?` · ${check.conclusion}`:''} · {checkLabels[check.state]}</span>{check.url&&<a href={check.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">검사 원문</a>}</li>)}</ul>:<p className="pr-caption">이 SHA에 수신된 검사 없음</p>}</div>)}</details>
    </>}
    <p className="pr-caption">수동 완료 기록과 별도입니다. 수집한 검사·리뷰만 표시하며 필수 검사 충족·배포 완료를 추정하지 않습니다.</p>
  </section>;
}
