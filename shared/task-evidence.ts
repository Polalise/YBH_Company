import {validRecordedFileReport} from './file-work.ts';
import {validFileCheckAnnotations,type FileCheckAnnotations} from './file-check-annotations.ts';
export const TASK_EVIDENCE_LIMITS={files:20,fileBytes:1024*1024,totalBytes:4*1024*1024,intervals:1000} as const;
export type EvidenceBlock='capture-required'|'task-changed'|'artifact-changed'|'files-changed'|'dependency-unfinished'|'dependency-unknown'|'review-unconfirmed'|'checks-unconfirmed'|'execution-disabled'|'slot-busy'|'budget-unavailable'|'budget-unconfirmed'|'task-completed'|'criteria-empty'|'root-unavailable';
export const evidenceBlockLabels:Record<EvidenceBlock,string>={
 'budget-unavailable':'오늘 UTC 소유 실행 횟수 또는 예약 시간 예산이 소진됐습니다.',
 'budget-unconfirmed':'소유 실행 예산 원장을 확인하지 못했습니다.',
 'capture-required':'파일 근거를 아직 확인하지 않았습니다.', 'task-changed':'작업 카드 버전이 바뀌었습니다.', 'artifact-changed':'산출물 ID·버전이 바뀌었습니다.', 'files-changed':'확인한 파일·checkout·HEAD가 바뀌었거나 다시 읽을 수 없습니다.',
 'dependency-unfinished':'선행 작업에 수동 미완료 기록이 있습니다.', 'dependency-unknown':'선행 연결을 확인하지 못했습니다.', 'review-unconfirmed':'현재 파일 근거와 같은 산출물 버전의 수동 검토 반영 확인이 없습니다.', 'checks-unconfirmed':'같은 commit의 최신 수집 검사 통과를 확인하지 못했습니다.',
 'execution-disabled':'소유 실행이 꺼져 있습니다.', 'slot-busy':'실행 또는 회의가 슬롯을 사용 중이거나 종료가 미확인입니다.', 'task-completed':'수동 완료 기록 작업은 새 실행 대상이 아닙니다.', 'criteria-empty':'완료 기준이 비어 있습니다.', 'root-unavailable':'이 근거의 checkout이 허용된 실행 worktree가 아닙니다.',
};
export interface EvidenceFile {path:string;sha256:string;bytes:number;identity:string;commitBlob?:string;matchesCommit:boolean}
export interface TaskFileEvidence {version:1;id:string;taskId:string;taskRevision:number;projectId:string;artifact:{id:string;version:string};checkoutSessionId:string;checkoutIdentity:string;head:string;files:EvidenceFile[];digest:string;checkedAt:string;requireGate:boolean;review?:{collaborationId:string;collaborationRevision:number;digest:string;confirmedAt:string}}
export interface DeclaredFileInterval {id:string;taskId:string;projectId:string;sessionId:string;captureId:string;digest:string;fileIdentities:string[];startedAt:string;endedAt?:string;source:'manual-declaration'}
export interface TaskEvidenceReport {version:1;taskId:string;taskRevision:number;boardRevision:number;checkedAt:string;capture?:TaskFileEvidence;fresh:boolean;blocks:EvidenceBlock[];eligible:boolean;gateEnabled:boolean;checks:{state:'passed'|'failed'|'unknown';head?:string;checkedAt?:string;url?:string};annotations?:FileCheckAnnotations[];review:'confirmed-manual'|'unconfirmed';intervals:DeclaredFileInterval[];overlaps:{intervalId:string;otherTaskId:string;otherSessionId:string;fileCount:number;source:'manual-declaration'}[];observedOverlap:'unevaluated';observedFiles:ReturnType<typeof import('./file-work.ts').recordedFileOverlaps>;limits:typeof TASK_EVIDENCE_LIMITS}

/** One bounded typed report; arbitrary API bodies must not become UI data or links. */
export function isTaskEvidenceReport(value:unknown,taskId:string,revision:number):value is TaskEvidenceReport {
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const r=value as TaskEvidenceReport;
 const token=(v:unknown,max=300):v is string=>typeof v==='string'&&v.length>0&&v.length<=max&&!/[\p{Cc}\p{Cf}]/u.test(v);
 const sha=(v:unknown)=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
 const clock=(v:unknown)=>typeof v==='string'&&v.length<=30&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
 if(r.version!==1||r.taskId!==taskId||r.taskRevision!==revision||!Number.isSafeInteger(r.boardRevision)||r.boardRevision<0||!clock(r.checkedAt)||typeof r.fresh!=='boolean'||typeof r.eligible!=='boolean'||typeof r.gateEnabled!=='boolean'||!Array.isArray(r.blocks)||r.blocks.length>20||!r.blocks.every(b=>Object.hasOwn(evidenceBlockLabels,b))||!['confirmed-manual','unconfirmed'].includes(r.review)||r.observedOverlap!=='unevaluated')return false;
 if(!r.checks||!['passed','failed','unknown'].includes(r.checks.state)||r.checks.checkedAt!==undefined&&!clock(r.checks.checkedAt)||!validRecordedFileReport(r.observedFiles))return false;
 if(r.checks.url!==undefined&&!/^https:\/\/github\.com\/[a-zA-Z0-9-]+\/[a-zA-Z0-9_.-]+\/pull\/[1-9][0-9]*$/.test(r.checks.url))return false;
 if(!Array.isArray(r.intervals)||r.intervals.length>100||!r.intervals.every(i=>token(i.id)&&token(i.taskId)&&token(i.sessionId,1000)&&i.source==='manual-declaration'&&clock(i.startedAt)&&(i.endedAt===undefined||clock(i.endedAt))&&Array.isArray(i.fileIdentities)&&i.fileIdentities.length<=20&&i.fileIdentities.every(sha)))return false;
 if(!Array.isArray(r.overlaps)||r.overlaps.length>100||!r.overlaps.every(i=>token(i.intervalId)&&token(i.otherTaskId)&&token(i.otherSessionId,1000)&&Number.isSafeInteger(i.fileCount)&&i.fileCount>0&&i.fileCount<=20&&i.source==='manual-declaration'))return false;
 const c=r.capture;
 if(c&&(!token(c.id)||c.taskId!==r.taskId||!Number.isSafeInteger(c.taskRevision)||c.taskRevision<1||!token(c.projectId)||!token(c.checkoutSessionId,1000)||!sha(c.digest)||!sha(c.checkoutIdentity)||!clock(c.checkedAt)||!c.artifact||!token(c.artifact.id)||!token(c.artifact.version)||typeof c.requireGate!=='boolean'||!/^([a-f0-9]{40}|[a-f0-9]{64})$/.test(c.head)||!Array.isArray(c.files)||!c.files.length||c.files.length>20||!c.files.every(f=>token(f.path,1000)&&!f.path.startsWith('/')&&!f.path.includes('\\')&&!f.path.split('/').some(p=>!p||p==='.'||p==='..')&&sha(f.sha256)&&sha(f.identity)&&Number.isSafeInteger(f.bytes)&&f.bytes>=0&&f.bytes<=TASK_EVIDENCE_LIMITS.fileBytes&&typeof f.matchesCommit==='boolean'&&(f.commitBlob===undefined||/^([a-f0-9]{40}|[a-f0-9]{64})$/.test(f.commitBlob)))))return false;
 if(r.annotations!==undefined&&(!c||!r.fresh||!validFileCheckAnnotations(r.annotations,c.files)))return false;
 return true;
}
