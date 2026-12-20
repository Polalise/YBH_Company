import {createHash, randomUUID} from 'node:crypto';
import {BoardError} from './board.ts';
import type {Store} from './store.ts';

const formatVersion = 1;
const options = [
  {id:'polite', label:'간결한 존댓말', sentence:'간결한 존댓말로 보고합니다.'},
  {id:'evidence-first', label:'근거 먼저', sentence:'결론에 앞서 확인 가능한 근거를 제시합니다.'},
  {id:'unverified-separate', label:'미확인 항목 별도 표기', sentence:'확인하지 못한 항목은 별도로 표시합니다.'},
];

export interface ReportStyleSelection {employeeId:string;optionIds:string[]}
export interface ReportStyleBinding extends ReportStyleSelection {
  profileVersion:number;
  formatVersion:number;
  digest:string;
  checkoutDigest:string;
  nonce:string;
}

const digest = (value:string) => createHash('sha256').update(value).digest('hex');
const instruction = (ids:string[]) => ['보고 작성 지침', ...options.filter(option => ids.includes(option.id)).map(option => option.sentence)].join('\n');
const stale = () => new BoardError('직원이나 보고 지침이 바뀌었습니다. 새 실행 내용을 확인해 주세요.',409);

export function reportStyleChoices(store:Store) {
  return {employees:store.reportStyleEmployees(),options:options.map(({id,label}) => ({id,label}))};
}

export function parseReportStyle(input:unknown):ReportStyleSelection {
  if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).length !== 2) {
    throw new BoardError('직원과 서버에서 제공하는 보고 지침을 선택해 주세요.');
  }
  const {employeeId,optionIds} = input as Record<string,unknown>;
  if (typeof employeeId !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(employeeId) || !Array.isArray(optionIds) || !optionIds.length || optionIds.length > options.length) {
    throw new BoardError('직원과 서버에서 제공하는 보고 지침을 선택해 주세요.');
  }
  const selected = options.filter(option => optionIds.includes(option.id)).map(option => option.id);
  if (selected.length !== optionIds.length) throw new BoardError('지원하는 보고 지침을 한 번씩 선택해 주세요.');
  return {employeeId,optionIds:selected};
}

export function bindReportStyle(store:Store, selection:ReportStyleSelection, checkoutDigest:string):ReportStyleBinding {
  const [employee] = store.reportStyleEmployees(selection.employeeId);
  if (!employee) throw stale();
  return {...selection,profileVersion:employee.profileVersion,formatVersion,digest:digest(instruction(selection.optionIds)),checkoutDigest,nonce:randomUUID()};
}

export function reportStylePreview(store:Store, runId:string, binding:ReportStyleBinding) {
  const [employee] = store.reportStyleEmployees(binding.employeeId);
  const text = instruction(binding.optionIds);
  if (!employee || employee.profileVersion !== binding.profileVersion || binding.formatVersion !== formatVersion || digest(text) !== binding.digest) throw stale();
  const confirmation = digest(JSON.stringify([runId,binding.nonce,binding.employeeId,binding.profileVersion,binding.formatVersion,binding.digest,binding.checkoutDigest]));
  return {employee,formatVersion,instruction:text,confirmation};
}
