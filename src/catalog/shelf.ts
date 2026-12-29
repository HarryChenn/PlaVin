import { CD } from '../medium';
import { fold } from './all';
import type { Album, Pressing, Shape, VinylStyle } from './types';
/** 收藏与最近播放，存在这台设备上 */
export interface ShelfItem { src: Album['source']; id: string; pid: string; title: string; artist: string; coverUrl?: string; spareUrl?: string; palette?: string[]; plain?: boolean; pressing: Pressing; at: number }
/** 早先的示例唱片已经删掉，存过的也不再显示 */
const SRC = ['picks', 'musicbrainz', 'discogs', 'archive'];
type Kind = 'saved' | 'recent';
const KEY = (k: Kind) => `${CD ? 'cd' : 'vinyl'}-${k}`;
/** 读过的留着：几百上千张时，每看一眼都重新解析一遍太慢。拿到的数组别改 */
const kept = new Map<Kind, { raw: string; l: ShelfItem[] }>();
export function readShelf(k: Kind): ShelfItem[] {
  try {
    const raw = localStorage.getItem(KEY(k)) ?? '[]', had = kept.get(k); if (had?.raw === raw) return had.l; const v = JSON.parse(raw), all: ShelfItem[] = Array.isArray(v) ? v.filter(x => SRC.includes(x?.src)) : [], l = k === 'recent' ? all.filter((x, i) => all.findIndex(y => sameAlbum(x, y)) === i) : all; kept.set(k, { raw, l }); return l;
  } catch { return []; }
}
/** 精选也是 Discogs 上的专辑，编号同一套：从精选进来的和搜出来的是同一张 */
export const homeOf = (src: ShelfItem['src']) => src === 'picks' ? 'discogs' : src;
/** 最近播放按专辑算，换个版本、换个资料来源还是同一张。同一来源里同名的可能真是两张（如几张同名专辑），只认编号 */
const sameAlbum = (x: ShelfItem, y: ShelfItem) => x.src === y.src ? x.id === y.id : homeOf(x.src) === homeOf(y.src) && x.id === y.id || fold(x.title) === fold(y.title) && fold(x.artist) === fold(y.artist);
/** 存不下（空间满了、禁用了存储）时不影响播放，返回 false */
const write = (k: Kind, v: ShelfItem[]) => { try { const raw = JSON.stringify(v); localStorage.setItem(KEY(k), raw); kept.set(k, { raw, l: v }); return true; } catch { return false; } };
const same = (x: ShelfItem, a: Album, p: Pressing) => homeOf(x.src) === homeOf(a.source) && x.id === a.id && x.pid === p.id;
/** 只留展示需要的字段，曲目回到数据源再取 */
export const item = (a: Album, p: Pressing): ShelfItem => ({ src: a.source, id: a.id, pid: p.id, title: a.title, artist: a.artist, coverUrl: p.coverUrl ?? a.coverUrl ?? a.spareUrl, spareUrl: a.spareUrl, palette: a.palette, plain: a.plain, pressing: { ...p, sides: [], shots: undefined }, at: Date.now() });
export const isSaved = (a: Album, p: Pressing) => readShelf('saved').some(x => same(x, a, p));
export function toggleSaved(a: Album, p: Pressing): boolean { const l = readShelf('saved'), rest = l.filter(x => !same(x, a, p)), add = rest.length === l.length; write('saved', add ? [item(a, p), ...rest] : rest); return add; }
/** 收藏里已经有这一版的，换上新读到的资料（封面可能换过）。真有变化才返回 true */
export function renew(a: Album, p: Pressing): boolean { const l = readShelf('saved'), i = l.findIndex(x => same(x, a, p)); if (i < 0) return false; const n = { ...item(a, p), at: l[i].at }; return n.coverUrl !== l[i].coverUrl || !n.pressing.bare !== !l[i].pressing.bare || n.pressing.bagUrl !== l[i].pressing.bagUrl ? write('saved', l.map((x, j) => j === i ? n : x)) : false; }
export function addRecent(a: Album, p: Pressing) { const n = item(a, p); write('recent', [n, ...readShelf('recent').filter(x => !sameAlbum(x, n))].slice(0, 24)); }

// —— 把收藏带到别的设备、发给朋友：内容压缩后就写在链接里，不经过服务器 ——
const STYLES: Record<VinylStyle, 1> = { black: 1, solid: 1, translucent: 1, clear: 1, marble: 1, splatter: 1, swirl: 1, half: 1, tri: 1, colorInColor: 1, smoke: 1, picture: 1, glow: 1, galaxy: 1, merge: 1, pinwheel: 1, burst: 1, quad: 1, sides: 1 };
const SHAPES: Record<Shape, 1> = { heart: 1, star: 1, square: 1, triangle: 1, hexagon: 1, octagon: 1, nonagon: 1, decagon: 1, saw: 1, pumpkin: 1, egg: 1, flower: 1, cloud: 1, cross: 1 };
/** 一条链接装得下几张 */
export const inLink = (l: ShelfItem[]) => Math.min(l.length, MAX);
/** 封面只从这几处取，别处的地址不收 */
const PICS = /^https:\/\/(coverartarchive\.org|archive\.org|i\.discogs\.com|is\d-ssl\.mzstatic\.com)\//, HEX = /^#[0-9a-f]{3,8}$/i, /** 一条链接最多装这么多张 */ MAX = 500;
const through = async (b: Uint8Array<ArrayBuffer>, t: CompressionStream | DecompressionStream) => { const r = new Blob([b]).stream().pipeThrough(t).getReader(), l: Uint8Array<ArrayBuffer>[] = []; let n = 0; for (;;) { const x = await r.read(); if (x.done) break; l.push(x.value as Uint8Array<ArrayBuffer>); if ((n += x.value.length) > 2e6) { void r.cancel(); throw new Error('too long'); } } return new Uint8Array(await new Blob(l).arrayBuffer()); };
export async function packShelf(l: ShelfItem[]): Promise<string> {
  const rows = l.slice(0, MAX).map(x => { const p = x.pressing, k = p.look; return [SRC.indexOf(x.src), x.id, x.pid, x.title, x.artist, x.coverUrl ?? 0, x.palette ?? 0, x.plain ? 1 : 0, p.label, p.size, p.shape ?? 0, p.largeHole ? 1 : 0, ...(k.style === 'black' ? [] : [k.style, k.colors, k.opacity, k.text])]; });
  let s = ''; for (const c of await through(new TextEncoder().encode(JSON.stringify(rows)), new CompressionStream('deflate-raw'))) s += String.fromCharCode(c); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
/** 链接谁都能写，一项项核对，认不得的整条丢掉 */
export async function openShelf(s: string): Promise<ShelfItem[]> {
  const rows: unknown = JSON.parse(new TextDecoder().decode(await through(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), new DecompressionStream('deflate-raw')))); if (!Array.isArray(rows)) return [];
  const str = (x: unknown, n: number): x is string => typeof x === 'string' && x.length <= n, hex = (x: unknown): x is string[] => Array.isArray(x) && x.length > 0 && x.length < 9 && x.every(c => str(c, 9) && HEX.test(c));
  return rows.slice(0, MAX).flatMap((r: unknown): ShelfItem[] => {
    if (!Array.isArray(r)) return []; const [src, id, pid, title, artist, cover, palette, plain, label, size, shape, hole, style, colors, opacity, text] = r as unknown[];
    if (!SRC[src as number] || !str(id, 200) || !id || !str(pid, 200) || !pid || !str(title, 400) || !title || !str(artist, 400)) return [];
    const tinted = str(style, 20) && Object.hasOwn(STYLES, style) && hex(colors);
    return [{ src: SRC[src as number] as Album['source'], id, pid, title, artist, coverUrl: str(cover, 600) && PICS.test(cover) ? cover : undefined, palette: hex(palette) ? palette : undefined, plain: plain === 1 || undefined, at: Date.now(),
      pressing: { id: pid, year: '', country: '', label: str(label, 200) ? label : '', catno: '', size: size === 7 || size === 10 ? size : 12, shape: str(shape, 20) && Object.hasOwn(SHAPES, shape) ? shape as Shape : undefined, largeHole: hole === 1 || undefined, rpm: 33, weight: 140, packaging: 'single', inner: 'white', sides: [],
        look: tinted ? { style: style as VinylStyle, colors: colors as string[], opacity: typeof opacity === 'number' && opacity >= 0 && opacity <= 1 ? opacity : 1, text: str(text, 300) ? text : '' } : { style: 'black', colors: ['#111111'], opacity: 1, text: '' } } }];
  });
}
/** 收下别人发来的：已经有的不重复 */
export const missing = (l: ShelfItem[]) => { const mine = readShelf('saved'); return l.filter((x, i) => ![...mine, ...l.slice(0, i)].some(y => homeOf(y.src) === homeOf(x.src) && y.id === x.id && y.pid === x.pid)); };
/** 墙上挂哪十张：同一张专辑只挂一版。十张以内全挂；多了就一半新收的，一半从别的里挑，每天换一批（手机上只挂前六张，也是一半一半） */
export function onWall(all: ShelfItem[], day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5)): ShelfItem[] {
  const once = new Set<string>(), l = all.filter(x => { const k = `${homeOf(x.src)}/${x.id}`; return !once.has(k) && once.add(k); }); if (l.length <= 10) return l;
  // 同一天每次进来都是这几张；收了新的，挑中的也尽量不变
  const luck = (x: ShelfItem) => { let h = day * 2654435761 >>> 0; for (const c of x.id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; h ^= h >>> 15; return Math.imul(h, 2246822519) >>> 0; }, old = l.slice(5).map(x => [luck(x), x] as const).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  return [...l.slice(0, 3), ...old.slice(0, 3), ...l.slice(3, 5), ...old.slice(3, 5)];
}
/** 收藏怎么排。new 是存着的顺序，新收的在前；同一位艺人的按年份 */
export type Order = 'new' | 'artist' | 'year';
export function arrange(l: ShelfItem[], by: Order, name: (s: string) => string, lang: string): ShelfItem[] {
  if (by === 'new') return l; const c = new Intl.Collator(lang, { sensitivity: 'base', numeric: true }), rows = l.map(x => ({ x, who: name(x.artist).replace(/^the\s+/i, ''), y: +(x.pressing.year ?? '').slice(0, 4) || 9999, t: name(x.title) })), who = (a: typeof rows[0], b: typeof rows[0]) => c.compare(a.who, b.who), y = (a: typeof rows[0], b: typeof rows[0]) => a.y - b.y;
  return rows.sort((a, b) => (by === 'artist' ? who(a, b) || y(a, b) : y(a, b) || who(a, b)) || c.compare(a.t, b.t)).map(r => r.x);
}
/** 按收藏的时间排，新的在前；存不下就一张都不收，返回 false */
export const takeAll = (l: ShelfItem[]) => write('saved', [...missing(l), ...readShelf('saved')].sort((a, b) => b.at - a.at));
