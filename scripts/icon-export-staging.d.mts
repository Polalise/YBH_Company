export type IconName='home'|'employees'|'tasks'|'history'|'location'|'file'|'connected'|'disconnected'|'pause'|'play'|'zoom-in'|'zoom-out'|'reset'|'next'|'check'|'warning';
export const iconNames:readonly IconName[];
export const iconInputPaths:readonly string[];
export type IconExportResult={status:'recorded';runId:string;reportPath:string;sidecarPath:string;recordId:string}|{status:'failed'|'cancelled';runId:string;reportPath:string;reasonCode:string};
export function exportIconsToStaging(options:{root:string;sourceRoot?:string;renderIcon:(name:IconName)=>string|Buffer|Promise<string|Buffer>;producer?:'lucide-react'|'synthetic-fixture';sourceCommit?:string;runId?:string;signal?:AbortSignal}):Promise<IconExportResult>;
