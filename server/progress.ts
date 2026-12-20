import type {AgentProgress} from '../shared/contracts.ts';

export const PROGRESS_TEXT_LIMIT=2000;
// Same public credential policy, without display truncation (e.g. bounded URL checks).
export function redactPublicText(raw:string):string{
  return raw.replace(/\r\n?/g,'\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'')
    // Invisible runs must not split ASCII credentials, keys or whitespace
    // separators. Keep joiners between non-ASCII characters (e.g. emoji).
    .replace(/\p{Cf}+/gu,(format,offset,text)=>offset===0||offset+format.length===text.length||text.charCodeAt(offset-1)<=127||text.charCodeAt(offset+format.length)<=127?'':format)
    .replace(/\b(?:sk-[a-zA-Z0-9_-]{8,}|gh[pousr]_[a-zA-Z0-9_]+|github_pat_[a-zA-Z0-9_]+|xox[baprs]-[a-zA-Z0-9-]+|AKIA[A-Z0-9]{16}|Bearer\s+[^\s"'<>]+)/gi,'[비공개]')
    .replace(/\b((?:[a-z0-9_]*(?:api[_-]?key|password|passwd|secret|token)[a-z0-9_]*)(?:["'])?\s*[=:]\s*)(?:"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|[^\s,;]+)/gi,'$1[비공개]')
    .replace(/https?:\/\/[^\s<>"')]+/gi,value=>{try{const url=new URL(value);if(url.username||url.password)return '[비공개 URL]';url.search='';url.hash='';return url.href;}catch{return '[URL 생략]';}})
    .trim();
}
// Accept only public commentary or explicit provider-authored summaries.
export function progressText(kind:AgentProgress['kind'],parts:unknown[]):AgentProgress|undefined{
  let raw='',limited=parts.length>100;
  for(const part of parts.slice(0,100)){
    if(typeof part!=='string')continue;
    const room=16384-raw.length;
    if(room<=0){limited=true;break;}
    raw+=(raw?'\n':'')+part.slice(0,room);if(part.length>room)limited=true;
  }
  const clean=redactPublicText(raw);
  if(!clean)return;
  const chars=Array.from(clean);limited ||= chars.length>PROGRESS_TEXT_LIMIT;
  return {kind,text:chars.slice(0,PROGRESS_TEXT_LIMIT).join(''),...(limited?{limited:true}:{})};
}
