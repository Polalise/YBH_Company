export type ErrorBoundaryState={failed:boolean;chunk:boolean};
export const initialErrorBoundaryState:ErrorBoundaryState={failed:false,chunk:false};
const chunkMessage=/Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Loading (CSS )?chunk [\w-]+ failed|Unable to preload CSS/i;
export function isChunkLoadError(error:unknown):boolean{
  if(!error||typeof error!=='object')return false;
  const {name,message}=error as {name?:unknown;message?:unknown};
  return name==='ChunkLoadError'||(typeof message==='string'&&chunkMessage.test(message));
}
export function stateFromError(error:unknown):ErrorBoundaryState{return {failed:true,chunk:isChunkLoadError(error)};}
