export const LEGACY_DESIGN_CHECK:Readonly<{commit:string;blob:string;path:string;bytes:number;sha256:string}>;
export function designToolchainPlan(args?:string[]):{
 schema:string;status:'plan-only';execution:'not-run';activity:Record<string,number>;activityScope:string;
 existingEntries:Array<{id:string;command:string;meaning:string;examples?:string[]}>;
 unavailableInThisEntry:Array<{id:string;execution:string;activeExecutionSupported:boolean;currentAvailability:string}>;
 historical:{source:typeof LEGACY_DESIGN_CHECK;verification:string;recordedDate:string;reportedChecks:number;reportedPasses:number;reportedFailures:number;includesExistenceChecks:number;meaning:string};
 limitations:string[];
};
