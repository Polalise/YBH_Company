import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {realpathSync,lstatSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {captureContactSurfaces,fixtureOrigin} from './contact-capture.mjs';
const exec=promisify(execFile);
export function cliResult(stdout){const marker='### Result\n',normalized=stdout.replaceAll('\r\n','\n'),start=normalized.indexOf(marker);if(start<0)throw Error('CLI returned no structured capture result');const text=normalized.slice(start+marker.length).split('\n### ')[0].trim();return JSON.parse(text);}
export async function runContactCaptureCli({root,base,fixtureId,cli,sourceCommit='unknown',signal,execute=exec}){
 const origin=fixtureOrigin(base),file=realpathSync(cli);if(!lstatSync(file).isFile())throw Error('Explicit existing Playwright CLI file required');const session='contact-'+randomUUID();let attemptedOpen=false;
 const command=async (args,cleanup=false)=>{try{const result=await execute(process.execPath,[file,'-s='+session,...args],{cwd:root,env:{...process.env,NO_UPDATE_NOTIFIER:'1'},timeout:cleanup?10000:60000,maxBuffer:2*1024*1024,signal:cleanup?undefined:signal});if(/^### Error\b/m.test(result.stdout||'')||/^### Error\b/m.test(result.stderr||''))throw Error('CLI reported an error');return result;}catch{throw Error('Owned Playwright CLI command failed');}};
 try{return await captureContactSurfaces({root,base:origin,fixtureId,sourceCommit,signal,ownedSession:session,invoke:async code=>{attemptedOpen=true;await command(['open',origin]);await command(['snapshot']);return cliResult((await command(['run-code',code])).stdout);}});}finally{if(attemptedOpen)try{await command(['close'],true);}catch{const error=Error('Owned CLI session cleanup unconfirmed');error.session=session;throw error;}}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const args=process.argv.slice(2),values={};if(args.length%2)throw Error('Use --root --base --fixture --cli [--commit]');for(let i=0;i<args.length;i+=2){if(!['--root','--base','--fixture','--cli','--commit'].includes(args[i])||Object.hasOwn(values,args[i]))throw Error('Unknown/duplicate capture argument');values[args[i]]=args[i+1];}if(!['--root','--base','--fixture','--cli'].every(k=>values[k]))throw Error('Explicit root, fixture origin/id and existing CLI required');const result=await runContactCaptureCli({root:realpathSync(values['--root']),base:values['--base'],fixtureId:values['--fixture'],cli:values['--cli'],sourceCommit:values['--commit']||'unknown'});console.log(JSON.stringify(result));if(result.status!=='recorded')process.exitCode=1;}catch(error){console.error(JSON.stringify({error:'contact-capture-failed',...(typeof error.session==='string'&&/^contact-[a-f0-9-]{36}$/.test(error.session)?{cleanup:'unconfirmed',ownedSession:error.session}:{})}));console.error('Preserve staging files and inspect the local report; do not delete or retry unknown resources.');process.exitCode=1;}
}
