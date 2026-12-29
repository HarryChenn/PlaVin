/** 真的封底、盘面和歌词本：Cover Art Archive 上的扫描图写明了拍的是哪一部分，也允许贴进 3D。只用和这一版对得上的（Discogs 版本号、条码或编号一样），对不上就照资料画。
 *  先问 MusicBrainz 哪一版对得上，再要那一版有哪些图：一共两次请求 */
import { backFrom, page } from '../catalog/back';
import type { Album, Pressing } from '../catalog/types';

export interface Scans { back?: string; /** 碟托底下那张纸的里面 */ tray?: string; /** 每张碟的盘面，按第几张 */ discs: (string | undefined)[]; /** 歌词本，一页或一个对开一张 */ pages: string[] }
export interface Shot { types?: string[]; comment?: string; image?: string; approved?: boolean; thumbnails?: Record<string, string | undefined> }
const NONE: Scans = { discs: [], pages: [] };
/** 从一版的图里挑：n 是有几张碟 */
export function sort(l: Shot[], n: number): Scans {
  const url = (x?: Shot) => { const u = x && (x.thumbnails?.['1200'] ?? x.thumbnails?.large ?? x.thumbnails?.['500']); return u?.replace(/^http:/, 'https:'); }, has = (x: Shot, t: string) => !!x.types?.includes(t), only = (x: Shot, t: string) => has(x, t) && x.types!.length === 1, use = l.filter(x => url(x) && !has(x, 'Watermark') && !has(x, 'Raw/Unedited'));
  const back = use.find(x => only(x, 'Back')) ?? use.find(x => has(x, 'Back') && !has(x, 'Front') && !has(x, 'Booklet') && !has(x, 'Medium') && !has(x, 'Obi'));
  // 盘面：背面、内圈刻字的不要；说明里写了第几张的按它，没写的按先后
  const face = use.filter(x => has(x, 'Medium') && !has(x, 'Matrix/Runout') && !has(x, 'Front') && !has(x, 'Back') && !/matrix|runout|data side|bottom|dvd|blu-?ray|vinyl/i.test(x.comment ?? '')), discs: (string | undefined)[] = [], left: Shot[] = [];
  for (const x of face) { const k = +(/(?:dis[ck]|cd|disque|medium)\s*#?\s*(\d+)/i.exec(x.comment ?? '')?.[1] ?? 0); if (k > 0 && k <= n && !discs[k - 1]) discs[k - 1] = url(x); else if (!k) left.push(x); }
  for (let k = 0; k < n && left.length; k++) discs[k] ??= url(left.shift()); /* 一张图里拍了好几张碟的认不出来 */ if (n > 1 && face.length === 1 && !/\d/.test(face[0].comment ?? '')) discs.length = 0;
  return { back: url(back), tray: url(use.find(x => only(x, 'Tray'))), discs, pages: use.filter(x => only(x, 'Booklet')).map(x => url(x)!) };
}

const KEY = 'cd-scans-1', MOST = 800, today = () => Math.floor(Date.now() / 864e5); type Row = [pid: string, release: string, day: number];
/** 问到过的记在这台设备上：找到的留一个月，没有的一星期后再问 */
const rows = (): Row[] => { try { const l = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Row[]; return Array.isArray(l) ? l.filter(x => Array.isArray(x) && /^[\w-]*$/.test(x[1]) && Math.abs(today() - x[2]) < (x[1] ? 30 : 7)) : []; } catch { return []; } };
const keep = (pid: string, id: string) => { try { localStorage.setItem(KEY, JSON.stringify([...rows().filter(x => x[0] !== pid), [pid, id, today()]].slice(-MOST))); } catch { /* 存不下就算了 */ } };
export async function scansOf(a: Album, p: Pressing): Promise<Scans> {
  if (!a.mb || !/^\d+$/.test(p.id)) return NONE; let id = rows().find(x => x[0] === p.id)?.[1];
  if (id === undefined) { id = ''; for (let off = 0; off < 300; off += 100) { const r = await page(a.mb, off), b = backFrom(r.releases ?? [], p, true); if (b && (b.sure || !id)) id = b.id; if (b?.sure || off + 100 >= (r['release-count'] ?? 0)) break; } keep(p.id, id); }
  if (!id) return NONE; const r = await fetch(`https://coverartarchive.org/release/${id}`, { signal: AbortSignal.timeout(20000) }); if (!r.ok) return NONE; return sort(((await r.json()) as { images?: Shot[] }).images ?? [], Math.ceil(p.sides.length / 2));
}

/** 在盘面的扫描图里找出碟的外沿：从四面八方往里走，碰到和背景不一样的地方就是边，再拟合成一个圆。d 是 n×n 的 RGBA；找不准就当碟正好顶着四边（多数扫描图都裁成这样） */
export function findDisc(d: Uint8ClampedArray, n: number): { x: number; y: number; r: number } {
  const px = (x: number, y: number) => { const q = (Math.max(0, Math.min(n - 1, Math.round(y))) * n + Math.max(0, Math.min(n - 1, Math.round(x)))) * 4; return [d[q], d[q + 1], d[q + 2]]; }, whole = { x: n / 2, y: n / 2, r: n / 2 * 0.99 }, mid = (l: number[]) => l.sort((a, b) => a - b)[l.length >> 1];
  const corner: number[][] = []; for (const cx of [0.02, 0.98]) for (const cy of [0.02, 0.98]) for (let i = 0; i < 9; i++) corner.push(px(cx * n + (i % 3 - 1) * n * 0.01, cy * n + (Math.floor(i / 3) - 1) * n * 0.01)); const bg = [0, 1, 2].map(c => mid(corner.map(v => v[c]))), off = (v: number[]) => Math.abs(v[0] - bg[0]) + Math.abs(v[1] - bg[1]) + Math.abs(v[2] - bg[2]);
  if (corner.filter(v => off(v) > 60).length > 9) return whole; const pts: [number, number][] = [];
  for (let i = 0; i < 96; i++) { const a = i / 96 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); for (let r = n * 0.5 / Math.max(Math.abs(c), Math.abs(s)) - 1; r > n * 0.25; r -= 0.5) if (off(px(n / 2 + c * r, n / 2 + s * r)) > 48 && off(px(n / 2 + c * (r - 2), n / 2 + s * (r - 2))) > 48) { pts.push([n / 2 + c * r, n / 2 + s * r]); break; } }
  // 最小二乘拟合，去掉偏得多的再来一遍
  const fit = (l: [number, number][]) => { let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, sz = 0, sxz = 0, syz = 0; const m = l.length, ox = n / 2; for (const [x0, y0] of l) { const x = x0 - ox, y = y0 - ox, z = x * x + y * y; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; sz += z; sxz += x * z; syz += y * z; } const A = sxx - sx * sx / m, B = sxy - sx * sy / m, C = syy - sy * sy / m, D = (sxz - sx * sz / m) / 2, E = (syz - sy * sz / m) / 2, q = A * C - B * B || 1e-9, x = (D * C - B * E) / q, y = (A * E - B * D) / q; return { x: x + ox, y: y + ox, r: Math.sqrt(Math.max(0, x * x + y * y + (sz - 2 * x * sx - 2 * y * sy) / m)) }; };
  if (pts.length < 60) return whole; let c = fit(pts); for (let i = 0; i < 3; i++) { const e = pts.map(([x, y]) => Math.abs(Math.hypot(x - c.x, y - c.y) - c.r)), lim = Math.max(n * 0.008, mid([...e]) * 2.5), l = pts.filter((_, k) => e[k] <= lim); if (l.length < 40) return whole; c = fit(l); if (i === 2 && (l.length < 48 || mid([...e]) > n * 0.02)) return whole; }
  return c.r > n * 0.3 && c.r < n * 0.56 && Math.hypot(c.x - n / 2, c.y - n / 2) < n * 0.12 ? c : whole;
}
/** 裁成正好铺满 size×size 的圆；不像是正面拍的单张碟就不用 */
export function cropDisc(photo: HTMLImageElement, size: number): HTMLCanvasElement | undefined {
  const W = photo.naturalWidth, H = photo.naturalHeight, m = Math.max(W, H), N = 240; if (Math.min(W, H) / m < 0.86) return; const c = document.createElement('canvas'); c.width = c.height = N; let g = c.getContext('2d', { willReadFrequently: true })!; const k = Math.min(W, H) / N, ox = (W - Math.min(W, H)) / 2, oy = (H - Math.min(W, H)) / 2; g.drawImage(photo, ox, oy, N * k, N * k, 0, 0, N, N);
  let at; try { at = findDisc(g.getImageData(0, 0, N, N).data, N); } catch { return; }
  const o = document.createElement('canvas'), r = at.r * k; o.width = o.height = size; g = o.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(photo, ox + at.x * k - r, oy + at.y * k - r, r * 2, r * 2, 0, 0, size, size); return o;
}
