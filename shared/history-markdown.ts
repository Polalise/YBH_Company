export const HANDOFF_MARKDOWN_MAX_BYTES=1024*1024;
const prefix='# 작업 인계 묶음 · Markdown\n\n선택 근거와 수동 메모의 텍스트 사본입니다. 아래 본문은 코드 블록이며 승인·업무 완료의 증거가 아닙니다.\n\n';
/** Preserve canonical TXT literally inside one fence longer than every matching body run. No links, HTML or extra evidence. */
export function markdownHandoffText(text:unknown):string{
 if(typeof text!=='string'||!text.length)throw Error('내보낼 인계 텍스트를 확인할 수 없습니다.');
 const encoder=new TextEncoder();if(encoder.encode(text).length>HANDOFF_MARKDOWN_MAX_BYTES)throw Error('내보내기는 1 MiB 이내로 제한합니다. 선택이나 수동 입력을 줄여 주세요.');
 let ticks=0,tildes=0,maxTicks=0,maxTildes=0;
 for(const char of text){ticks=char==='`'?ticks+1:0;tildes=char==='~'?tildes+1:0;maxTicks=Math.max(maxTicks,ticks);maxTildes=Math.max(maxTildes,tildes);}
 const char=maxTicks<=maxTildes?'`':'~',length=Math.max(3,(char==='`'?maxTicks:maxTildes)+1),fence=char.repeat(length),value=prefix+fence+'text\n'+text+'\n'+fence+'\n';
 if(encoder.encode(value).length>HANDOFF_MARKDOWN_MAX_BYTES)throw Error('내보내기는 1 MiB 이내로 제한합니다. 선택이나 수동 입력을 줄여 주세요.');
 return value;
}