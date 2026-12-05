import type {ProjectNote} from './directory.ts';

export const memoryVisibility={private:'직원 개인',team:'프로젝트 팀',public:'원격 관제 공개'} as const;
export interface MemoryPolicy {
 visibility:keyof typeof memoryVisibility;
 forgetOn?:string;
}

export function calendarDay(value:unknown):value is string{
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value.startsWith('0000'))return false;
 const at=new Date(value);
 return Number.isFinite(at.getTime())&&at.toISOString().slice(0,10)===value;
}

export function memoryPolicyIssue(policy:unknown,employeeId?:string):string|undefined{
 if(!policy||typeof policy!=='object'||Array.isArray(policy))return '기억 접근·보존 정책을 확인해 주세요.';
 if(Object.keys(policy).some(key=>key!=='visibility'&&key!=='forgetOn'))return '기억 접근·보존 정책을 확인해 주세요.';
 const {visibility,forgetOn}=policy as Partial<MemoryPolicy>;
 if(typeof visibility!=='string'||!Object.hasOwn(memoryVisibility,visibility))return '기억 공개 범위를 선택해 주세요.';
 if(visibility==='private'&&!employeeId)return '개인 기억은 소유 직원을 지정해 주세요.';
 if(forgetOn!==undefined&&!calendarDay(forgetOn))return '기억 삭제 예정일을 확인해 주세요.';
}

export function sameMemoryPolicy(a?:MemoryPolicy,b?:MemoryPolicy){
 return a?.visibility===b?.visibility&&a?.forgetOn===b?.forgetOn;
}

export function memoryDue(note:ProjectNote,now:number){
 return note.policy?.forgetOn!==undefined&&Date.parse(note.policy.forgetOn)<=now;
}
