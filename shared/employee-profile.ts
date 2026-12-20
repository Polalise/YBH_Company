export interface EmployeeProfile {
  version:number;
  basis:'fictional'|'user-reported';
  principles:string;
  commitments:string;
  experience:string;
  provenance:string;
  personality?:string;
  speakingStyle?:string;
}
export const EMPLOYEE_PROFILE_LIMITS={principles:2000,commitments:2000,experience:4000,provenance:300} as const;
export const FICTIONAL_PROFILE_LIMITS={personality:200,speakingStyle:200} as const;
export const DIRECTORY_PROFILE_VIEW={header:'x-office-profile-view',query:'profileView',version:'2'} as const;
export const DIRECTORY_PROFILE_HEADERS={[DIRECTORY_PROFILE_VIEW.header]:DIRECTORY_PROFILE_VIEW.version} as const;
const text=(value:unknown,max:number):value is string=>typeof value==='string'&&value.length<=max&&!/[\p{Cf}\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value);
export const fictionalProfileText=(value:unknown,max:number):value is string=>
 typeof value==='string'&&value.length<=max&&!/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(value);
/** User-authored profile content never becomes observed experience or execution policy. */
export function employeeProfileIssue(value:unknown):string|undefined {
  if(!value||typeof value!=='object'||Array.isArray(value))return '직원 프로필 형식을 확인하지 못했습니다.';
  const p=value as Record<string,unknown>,keys=['version','basis',...Object.keys(EMPLOYEE_PROFILE_LIMITS),...Object.keys(FICTIONAL_PROFILE_LIMITS)];
  if(Object.keys(p).some(k=>!keys.includes(k))||!Number.isSafeInteger(p.version)||Number(p.version)<1||Number(p.version)>2147483647||!['fictional','user-reported'].includes(p.basis as string))return '직원 프로필 버전·출처 구분을 확인하지 못했습니다.';
  for(const [key,max]of Object.entries(EMPLOYEE_PROFILE_LIMITS))if(!text(p[key],max))return '직원 프로필 내용·길이·제어 문자를 확인해 주세요.';
  for(const [key,max]of Object.entries(FICTIONAL_PROFILE_LIMITS))if(Object.hasOwn(p,key)&&!fictionalProfileText(p[key],max))return '가상 설정은 제어 문자 없이 한 줄로 작성해 주세요.';
  if(p.basis==='user-reported'&&(p.experience as string).trim()&&!(p.provenance as string).trim())return '직접 확인한 경험의 출처를 기록해 주세요.';
}
