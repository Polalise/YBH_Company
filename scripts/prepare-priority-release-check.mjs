// Compose existing browser probes without changing their assertions or calling models.
import {readFile,mkdir,writeFile} from 'node:fs/promises';
const names=['github','history','hooks','staff','usage','memory','execution','meetings'];
const parts=['async page=>{const results=[];'];
for(const name of names){
 const source=await readFile(`scripts/verify-${name}.js`,'utf8');
 const start=source.indexOf('async page=>');if(start<0)throw Error(`Unsupported probe: ${name}`);
 const probe=source.slice(start).trim().replace(/;$/,'');
 parts.push("await page.request.get(new URL(page.url()).origin+'/__mobile/scenario?name=directory-reset');");
 parts.push(`try{const result=await (${probe})(page);results.push({feature:${JSON.stringify(name)},passed:true,result});}catch(e){throw Error(${JSON.stringify(name+': ')}+e.message);}`);
}
parts.push('return {results,modelCalls:0};}');
await mkdir('output/release',{recursive:true});
await writeFile('output/release/verify-integration.js',parts.join('\n'));
console.log('Prepared output/release/verify-integration.js for Playwright CLI on an isolated mobile-runtime-probe server.');
