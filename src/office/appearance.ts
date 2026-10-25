import {speciesForSession,runtimeSpecies} from './runtime.ts';
export const allSpecies=[...runtimeSpecies,'fox','red-panda','deer','sheep','penguin','wolf','tiger','hamster','pig','hedgehog','otter','raccoon-dog'] as const;
export type Species=typeof allSpecies[number];
export const appearanceNames:Record<Species,string>={cat:'고양이',dog:'강아지',bear:'곰',rabbit:'토끼',fox:'여우','red-panda':'레서판다',deer:'사슴',sheep:'양',penguin:'펭귄',wolf:'늑대',tiger:'호랑이',hamster:'햄스터',pig:'돼지',hedgehog:'고슴도치',otter:'수달','raccoon-dog':'너구리'};
export type AppearanceRegistry={version:3;records:Record<string,Species>};
export const appearanceStorageKey='devspace-office.appearances.v3';
export function validSpecies(value:unknown):value is Species{return typeof value==='string'&&(allSpecies as readonly string[]).includes(value);}
export function parseRegistry(text:string|null):AppearanceRegistry|null{
 try{const value=JSON.parse(text||'null');if(value?.version!==3||!value.records||typeof value.records!=='object'||Array.isArray(value.records))return null;const records:Record<string,Species>={};for(const [id,species]of Object.entries(value.records))if(validSpecies(species))Object.defineProperty(records,id,{value:species,enumerable:true,writable:true,configurable:true});return{version:3,records};}catch{return null;}
}
function newSpecies(id:string):Species{let h=2166136261;for(let i=0;i<id.length;i++)h=Math.imul(h^id.charCodeAt(i),16777619);return allSpecies[(h>>>0)%allSpecies.length];}
export function recordSpecies(id:string,registry:AppearanceRegistry|null):Species{return registry?(validSpecies(registry.records[id])?registry.records[id]:newSpecies(id)):speciesForSession(id);}
export function registerSessions(ids:string[],registry:AppearanceRegistry|null):AppearanceRegistry{
 const records={...registry?.records};for(const id of ids)if(!validSpecies(records[id]))Object.defineProperty(records,id,{value:registry?newSpecies(id):speciesForSession(id),enumerable:true,writable:true,configurable:true});
 return {version:3,records};
}
