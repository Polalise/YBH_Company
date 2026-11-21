export interface OwnedBudgetPolicy {dailyRuns:number;dailyMeetings:number;dailySeconds:number;runSeconds:number}
export interface OwnedBudgetReport {
 version:1;day:string;configured:boolean;policy?:OwnedBudgetPolicy;
 reserved:{runs:number;meetings:number;seconds:number};
 runConfirmations:{started:number;closed:number;unconfirmed:number;seconds:number};
 available:{run:boolean;meeting:boolean};money:'not-enforced';source:'owned-start-reservations';
}
export function validOwnedBudgetPolicy(value:unknown):value is OwnedBudgetPolicy {
 if(!value||typeof value!=='object'||Array.isArray(value))return false;const p=value as OwnedBudgetPolicy;
 return Object.keys(p).sort().join(',')==='dailyMeetings,dailyRuns,dailySeconds,runSeconds'&&Number.isSafeInteger(p.dailyRuns)&&p.dailyRuns>=0&&p.dailyRuns<=500&&Number.isSafeInteger(p.dailyMeetings)&&p.dailyMeetings>=0&&p.dailyMeetings<=200&&Number.isSafeInteger(p.dailySeconds)&&p.dailySeconds>=0&&p.dailySeconds<=86400&&Number.isSafeInteger(p.runSeconds)&&p.runSeconds>=1&&p.runSeconds<=120;
}
export function validOwnedBudgetReport(value:unknown):value is OwnedBudgetReport {
 if(!value||typeof value!=='object'||Array.isArray(value))return false;const r=value as OwnedBudgetReport,num=(v:unknown)=>Number.isSafeInteger(v)&&Number(v)>=0;
 return r.version===1&&typeof r.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.day)&&typeof r.configured==='boolean'&&(r.configured?validOwnedBudgetPolicy(r.policy):r.policy===undefined)&&r.money==='not-enforced'&&r.source==='owned-start-reservations'&&!!r.reserved&&num(r.reserved.runs)&&num(r.reserved.meetings)&&num(r.reserved.seconds)&&!!r.runConfirmations&&num(r.runConfirmations.started)&&num(r.runConfirmations.closed)&&num(r.runConfirmations.unconfirmed)&&num(r.runConfirmations.seconds)&&r.runConfirmations.closed+r.runConfirmations.unconfirmed===r.runConfirmations.started&&!!r.available&&typeof r.available.run==='boolean'&&typeof r.available.meeting==='boolean';
}
