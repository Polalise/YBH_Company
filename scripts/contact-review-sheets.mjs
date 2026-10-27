// QA contact sheets only; original screenshots and source asset pixels remain.
import fs from 'node:fs/promises';import sharp from 'sharp';
const dir='output/playwright/contact-poses',report=JSON.parse(await fs.readFile(dir+'/verification.json','utf8'));
for(const room of [...new Set(report.species.map(s=>s.room))]){
 const items=report.species.filter(s=>s.room===room),layers=[];
 for(const [i,item]of items.entries()){
  const input=await sharp(`${dir}/species/${room}-${item.species}.png`).extract({left:100,top:70,width:320,height:300}).png().toBuffer();
  layers.push({input,left:i%4*320,top:Math.floor(i/4)*330});
  const label=Buffer.from(`<svg width="320" height="30"><rect width="320" height="30" fill="white"/><text x="10" y="21" font-size="17">${item.species}</text></svg>`);layers.push({input:label,left:i%4*320,top:Math.floor(i/4)*330+300});
 }
 await sharp({create:{width:1280,height:1320,channels:4,background:'#eef2f6'}}).composite(layers).png().toFile(`${dir}/sheet-${room}.png`);
}
