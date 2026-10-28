import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import {stationsFor} from '../src/office/layout.ts';
import {allSpecies} from '../src/office/appearance.ts';
import {roomDefinitions} from '../src/rooms.ts';
const out='output/playwright/mobile-rooms',doc='docs/design/mobile-room-interactions';
for(const dir of ['before','after','contacts','filmstrips'])await fs.mkdir(path.join(doc,dir),{recursive:true});
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]!));
const contacts:{room:string;station:string;file:string}[]=[];
for(const room of roomDefinitions){
 await fs.copyFile(`${out}/before/${room.id}-scene.png`,`${doc}/before/${room.id}.png`);
 await fs.copyFile(`${out}/after/${room.id}.png`,`${doc}/after/${room.id}.png`);
 for(const st of stationsFor(room.id)){
  const layers:sharp.OverlayOptions[]=[];
  for(const [i,species]of allSpecies.entries()){
   const image=await sharp(`${out}/species/${room.id}-${st.id}-${species}.png`).resize(255,233).png().toBuffer(),x=i%4*255,y=Math.floor(i/4)*260;
   layers.push({input:image,left:x,top:y},{input:Buffer.from(`<svg width="255" height="27"><rect width="100%" height="100%" fill="#f7f5ee"/><text x="8" y="19" fill="#123d35" font-size="14">${esc(species)} · ${esc(st.id)}</text></svg>`),left:x,top:y+233});
  }
  const file=`${room.id}-${st.id}.webp`;await sharp({create:{width:1020,height:1040,channels:4,background:'#f7f5ee'}}).composite(layers).webp({quality:88,effort:5}).toFile(`${doc}/contacts/${file}`);contacts.push({room:room.id,station:st.id,file});
 }
}
const keys=['shelf','rack','search','board','bench','monitor','coffee','typing','read','draw','meeting','lounge-seat','quota-seat'];
const styles='<style>body{margin:24px;background:#f7f5ee;color:#123d35;font:16px/1.6 system-ui}h1{font-size:27px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px}figure{margin:0;padding:12px;background:#e9eade;border-radius:10px}img,video{max-width:100%;display:block}video{width:680px}a{color:#175b43}figcaption{padding-top:8px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:10px}</style>';
const html='<!doctype html><html lang="ko"><meta charset="utf-8"><title>모바일 방·상호작용 검증</title>'+styles+'<h1>모바일 방·상호작용 검증</h1><p>390×844 / DPR3 / touch · 실제 App·HTTP·SSE의 격리 합성 직원. 운영 활동 증거가 아닙니다. 왼쪽 변경 전, 오른쪽 변경 후.</p><div class="grid">'+roomDefinitions.map(r=>`<figure><h2>${r.name}</h2><div class="pair"><a href="before/${r.id}-scene.png"><img src="before/${r.id}-scene.png"></a><a href="after/${r.id}.png"><img src="after/${r.id}.png"></a></div><figcaption>${r.description}</figcaption><a href="before/${r.id}.webm">변경 전 3초 기록</a></figure>`).join('')+'</div><h2>전체 동작 영상</h2>'+keys.map(k=>`<figure><h3>${k}</h3><video controls preload="metadata" src="clips/${k}.webm"></video><a href="filmstrip-${k}.png">6시점 필름스트립</a></figure>`).join('')+'<h2>50개 자리 × 16종 확대</h2><div class="grid">'+contacts.map(c=>`<figure><a href="../../../docs/design/mobile-room-interactions/contacts/${c.file}"><img loading="lazy" src="../../../docs/design/mobile-room-interactions/contacts/${c.file}"></a><figcaption>${c.room} · ${c.station} · 16종</figcaption></figure>`).join('')+'</div><p>원본 확대 PNG 800장은 species/ 폴더에 보존합니다. 정지 자세와 동작 구간 검증의 범위는 README를 참조하세요.</p></html>';
await fs.writeFile(`${out}/index.html`,html);
await fs.writeFile(`${doc}/gallery.html`,'<!doctype html><html lang="ko"><meta charset="utf-8"><title>모바일 방 비교</title>'+styles+'<h1>모바일 방 비교</h1><p>격리 합성 직원. 운영 기록 아님. 왼쪽 변경 전 / 오른쪽 변경 후.</p><div class="grid">'+roomDefinitions.map(r=>`<figure><h2>${r.name}</h2><div class="pair"><img src="before/${r.id}.png"><img src="after/${r.id}.png"></div></figure>`).join('')+'</div><h2>50개 자리 × 16종</h2><div class="grid">'+contacts.map(c=>`<figure><a href="contacts/${c.file}"><img loading="lazy" src="contacts/${c.file}"></a><figcaption>${c.room} · ${c.station}</figcaption></figure>`).join('')+'</div></html>');
console.log(JSON.stringify({rooms:roomDefinitions.length,contacts:contacts.length,combinations:contacts.length*allSpecies.length}));
