export type RunState='prepared'|'starting'|'running'|'cancelling'|'completed'|'failed'|'interrupted'|'stopped'|'unconfirmed';
export const runLabels:Record<RunState,string>={prepared:'실행 내용 확인',starting:'실행 시작 중',running:'실행 중',cancelling:'중단 요청 중',completed:'응답 반환',failed:'실행 실패',interrupted:'중단 확인',stopped:'프로세스 종료 확인 · 결과 미확인',unconfirmed:'종료 확인 필요'};
export const activeRunStates:RunState[]=['starting','running','cancelling','unconfirmed'];
export interface ReportStyleEmployee {id:string;name:string;profileVersion:number}
export interface ReportStylePreview {employee:ReportStyleEmployee;formatVersion:number;instruction:string;confirmation:string;expiresAt:string}
export interface ReportStyleChoices {employees:ReportStyleEmployee[];options:{id:string;label:string}[]}
export interface OwnedRun {
 reportStyle?:true;
 meetingId?:string;budget?:{reservationId:string;maxRuntimeSeconds:number;kind:'run'|'meeting'};
 id:string; requestKey:string; taskId:string; taskRevision:number; projectId:string; title:string; criteria:string[];
 rootId:string; cwd:string; model?:string; state:RunState; createdAt:string; updatedAt:string;
 owner?:string; ownerPid?:number; workerPid?:number; threadId?:string; turnId?:string;
 cancelRequestedAt?:string; turnStatus?:'completed'|'failed'|'interrupted'; note:string;
 commandResults:{id:string;exitCode:number|null}[]; commandResultsLimited?:boolean;resultHash?:string; resultAvailable?:boolean;controllable?:boolean;
}
export interface RunRoot {id:string;projectId:string;path:string}
export interface ExecutionReview extends OwnedRun {reportPreview?:ReportStylePreview}
export interface ExecutionRunRecord extends OwnedRun {reportAttribution?:{employeeId:string;profileVersion:number}}
export interface ExecutionView {enabled:boolean;reason:string;model:string;roots:RunRoot[];runs:ExecutionRunRecord[];totalRuns?:number;maxRuntimeSeconds:number;blockedByMeeting?:boolean;budget?:import('./owned-budget.ts').OwnedBudgetReport;budgetUnavailable?:boolean;reportStyle?:ReportStyleChoices}
