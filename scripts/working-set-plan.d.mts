export interface WorkingSetFile {file:string;width:number;height:number;keys:string[];resolution:'1x'|'2x';source:'full-v3'|'room-studies-v2'}
export function workingSetFiles(keys:string[],catalog:{assets:any[]},index:any,studyCatalog:{assets:any[]},resolution:'1x'|'2x'):WorkingSetFile[];
