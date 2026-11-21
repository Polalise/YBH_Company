// Our adapter/wire versions, never a claim about an installed provider runtime.
export const HOOK_ADAPTER_VERSION='2.0.0';
export const HOOK_WIRE_VERSION=2;
export const hookAdapter=provider=>['codex','claude'].includes(provider)?{id:'devspace-command-hook',version:HOOK_ADAPTER_VERSION,inputProfile:provider+'-command-fields/v1'}:undefined;
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
export function supportedHookWire(input){
 if(!object(input)||!['codex','claude'].includes(input.provider))return false;
 if(input.version===1)return input.adapter===undefined;
 const expected=hookAdapter(input.provider),adapter=input.adapter;
 return input.version===2&&object(adapter)&&Object.keys(adapter).length===3&&Object.keys(expected).every(key=>adapter[key]===expected[key]);
}
export const emptyHookAdapterState=()=>({schema:'devspace-hook-input/v1',implementation:HOOK_ADAPTER_VERSION,supportedVersions:[1,2],lastInput:'none',validatedReadAttempts:{v1:0,v2:0},unknownReadAttempts:0,runtimeVersion:'unknown'});
const count=v=>Number.isSafeInteger(v)&&v>=0&&v<=Number.MAX_SAFE_INTEGER;
export function publicHookAdapterState(value){
 if(!object(value)||value.schema!=='devspace-hook-input/v1'||value.implementation!==HOOK_ADAPTER_VERSION||!Array.isArray(value.supportedVersions)||JSON.stringify(value.supportedVersions)!=='[1,2]'||!['none','v1','v2','unknown'].includes(value.lastInput)||!object(value.validatedReadAttempts)||!count(value.validatedReadAttempts.v1)||!count(value.validatedReadAttempts.v2)||!count(value.unknownReadAttempts)||value.runtimeVersion!=='unknown')return undefined;
 return {schema:value.schema,implementation:HOOK_ADAPTER_VERSION,supportedVersions:[1,2],lastInput:value.lastInput,validatedReadAttempts:{v1:value.validatedReadAttempts.v1,v2:value.validatedReadAttempts.v2},unknownReadAttempts:value.unknownReadAttempts,runtimeVersion:'unknown'};
}
export function hookAdapterReceipt(previous,version){
 const state=publicHookAdapterState(previous)||emptyHookAdapterState(),known=version===1||version===2,key=version===1?'v1':'v2';
 return {...state,lastInput:known?key:'unknown',validatedReadAttempts:{...state.validatedReadAttempts,...(known?{[key]:Math.min(Number.MAX_SAFE_INTEGER,state.validatedReadAttempts[key]+1)}:{})},unknownReadAttempts:known?state.unknownReadAttempts:Math.min(Number.MAX_SAFE_INTEGER,state.unknownReadAttempts+1)};
}
