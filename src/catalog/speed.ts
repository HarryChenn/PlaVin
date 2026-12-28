import type { DiscSize, Pressing, Side } from './types';
import MODEL from './speed.json';

/** 资料没写转速的十二寸、十寸、七寸，猜是 33 还是 45。先看同一张专辑别的版本写的，没有再按国家、年代、一面几首、一面多长来算；
 *  系数由 tools/fit-speed.mjs 用 332 万个写明了转速的版本算出。对着答案试：十二寸从 54% 准到 85%，七寸从 94% 到 97%。
 *  写着 LP 的不用猜，几乎都是 33 */
export const unsaid = (p: Pressing) => p.rpm !== 78 && !p.plates && !p.mixed && !p.spin && !/rpm|\b(?:LP|16|33|45|78)\b/i.test(p.notes ?? '');
/** 盘面上最挤的一面有几首 */
const most = (sides: Side[]) => Math.max(0, ...sides.map(s => s.tracks.length));
export const KINDS = 4, YEARS = 14, CUTS = 7, SPANS = 11;
/** 几样线索，各是第几格；国家由系数表排第几 */
export function clues(p: Pick<Pressing, 'year' | 'notes'>, sides: Side[]) {
  const y = +(p.year ?? '').slice(0, 4), t = p.notes ?? '', n = Math.min(most(sides), CUTS - 1), known = n && sides.every(s => s.tracks.every(x => !x.assumed)), long = known ? Math.max(...sides.map(s => s.tracks.reduce((a, x) => a + x.duration, 0))) : 0;
  return { year: y ? Math.min(YEARS - 1, Math.max(1, Math.floor((y - 1965) / 5) + 1)) : 0, cuts: n, kind: /\bEP\b/.test(t) ? 1 : /\b(?:Maxi-)?Single\b(?! Sided)/.test(t) ? 2 : /Album|Compilation|Sampler/.test(t) ? 3 : 0, span: long ? 1 + Math.floor(Math.min(long, 1499) / 150) : 0 };
}
/** 一个字母一个系数：N 是 0，往后每个字母加三分之一 */
const at = (s: string, i: number) => (s.charCodeAt(i) - 78) / 3;
export function guessSpeed(p: Pick<Pressing, 'year' | 'notes' | 'country' | 'size'>, sides: Side[]): 33 | 45 {
  const m = (MODEL as Record<string, { places: string[]; year: string; cuts: string; kind: string; span: string }>)[p.size as DiscSize], c = m.places.indexOf(p.country) + 1, x = clues(p, sides);
  return at(m.year, c * YEARS + x.year) + at(m.cuts, c * CUTS + x.cuts) + at(m.kind, c * KINDS + x.kind) + at(m.span, x.span * CUTS + x.cuts) > 0 ? 45 : 33;
}
/** 同一张专辑里，尺寸、每面首数都一样又写明了转速的版本怎么说；同一国的优先（97% 准） */
export function likeOthers(p: Pressing, all: Pressing[]): 33 | 45 | undefined {
  const n = most(p.sides), l = all.filter(x => x.size === p.size && !x.plates && !x.mixed && /\b(?:33|45)\b[^,]*RPM/.test(x.notes ?? '') && most(x.sides) === n);
  for (const w of [l.filter(x => x.country === p.country), l]) { const d = w.reduce((s, x) => s + (x.rpm === 45 ? 1 : -1), 0); if (d) return d > 0 ? 45 : 33; }
}
