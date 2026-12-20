export type DeclaredSurfaceReason='explicit-pair'|'missing-declaration'|'unsupported-declaration'|'contradictory-declaration'|'multiple-sources'|'non-root-source';
export interface DeclaredSurface {kind:'app'|'cli'|'unknown';basis:'recorded-declaration';reason:DeclaredSurfaceReason;coverage:'partial';runtimeBinding:'unverified'}
export function unknownDeclaredSurface(reason?:DeclaredSurfaceReason):DeclaredSurface;
export function declaredSurfaceFromMetadata(metadata:unknown,provider:unknown):DeclaredSurface|undefined;
export function publicDeclaredSurface(value:unknown,provider:unknown):DeclaredSurface|undefined;
