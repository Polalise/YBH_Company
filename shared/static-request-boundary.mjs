// URL policy only. Filesystem aliases are checked separately at the local server.
export function staticRequestPath(raw) {
  if(typeof raw!=='string'||raw.length>8192||!raw.startsWith('/')||raw.startsWith('//'))return null;
  let pathname;try{pathname=decodeURIComponent(raw.split(/[?#]/,1)[0]);}catch{return null;}
  if(/[\\\x00-\x20\x7f%~]/.test(pathname)||/[\p{Cc}\p{Cf}]/u.test(pathname)||pathname.includes('//'))return null;
  const segments=pathname.split('/').filter(Boolean);
  if(segments.length>64||segments.some(s=>s==='.'||s==='..'||s.endsWith('.')||s.endsWith(' ')))return null;
  // Case folding also protects Windows paths; no raw config/working state is a web asset.
  if(segments.some((s,i)=>(s.startsWith('.')&&!(s==='.vite'&&segments[i-1]==='node_modules'&&segments[i+1]==='deps'))||/^(?:config|output|logs)$/i.test(s)))return null;
  if(segments.some((s,i)=>/:/.test(s)&&!(segments[0]==='@fs'&&i===1&&/^[a-z]:$/i.test(s))))return null;
  if(segments.some(s=>/^(?:con|prn|aux|nul|clock\$|conin\$|conout\$|com[0-9¹²³]|lpt[0-9¹²³])(?:\.|$)/i.test(s)))return null;
  return pathname;
}
