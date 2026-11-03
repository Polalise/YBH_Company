import path from 'node:path';
import {progressText} from './progress.ts';
import type { WorkDetail,WorkTarget } from '../shared/contracts.ts';
type Json=Record<string,any>;
// Reuse the public progress redactor before truncating display-only metadata.
const text=(v:unknown,max=100)=>typeof v==='string'?(progressText('commentary',[v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ')])?.text||'').replace(/\s+/g,' ').trim().slice(0,max):'';
export function fileTarget(value:unknown,checkout:string):WorkTarget|undefined {
  if(typeof value!=='string'||!value.trim()||/[\r\n`$<>]/.test(value))return;
  const raw=value.trim().replace(/^['"]|['"]$/g,'');
  if(raw.startsWith('-')||/^(?:https?:|[a-z]+:\/\/)/i.test(raw))return;
  const parser=/^[a-z]:[\\/]|\\/i.test(raw)?path.win32:path.posix;
  const absolute=parser.isAbsolute(raw),relative=absolute?parser.relative(checkout,raw):parser.normalize(raw);
  const outside=parser.isAbsolute(relative)||relative==='..'||relative.startsWith('..'+parser.sep);
  const name=text((outside?parser.basename(raw):relative).replaceAll('\\','/'));
  return name&&name!=='.'?{kind:'file',name}:undefined;
}
export function webTarget(value:unknown,title?:unknown):WorkTarget|undefined {
  if(typeof value!=='string'||value.length>2048)return;
  try{const url=new URL(value);if(!['https:','http:'].includes(url.protocol)||url.username||url.password)return;url.search='';url.hash='';
    // A masked credential must not remain available in a clickable URL.
    if(progressText('commentary',[url.href])?.text!==url.href)return;
    return {kind:'web',name:text(title)||text(url.hostname+url.pathname),url:url.href};
  }catch{return;}
}
function detail(label:string,targets:WorkTarget[]=[]):WorkDetail {
  const unique=[...new Map(targets.map(t=>[t.url||t.name,t])).values()];
  return {label:unique.length?`${label} · ${unique[0].name}${unique.length>1?' 외 '+(unique.length-1)+'개':''}`:label,targets:unique.slice(0,3),limited:unique.length>3||undefined};
}
const present=<T>(x:T|undefined):x is T=>x!==undefined;
function shellParts(command:string):string[]{
  if(command.length>131072||/@['"]/.test(command))return [];
  const parts:string[]=[];let quote='',part='';
  for(let n=0;n<command.length;n++){const c=command[n];
    if(quote){part+=c;if(c===quote){if(command[n+1]===quote){part+=command[++n];}else quote='';}continue;}
    if(c==='"'||c==="'"){quote=c;part+=c;}else if(/[;\r\n|]/.test(c)){parts.push(part);part='';}else part+=c;
  }if(quote)return [];parts.push(part);return parts.slice(0,100);
}
// Only extract literal operands of recognized reads. Never evaluate a shell or wrapper script.
export function commandDetail(command:string,checkout:string):WorkDetail|undefined {
  if(!command||/[`$<>]/.test(command))return;
  const targets:WorkTarget[]=[];
  for(const part of shellParts(command)){
    const match=part.match(/^\s*(?:Get-Content|cat|type)\b(.*)$/i);if(!match)continue;
    const tokens=match[1].match(/'[^']*'|"[^"]*"|[^\s]+/g)||[];
    for(let n=0;n<tokens.length;n++){
      const token=tokens[n];if(/^-(?:TotalCount|Tail|Encoding|Delimiter|ReadCount|ErrorAction|WarningAction|InformationAction|Stream)$/i.test(token)){n++;continue;}
      if(/^-(?:Raw|Wait|Force|Path|LiteralPath)$/i.test(token))continue;
      if(token.startsWith('-'))break;const target=fileTarget(token,checkout);if(target)targets.push(target);break;
    }
  }
  if(targets.length)return detail('파일 확인',targets);
  const commands=shellParts(command);
  if(commands.some(c=>/^\s*(?:(?:yarn|npm|pnpm|bun)\s+(?:run\s+)?(?:test|vitest|jest)\b|(?:npx\s+)?(?:vitest|jest|playwright)\s+(?:test|run)\b|node\s+--test\b|(?:python(?:3)?\s+-m\s+)?pytest\b|(?:cargo|go|dotnet)\s+test\b|(?:[.\\/]*)gradlew?(?:[.]bat)?\s+(?:test|connected.*Test)\b)/i.test(c)))return {...detail('테스트 실행'),stage:'testing'};
  if(commands.some(c=>/^\s*(?:(?:npx\s+)?(?:tsc|eslint|ruff|mypy)\b|(?:yarn|npm|pnpm|bun)\s+(?:run\s+)?(?:lint|typecheck|type-check)\b)/i.test(c)))return {...detail('정적 검사'),stage:'review'};
  if(commands.some(c=>/^\s*(?:yarn|npm|pnpm|bun)\s+(?:run\s+)?build\b/i.test(c)))return {...detail('빌드·타입 검사'),stage:'integration'};
  if(/^\s*(?:rg|grep)\b/i.test(command))return detail('파일·코드 검색');
  if(/^\s*(?:Get-ChildItem|ls)\b/i.test(command))return detail('파일 목록 확인');
}
export function patchDetail(changes:unknown,checkout:string):WorkDetail|undefined {
  if(!changes||typeof changes!=='object'||Array.isArray(changes))return;
  const targets=Object.keys(changes).slice(0,100).map(f=>fileTarget(f,checkout)).filter(present);
  return targets.length?detail('파일 변경',targets):undefined;
}
export function patchTextDetail(patch:unknown,checkout:string):WorkDetail|undefined {
  if(typeof patch!=='string')return;const changes:Json=Object.create(null);
  for(const m of patch.matchAll(/^\*\*\* (?:Add|Update|Delete) File: (.+)$/gm))changes[m[1]]={};
  return patchDetail(changes,checkout);
}
export function webDetail(item:Json):WorkDetail|undefined {
  const targets=(Array.isArray(item.results)?item.results:[]).slice(0,20).map((r:Json)=>webTarget(r?.url,r?.title)).filter(present);
  const action=item.action?.type;
  if(targets.length)return detail(/open|visit/i.test(String(action))?'웹 자료 열기':'웹 검색 결과',targets);
  const opened=webTarget(item.action?.url||item.url);
  return opened?detail('웹 자료 열기',[opened]):undefined;
}
export function toolDetail(name:string,args:Json,checkout:string):WorkDetail|undefined {
  if(/apply_patch/i.test(name))return patchTextDetail(args.patch||args.input,checkout);
  if(/exec_command|commandexecution|shell|bash/i.test(name))return commandDetail(typeof args.cmd==='string'?args.cmd:typeof args.command==='string'?args.command:'',checkout);
  if(/read_file|read_resource|view_image|write_file|edit_file|replace_file/i.test(name)){
    const target=fileTarget(args.path||args.file_path||args.filepath||args.filename,checkout);
    if(target)return detail(/write|edit|replace/i.test(name)?'파일 변경':'파일 확인',[target]);
  }
  if(/web|query_docs|fetch.*docs/i.test(name)){
    const open=Array.isArray(args.open)?args.open:[];
    const targets=open.map((r:Json)=>webTarget(r?.ref_id||r?.ref)).filter(present);
    if(targets.length)return detail('웹 자료 열기 요청',targets);
    const target=webTarget(args.url);if(target)return detail('웹 자료 요청',[target]);
    if(args.search_query||args.image_query)return detail('웹 검색 요청');
  }
}
