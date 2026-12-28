import type { Album } from './types';
import { own } from '../again';
import { artOf, keepArt } from './arts';
/** 热门专辑在 Apple 上的编号（public/catalog/apple.json，由 tools/fetch-apple.mjs 生成）：一个请求取回整屏封面，不用一张张等 archive.org */
type At = { id: number; store: string };
const ids = new Map<string, At>();
export const appleAt = (id: string) => ids.get(id);
let job: Promise<void> | undefined;
/** 编号取不到就算了，封面照旧从封面库取 */
export const loadIds = () => job ??= own('catalog/apple.json').then(async r => { if (!r.ok) return; for (const [store, l] of Object.entries(await r.json() as Record<string, number[]>)) for (let i = 0; i < l.length; i += 2) ids.set(String(l[i]), { id: l[i + 1], store }); }).catch(() => { job = undefined; });

/** 已经取回的封面：专辑号 → 地址。同一张专辑在列表、专辑页、唱机上是几份，都用这里的 */
const urls = new Map<string, string>(), line = new Map<string, Set<() => void>>(); let timer = 0, /** 被拒或连不上，到这个时候之前都不再问 */ rest = 0;
/** 用上 Apple 的封面，封面库那张留作备用 */
function use(a: Album) { const u = urls.get(a.id) ?? artOf('q' + a.id); if (u && a.coverUrl !== u) { a.spareUrl = a.coverUrl ?? a.spareUrl; a.coverUrl = u; } return !!u; }
/** 要不要先等一等 Apple 的封面 */
export const pending = (a: Album) => a.source === 'discogs' && !use(a) && ids.has(a.id) && performance.now() >= rest;
/** 取这张的封面；前后脚要的合成一个请求。没取到也算完，照旧用原来的 */
export function quickCover(a: Album): Promise<void> {
  if (!pending(a)) return Promise.resolve();
  return new Promise(ok => { const s = line.get(a.id) ?? new Set(); s.add(() => { use(a); ok(); }); line.set(a.id, s); timer ||= setTimeout(flush, 30) as unknown as number; });
}
function flush() {
  timer = 0; const by = new Map<string, string[]>(); const now = new Map(line); line.clear(); /* 排着队的时候，前一批刚说这张下架了：直接算完 */ for (const [id, fs] of now) { const s = ids.get(id)?.store; if (s) by.set(s, [...by.get(s) ?? [], id]); else for (const f of fs) f(); }
  for (const [store, all] of by) for (let i = 0; i < all.length; i += 100) { const l = all.slice(i, i + 100), back = new Map(l.map(id => [ids.get(id)!.id, id]));
    void fetch(`https://itunes.apple.com/lookup?id=${[...back.keys()].join(',')}&country=${store}`).then(async r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); for (const x of (await r.json() as { results: { collectionId: number; artworkUrl100?: string }[] }).results) { const id = back.get(x.collectionId); if (id && x.artworkUrl100) { const u = x.artworkUrl100.replace(/\d+x\d+bb/, '600x600bb'); urls.set(id, u); keepArt('q' + id, u); } } for (const id of l) /* 店里下架了 */ if (!urls.has(id)) ids.delete(id); }).catch(() => { rest = performance.now() + 60000; }).finally(() => { for (const id of l) for (const f of now.get(id) ?? []) f(); }); }
}
