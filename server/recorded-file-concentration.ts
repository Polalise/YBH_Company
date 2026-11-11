import {createHash} from 'node:crypto';
import {publicFileOperationIdentity,type FileOperationIdentity} from '../shared/file-operation-identity.mjs';
import type {Observation} from '../shared/contracts.ts';
import type {ReplayScope,ReplayRow} from './recorded-replay.ts';
import {inspectRecordedToolPairs} from './recorded-tool-pairs.ts';
export const FILE_CONCENTRATION_LIMIT=20;
/** Stored ingest receipts only. No filename heuristics, path resolution, result-to-file inference or current file access. */
export function summarizeRecordedFileConcentration(scope:ReplayScope,rows:readonly ReplayRow[]){
 const input=inspectRecordedToolPairs(scope,rows),receipts:{seq:number;identity:FileOperationIdentity}[]=[],projection:unknown[]=[];
 let editingRequestRows=0,missingIdentityRows=0,invalidIdentityRows=0,limitedIdentityRows=0;
 for(const row of rows){const e=row.event as Observation;if(e.kind!=='tool.started'||e.activity!=='editing'){projection.push({seq:row.seq,editing:false});continue;}editingRequestRows++;
  if(e.fileOperationIdentity===undefined){missingIdentityRows++;projection.push({seq:row.seq,status:'missing'});continue;}
  const identity=publicFileOperationIdentity(e.fileOperationIdentity,e);if(!identity){invalidIdentityRows++;projection.push({seq:row.seq,status:'invalid'});continue;}
  projection.push({seq:row.seq,status:'validated',identity});if(identity.limited){limitedIdentityRows++;continue;}receipts.push({seq:row.seq,identity});
 }
 const bindings=new Map<string,Set<string>>(),reverse=new Map<string,Set<string>>();
 for(const {identity}of receipts)for(const file of identity.files){const signature=file.repositoryFileId+':'+file.checkoutId;const signatures=bindings.get(file.fileId)??new Set<string>();signatures.add(signature);bindings.set(file.fileId,signatures);const ids=reverse.get(signature)??new Set<string>();ids.add(file.fileId);reverse.set(signature,ids);}
 const conflictingIds=new Set<string>();for(const [id,signatures]of bindings)if(signatures.size>1)conflictingIds.add(id);for(const ids of reverse.values())if(ids.size>1)for(const id of ids)conflictingIds.add(id);
 const files=new Map<string,{fileId:string;repositoryFileId:string;checkoutId:string;requestRows:number;firstSeq:number;lastSeq:number}>();let conflictingIdentityRows=0,countedRequestRows=0,fileRequestAssociations=0;
 for(const {seq,identity}of receipts){if(identity.files.some(f=>conflictingIds.has(f.fileId))){conflictingIdentityRows++;continue;}countedRequestRows++;
  for(const file of identity.files){const item=files.get(file.fileId)??{...file,requestRows:0,firstSeq:seq,lastSeq:seq};item.requestRows++;item.lastSeq=seq;files.set(file.fileId,item);fileRequestAssociations++;}
 }
 const sorted=[...files.values()].sort((a,b)=>b.requestRows-a.requestRows||(a.fileId<b.fileId?-1:a.fileId>b.fileId?1:0)),shown=sorted.slice(0,FILE_CONCENTRATION_LIMIT),displayedAssociations=shown.reduce((n,f)=>n+f.requestRows,0);
 return {version:1,inputDigest:createHash('sha256').update(JSON.stringify({basis:input.inputDigest,analysis:'recorded-file-request-concentration/v1',projection})).digest('hex'),selectedRecordCount:input.recordCount,toolRequestRows:input.requests,editingRequestRows,missingIdentityRows,invalidIdentityRows,limitedIdentityRows,conflictingIdentityRows,conflictingFileIds:conflictingIds.size,countedRequestRows,fileRequestAssociations,distinctFiles:files.size,files:shown,fileLimit:FILE_CONCENTRATION_LIMIT,omittedFiles:files.size-shown.length,omittedFileRequestAssociations:fileRequestAssociations-displayedAssociations,partial:true,basis:'explicit-record-path-at-ingest',meaning:'저장된 수신 시점 물리 파일 ID별 편집 요청 표식 수 · 실제 파일 변경량/작성 성공/현재 파일 상태/소유권·업무 완료 판정 아님. 누락/일부/모순 근거와 표시 생략을 구분하며 해시는 인증 수단이 아님'};
}
