export type Room = 'library' | 'development';
export type LabCase = 'character' | 'space' | 'usage';
export type Species = 'rabbit' | 'bear';
export type Placement = 'using' | 'front' | 'behind';
export const furniture = (name: string) => `furniture/${name}-v1`;
export const architecture = (name: string) => `architecture/${name}-${name.startsWith('cream-wall') ? 'v2' : 'v1'}`;
export const character = (species: Species, action: string, direction: string) => `characters/${species}/${action}-${direction}-v1`;
export const roomNames = { library: '자료실', development: '개발실' };
export const actions = { idle: '기본', wait: '대기', read: '독서', type: '타이핑', reach: '책장 접근', note: '메모', input: '입력 요청' };
export function sceneKeys(mode: LabCase, room: Room, action: string, direction: string): string[] {
  if (mode === 'character') return ['rabbit', 'bear'].map(s => character(s as Species, action, direction));
  const keys = [architecture('oak-floor'), architecture('cream-wall-left'), architecture('cream-wall-right'), furniture('plant')];
  if (mode === 'space') return [...keys, furniture(room === 'library' ? 'reading-desk' : 'developer-desk'), furniture(room === 'library' ? 'reading-chair-se' : 'task-chair-se'), furniture(room === 'library' ? 'low-bookcase' : 'low-cabinet'), ...[room === 'library' ? 'desk-lamp' : 'monitor', room === 'library' ? 'open-book' : 'keyboard-mouse'].map(furniture)];
  return [furniture(room === 'library' ? 'reading-desk' : 'developer-desk'), furniture(room === 'library' ? 'reading-chair-se' : 'task-chair-se'), ...['rabbit', 'bear'].map(s => character(s as Species, room === 'library' ? 'read' : 'type', 'se')), character('rabbit', 'idle', 'se'), character('bear', 'idle', 'se'), ...(room === 'development' ? [furniture('monitor'), furniture('keyboard-mouse')] : [])];
}
// Screen offsets at 1u=64 CSS px, calibrated for these exact SE key poses only.
// This is a small workstation fixture, not a complete seat/path reservation system.
export const workstation = {
  library: { chair: { x: -48, y: -53 }, actor: { x: -48, y: -59 }, upperSplit: -16, keyboard: { x: -31, y: -72 }, monitor: { x: 18, y: -88 } },
  development: { chair: { x: -48, y: -54 }, actor: { x: -48, y: -59 }, upperSplit: -17, keyboard: { x: -40, y: -64 }, monitor: { x: 20, y: -88 } },
} as const;
