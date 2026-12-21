export interface OutcomeCounts {succeeded:number;failed:number;unknown:number}
export interface RecordedAnalysisDiagnostics {
 version:1;inputDigest:string;partial:true;
 density:{basis:'recorded-utc-hour';missing:'not-filled';bins:({hour:string;results:number}&OutcomeCounts)[]};
 outcomes:OutcomeCounts&{strictPairs:number;excludedPairs:number;successFraction:{numerator:number;denominator:number};toolKinds:number;truncated:boolean;tools:({tool:string;pairs:number}&OutcomeCounts)[]};
 followups:{basis:'same-recorded-turn';eligibleFailures:number;unattributedFailures:number;outOfOrderRequests:number;newRequests:number;sameTool:number;changedTool:number;unknownTool:number;reusedCallId:number;unmatchedFailures:number};
 pending:{basis:'stored-seq-logical-projection';status:'partial'|'unavailable';peak:number|null;atEnd:number|null;usedRecords:number;omittedPrefix:number;reason:'bounded-projection'|'missing-start-boundary'|'projection-unavailable'};
 files:{basis:'observed-generation-markers';currentState:'not-checked';editingStarts:number;verifiedRows:number;missingProof:number;rejectedProof:number;partialProof:number;fileCount:number;truncated:boolean;entries:{identity:string;requests:number;checkoutCount:number;checkoutIdentities:string[];checkoutLimited:boolean}[];
  binding?:{unknownRows:number;conflictingRows:number;outsideOnlyRows:number}};
}
