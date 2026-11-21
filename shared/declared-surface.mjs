// Recorded metadata claims only. Never infer a client from versions, paths or names.
const own=(value,key)=>value&&typeof value==='object'&&!Array.isArray(value)?Object.getOwnPropertyDescriptor(value,key)?.value:undefined;
const unknownReasons=new Set(['missing-declaration','unsupported-declaration','contradictory-declaration','multiple-sources','non-root-source']);
export function unknownDeclaredSurface(reason='missing-declaration'){
 return {kind:'unknown',basis:'recorded-declaration',reason:unknownReasons.has(reason)?reason:'unsupported-declaration',coverage:'partial',runtimeBinding:'unverified'};
}
export function declaredSurfaceFromMetadata(metadata,provider){
 if(provider!=='codex')return undefined;
 if(['isMeta','isCompactSummary','isVisibleInTranscriptOnly'].some(key=>own(metadata,key)))return unknownDeclaredSurface('unsupported-declaration');
 if(own(metadata,'provider')!==undefined&&own(metadata,'provider')!=='codex')return unknownDeclaredSurface('contradictory-declaration');
 const source=own(metadata,'source'),originator=own(metadata,'originator'),thread=own(metadata,'thread_source');
 if(source===undefined||originator===undefined)return unknownDeclaredSurface();
 if(own(metadata,'parent_thread_id')!==undefined||thread!==undefined&&thread!=='user'||source!==null&&typeof source==='object')return unknownDeclaredSurface('non-root-source');
 if(source==='cli'&&originator==='Codex Desktop'||source==='vscode'&&originator==='codex_cli_rs')return unknownDeclaredSurface('contradictory-declaration');
 const kind=source==='vscode'&&originator==='Codex Desktop'?'app':source==='cli'&&originator==='codex_cli_rs'?'cli':undefined;
 return kind?{kind,basis:'recorded-declaration',reason:'explicit-pair',coverage:'partial',runtimeBinding:'unverified'}:unknownDeclaredSurface('unsupported-declaration');
}
export function publicDeclaredSurface(value,provider){
 if(provider!=='codex'||own(value,'basis')!=='recorded-declaration'||own(value,'coverage')!=='partial'||own(value,'runtimeBinding')!=='unverified')return;
 const kind=own(value,'kind'),reason=own(value,'reason');
 if((kind==='app'||kind==='cli')&&reason==='explicit-pair')return {kind,basis:'recorded-declaration',reason,coverage:'partial',runtimeBinding:'unverified'};
 if(kind==='unknown'&&unknownReasons.has(reason))return unknownDeclaredSurface(reason);
}
