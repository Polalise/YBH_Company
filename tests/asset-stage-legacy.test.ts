import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,readdir} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';

test('legacy mechanical transform entries refuse a checkout before input reads or fixed asset writes',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'office-legacy-stage-'));
 const kept='public/office-assets/full-v3/characters.json';await mkdir(path.dirname(path.join(root,kept)),{recursive:true});await writeFile(path.join(root,kept),'ORIGINAL_CANDIDATE_METADATA');
 const scripts=['prepare-full-characters','prepare-full-rooms','prepare-server-rack','prepare-seated-back','prepare-contact-poses','prepare-contact-surfaces','prepare-action-cycles','prepare-contact-chairs','prepare-room-study-assets','prepare-mobile-waiting','prepare-runtime-assets','pack-runtime-assets','index-runtime-assets','prepare-production-catalog','verify-runtime-assets','verify-floor-assets','verify-full-art','verify-mobile-pack','normalize-mobile-svg-inputs','prepare-floor-assets','prepare-floor-runtime','prepare-mobile-assets','document-mobile-assets'];
 for(const script of scripts){const result=spawnSync(process.execPath,[path.resolve('scripts',script+'.mjs')],{cwd:root,windowsHide:true,encoding:'utf8',timeout:10000});assert.notEqual(result.status,0,script);assert.match(result.stderr,/explicit artifact staging runner/,script);assert.equal(await readFile(path.join(root,kept),'utf8'),'ORIGINAL_CANDIDATE_METADATA');}
 const typed=spawnSync(process.execPath,['--import',import.meta.resolve('tsx'),path.resolve('scripts/measure-full-working-set.ts')],{cwd:root,windowsHide:true,encoding:'utf8',timeout:10000});assert.notEqual(typed.status,0);assert.match(typed.stderr,/explicit artifact staging runner/);
 assert.deepEqual((await readdir(root)).sort(),['public']);
});
