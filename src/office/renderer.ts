import type { AssetBatch } from './assets.ts';
import { COS30, contains, depthOrder, project, type Point, type Rect } from './geometry.ts';
import { architecture, character, furniture, workstation, type LabCase, type Placement, type Room, type Species } from './layouts.ts';
export type SceneOptions = { mode: LabCase; room: Room; action: string; direction: string; unit: number; zoom: number; selected: Species; placement: Placement; occlusion: boolean; guides: boolean; dark: boolean };
export type Hit = { id: Species; rect: Rect };
export function hitActor(hits: Hit[], point: Point): Species | undefined { return [...hits].reverse().find(h => contains(h.rect, point))?.id; }
export function renderScene(canvas: HTMLCanvasElement, batch: AssetBatch, options: SceneOptions, width: number, height: number, dpr = devicePixelRatio): Hit[] {
  const context = canvas.getContext('2d');
  if (!context) return [];
  const ctx = context;
  const ratio = Math.min(Math.max(dpr, 1), 2);
  canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.clearRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  // Narrow viewports keep the chosen CSS unit. The surrounding viewport scrolls.
  const unit = options.unit * options.zoom, origin = { x: width / 2, y: options.mode === 'space' ? 90 : height * .68 };
  const hits: Hit[] = [];
  function placeholder(x: number, y: number) {
    ctx.fillStyle = options.dark ? '#596879' : '#e1e7ed'; ctx.fillRect(x - 22, y - 54, 44, 54);
    ctx.strokeStyle = options.dark ? '#fff' : '#243243'; ctx.lineWidth = 2;
    ctx.strokeRect(x - 22, y - 54, 44, 54); ctx.beginPath(); ctx.moveTo(x - 9, y - 38); ctx.lineTo(x + 9, y - 20); ctx.moveTo(x + 9, y - 38); ctx.lineTo(x - 9, y - 20); ctx.stroke();
  }
  function sprite(key: string, x: number, y: number, multiplier = 1) {
    const s = batch.sprites.get(key);
    if (!s) { placeholder(x, y); return; }
    const r = s.crop, factor = unit / (s.resolution === '1x' ? 64 : 128) * multiplier;
    ctx.drawImage(s.image, r.x, r.y, r.w, r.h, x - s.pivot[0] * factor, y - s.pivot[1] * factor, r.w * factor, r.h * factor);
  }
  function tight(key: string, rect: Rect) {
    const s = batch.sprites.get(key);
    if (!s) { placeholder(rect.x + rect.width / 2, rect.y + rect.height); return; }
    const divisor = s.resolution === '1x' ? 4 : 2, b = s.asset.bounds;
    ctx.drawImage(s.image, s.crop.x + b.left / divisor, s.crop.y + b.top / divisor, b.width / divisor, b.height / divisor, rect.x, rect.y, rect.width, rect.height);
  }
  function ring(x: number, y: number) {
    ctx.strokeStyle = options.dark ? '#b0d4ff' : '#336ab1'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x, y + 2, 19 * unit / 64, 7 * unit / 64, 0, 0, Math.PI * 2); ctx.stroke();
  }
  function actor(species: Species, key: string, x: number, y: number) {
    if (options.selected === species) ring(x, y);
    sprite(key, x, y);
    const s = batch.sprites.get(key);
    const b = s?.asset.bounds, p = s?.asset.pivot;
    const rect = b && p ? { x: x + (b.left - p[0]) * unit / 256, y: y + (b.top - p[1]) * unit / 256, width: b.width * unit / 256, height: b.height * unit / 256 } : { x: x - 22, y: y - 54, width: 44, height: 54 };
    const center = rect.x + rect.width / 2;
    hits.push({ id: species, rect: { ...rect, x: center - Math.max(44, rect.width) / 2, width: Math.max(44, rect.width), height: Math.max(44, rect.height) } });
    if (options.guides) { ctx.strokeStyle = '#b27b32'; ctx.lineWidth = 1; ctx.strokeRect(rect.x, rect.y, rect.width, rect.height); }
  }
  if (options.mode === 'character') {
    for (const [i, species] of (['rabbit', 'bear'] as Species[]).entries()) actor(species, character(species, options.action, options.direction), origin.x + (i ? 110 : -110), origin.y);
  } else if (options.mode === 'space') {
    const p = (x: number, y: number) => { const q = project({ x, y }, unit); return { x: origin.x + q.x, y: origin.y + q.y }; };
    tight(architecture('oak-floor'), { x: origin.x - 4 * COS30 * unit, y: origin.y, width: 8 * COS30 * unit, height: 4 * unit });
    tight(architecture('cream-wall-left'), { x: origin.x - 4 * COS30 * unit, y: origin.y - .9 * unit, width: 4 * COS30 * unit, height: 2.9 * unit });
    tight(architecture('cream-wall-right'), { x: origin.x, y: origin.y - .9 * unit, width: 4 * COS30 * unit, height: 2.9 * unit });
    const desk = p(3, 2.2), chair = { x: desk.x - 48 * unit / 64, y: desk.y - 53 * unit / 64 };
    const items = [
      { id: 'storage', at: { x: .7, y: 3.1 }, key: furniture(options.room === 'library' ? 'low-bookcase' : 'low-cabinet'), point: p(.7, 3.1) },
      { id: 'plant', at: { x: 3.6, y: .8 }, key: furniture('plant'), point: p(3.6, .8) },
      { id: 'chair', at: { x: 2, y: 1.6 }, key: furniture(options.room === 'library' ? 'reading-chair-se' : 'task-chair-se'), point: chair },
      { id: 'desk', at: { x: 3, y: 2.2 }, key: furniture(options.room === 'library' ? 'reading-desk' : 'developer-desk'), point: desk },
    ];
    for (const item of depthOrder(items)) sprite(item.key, item.point.x, item.point.y);
    sprite(furniture(options.room === 'library' ? 'desk-lamp' : 'monitor'), desk.x + 20 * unit / 64, desk.y - 88 * unit / 64);
    sprite(furniture(options.room === 'library' ? 'open-book' : 'keyboard-mouse'), desk.x - 25 * unit / 64, desk.y - 70 * unit / 64);
    if (options.guides) {
      ctx.strokeStyle = options.dark ? '#c5ced7' : '#596879'; ctx.lineWidth = .6;
      for (let i = 0; i <= 4; i++) for (const pair of [[p(i, 0), p(i, 4)], [p(0, i), p(4, i)]]) { ctx.beginPath(); ctx.moveTo(pair[0].x, pair[0].y); ctx.lineTo(pair[1].x, pair[1].y); ctx.stroke(); }
    }
  } else {
    const fixture = workstation[options.room], k = unit / 64;
    const desk = { x: origin.x + 25 * k, y: origin.y + 30 * k };
    const seated = { x: desk.x + fixture.actor.x * k, y: desk.y + fixture.actor.y * k };
    const pose = character(options.selected, options.room === 'library' ? 'read' : 'type', 'se');
    const drawDesk = () => sprite(furniture(options.room === 'library' ? 'reading-desk' : 'developer-desk'), desk.x, desk.y);
    const props = () => {
      if (options.room === 'development') {
        sprite(furniture('monitor'), desk.x + fixture.monitor.x * k, desk.y + fixture.monitor.y * k);
        sprite(furniture('keyboard-mouse'), desk.x + fixture.keyboard.x * k, desk.y + fixture.keyboard.y * k);
      }
    };
    sprite(furniture(options.room === 'library' ? 'reading-chair-se' : 'task-chair-se'), desk.x + fixture.chair.x * k, desk.y + fixture.chair.y * k, .85);
    if (options.placement === 'using') {
      if (options.occlusion) {
        actor(options.selected, pose, seated.x, seated.y);
        drawDesk(); props();
        // The original alpha is retained: a horizontal composition boundary splits
        // the key pose into lower body behind the worktop and upper body in front.
        // It is specific to these two seated poses, not a general furniture matte.
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, width, seated.y + fixture.upperSplit * k); ctx.clip();
        sprite(pose, seated.x, seated.y); ctx.restore();
        if (options.selected) { ctx.fillStyle = options.dark ? '#b0d4ff' : '#336ab1'; ctx.beginPath(); ctx.arc(seated.x, seated.y - 100 * k, 4, 0, Math.PI * 2); ctx.fill(); }
      } else { drawDesk(); props(); actor(options.selected, pose, seated.x, seated.y); }
    } else {
      const point = options.placement === 'front' ? { x: desk.x + 35 * k, y: desk.y + 12 * k } : { x: desk.x - 28 * k, y: desk.y - 86 * k };
      const drawActor = () => actor(options.selected, character(options.selected, 'idle', 'se'), point.x, point.y);
      if (options.placement === 'behind') drawActor();
      drawDesk(); props();
      if (options.placement === 'front') drawActor();
    }
    if (options.guides) {
      ctx.strokeStyle = '#b27b32'; ctx.beginPath(); ctx.moveTo(desk.x - 85 * k, seated.y + fixture.upperSplit * k); ctx.lineTo(desk.x + 85 * k, seated.y + fixture.upperSplit * k); ctx.stroke();
    }
  }
  if (options.guides) {
    ctx.strokeStyle = options.dark ? '#b0d4ff' : '#336ab1'; ctx.beginPath(); ctx.moveTo(origin.x - 8, origin.y); ctx.lineTo(origin.x + 8, origin.y); ctx.moveTo(origin.x, origin.y - 8); ctx.lineTo(origin.x, origin.y + 8); ctx.stroke();
  }
  return hits;
}
