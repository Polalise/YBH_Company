export interface FileOperationIdentity {schema:'ybh-file-operation-identity/v1';basis:'explicit-record-path-at-ingest';eventKey:string;sessionId:string;projectId:string;resolvedAt:string;limited:boolean;files:{fileId:string;repositoryFileId:string;checkoutId:string}[]}
export function publicFileOperationIdentity(value:unknown,event:unknown):FileOperationIdentity|undefined;
export function publicFileOperationEvent<T>(event:T):T;
