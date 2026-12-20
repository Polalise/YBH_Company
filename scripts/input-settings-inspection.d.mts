import type {InputInspectionOptions,HookFragment} from './manage-office-hooks.mjs';
import type {InputLayer,InputDefinition} from '../shared/input-diagnostics.ts';
export function inspectHookLayer(file:string,provider:string,fragment:HookFragment,context?:InputInspectionOptions):Promise<Omit<InputLayer,'id'>>;
export function inspectDefinition(file:string,kind:'skill'|'agent',provider:string,context?:InputInspectionOptions):Promise<Omit<InputDefinition,'id'>>;
