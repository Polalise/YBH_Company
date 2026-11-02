import type {TokenUsage} from '../shared/usage.ts';
export type TokenPartRelation='within'|'exceeds'|'unknown';
const count=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const relation=(part:unknown,parent:unknown):TokenPartRelation=>count(part)&&count(parent)?part<=parent?'within':'exceeds':'unknown';
/** Same reported object only; no sum, correction, charge, scope or freshness inference. */
export function tokenPartRelations(value:TokenUsage|undefined):{cachedInput:TokenPartRelation;reasoningOutput:TokenPartRelation}{
 if(!value||typeof value!=='object'||Array.isArray(value))return {cachedInput:'unknown',reasoningOutput:'unknown'};
 return {cachedInput:relation(value.cachedInput,value.input),reasoningOutput:relation(value.reasoningOutput,value.output)};
}
