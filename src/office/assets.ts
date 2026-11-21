export type Resolution = '1x' | '2x';
export type Box = { left: number; top: number; width: number; height: number };
export type Asset = { key: string; frame: [number, number]; pivot: [number, number]; bounds: Box; kind: string; nativeFacing?:string; occlusionY?:number;landmarks?:{pelvis?:[number,number];hand:[number,number];neck?:[number,number];near?:[number,number];far?:[number,number]} };
type Frame = { frame: { x: number; y: number; w: number; h: number }; rotated: boolean; trimmed: boolean };
type Index = { assets: Record<string, Partial<Record<Resolution, { page?: string; frame?: string; image?:string; pivot: [number, number] }>>> };
export type Sprite = { asset: Asset; image: HTMLImageElement; crop: Frame['frame']; resolution: Resolution; pivot: [number, number] };
export type AssetBatch = { sprites: Map<string, Sprite>; errors: Map<string, string> };
type Dependencies = { json: (url: string,signal?:AbortSignal) => Promise<unknown>; image: (url: string,signal?:AbortSignal) => Promise<HTMLImageElement> };

// Public URLs never expose repository-only source/master directories.
export function publicAssetUrl(file: string): string {
  if (!/^public\/office-assets\/(?:v1|runtime-v1|full-v3|room-studies-v2)\/[a-zA-Z0-9/@_.-]+$/.test(file) || file.split('/').includes('..')) throw Error('잘못된 에셋 경로');
  return '/' + file.slice('public/'.length);
}
const browserDependencies: Dependencies = {
  async json(url,signal) {
    const response = await fetch(url, { signal: signal?AbortSignal.any([signal,AbortSignal.timeout(10000)]):AbortSignal.timeout(10000) });
    if (!response.ok) throw Error(`메타데이터 HTTP ${response.status}`);
    return response.json();
  },
  image(url,signal) {
    return new Promise((resolve, reject) => {
      const image = new Image();let settled=false;
      const cleanup=()=>{clearTimeout(timer);image.onload=null;image.onerror=null;signal?.removeEventListener('abort',abort);};
      const fail=(error:Error)=>{if(settled)return;settled=true;cleanup();image.src='';reject(error);};
      const abort=()=>fail(Error('장면 이미지 요청 취소'));
      const timer = setTimeout(()=>fail(Error('이미지 로딩 시간 초과')),10000);
      image.onload = () => {image.decode().then(()=>{if(settled)return;settled=true;cleanup();resolve(image);},()=>fail(Error('이미지 디코딩 실패')));};
      image.onerror = () => fail(Error('이미지를 불러오지 못했습니다'));
      signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted){abort();return;}
      image.src = url;
    });
  },
};
export class OfficeAssets {
  private controller=new AbortController();private disposed=false;
  private jsons = new Map<string, Promise<unknown>>();
  private images = new Map<string, Promise<HTMLImageElement>>();
  constructor(private dependencies: Dependencies = browserDependencies, private root = '/office-assets/v1', private catalogFile = 'catalog.json') {}
  dispose(){if(this.disposed)return;this.disposed=true;this.controller.abort();this.jsons.clear();this.images.clear();}
  private cached<T>(cache: Map<string, Promise<T>>, key: string, load: () => Promise<T>,limit=512): Promise<T> {
    if(this.disposed)return Promise.reject(Error('장면 에셋 수명 종료'));
    let request = cache.get(key);
    if (!request) {
      if(cache.size>=limit)return Promise.reject(Error('장면 에셋 보관 상한'));
      request = load().then(value=>{if(this.disposed)throw Error('장면 에셋 수명 종료');return value;}).catch(error => { cache.delete(key); throw error; });
      cache.set(key, request);
    }
    return request;
  }
  private json(url: string) { return this.cached(this.jsons, url, () => this.dependencies.json(url,this.controller.signal),64); }
  get loadedPages() { return this.images.size; }
  async catalog(): Promise<Asset[]> {
    const catalog = await this.json(this.root + '/' + this.catalogFile) as { assets?: Asset[] };
    if (!Array.isArray(catalog.assets) || catalog.assets.some(a => !a.key || !a.bounds || !a.frame || !a.pivot)) throw Error('에셋 카탈로그 형식이 올바르지 않습니다');
    return catalog.assets;
  }
  async load(key: string, resolution: Resolution, missingKey?: string): Promise<Sprite> {
    if(key.startsWith('study/')){
      const catalog=await this.json('/office-assets/room-studies-v2/catalog.json') as {assets:(Asset&{file:string})[]};
      const asset=catalog.assets.find(a=>a.key===key);
      if(!asset||!/^public\/office-assets\/room-studies-v2\/[a-z-]+@2x\.png$/.test(asset.file))throw Error('선택한 시안 에셋이 없습니다: '+key);
      const url=publicAssetUrl(asset.file),image=await this.cached(this.images,url,()=>this.dependencies.image(url,this.controller.signal));
      if(image.naturalWidth!==asset.frame[0]/2||image.naturalHeight!==asset.frame[1]/2)throw Error('이미지 크기 불일치');
      return{asset,image,crop:{x:0,y:0,w:image.naturalWidth,h:image.naturalHeight},resolution:'2x',pivot:[asset.pivot[0]/2,asset.pivot[1]/2]};
    }
    const [assets, index] = await Promise.all([this.catalog(), this.json(this.root + '/atlas-index.json') as Promise<Index>]);
    const asset = assets.find(a => a.key === key), entry = index.assets?.[key]?.[resolution];
    if (!asset || !entry) throw Error('선택한 에셋이 없습니다: ' + key);
    if(entry.image){
      const url=key===missingKey?'/office-assets/full-v3/missing-probe.png':publicAssetUrl(entry.image),image=await this.cached(this.images,url,()=>this.dependencies.image(url,this.controller.signal)),factor=resolution==='1x'?4:2;
      if(image.naturalWidth!==asset.frame[0]/factor||image.naturalHeight!==asset.frame[1]/factor)throw Error('이미지 크기 불일치');
      return {asset,image,crop:{x:0,y:0,w:image.naturalWidth,h:image.naturalHeight},resolution,pivot:entry.pivot};
    }
    if(!entry.page||!entry.frame)throw Error('프레임 주소 누락');
    const page = await this.json(publicAssetUrl(entry.page)) as { frames: Record<string, Frame>; meta: { image: string } };
    const frame = page.frames?.[entry.frame];
    if (!frame || frame.rotated || frame.trimmed || !/^[a-zA-Z0-9_.-]+\.png$/.test(page.meta?.image)) throw Error('아틀라스 프레임이 올바르지 않습니다');
    const imageFile = entry.page.slice(0, entry.page.lastIndexOf('/') + 1) + page.meta.image;
    const url = key === missingKey ? '/office-assets/v1/missing-probe.png' : publicAssetUrl(imageFile);
    const image = await this.cached(this.images, url, () => this.dependencies.image(url,this.controller.signal));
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
  async retain(keys:string[],resolution:Resolution){
    const index=await this.json(this.root+'/atlas-index.json') as Index;
    const keep=new Set(keys.map(key=>index.assets[key]?.[resolution]?.image).filter((p):p is string=>!!p).map(publicAssetUrl));
    if(keys.some(key=>key.startsWith('study/'))){
      const catalog=await this.json('/office-assets/room-studies-v2/catalog.json') as {assets:(Asset&{file:string})[]};
      for(const asset of catalog.assets)if(keys.includes(asset.key))keep.add(publicAssetUrl(asset.file));
    }
    if(this.root==='/office-assets/full-v3')for(const url of this.images.keys())if(!keep.has(url))this.images.delete(url);
  }
}
