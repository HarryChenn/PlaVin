/** 这一次打开的是黑胶还是 CD。看地址：CD 的都以 #/cd/ 开头，黑胶的和以前一样。两边的名单、收藏、文字各是各的，换一边就重新打开一次页面 */
export type Medium = 'lp' | 'cd';
const hash = typeof location === 'undefined' ? '' : location.hash, KEY = 'plavin-medium';
export const mediumOf = (h: string): Medium => /^#\/?cd(?:\/|$)/.test(h) ? 'cd' : 'lp';
/** 上次选的是哪边，没选过是空的 */
export const chosen = { get: (): Medium | '' => { try { const v = localStorage.getItem(KEY); return v === 'cd' || v === 'lp' ? v : ''; } catch { return ''; } }, set: (v: Medium) => { try { localStorage.setItem(KEY, v); } catch { /* 禁用存储：下次再选 */ } } };
export const CD = mediumOf(hash) === 'cd';
/** 大份资料在哪里：黑胶的跟着网站走，CD 的由 PlaVin-data 仓库自己的 Pages 发布，同一个域名底下 */
export const HOME = CD ? '/PlaVin-data/' : '', FIND = CD ? HOME : 'find/';
/** 站里每个地址的开头 */
export const R = CD ? '#/cd' : '#';
/** 地址切开的各段，不带 cd 那一段 */
export const segments = (h: string) => { const l = h.replace(/^#\/?/, '').split('/'); return l[0] === 'cd' ? l.slice(1) : l; };
/** 换到另一边的首页 */
export function swap(to: Medium) { chosen.set(to); location.assign(to === 'cd' ? '#/cd/' : '#/'); }
