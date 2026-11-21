export const SOURCE_HEAD_LIMIT:number,SOURCE_TAIL_LIMIT:number,SOURCE_FILE_LIMIT:number;
export type SourceReason='duplicate-selected-source'|'source-not-regular'|'source-changed'|'empty-source'|'source-invalid-utf8'|'no-object-records'|'incomplete-record-window'|'source-unreadable';
export interface SourceUnavailable {input:string;state:'metadata-unavailable';reasonCode:SourceReason}
export interface SourceMetadata {input:string;state:'metadata-observed'|'format-unconfirmed';parsedRows:number;unparsedRows:number;bytesRead:number;envelopeKinds:Record<string,number>;roles:Record<string,number>;publicBlockKinds:Record<string,number>;unknownEnvelopeRows:number;excludedCopyRows:number;contradictoryRoleRows:number;recordedGeneratorVersions:string[];versionsLimited:boolean;coverage:'bounded-selected-windows';partial:true;versionBasis:'recorded-generator-fields';runtimeCompatibility:'unverified'}
export interface RuntimeMetadataReport {schema:'ybh-runtime-source-metadata/v1';scope:'explicit-local-file-metadata';checkedAt:string;provider:'codex'|'claude';sources:(SourceUnavailable|SourceMetadata)[];installedRuntimeBinding:'unverified';limitations:string[]}
export function inspectRuntimeFiles(provider:'codex'|'claude',files:readonly string[]):Promise<RuntimeMetadataReport>;
export function inspectRuntime(args:readonly string[]):Promise<RuntimeMetadataReport>;
