import {recordedReplayTimeline,ReplayError,type ReplayRow,type ReplayScope} from './recorded-replay.ts';
export const REPLAY_EXPORT_BYTES=1024*1024;
export type ReplayExportFormat='json'|'markdown'|'csv';
const columns=['position','seq','eventKind','occurredAt','observedAt','phase','activity','pendingToolCount','lastOutcome','stage','turnIdentityRecorded','originalHistorical'] as const;
/** Only generated, allowlisted logical fields leave this boundary; no raw row is rendered. */
export function exportRecordedReplay(scope:ReplayScope,rows:readonly ReplayRow[],format:ReplayExportFormat):string{
 if(!['json','markdown','csv'].includes(format))throw new ReplayError();
 const result=recordedReplayTimeline(scope,rows);let output:string;
 if(format==='json')output=JSON.stringify(result,null,2)+'\n';
 else if(format==='markdown')output=['# 보관 기록의 제한적 논리 재생',result.meaning,'부분 이력입니다. 저장 순번 순서이며 실제 시간·인과·현재 상태·전체 업무 완료를 인증하지 않습니다. 위치0은 미확인 초기 상태입니다.',
 '형식: '+result.version+' / 내보내기: '+result.exportVersion,'입력 SHA256: '+result.inputDigest,'저장 범위: '+result.sourceWindow.fromSeq+' ~ '+result.sourceWindow.throughSeq+' / 사건 '+result.recordCount+'건',
 '발생 시각 범위(UTC): '+result.sourceWindow.minOccurredAt+' ~ '+result.sourceWindow.maxOccurredAt,'',
 '| '+columns.join(' | ')+' |','| '+columns.map(()=>'---').join(' | ')+' |',...result.states.map(row=>'| '+columns.map(key=>row[key]===null?'미기록':String(row[key])).join(' | ')+' |'),''].join('\n');
 else {const meta=['version','exportVersion','inputDigest','fromSeq','throughSeq','minOccurredAt','maxOccurredAt','recordCount','partial','meaning'];const cell=(v:unknown)=>'"'+String(v??'').replaceAll('"','""')+'"';
 output=[meta.concat(columns).map(cell).join(','),...result.states.map(row=>[result.version,result.exportVersion,result.inputDigest,result.sourceWindow.fromSeq,result.sourceWindow.throughSeq,result.sourceWindow.minOccurredAt,result.sourceWindow.maxOccurredAt,result.recordCount,result.partial,result.meaning,...columns.map(key=>row[key])].map(cell).join(','))].join('\r\n')+'\r\n';}
 if(Buffer.byteLength(output,'utf8')>REPLAY_EXPORT_BYTES)throw new ReplayError();return output;
}
