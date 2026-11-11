import {parseSectionHeadings} from './doc-search-headings.mjs';
export const PARAGRAPH_LIMIT=256,PARAGRAPH_CHAR_LIMIT=2000,EXCERPT_CHAR_LIMIT=220;
const fold=v=>v.normalize('NFKC').toLowerCase();
const safeBase=value=>!/[\p{Cc}\p{Cf}<>\[\]`\\]/u.test(value)&&!/[a-z]:[\\/]|(?:^|\s)\/|:\/\//i.test(fold(value))&&!/(?:sk-[a-z0-9_-]{8,}|gh[pousr]_|github_pat_|xox[baprs]-|AKIA[A-Z0-9]{16}|(?:api[_-]?key|password|passwd|secret|token)\s*[:=])/i.test(value);
const safe=v=>safeBase(fold(v))&&!fold(v).includes('bearer ')&&!v.includes('|');
/** Plain prose paragraphs within safe ATX2..6 sections only; no Markdown rendering or instructions. */
export function parseSectionParagraphs(text){
 if(typeof text!=='string'||Buffer.byteLength(text,'utf8')>256*1024)throw Error('paragraph-input');
 const headings=parseSectionHeadings(text),allowedHeadings=headings.sections.filter(h=>safe(h.title)),byLine=new Map(allowedHeadings.map(h=>[h.line,h])),paragraphs=[];
 let heading=null,fence=null,comment=false,block=false,pending=[],start=0,end=0,recognized=0,skipped=0,limited=false,stopCode;
 const flush=()=>{if(!pending.length)return;recognized++;if(recognized>PARAGRAPH_LIMIT){limited=true;stopCode='paragraph-limit';pending=[];return;}
  const value=pending.join(' ').normalize('NFC'),characters=Array.from(value).length;pending=[];
  if(characters>PARAGRAPH_CHAR_LIMIT||!safe(value)){skipped++;return;}
  paragraphs.push({heading:{...heading},startLine:start,endLine:end,text:value,characters});
 };
 const lines=text.split(/\r?\n/);for(let i=0;i<lines.length;i++){
  const line=lines[i];
  if(fence){const close=/^ {0,3}(\x60{3,}|~{3,})[ \t]*$/.exec(line);if(close&&close[1][0]===fence.char&&close[1].length>=fence.length)fence=null;continue;}
  if(comment){const close=line.indexOf('-->');if(close>=0){if(line.slice(close+3).trim()){limited=true;stopCode='html-block-boundary';break;}comment=false;}continue;}
  const commentAt=line.indexOf('<!--');if(commentAt>=0){flush();if(limited)break;const trimmed=line.trim(),close=trimmed.indexOf('-->');if(!trimmed.startsWith('<!--')||close>=0&&trimmed.slice(close+3).trim()){limited=true;stopCode='html-block-boundary';break;}comment=close<0;continue;}
  const opened=/^ {0,3}(\x60{3,}|~{3,})(.*)$/.exec(line);if(opened){flush();if(limited)break;fence={char:opened[1][0],length:opened[1].length};continue;}
  if(line.includes('<')){flush();if(!limited){limited=true;stopCode='html-block-boundary';}break;}
  if(/^ {0,3}#{1,6}(?:[ \t]+|$)/.test(line)){flush();if(limited)break;heading=byLine.get(i+1)||null;block=false;continue;}
  if(!line.trim()){flush();if(limited)break;block=false;continue;}
  if(/^(?: {4}|\t)/.test(line)||/^ {0,3}(?:[-*+]\s|[0-9]+[.)]\s|>|\||[-*_]{3,}\s*$|=+\s*$)/.test(line)){flush();if(limited)break;block=true;continue;}
  if(block||!heading)continue;
  if(i+1<lines.length&&/^ {0,3}(?:=+|-+)[ \t]*$/.test(lines[i+1])){flush();if(limited)break;heading=null;i++;continue;}
  if(!pending.length)start=i+1;end=i+1;pending.push(line.trim());
 }
 if(!limited&&(fence||comment)){limited=true;stopCode=fence?'unterminated-code':'unterminated-comment';}
 if(!limited)flush();
 return {paragraphs,recognized,skipped,limited,...(stopCode?{stopCode}:{}),headings:{recognized:headings.recognized,skipped:headings.skipped+headings.sections.length-allowedHeadings.length,limited:headings.limited,...(headings.stopCode?{stopCode:headings.stopCode}:{})}};
}
/** Literal AND only; return bounded excerpts with current file-hash/line provenance, never full raw paragraphs. */
export function searchParagraphMetadata(records,terms,limit=10){
 if(!Number.isSafeInteger(limit)||limit<1||limit>20)throw Error('invalid-limit');
 const matches=[];for(const record of records)for(const paragraph of record.body.paragraphs){
  const values=[fold(paragraph.text),fold(paragraph.heading.title),fold(record.title),fold(record.tags.join(' '))];
  if(!terms.every(t=>values.some(v=>v.includes(t))))continue;
  matches.push({record,paragraph,score:terms.reduce((score,t)=>score+(values[0].includes(t)?5:values[1].includes(t)?3:values[2].includes(t)?2:1),0),matchedFields:['paragraph','heading','title','tags'].filter((_,i)=>terms.some(t=>values[i].includes(t)))});
 }
 matches.sort((a,b)=>b.score-a.score||(a.record.id<b.record.id?-1:a.record.id>b.record.id?1:a.paragraph.startLine-b.paragraph.startLine));
 return {total:matches.length,hits:matches.slice(0,limit).map(({record:r,paragraph:p,matchedFields})=>({id:r.id,projectId:r.projectId,path:r.path,title:r.title,tags:[...r.tags],sha256:r.sha256,paragraph:{heading:{...p.heading},startLine:p.startLine,endLine:p.endLine,characters:p.characters,excerpt:Array.from(p.text).slice(0,EXCERPT_CHAR_LIMIT).join(''),excerptTruncated:p.characters>EXCERPT_CHAR_LIMIT,matchedFields}}))};
}
