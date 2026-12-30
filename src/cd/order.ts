/** CD 机的重复和随机：接下来放第几首。唱片没有这两样 */
export type Again = '' | /** 重复这一首 */ 'one' | /** 重复整张 */ 'all';
/** 洗一遍牌；first 排在最前面，不给就都随机 */
export function shuffled(l: number[], first = -1, rnd = Math.random): number[] {
  const r = l.filter(i => i !== first); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return l.includes(first) ? [first, ...r] : r;
}
/** order：放的次序；ok：这首放不放得出声。按“下一首”时，重复一首的也往后走；没有了是 -1 */
export function nextOf(order: number[], i: number, ok: (i: number) => boolean, again: Again): number { return order.slice(order.indexOf(i) + 1).find(ok) ?? (again === 'all' ? order.find(ok) ?? -1 : -1); }
export function prevOf(order: number[], i: number, ok: (i: number) => boolean, again: Again): number { const k = order.indexOf(i); return order.slice(0, Math.max(0, k)).filter(ok).at(-1) ?? (again === 'all' ? order.filter(ok).at(-1) : order.find(ok)) ?? 0; }
/** 数字键：两位的曲号要按两下。l 是已经按下的，返回该跳到第几首（从 1 数），0 是还要等下一下，-1 是没有这一首 */
export function dial(l: string, n: number): number { const v = +l; return v > n || l.length > 1 && !v ? -1 : v * 10 > n || l.length > 1 ? v || 0 : 0; }
