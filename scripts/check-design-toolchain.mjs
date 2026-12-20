import path from 'node:path';
import {fileURLToPath} from 'node:url';

// Historical source bytes are preserved as text, never imported or evaluated here.
export const LEGACY_DESIGN_CHECK=Object.freeze({
  commit:'c628aba2ef91fc080a7d5e76c0010edf82d91145',
  blob:'8550aadc546d400f7e7ddf4503ac95e21b5ffdfd',
  path:'scripts/legacy/check-design-toolchain.mjs.txt',
  bytes:7157,
  sha256:'ed7a8a2d79aa18faadfe4729361af8ac71dcec87fedb2a922dd96ee3d86af47b',
});

/** Pure plan only: no application filesystem access, receipt lookup, tool import or execution. */
export function designToolchainPlan(args=[]){
  if(!Array.isArray(args)||!(args.length===0||args.length===1&&args[0]==='--plan'))throw Error('Explicit plan arguments required');
  return {
    schema:'ybh-design-toolchain-plan/v1',status:'plan-only',execution:'not-run',
    activity:{applicationFileReads:0,applicationFileWrites:0,receiptLookups:0,toolImports:0,toolExecutions:0,browserLaunches:0,installationOrCacheSearches:0,networkRequests:0},
    activityScope:'Application-requested work only; Node loading this entry and its built-in modules is outside these counters.',
    existingEntries:[
      {id:'selected-installation-receipt',command:'node scripts/adoption-toolchain-receipt.mjs --root <explicit-project> --cli <explicit-installed-cli>',meaning:'Explicit selected-file/version/lock/license evidence; no tool execution or legal approval.'},
      {id:'browser-pin-plan',command:'node --import tsx scripts/run-browser-pin.mjs --cli <explicit-installed-cli> --browser <explicit-browser>',meaning:'Existing read-only pin plan. Its separately explicit execute/expected-pin boundary is unchanged; this checker never invokes it.'},
      {id:'reviewed-asset-recipe',command:'node scripts/run-asset-stage.mjs --root <explicit-linked-worktree> --recipe <reviewed-recipe>',examples:['office-v1','pack-office-v1','verify-office-v1'],meaning:'Existing explicit staging recipes retain their own execution, source and output boundaries. No new Sharp or atlas probe is created.'},
    ],
    unavailableInThisEntry:['krita','tiled','blender','playwright-chromium','playwright-firefox','playwright-webkit'].map(id=>({id,execution:'not-run',activeExecutionSupported:false,currentAvailability:'unverified'})),
    historical:{source:{...LEGACY_DESIGN_CHECK},verification:'docs/design/toolchain-verification.json',recordedDate:'2026-10-25',reportedChecks:11,reportedPasses:9,reportedFailures:2,includesExistenceChecks:3,meaning:'Historical results only; unchanged and not rerun, combined or promoted to current availability.'},
    limitations:['No automatic installation, receipt/cache discovery, native tool or browser execution.','Selected files, versions, actual execution, rights and historical attribution remain separate.','This plan does not complete U008/U047 or reduce the original acceptance criteria.'],
  };
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{console.log(JSON.stringify(designToolchainPlan(process.argv.slice(2)),null,2));}
  catch{console.error('{"error":"design-toolchain-plan-arguments-refused","hint":"Use no arguments or --plan. Tool execution is unsupported by this entry."}');process.exitCode=2;}
}
