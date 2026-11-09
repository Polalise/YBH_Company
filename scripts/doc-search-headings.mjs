export const HEADING_LIMIT=128;
const fold=value=>value.normalize('NFKC').toLowerCase();
const safeTitle=value=>value.length>0&&value.length<=180&&!/[\p{Cc}\p{Cf}<>\[\]`\\]/u.test(value)&&!/[a-z]:[\\/]|(?:^|\s)\/|:\/\//i.test(fold(value))&&!/(?:sk-[a-z0-9_-]{8,}|gh[pousr]_|github_pat_|xox[baprs]-|AKIA[A-Z0-9]{16}|(?:api[_-]?key|password|passwd|secret|token)\s*[:=])/i.test(value);
const voidTags=new Set(['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr']);
/** Conservative ATX sections only. Never return paragraph text, code, comments or raw HTML. */
export function parseSectionHeadings(text){
 if(typeof text!=='string'||Buffer.byteLength(text,'utf8')>256*1024)throw Error('heading-input');
 const sections=[];let recognized=0,skipped=0,limited=false,stopCode,fence=null,comment=false;
 const lines=text.split(/\r?\n/);
 for(let index=0;index<lines.length;index++){
  const line=lines[index];
  if(fence){const close=/^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(line);if(close&&close[1][0]===fence.char&&close[1].length>=fence.length)fence=null;continue;}
  if(comment){if(line.includes('-->'))comment=false;continue;}
  const opened=/^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);if(opened){fence={char:opened[1][0],length:opened[1].length};continue;}
  const tag=/^ {0,3}<([a-z][a-z0-9-]*)(?:\s|\/?>)/i.exec(line);
  const commentAt=line.indexOf('<!--');if(commentAt>=0){if(tag){limited=true;stopCode='html-block-boundary';break;}comment=!line.slice(commentAt+4).includes('-->');continue;}
  if(/^ {0,3}<\/[a-z][a-z0-9-]*(?:\s|>)/i.test(line)||/^ {0,3}<[!?]/.test(line)){limited=true;stopCode='html-block-boundary';break;}
  if(tag){const name=tag[1].toLowerCase();const single=name.length<=64&&(new RegExp('^ {0,3}<'+name+'(?:\\s+[^<>]*)?\\s*/>[ \\t]*$','i').test(line)||(voidTags.has(name)?new RegExp('^ {0,3}<'+name+'(?:\\s+[^<>]*)?\\s*/?>[ \\t]*$','i').test(line):new RegExp('^ {0,3}<'+name+'(?:\\s+[^<>]*)?>[^<>]*</\\s*'+name+'\\s*>[ \\t]*$','i').test(line)));if(!single){limited=true;stopCode='html-block-boundary';break;}continue;}
  const heading=/^ {0,3}(#{2,6})(?:[ \t]+|$)(.*)$/.exec(line);if(!heading)continue;
  recognized++;if(recognized>HEADING_LIMIT){limited=true;stopCode='heading-limit';break;}
  const title=heading[2].replace(/(?:^|[ \t]+)#+[ \t]*$/,'').trim().normalize('NFC');
  if(!safeTitle(title)){skipped++;continue;}
  sections.push({level:heading[1].length,title,line:index+1});
 }
 return {sections,recognized,skipped,limited,...(stopCode?{stopCode}:{})};
}
/** Match only reviewed document metadata and validated section titles, with stable line tie-breaks. */
export function searchHeadingMetadata(records,terms,limit=10){
 if(!Number.isSafeInteger(limit)||limit<1||limit>20)throw Error('invalid-limit');
 const matches=records.flatMap(record=>record.sections.sections.flatMap(heading=>{
  const section=fold(heading.title),document=fold(record.title),tags=fold(record.tags.join(' '));
  if(!terms.every(term=>section.includes(term)||document.includes(term)||tags.includes(term)))return [];
  return [{record,heading,score:terms.reduce((total,term)=>total+(section.includes(term)?4:document.includes(term)?2:1),0)}];
 }));
 matches.sort((a,b)=>b.score-a.score||(a.record.id<b.record.id?-1:a.record.id>b.record.id?1:a.heading.line-b.heading.line));
 return {total:matches.length,hits:matches.slice(0,limit).map(({record:r,heading})=>({id:r.id,projectId:r.projectId,path:r.path,title:r.title,tags:[...r.tags],sha256:r.sha256,heading:{...heading}}))};
}
