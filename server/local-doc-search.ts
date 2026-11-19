import {searchDocuments} from '../scripts/doc-search.mjs';
import {docSearchInput,receiveDocSearchResult,DOC_SEARCH_RESPONSE_BYTES,type DocSearchResult} from '../shared/doc-search.ts';
import {BoardError} from './board.ts';
/** Server source-root allowlist only. One in-flight local read; no queue/cache/DB/model. */
export class LocalDocSearch{
 private busy=false;
 constructor(private root:string,private search:typeof searchDocuments=searchDocuments){}
 async read(value:unknown):Promise<DocSearchResult>{
  let input;try{input=docSearchInput(value);}catch{throw new BoardError('문서 검색 조건을 확인해 주세요.');}
  if(this.busy)throw new BoardError('문서 검색 중입니다. 완료 후 직접 다시 요청해 주세요.',429);this.busy=true;
  try{const raw=await this.search({root:this.root,...input}) as any;
   const result=receiveDocSearchResult({schema:'ybh-local-doc-search/v1',checkedAt:new Date().toISOString(),projectId:raw.projectId,scope:input.scope,...(input.tag?{tag:input.tag}:{}),status:raw.status,generation:raw.generation,publicAccess:raw.publicAccess,selectedSources:raw.sourceFilter?.selectedSources??raw.available+raw.excluded.length,available:raw.available,total:raw.total,truncated:raw.truncated,issues:[...raw.excluded,...(raw.headingIssues??[]),...(raw.paragraphIssues??[])],...(input.scope==='headings'?{coverage:raw.headingCoverage}:input.scope==='paragraphs'?{coverage:raw.paragraphCoverage}:{}),hits:raw.hits},input);
   if(Buffer.byteLength(JSON.stringify(result),'utf8')>DOC_SEARCH_RESPONSE_BYTES)throw Error('Response cap');return result;
  }catch{throw new BoardError('허용 문서 목록과 이번 읽기 범위를 확인하지 못했습니다. 이전 결과로 대체하지 않습니다.',503);}finally{this.busy=false;}
 }
}
