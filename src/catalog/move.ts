import { useSyncExternalStore } from 'react';
import { locate, textOf, type Want, wanted } from './bring';
import { owned } from './discogs';
import { homeOf, item, readShelf, type ShelfItem, takeAll } from './shelf';
// 把 Discogs 上的收藏搬进来：边找边收，离开收藏页也接着找

export interface Move { busy: boolean; total: number; done: number; added: number; /** 本来就有的 */ had: number; /** CD、磁带这些 */ other: number; /** 没找到的 */ lost: Want[]; /** 没取到的，网络的事，再选一次文件就接着来 */ failed: number; /** 不是这种文件 */ bad?: boolean; /** 账号没读到 */ err?: unknown; /** 这台设备存不下了 */ full?: boolean }
let now: Move | undefined, stop = false; const subs = new Set<() => void>(), set = (m?: Move) => { now = m; subs.forEach(f => f()); };
export const useMove = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => now);
export const endMove = () => { stop = true; if (!now?.busy) set(); };
type Read = () => Promise<{ list: Want[]; other: number } | undefined>;
/** 选进来的文件 */
export const moveIn = (f: Blob) => run(() => textOf(f).then(wanted).catch(() => undefined));
/** 连着 Discogs 的，直接读账号里的收藏 */
export const moveMine = () => run(owned);
async function run(read: Read): Promise<void> {
  if (now?.busy) return; const m: Move = { busy: true, total: 0, done: 0, added: 0, had: 0, other: 0, lost: [], failed: 0 }; stop = false; set(m);
  let w: Awaited<ReturnType<Read>>; try { w = await read(); } catch (err) { return set({ ...m, busy: false, err }); } if (stop) return set(); if (!w) return set({ ...m, busy: false, bad: true });
  const mine = new Set(readShelf('saved').filter(x => homeOf(x.src) === 'discogs').map(x => x.pid)), /* 新收的先找：先看得到，后找到的接在下面，不会一直往前插 */ todo = w.list.filter(x => !mine.has(x.id)).sort((a, b) => (b.at ?? Infinity) - (a.at ?? Infinity) || 0); m.other = w.other; m.total = w.list.length; m.done = m.had = m.total - todo.length; set({ ...m });
  const got: ShelfItem[] = []; let i = 0, at = Date.now();
  // 攒一小批再存，存一次要把整份收藏重写一遍
  const save = () => { at = Date.now(); if (got.length) { const l = got.splice(0); if (takeAll(l)) m.added += l.length; else m.full = stop = true; } set({ ...m }); };
  await Promise.all(Array.from({ length: 6 }, async () => { while (!stop && i < todo.length) { const x = todo[i++]; try { const c = await locate(x); if (c) got.push({ ...item(c.e.a, x.pic ? { ...c.p, coverUrl: x.pic } : c.p), at: x.at ?? Date.now() }); else m.lost.push(x); } catch { m.failed++; } m.done++; if (Date.now() - at > 900) save(); } }));
  save(); set({ ...m, busy: false });
}
