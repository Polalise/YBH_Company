// Mechanical reuse of the existing office.svg. This command writes only a new
// capture-staging run; adopting reviewed PNGs into public is a separate manual step.
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {captureToStaging} from './capture-staging.mjs';
import {localFile} from './artifact-provenance.mjs';

export async function stageOfficeInstallIcons(root,invocation){
 const source=readFileSync(localFile(root,'public/office.svg'));
 const context={fixtureId:'office-install-icons-mechanical',synthetic:true,sourceCommit:'unknown',invocation,browser:{name:'sharp-rasterizer-not-a-browser',version:sharp.versions.sharp},viewport:{width:512,height:512,deviceScaleFactor:1},inputs:['public/office.svg','scripts/stage-office-install-icons.mjs']};
 return captureToStaging(root,context,async({runId,writeOutput})=>{
  const outputs=[];for(const size of [192,512]){const bytes=await sharp(source,{density:192}).resize(size,size).png().toBuffer(),name=`office-icon-${size}.png`;writeOutput(name,bytes);outputs.push({name,width:size,height:size,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});}
  writeOutput('rasterization.json',Buffer.from(JSON.stringify({schema:'ybh-office-icon-rasterization/v1',runId,conversion:'existing SVG rasterized to PNG; no new artwork',source:{path:'public/office.svg',sha256:createHash('sha256').update(source).digest('hex')},outputs,environment:{node:process.version,platform:process.platform,arch:process.arch,sharp:sharp.versions},invocation,sourceCommit:'unknown; captured working files are the input evidence',rights:{status:'unknown',basis:'existing office.svg; this conversion certifies neither ownership nor rights'},validation:{actualBrowser:false,actualPhone:false,installOrAuthentication:false},adoption:'not performed; capture-staging output only'},null,2)+'\n'));
  return true;
 });
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{if(process.argv.length!==4||process.argv[2]!=='--root'||!path.isAbsolute(process.argv[3]))throw Error('usage: node scripts/stage-office-install-icons.mjs --root <absolute isolated worktree>');console.log(JSON.stringify(await stageOfficeInstallIcons(process.argv[3],['node','scripts/stage-office-install-icons.mjs','--root',process.argv[3]]),null,2));}catch(error){console.error(error.message);process.exitCode=1;}
}
