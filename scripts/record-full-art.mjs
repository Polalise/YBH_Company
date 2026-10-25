import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
const [specFile,native]=process.argv.slice(2),spec=JSON.parse(await fs.readFile(specFile,'utf8'));
if(!/^[a-z-]+$/.test(spec.id)||!['characters','rooms'].includes(spec.kind))throw Error('Invalid art identity');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const directory=`assets/design-source/full-v3/${spec.kind}/${spec.id}`;await fs.mkdir(directory,{recursive:true});
const suffix=spec.revision?'-v'+spec.revision:'',file=directory+'/source'+suffix+'.png';await fs.copyFile(native,file,fs.constants.COPYFILE_EXCL);
const bytes=await fs.readFile(file),meta=await sharp(bytes).metadata();if(!meta.hasAlpha)throw Error('No alpha');
await fs.writeFile(directory+'/prompt'+suffix+'.txt',spec.prompt+'\n');
if(spec.revision){await fs.copyFile(directory+'/source.json',directory+'/source-v1.json',fs.constants.COPYFILE_EXCL);}
const record=JSON.stringify({...spec,prompt:directory+'/prompt'+suffix+'.txt',source:file,native:path.basename(native),width:meta.width,height:meta.height,sha256:hash(bytes),references:await Promise.all(spec.references.map(async file=>({file,sha256:hash(await fs.readFile(file))})))},null,2)+'\n';
if(spec.revision)await fs.writeFile(directory+'/source'+suffix+'.json',record);
await fs.writeFile(directory+'/source.json',record);
console.log(JSON.stringify({id:spec.id,width:meta.width,height:meta.height,alpha:true}));
