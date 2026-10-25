export type Resolution = '1x' | '2x';
export type Box = { left: number; top: number; width: number; height: number };
export type Asset = { key: string; frame: [number, number]; pivot: [number, number]; bounds: Box; kind: string };
type Frame = { frame: { x: number; y: number; w: number; h: number }; rotated: boolean; trimmed: boolean };
type Index = { assets: Record<string, Partial<Record<Resolution, { page: string; frame: string; pivot: [number, number] }>>> };
export type Sprite = { asset: Asset; image: HTMLImageElement; crop: Frame['frame']; resolution: Resolution; pivot: [number, number] };
export type AssetBatch = { sprites: Map<string, Sprite>; errors: Map<string, string> };
type Dependencies = { json: (url: string) => Promise<unknown>; image: (url: string) => Promise<HTMLImageElement> };

// Public URLs never expose repository-only source/master directories.
export function publicAssetUrl(file: string): string {
  if (!/^public\/office-assets\/(?:v1|runtime-v1)\/[a-zA-Z0-9/@_.-]+$/.test(file) || file.split('/').includes('..')) throw Error('잘못된 에셋 경로');
  return '/' + file.slice('public/'.length);
}
const browserDependencies: Dependencies = {
  async json(url) {
    const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw Error(`메타데이터 HTTP ${response.status}`);
    return response.json();
  },
  image(url) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      const timer = setTimeout(() => { image.src = ''; reject(Error('이미지 로딩 시간 초과')); }, 10000);
      image.onload = () => { clearTimeout(timer); image.decode().then(() => resolve(image), reject); };
      image.onerror = () => { clearTimeout(timer); reject(Error('이미지를 불러오지 못했습니다')); };
      image.src = url;
    });
  },
};
export class OfficeAssets {
  private jsons = new Map<string, Promise<unknown>>();
  private images = new Map<string, Promise<HTMLImageElement>>();
  constructor(private dependencies: Dependencies = browserDependencies, private root = '/office-assets/v1') {}
  private cached<T>(cache: Map<string, Promise<T>>, key: string, load: () => Promise<T>): Promise<T> {
    let request = cache.get(key);
    if (!request) {
      request = load().catch(error => { cache.delete(key); throw error; });
      cache.set(key, request);
    }
    return request;
  }
  private json(url: string) { return this.cached(this.jsons, url, () => this.dependencies.json(url)); }
  get loadedPages() { return this.images.size; }
  async catalog(): Promise<Asset[]> {
    const catalog = await this.json(this.root + '/catalog.json') as { assets?: Asset[] };
    if (!Array.isArray(catalog.assets) || catalog.assets.some(a => !a.key || !a.bounds || !a.frame || !a.pivot)) throw Error('에셋 카탈로그 형식이 올바르지 않습니다');
    return catalog.assets;
  }
  async load(key: string, resolution: Resolution, missingKey?: string): Promise<Sprite> {
    const [assets, index] = await Promise.all([this.catalog(), this.json(this.root + '/atlas-index.json') as Promise<Index>]);
    const asset = assets.find(a => a.key === key), entry = index.assets?.[key]?.[resolution];
    if (!asset || !entry) throw Error('선택한 에셋이 없습니다: ' + key);
    const page = await this.json(publicAssetUrl(entry.page)) as { frames: Record<string, Frame>; meta: { image: string } };
    const frame = page.frames?.[entry.frame];
    if (!frame || frame.rotated || frame.trimmed || !/^[a-zA-Z0-9_.-]+\.png$/.test(page.meta?.image)) throw Error('아틀라스 프레임이 올바르지 않습니다');
    const imageFile = entry.page.slice(0, entry.page.lastIndexOf('/') + 1) + page.meta.image;
    const url = key === missingKey ? '/office-assets/v1/missing-probe.png' : publicAssetUrl(imageFile);
    const image = await this.cached(this.images, url, () => this.dependencies.image(url));
    const r = frame.frame, expected = asset.frame[0] / (resolution === '1x' ? 4 : 2);
    if (r.w !== expected || r.h !== expected || r.x < 0 || r.y < 0 || r.x + r.w > image.naturalWidth || r.y + r.h > image.naturalHeight) throw Error('아틀라스 크기 또는 경계 불일치');
    return { asset, image, crop: r, resolution, pivot: entry.pivot };
  }
  async batch(keys: string[], resolution: Resolution, missingKey?: string): Promise<AssetBatch> {
    const sprites = new Map<string, Sprite>(), errors = new Map<string, string>();
    await Promise.all([...new Set(keys)].map(async key => {
      try { sprites.set(key, await this.load(key, resolution, missingKey)); }
      catch (error) { errors.set(key, error instanceof Error ? error.message : '에셋 로딩 실패'); }
    }));
    return { sprites, errors };
  }
}
