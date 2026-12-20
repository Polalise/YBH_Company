// Calendar validation adapted from the isolated PR335 candidate a65dbc0.
// Retained ISO fractions up to nanoseconds remain readable; this does not
// authenticate an occurrence time or infer receipt freshness.
export function canonicalObservationTime(value:unknown):string|undefined{
 if(typeof value!=='string'||value.length>35)return;
 const parts=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(Z|([+-])(\d{2}):(\d{2}))$/.exec(value);if(!parts)return;
 const offset=parts[8]==='Z'?0:(parts[9]==='+'?1:-1)*(Number(parts[10])*60+Number(parts[11]));
 if(parts[8]!=='Z'&&(Number(parts[10])>23||Number(parts[11])>59))return;
 const stamp=Date.parse(value);if(!Number.isFinite(stamp))return;
 const local=new Date(stamp+offset*60000),fields=[local.getUTCFullYear(),local.getUTCMonth()+1,local.getUTCDate(),local.getUTCHours(),local.getUTCMinutes(),local.getUTCSeconds()];
 if(fields.some((n,i)=>n!==Number(parts[i+1]))||local.getUTCMilliseconds()!==Number((parts[7]||'0').padEnd(3,'0').slice(0,3)))return;
 const iso=new Date(stamp).toISOString();return /^\d{4}-/.test(iso)?iso:undefined;
}
