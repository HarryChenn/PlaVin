/** 这一次打开的是黑胶还是 CD。看地址：CD 的都以 #/cd/ 开头，黑胶的和以前一样。两边的名单、收藏、文字各是各的，换一边就重新打开一次页面 */
export type Medium = 'lp' | 'cd';
const KEY = 'plavin-medium', here = () => typeof location === 'undefined' ? '' : location.hash;
export const mediumOf = (h: string): Medium => /^#\/?cd(?:\/|$)/.test(h) ? 'cd' : 'lp';
/** 上次选的是哪边，没选过是空的 */
export const chosen = { get: (): Medium | '' => { try { const v = localStorage.getItem(KEY); return v === 'cd' || v === 'lp' ? v : ''; } catch { return ''; } }, set: (v: Medium) => { try { localStorage.setItem(KEY, v); } catch { /* 禁用存储：下次再选 */ } } };
// 只打了网站的地址：上次选的是 CD 就直接到 CD 那边，没选过的先选（ui/Door.tsx）
if (here().length < 2 && chosen.get() === 'cd') history.replaceState(history.state, '', '#/cd/');
export const CD = mediumOf(here()) === 'cd';
export const atDoor = () => here().length < 2 && !chosen.get();
/** 大份资料在哪里：黑胶的跟着网站走，CD 的由 PlaVin-data 仓库自己的 Pages 发布，同一个域名底下 */
const LP_FIND = 'find/', CD_FIND = '/PlaVin-data/'; export const FIND = CD ? CD_FIND : LP_FIND, /** 另一边的 */ OTHER = CD ? LP_FIND : CD_FIND;
/** 站里每个地址的开头 */
export const R = CD ? '#/cd' : '#';
/** 地址切开的各段，不带 cd 那一段 */
export const segments = (h: string) => { const l = h.replace(/^#\/?/, '').split('/'); return l[0] === 'cd' ? l.slice(1) : l; };
/** 换到另一边。搜索、歌手、厂牌、风格、分类两边都有，换过去还是同一页；at：专辑页认出了另一边也有这张时交来的地址；别的回首页 */
export function swap(to: Medium, at?: string[]) {
  const l = at ?? segments(here()), same = !!at || /^(find|by|label|style)$/.test(l[0]) || l[0] === 'in' && l[1] !== 'old' && l[1] !== 'picks'; chosen.set(to);
  document.documentElement.classList.add('away'); setTimeout(() => location.assign(`${to === 'cd' ? '#/cd' : '#'}/${same ? l.join('/') : ''}`), 140);
}
