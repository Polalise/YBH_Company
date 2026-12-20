import type {RunRoot} from './execution.ts';
export type MeetingState='prepared'|'running'|'cancelling'|'returned'|'partial'|'cancelled'|'stale'|'unconfirmed';
export const meetingLabels:Record<MeetingState,string>={prepared:'발언 전 확인',running:'검토 발언 중',cancelling:'중단 요청 중',returned:'두 발언 반환',partial:'일부 실패 · 결과 미확인',cancelled:'중단 확인',stale:'대상 변경 · 검토 무효',unconfirmed:'실행 종료 확인 필요'};
export const activeMeetingStates:MeetingState[]=['running','cancelling','unconfirmed'];
export interface ReviewSpeech {
 position:'no_blocker_found'|'needs_changes'|'cannot_assess';
 peerResponse:'not_applicable'|'agrees'|'disagrees'|'unclear';
 findings:{line:number;note:string}[];
}
export interface ReviewMeeting {
 id:string;requestKey:string;revision:number;taskId:string;taskRevision:number;projectId:string;title:string;criteria:string[];
 artifact:{id:string;name:string;version:string};rootId:string;relativePath:string;hash:string;bytes:number;lines:number;
 state:MeetingState;note:string;createdAt:string;updatedAt:string;ownerPid?:number;owner?:string;cancelRequested?:boolean;
 roles:{name:string;runId?:string;state:'waiting'|'running'|'returned'|'failed';position?:ReviewSpeech['position'];peerResponse?:ReviewSpeech['peerResponse'];hash?:string}[];
 conclusion?:{source:'manual';decision:'accept'|'changes'|'hold';note:string;at:string};
 controllable?:boolean;responsesAvailable?:boolean;
}
export interface MeetingView {enabled:boolean;reason:string;model:string;roots:RunRoot[];meetings:ReviewMeeting[];busy:boolean;budget?:import('./owned-budget.ts').OwnedBudgetReport;budgetUnavailable?:boolean}
