import {createHash} from 'node:crypto';
import {lstatSync,realpathSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {stableVisualFile} from './visual-build-source.mjs';

// Reviewed mechanical producers only. This is a trusted-producer safety guard,
// not an OS sandbox or a licence/source authentication mechanism.
const fullTransform=(script,sources=[],helpers=[],catalog=false)=>({
 scripts:[script,...helpers,...(catalog?['build-full-catalog.mjs','build-runtime-catalog.mjs']:[])],commands:[script],packages:['sharp'],
 inputs:['assets/design-source','assets/design-exports','public/office-assets'],
 outputs:['public/office-assets/full-v3','assets/design-exports/full-v3',...sources,...(catalog?['assets/design-source/full-v3/manifest.json']:[])],
});
export const ASSET_STAGE_RECIPES={
 'office-v1':{scripts:['prepare-office-assets.mjs','pack-office-assets.mjs','build-asset-gallery.mjs','verify-office-assets.mjs'],outputs:['public/office-assets/v1','assets/design-exports','docs/design/ASSET_GALLERY.html','docs/design/asset-verification.json']},
 'pack-office-v1':{scripts:['pack-office-assets.mjs'],outputs:['public/office-assets/v1']},
 'runtime-catalog':{scripts:['build-runtime-catalog.mjs'],outputs:['public/office-assets/full-v3/catalog.runtime.json']},
 'full-catalog':{scripts:['build-full-catalog.mjs','build-runtime-catalog.mjs'],outputs:['public/office-assets/full-v3','assets/design-source/full-v3/manifest.json']},
 'mobile-webp':{scripts:['prepare-mobile-webp.mjs'],outputs:['public/office-assets/mobile-v1']},
 'asset-gallery':{scripts:['build-asset-gallery.mjs'],outputs:['docs/design/ASSET_GALLERY.html']},
 'verify-office-v1':{scripts:['verify-office-assets.mjs'],outputs:['docs/design/asset-verification.json']},
 'full-characters':fullTransform('prepare-full-characters.mjs'),
 'full-rooms':fullTransform('prepare-full-rooms.mjs'),
 'server-rack':fullTransform('prepare-server-rack.mjs',['assets/design-source/server-rack-v1.json'],[],true),
 'seated-back':fullTransform('prepare-seated-back.mjs',['assets/design-source/room-ergonomics/source.json'],[],true),
 'contact-poses':fullTransform('prepare-contact-poses.mjs',['assets/design-source/contact-poses/source.json'],['source-silhouettes.mjs'],true),
 'contact-surfaces':fullTransform('prepare-contact-surfaces.mjs',['assets/design-source/contact-surfaces/source.json'],['source-silhouettes.mjs'],true),
 'action-cycles':fullTransform('prepare-action-cycles.mjs',['assets/design-source/action-cycles/source.json'],['source-silhouettes.mjs'],true),
 'contact-chairs':fullTransform('prepare-contact-chairs.mjs',[],[],true),
 'room-study-assets':{scripts:['prepare-room-study-assets.mjs'],packages:['sharp'],inputs:['assets/design-source/room-studies-v2','public/office-assets/room-studies-v2'],outputs:['public/office-assets/room-studies-v2']},
 'mobile-waiting':{scripts:['prepare-mobile-waiting.mjs'],packages:['sharp'],inputs:['assets/design-source/mobile-waiting-v1','public/office-assets/mobile-waiting-v1'],outputs:['public/office-assets/mobile-waiting-v1']},
 'runtime-v1':{scripts:['prepare-runtime-assets.mjs','pack-runtime-assets.mjs','index-runtime-assets.mjs','verify-runtime-assets.mjs'],packages:['sharp','@assetpack/core'],inputs:['assets/design-source','assets/design-exports','public/office-assets','docs/design/runtime-asset-verification.json'],outputs:['public/office-assets/runtime-v1','assets/design-exports/runtime-v1','docs/design/runtime-asset-verification.json']},
 'pack-runtime-v1':{scripts:['pack-runtime-assets.mjs'],packages:['@assetpack/core'],inputs:['assets/design-source','public/office-assets/runtime-v1'],outputs:['public/office-assets/runtime-v1']},
 'production-v2':{scripts:['prepare-production-catalog.mjs','verify-runtime-assets.mjs'],packages:['sharp'],inputs:['assets/design-source','assets/design-exports','public/office-assets','docs/design/production-asset-verification.json'],outputs:['public/office-assets/production-v2','docs/design/production-asset-verification.json']},
 'verify-runtime-v1':{scripts:['verify-runtime-assets.mjs'],packages:['sharp'],inputs:['assets/design-source','assets/design-exports','public/office-assets','docs/design/runtime-asset-verification.json'],outputs:['docs/design/runtime-asset-verification.json']},
 'verify-production-v2':{scripts:['verify-runtime-assets.mjs'],packages:['sharp'],inputs:['assets/design-source','assets/design-exports','public/office-assets','docs/design/production-asset-verification.json'],outputs:['docs/design/production-asset-verification.json']},
 'verify-floor-v4':{scripts:['verify-floor-assets.mjs'],packages:['sharp'],inputs:['assets/design-source','assets/design-exports','public/office-assets','docs/design/floor-asset-verification.json'],referenceManifests:['assets/design-source/floor-v4/manifest.json'],outputs:['docs/design/floor-asset-verification.json']},
 'verify-full-v3':{scripts:['verify-full-art.mjs'],packages:['sharp'],inputs:['assets/design-source','assets/design-exports','public/office-assets','docs/design/full-art-verification.json'],referenceManifests:['assets/design-source/full-v3/manifest.json'],outputs:['docs/design/full-art-verification.json']},
 'verify-mobile-v1':{scripts:['normalize-mobile-svg-inputs.mjs','verify-mobile-pack.mjs'],packages:['sharp'],inputs:['assets/design-source','assets/design-exports','public/office-assets','docs/design/mobile-v1/asset-verification.json'],outputs:['public/office-assets/mobile-v1/icons','docs/design/mobile-v1/svg-normalization.json','docs/design/mobile-v1/asset-verification.json']},
 'floor-review-v4':{scripts:['prepare-floor-assets.mjs','verify-floor-assets.mjs'],packages:['sharp'],inputs:['assets/design-source/floor-v4','assets/design-exports/floor-v4','docs/design/details/13-floor-layout/c-interaction-v2.png','docs/design/FLOOR_ASSET_GALLERY.html','docs/design/floor-asset-verification.json'],outputs:['assets/design-source/floor-v4/manifest.json','assets/design-exports/floor-v4','docs/design/FLOOR_ASSET_GALLERY.html','docs/design/floor-asset-verification.json']},
 'floor-runtime-v4':{scripts:['prepare-floor-runtime.mjs'],packages:['sharp'],inputs:['assets/design-source/floor-v4','public/office-assets/full-v3','docs/design/details/13-floor-layout/c-interaction-v2.png'],outputs:['public/office-assets/full-v3/floor','public/office-assets/full-v3/floor-assets.json']},
 'floor-runtime-register-v4':{scripts:['prepare-floor-runtime.mjs','build-runtime-catalog.mjs'],packages:['sharp'],inputs:['assets/design-source/floor-v4','public/office-assets/full-v3','docs/design/details/13-floor-layout/c-interaction-v2.png'],outputs:['public/office-assets/full-v3']},
 'mobile-png-v1':{scripts:['prepare-mobile-assets.mjs'],packages:['sharp'],inputs:['assets/design-source/mobile-v1','public/office-assets/mobile-v1'],outputs:['public/office-assets/mobile-v1']},
 'mobile-documentation-v1':{scripts:['document-mobile-assets.mjs'],packages:[],inputs:['assets/design-source/mobile-v1','public/office-assets/mobile-v1','docs/design/mobile-v1/review-manifest.json'],outputs:['assets/design-source/mobile-v1','public/office-assets/mobile-v1','docs/design/mobile-v1/review-manifest.json']},
 'full-working-set':{scripts:['measure-full-working-set.ts','working-set-plan.mjs'],commands:['measure-full-working-set.ts'],nodeImports:['tsx'],packages:['tsx'],inputs:['src','shared','assets/design-source','assets/design-exports','public/office-assets','docs/design/full-working-set.json'],outputs:['docs/design/full-working-set.json']},
};
export const ASSET_STAGE_LIMITS={files:4096,fileBytes:32*1024*1024,totalBytes:512*1024*1024,contextBytes:64*1024};
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
const fail=()=>{throw Error('Run this producer through the explicit artifact staging runner; fixed source/public writes are disabled.');};
const privateAssetSegment=value=>/^(?:\.office|\.private|\.ssh|(?:private|secrets?|credentials?|tokens?)(?:\.json)?|auth\.json|private-work\.json)$/i.test(value)||/\.(?:pem|pfx|p12|key)$/i.test(value);
export function assetRelativePath(value){
 if(typeof value!=='string'||!value||value.length>1000||/[\p{Cc}\p{Cf}\\:]/u.test(value)||value.split('/').some(p=>!p||p==='.'||p==='..'||privateAssetSegment(p)||/[. ]$|[<>"|?*]/.test(p)||/^(?:\.git|\.codex-attachments|\.env(?:\..*)?|con|prn|aux|nul|clock\$|conin\$|conout\$|com[0-9¹²³]|lpt[0-9¹²³])(?:\.|$)/i.test(p)))fail();
 return value;
}
function checkedDirectory(root,relative){
 const base=realpathSync(root);let current=base;
 for(const segment of assetRelativePath(relative).split('/')){current=path.join(current,segment);const info=lstatSync(current);if(info.isSymbolicLink()||!info.isDirectory()||realpathSync(current)!==current)fail();}
 return current;
}
export function assertAssetStage(moduleUrl,destination){
 if(process.argv.length>2)fail(); // Reviewed recipes accept no external/native source argv.
 const script=realpathSync(fileURLToPath(moduleUrl)),repo=realpathSync(path.dirname(path.dirname(script))),name=path.basename(script);
 if(path.dirname(script)!==path.join(repo,'scripts'))fail();
 const cwd=realpathSync(process.cwd()),relative=path.relative(repo,cwd).split(path.sep).join('/'),match=/^output\/artifact-staging\/run-([a-f0-9-]{36})\/work$/.exec(relative);
 if(!match||!uuid(match[1])||checkedDirectory(repo,relative)!==cwd)fail();
 const context=JSON.parse(stableVisualFile(repo,relative.replace(/\/work$/,'/context.json'),ASSET_STAGE_LIMITS.contextBytes));
 if(!context||typeof context!=='object'||Array.isArray(context)||Object.keys(context).sort().join(',')!=='recipe,runId,schema,scripts,sourceCommit'||!Object.hasOwn(ASSET_STAGE_RECIPES,context.recipe))fail();
 const recipe=ASSET_STAGE_RECIPES[context.recipe];
 if(context.schema!=='ybh-asset-stage-context/v1'||context.runId!==match[1]||context.sourceCommit!=='unknown'&&!/^[a-f0-9]{40}$/.test(context.sourceCommit)||!recipe.scripts.includes(name)||!Array.isArray(context.scripts)||context.scripts.length!==recipe.scripts.length||context.scripts.some((entry,i)=>!entry||typeof entry!=='object'||Object.keys(entry).sort().join(',')!=='path,sha256'||entry.path!=='scripts/'+recipe.scripts[i]||typeof entry.sha256!=='string'||!/^[a-f0-9]{64}$/.test(entry.sha256)))fail();
 const source=context.scripts.find(entry=>entry.path==='scripts/'+name);if(!source||hash(stableVisualFile(repo,source.path))!==source.sha256)fail();
 if(destination!==undefined){const target=path.resolve(destination),inside=path.relative(cwd,target).split(path.sep).join('/');assetRelativePath(inside);if(!recipe.outputs.some(out=>inside===out||inside.startsWith(out+'/')))fail();
  let parent=target;while(parent!==cwd){try{if(lstatSync(parent).isSymbolicLink()||realpathSync(parent)!==parent)fail();}catch(error){if(error.code!=='ENOENT')throw error;}parent=path.dirname(parent);}
 }
 return {runId:context.runId,recipe:context.recipe,workRoot:cwd};
}
