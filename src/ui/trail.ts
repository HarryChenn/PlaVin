import { R, segments } from '../medium';
/** 浏览记录里的每一页：从哪一页来的、滚到了哪。返回时回到原处，也不让记录越退越长 */
interface Mark { n: number; from: string }
const tops = new Map<number, number>(); let at = 0, here = '';
const mark = () => history.state as Partial<Mark> | null;
/** 手打的地址里可能有落单的 %，解不开就照原样 */
const plain = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };
/** 地址切开的各段 */
export const read = () => segments(location.hash).map(plain);
/** 到了一页：新开的记下从哪来，返回 0；退回来的返回上次滚到的地方 */
export function arrive(): number {
  const n = mark()?.n; if (typeof n === 'number') at = n; else { at = Math.max(at + 1, Date.now()); history.replaceState({ n: at, from: here } satisfies Mark, ''); }
  here = location.hash; return tops.get(at) ?? 0;
}
addEventListener('scroll', () => tops.set(at, scrollY), { passive: true });
/** 正在滚回哪里，没有就是 0：走之前页面是撑高了的，回来也得先撑住（AlbumPage 的 useSteady） */
export let goal = 0;
/** 滚回原处。内容可能晚一点才排全，够高了再到位；到位以后再守一会儿，上面的曲目、说明换上来时不被带跑；人自己动了就不抢 */
export function restore(y: number): () => void {
  let end = performance.now() + 4000, there = 0; const hands = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const; let raf = 0; goal = y; const stop = () => { goal = 0; cancelAnimationFrame(raf); for (const h of hands) removeEventListener(h, stop); };
  const go = () => { const now = performance.now(); if (Math.abs(scrollY - y) >= 2) scrollTo(0, y); if (!there && Math.abs(scrollY - y) < 2) { there = now; end = now + 1500; } if (now > end) stop(); else raf = requestAnimationFrame(go); };
  for (const h of hands) addEventListener(h, stop, { passive: true }); go(); return stop;
}
/** 唱机页的返回：从专辑页来的就退回那一页，不是的把这一页换成专辑页 */
export const leave = (href: string) => { if (mark()?.from?.startsWith(`${R}/album/`)) history.back(); else location.replace(href); };
/** 在专辑页换了版本：地址跟着写，退回来、刷新还是这一版 */
export const settle = (hash: string) => { history.replaceState(history.state, '', hash); here = location.hash; };
