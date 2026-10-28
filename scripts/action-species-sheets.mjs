import fs from 'node:fs/promises';import sharp from 'sharp';
const out=process.argv[2]??'output/playwright/action-cycles',raw=JSON.parse(await fs.readFile(out+'/verification.json','utf8')),report=raw.report??raw;
for(const key of [...new Set(report.species.map(s=>s.key))]){
 const layers=[];for(const [i,s]of report.species.filter(s=>s.key===key).entries()){
  layers.push({input:await sharp(out+'/species/'+key+'-'+s.species+'.png').extract({left:140,top:150,width:240,height:230}).png().toBuffer(),left:i%4*240,top:Math.floor(i/4)*260});
  layers.push({input:Buffer.from(`<svg width="240" height="30"><rect width="100%" height="100%" fill="white"/><text x="10" y="21" font-size="16">${s.species}</text></svg>`),left:i%4*240,top:Math.floor(i/4)*260+230});
 }await sharp({create:{width:960,height:1040,channels:4,background:'#eef2f6'}}).composite(layers).png().toFile(out+'/species-sheet-'+key+'.png');
}
