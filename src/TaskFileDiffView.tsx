import {fileDiffLineUrl,type FileDiffHold,type TaskFileDiffReceipt} from '../shared/task-file-diff.ts';
const holds:Record<FileDiffHold,string>={
 'file-or-pr-unconfirmed':'PR의 확인한 head와 파일 근거가 같지 않거나 확인한 지 1분이 지났습니다. 위의 다시 확인을 누른 뒤 비교해 주세요.',
 'local-history-unavailable':'로컬 Git 이력에서 하나의 공통 조상을 확인하지 못했습니다. 이력을 자동으로 내려받지 않습니다.',
 'bounded-diff-unavailable':'일반 UTF-8 텍스트 32 KiB·1,500줄·변경 구간 50개 범위에서 계산하지 못했습니다.',
};
export function TaskFileDiffView({receipt,repository}:{receipt:TaskFileDiffReceipt;repository:string}){
 const {diff,path}=receipt;
 if(diff.state!=='ready')return <section aria-label="선택 파일 변경 줄"><p role="status"><code>{path}</code> · 변경 줄 미확인 · {holds[diff.reason]}</p></section>;
 return <section aria-label="선택 파일 변경 줄"><p role="status"><code>{path}</code> · 로컬 공통 조상 → 확인한 head · 변경 구간 {diff.hunks.length}개</p><p>공통 조상 <code>{diff.base}</code> · 조회한 PR base <code>{diff.observedBase}</code></p>
  {diff.hunks.length?<ol>{diff.hunks.map((h,i)=><li key={i}>{(['old','new'] as const).map(side=>{
   const old=side==='old',start=old?h.oldStart:h.newStart,lines=old?h.oldLines:h.newLines,url=fileDiffLineUrl(repository,old?diff.base:diff.head,path,start,lines);
   const label=(old?'이전 ':'이후 ')+(!lines?'해당 줄 없음':lines===1?`${start}줄`:`${start}–${start+lines-1}줄`);
   return <span key={side}>{url?<a href={url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" style={{display:'inline-flex',alignItems:'center',minHeight:44}}>{label}</a>:label}{old?' → ':''}</span>;
  })}</li>)}</ol>:<p>선택 파일의 바이트 변경 없음</p>}
  <p>로컬 Git 이력에서 줄 번호만 계산했으며 파일 내용은 표시하지 않습니다. 링크는 고정 commit의 파일 줄로 열립니다. 이름 변경·검사 통과·현재 원격 파일을 인증하지 않습니다.</p></section>;
}
