import {annotationLineUrl,FILE_ANNOTATION_LIMIT,type FileCheckAnnotations} from '../shared/file-check-annotations.ts';
const levels={NOTICE:'안내',WARNING:'경고',FAILURE:'오류 주석'};
export function FileCheckAnnotationsView({annotations,files,head,pullRequestUrl}:{annotations?:FileCheckAnnotations[];files:readonly {path:string}[];head:string;pullRequestUrl:string}){
 if(!annotations)return <p>선택 파일의 head 검사 주석 연결 미확인 · 최신 PR 확인과 같은 head·같은 파일일 때만 연결합니다.</p>;
 return <section aria-label="선택 파일의 head 검사 주석 위치"><p>확인한 head의 검사 주석 위치</p><ul>{files.map(file=>{
  const row=annotations.find(a=>a.path===file.path);
  if(!row)return <li key={file.path}><code>{file.path}</code> · 연결 미확인</li>;
  return <li key={file.path}><code>{file.path}</code> · {row.entries.length?`${row.entries.length}개`:'수신한 주석에서 연결할 위치 없음 · 전체 주석 부재 판정 아님'}{row.limited?' · 일부 수신 또는 연결 미확인 포함':''}{row.entries.length>0&&<ol>{row.entries.map((e,i)=>{
   const url=annotationLineUrl(pullRequestUrl,head,file.path,e.startLine,e.endLine),label=e.startLine===e.endLine?`${e.startLine}줄`:`${e.startLine}–${e.endLine}줄`;
   return <li key={i}>{e.check} · {levels[e.level]} · {url?<a href={url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" style={{display:'inline-flex',alignItems:'center',minHeight:44}}>{label}</a>:`${label} · 링크 미확인`}</li>;
  })}</ol>}</li>;
 })}</ul><p>검사마다 받은 앞 20개 중 같은 commit·같은 경로의 실제 줄만 파일당 최대 {FILE_ANNOTATION_LIMIT}개 연결합니다. 주석 본문은 가져오지 않으며 검사 통과·수동 완료 판정과 별개입니다.</p></section>;
}
