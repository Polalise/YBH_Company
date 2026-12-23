import type {HandoffBundle} from '../shared/history.ts';

export type HandoffFormat='text'|'json'|'markdown';
export const HANDOFF_EXPORT_MAX_BYTES=1024*1024;
/** The whole handoff text inside one fence longer than any backtick run, so notes and HTML stay literal. */
function markdown(text:string){
  if(!text)throw Error('내보낼 인계 텍스트를 확인할 수 없습니다.');
  let longest=2;for(const run of text.matchAll(/`+/g))longest=Math.max(longest,run[0].length);
  const fence='`'.repeat(longest+1);
  return `# 작업 인계 묶음\n\n선택 근거와 수동 메모의 텍스트 사본이며 승인·업무 완료의 증거가 아닙니다.\n\n${fence}text\n${text}\n${fence}\n`;
}
/** Local copy of the previewed bundle. The final UTF-8 size is bounded and never truncated. */
export function handoffExport(bundle:HandoffBundle,text:string,format:HandoffFormat){
  const file=format==='json'?{text:JSON.stringify(bundle,null,2),type:'application/json;charset=utf-8',extension:'json'}
    :format==='markdown'?{text:markdown(text),type:'text/markdown;charset=utf-8',extension:'md'}
    :{text,type:'text/plain;charset=utf-8',extension:'txt'};
  if(new TextEncoder().encode(file.text).length>HANDOFF_EXPORT_MAX_BYTES)throw Error('내보내기는 1 MiB 이내로 제한합니다. 선택이나 수동 입력을 줄여 주세요.');
  return file;
}
