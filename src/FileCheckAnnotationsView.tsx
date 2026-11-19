import type {FileCheckAnnotations} from '../shared/file-check-annotations.ts';
import {fileDiffLineUrl} from '../shared/artifact-file-diff.ts';
const levels={NOTICE:'안내',WARNING:'경고',FAILURE:'오류 주석'};
export function FileCheckAnnotationsView({value,repository}:{value:FileCheckAnnotations;repository:string}){
 if(value.state==='unavailable')return <p>선택 파일의 head 검사 주석 연결 미확인</p>;
 return <section aria-label="선택 파일의 head 검사 주석 위치"><p>확인한 head의 선택 파일 검사 주석 위치 {value.entries.length}개{value.limited?' · 일부 수신 또는 연결 미확인 포함':''}</p>{value.entries.length?<ol>{value.entries.map((e,i)=>{const url=fileDiffLineUrl(repository,value.head,value.relativePath,e.startLine,e.endLine-e.startLine+1);return <li key={i}>{e.check} · {levels[e.level]} · {url?<a href={url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{e.startLine}–{e.endLine}줄</a>:'줄 링크 미확인'}</li>;})}</ol>:<p>수신한 주석에서 선택 파일에 연결할 위치 없음 · 전체 주석 부재 판정 아님</p>}<p className="board-caption">체크당 앞 5개에서 선택 파일과 정확히 같은 경로·head의 위치만 최대20개 연결합니다. 주석 본문은 수집하지 않습니다. 오류 주석 유무는 검사 통과·수동 완료 판정과 별개입니다.</p></section>;
}
