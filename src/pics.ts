/** 网上取的图：封面多半在 archive.org，那边常常很慢，有的地方干脆连不上。等一会儿没到就先往下走，到了再换上 */
import type { Album, Pressing } from './catalog/types';

type Pic = HTMLImageElement | undefined;
const HOST = /\/\/([^/]*\.)?(coverartarchive|archive)\.org\//; let gone = 0, came = 0; const tardy = new Set<string>();
/** 最多等多久（毫秒）：archive.org 上一张都没取到过、已经连着三张没等到的，当作连不上，不再干等；别处已经等过一次的那张也不再等 */
export const patience = (u: string) => tardy.has(u) || HOST.test(u) && !came && gone >= 3 ? 200 : 3500;
/** 记一笔：这张到了，还是没等到 */
export function note(u: string, ok: boolean) { if (ok) tardy.delete(u); else tardy.add(u); if (!HOST.test(u)) return; if (ok) { came++; gone = 0; } else if (++gone >= 6) came = 0; }

const all = new Map<string, Promise<Pic>>(), since = new Map<string, number>();
/** Discogs 的图不让跨站读，只能当普通图片看，贴不进 3D（唱机上另有办法，见 scene/pane.ts） */
export const aloof = (u?: string) => !!u && u.startsWith('https://i.discogs.com/');
/** 取一张图，打不开就是没有。一直没回音的不重复去要；早点叫一声先取着，等的时间从那时算起 */
export function pic(u?: string): Promise<Pic> {
  if (!u || aloof(u)) return Promise.resolve(undefined); const had = all.get(u); if (had) return had;
  const p = new Promise<Pic>(ok => { const i = new Image(); i.crossOrigin = 'anonymous'; const end = (x: Pic) => { all.delete(u); if (x) note(u, true); ok(x); }; i.onload = () => end(i); i.onerror = () => end(undefined); i.src = u; }); all.set(u, p); since.set(u, performance.now()); return p;
}
const shown = new Map<string, Promise<boolean>>();
/** 当普通图片打不打得开 */
export function opens(u: string): Promise<boolean> { let p = shown.get(u); if (!p) shown.set(u, p = new Promise<boolean>(ok => { const i = new Image(); i.onload = () => ok(true); i.onerror = () => { shown.delete(u); ok(false); }; i.src = u; })); return p; }
/** 几张里先到的那张；都打不开就是没有 */
export const first = (l: Promise<Pic>[]) => new Promise<Pic>(ok => { let n = l.length; if (!n) ok(undefined); for (const p of l) void p.then(i => { if (i || !--n) ok(i); }, () => { if (!--n) ok(undefined); }); });
const LATE = Symbol(), late = (ms: number) => new Promise<typeof LATE>(ok => setTimeout(() => ok(LATE), ms));
/** Cover Art Archive 的图有大一号的，封底的小字看得清；没有大的再用原来那张 */
export const large = (u: string) => u.replace(/^(https:\/\/coverartarchive\.org\/.*-)500$/, '$11200');
/** 唱机上用的那张封面：这一版自己的，没有就用专辑的 */
export const frontOf = (a: Album, p: Pressing) => p.coverUrl ?? (a.plain || p.bare ? undefined : a.coverUrl?.replace('600x600bb', '1200x1200bb'));
/** 先等第一选择；过了时限或打不开，再叫备用的一起等 more 毫秒。now 是手上能用的，soon 是还在路上的 */
export async function cover(u: string | undefined, spare: () => Promise<string | undefined>, more = u ? 1500 : 3500): Promise<{ now?: HTMLImageElement; soon?: Promise<Pic> }> {
  const main = pic(u), a = u ? await Promise.race([main, late(patience(u) - (performance.now() - (since.get(u) ?? 0)))]) : undefined; if (a && a !== LATE) return { now: a }; if (a === LATE) note(u!, false);
  const any = first([main, spare().then(s => s === u ? undefined : pic(s))]), b = await Promise.race([any, late(more)]); return b === LATE ? { soon: any } : { now: b as Pic };
}
