import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { OfficeAssets, type AssetBatch, type Resolution } from '../office/assets.ts';
import { actions, roomNames, sceneKeys, type LabCase, type Placement, type Room, type Species } from '../office/layouts.ts';
import { hitActor, renderScene, type Hit } from '../office/renderer.ts';

const cases: { id: LabCase; title: string; detail: string }[] = [
  { id: 'character', title: '캐릭터', detail: '종·자세·방향과 발 기준을 확인합니다.' },
  { id: 'space', title: '공간', detail: '30° 바닥 투영과 가구 배치를 확인합니다.' },
  { id: 'usage', title: '가구 사용', detail: '가구 앞·뒤와 착석 가림을 비교합니다.' },
];
export function AssetLab() {
  const [mode, setMode] = useState<LabCase>('character'), [room, setRoom] = useState<Room>('library');
  const [action, setAction] = useState('idle'), [direction, setDirection] = useState('se');
  const [resolution, setResolution] = useState<Resolution>('2x'), [unit, setUnit] = useState(64), [zoom, setZoom] = useState(1);
  const [selected, setSelected] = useState<Species>('rabbit'), [placement, setPlacement] = useState<Placement>('using');
  const [occlusion, setOcclusion] = useState(true), [guides, setGuides] = useState(false), [dark, setDark] = useState(false), [missing, setMissing] = useState(false);
  const [retry, setRetry] = useState(0), [audit, setAudit] = useState('');
  const [auditing, setAuditing] = useState(false);
  const loader = useMemo(() => new OfficeAssets(), [resolution, retry]);
  const keys = useMemo(() => sceneKeys(mode, room, action, direction), [mode, room, action, direction]);
  const [loaded, setLoaded] = useState<{ loader: OfficeAssets; keys: string[]; missing: boolean; result: AssetBatch } | null>(null);
  const batch = loaded?.loader === loader && loaded.keys === keys && loaded.missing === missing ? loaded.result : null;
  const canvas = useRef<HTMLCanvasElement>(null), hits = useRef<Hit[]>([]), generation = useRef(0);
  const viewport = useRef<HTMLDivElement>(null);
  const [canvasWidth, setCanvasWidth] = useState(760);
  const minWidth = mode === 'space' ? Math.max(620, unit * zoom * 8) : Math.max(520, unit * zoom * 6);
  const height = mode === 'space' ? 100 + unit * zoom * 4.6 : 180 + unit * zoom * 3;
  useEffect(() => {
    let current = true;
    void loader.batch(keys, resolution, missing ? keys[0] : undefined).then(result => { if (current) setLoaded({loader, keys, missing, result}); });
    return () => { current = false; };
  }, [loader, keys, resolution, missing]);
  useEffect(() => {
    const target = canvas.current?.parentElement;
    if (!target) return;
    const observer = new ResizeObserver(entries => setCanvasWidth(Math.max(minWidth, entries[0].contentRect.width)));
    observer.observe(target); return () => observer.disconnect();
  }, [minWidth]);
  useLayoutEffect(() => {
    const target = viewport.current;
    if (target) target.scrollLeft = Math.max(0, (canvasWidth - target.clientWidth) / 2);
  }, [canvasWidth, mode, zoom]);
  useEffect(() => {
    const target = canvas.current;
    if (!target || !batch) return;
    const draw = () => { hits.current = renderScene(target, batch, { mode, room, action, direction, unit, zoom, selected, placement, occlusion, guides, dark }, canvasWidth, height); };
    draw(); window.addEventListener('resize', draw);
    return () => window.removeEventListener('resize', draw);
  }, [batch, mode, room, action, direction, unit, zoom, selected, placement, occlusion, guides, dark, canvasWidth, height]);
  useEffect(() => { generation.current++; setAudit(''); setAuditing(false); return () => { generation.current++; }; }, [loader]);
  async function auditAll() {
    const id = ++generation.current; setAuditing(true); setAudit('선택본 전체를 디코딩하는 중입니다.');
    try {
      const assets = await loader.catalog(), result = await loader.batch(assets.map(a => a.key), resolution);
      if (id === generation.current) setAudit(`${result.sprites.size}/${assets.length}개 로딩 · 누락 ${result.errors.size}개 · 아틀라스 ${loader.loadedPages}페이지`);
    } catch (error) { if (id === generation.current) setAudit(error instanceof Error ? error.message : '전체 검사 실패'); }
    finally { if (id === generation.current) setAuditing(false); }
  }
  const selectedKey = mode === 'character' ? `characters/${selected}/${action}-${direction}-v1` : `characters/${selected}/${placement !== 'using' ? 'idle' : room === 'library' ? 'read' : 'type'}-se-v1`;
  return <main className="asset-lab">
    <header className="lab-heading"><div><h1>에셋 검증실</h1><p>자료실·개발실의 작은 구현 단위 · 고정 예시 데이터</p></div><a href="/">관제 화면으로</a></header>
    <nav className="lab-cases" aria-label="검증 경우">{cases.map(c => <button key={c.id} aria-pressed={mode === c.id} onClick={() => setMode(c.id)}>{c.title}</button>)}</nav>
    <div className="lab-layout"><section className="lab-workbench" aria-label="장면 검증">
      <div className="lab-controls">
        {mode !== 'character' ? <label>공간<select aria-label="공간" value={room} onChange={e => setRoom(e.target.value as Room)}>{Object.entries(roomNames).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label> : <>
          <label>자세<select aria-label="자세" value={action} onChange={e => { setAction(e.target.value); if (!['idle', 'wait'].includes(e.target.value)) setDirection('se'); }}>{Object.entries(actions).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
          <label>방향<select aria-label="방향" value={direction} onChange={e => setDirection(e.target.value)}>{(['idle', 'wait'].includes(action) ? ['se', 'sw', 'ne', 'nw'] : ['se', 'sw']).map(d => <option key={d} value={d}>{d.toUpperCase()}</option>)}</select></label>
        </>}
        <label>이미지<select aria-label="이미지" value={resolution} onChange={e => setResolution(e.target.value as Resolution)}><option value="1x">1x</option><option value="2x">2x</option></select></label>
        <label>기준 크기<select aria-label="기준 크기" value={unit} onChange={e => setUnit(Number(e.target.value))}><option value="64">1u = 64 px</option><option value="48">1u = 48 px</option></select></label>
        <label>확대<select aria-label="확대" value={zoom} onChange={e => setZoom(Number(e.target.value))}><option value="1">100%</option><option value="2">200%</option></select></label>
      </div>
      <p className="lab-purpose">{cases.find(c => c.id === mode)!.detail} {mode === 'usage' && '정적 키 포즈의 시험 합성이며 연속 애니메이션이 아닙니다.'}</p>
      {mode === 'usage' && <div className="lab-positions" aria-label="가구와 직원 위치">{([['using', '착석'], ['behind', '가구 뒤'], ['front', '가구 앞']] as const).map(([id, label]) => <button key={id} aria-pressed={placement === id} onClick={() => setPlacement(id)}>{label}</button>)}<label><input type="checkbox" checked={occlusion} disabled={placement !== 'using'} onChange={e => setOcclusion(e.target.checked)} />가림 합성</label></div>}
      <div ref={viewport} className={`lab-viewport ${dark ? 'lab-dark' : ''}`} aria-busy={!batch} tabIndex={0} role="region" aria-label="장면 화면 · 좁은 화면에서 가로 스크롤">
        <canvas ref={canvas} style={{ width: canvasWidth, height, visibility: batch ? 'visible' : 'hidden' }} aria-label={`${mode === 'character' ? '토끼와 곰' : roomNames[room]} ${mode === 'usage' ? '가구 사용' : ''} 검증 장면`} role="img" onClick={e => {
          const rect = e.currentTarget.getBoundingClientRect();
          const id = hitActor(hits.current, { x: e.clientX - rect.left, y: e.clientY - rect.top }); if (id) setSelected(id);
        }} />
        {!batch && <p className="lab-loading" role="status">에셋을 불러오는 중입니다…</p>}
      </div>
      <p className="lab-pan-hint">화면이 좁거나 확대했을 때는 장면을 가로로 스크롤할 수 있습니다.</p>
      <div className="lab-view-options"><label><input type="checkbox" checked={dark} onChange={e => setDark(e.target.checked)} />어두운 배경</label><label><input type="checkbox" checked={guides} onChange={e => setGuides(e.target.checked)} />앵커·투영 가이드</label><span>정지 렌더링 · DPR {Math.min(devicePixelRatio, 2)}</span></div>
      {mode !== 'space' && <fieldset className="lab-roster"><legend>직원 선택 · 키보드 사용 가능</legend>{(['rabbit', 'bear'] as const).map(s => <button key={s} aria-pressed={selected === s} onClick={() => setSelected(s)}>{s === 'rabbit' ? '토끼' : '곰'} · 예시 직원</button>)}</fieldset>}
    </section><aside className="lab-inspector" aria-label="검증 결과">
      <h2>현재 단위</h2><dl><div><dt>장면</dt><dd>{cases.find(c => c.id === mode)!.title}</dd></div><div><dt>로딩</dt><dd role="status">{batch ? `${batch.sprites.size}/${keys.length}개 · 누락 ${batch.errors.size}개` : '로딩 중'}</dd></div><div><dt>표시 규격</dt><dd>1u {unit}px · {zoom * 100}% · {resolution}</dd></div><div><dt>투영</dt><dd>바닥 축 ±30° · 회전 없음</dd></div></dl>
      {mode !== 'space' && <><h2>선택한 직원</h2><p>{selected === 'rabbit' ? '토끼' : '곰'} · 고정 예시</p><code>{selectedKey}</code></>}
      <h2>확인할 점</h2><p>{mode === 'character' ? '귀·얼굴·발 기준과 방향을 확인합니다. 독립 생성한 자세를 보간하지 않습니다.' : mode === 'space' ? '바닥·벽은 4×4u 투영 사각형에 맞춥니다. 생성 이미지의 이음매와 충돌 영역은 별도 보정 대상입니다.' : '하체 → 작업면 → 상체 순서로 시험 합성합니다. 가림 해제로 단순 겹침과 비교할 수 있습니다.'}</p>
      {mode === 'usage' && <p className="lab-caution">착석은 SE 독서·타이핑 자세 전용 보정값입니다. {room === 'development' ? '모니터 후면 자산이 없어 사용자 쪽 화면 방향은 통과 판정에서 제외합니다. 손과 키보드 접점은 시험 보정값이며 추가 검토 대상입니다.' : '다른 자세·가구 전체에 적용되는 마스크가 아닙니다.'}</p>}
      <h2>로딩 검사</h2><button className="lab-primary" disabled={auditing} onClick={() => void auditAll()}>전체 56개 로딩 검사</button><p className="lab-audit" role="status">{audit || '현재 해상도의 아틀라스만 검사합니다.'}</p>
      <label className="lab-failure"><input type="checkbox" checked={missing} onChange={e => setMissing(e.target.checked)} />이미지 누락 시험</label><p className="lab-failure-note">누락 시험은 현재 장면의 첫 에셋에만 적용합니다. 전체 검사는 정상 경로를 사용합니다.</p><button onClick={() => { setMissing(false); setRetry(n => n + 1); }}>정상 에셋 다시 불러오기</button>
      {!!batch?.errors.size && <div className="lab-errors" role="alert"><p>일부 에셋을 불러오지 못해 대체 표시했습니다.</p><ul>{[...batch.errors].map(([key, error]) => <li key={key}><code>{key}</code><span>{error}</span></li>)}</ul></div>}
      <p className="lab-boundary">관제 기록·DB를 읽거나 수정하지 않습니다. 이 화면의 직원과 자세는 실제 실행·성공의 근거가 아닙니다.</p>
    </aside></div>
  </main>;
}
