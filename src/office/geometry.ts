export type Point = { x: number; y: number };
export type WorldPoint = Point & { z?: number };
export const COS30 = Math.cos(Math.PI / 6);
export function project(p: WorldPoint, unit = 64): Point {
  return { x: (p.x - p.y) * COS30 * unit, y: ((p.x + p.y) / 2 - (p.z || 0)) * unit };
}
export function unproject(p: Point, unit = 64, z = 0): WorldPoint {
  return { x: p.x / (2 * COS30 * unit) + p.y / unit + z, y: p.y / unit + z - p.x / (2 * COS30 * unit), z };
}
export type Rect = Point & { width: number; height: number };
export function contains(r: Rect, p: Point): boolean {
  return p.x >= r.x && p.x <= r.x + r.width && p.y >= r.y && p.y <= r.y + r.height;
}
export function depthOrder<T extends { id: string; at: WorldPoint }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.at.x + a.at.y - b.at.x - b.at.y || a.id.localeCompare(b.id));
}
