import { OLD_KINDS } from '../catalog/old';

/** 找唱片那页的地址。搜索词、分类、年代都写在里面：刷新、存书签、发给别人，打开还是这些唱片 */
export type Tab = 'all' | 'picks' | 'old' | number;
export interface Where { tab: Tab; q: string; dec: string; /** “整首”里选的流派 */ kind: string }
/** 流派在地址里的写法，次序和 GENRES 一样；没有单独一类的留空 */
const SLUG = ['rock', 'pop', 'electronic', 'jazz', 'soul', 'hiphop', 'classical', 'folk', 'latin', 'reggae', 'blues', 'screen', '', '', '', 'chinese', 'japanese'];
/** “整首”里的流派在地址里的写法，次序和 OLD_KINDS 一样 */
const AGED = ['blues', 'jazz', 'opera', 'classical', 'dance', 'hawaiian', 'band', 'folk', 'sacred', 'comedy'];
export const DECADES = [2020, 2010, 2000, 1990, 1980, 1970, 1960, 1950];
const seg = encodeURIComponent;

export function toHash({ tab, q, dec, kind }: Where, who = ''): string {
  const t = q.trim(), aged = tab === 'old' ? AGED[OLD_KINDS.indexOf(kind)] ?? '' : dec, end = aged ? `/${aged}` : '';
  if (t) return `#/${who && t === who ? 'by' : 'find'}/${seg(t)}${end}`;
  return tab === 'all' && !dec ? '#/' : `#/in/${typeof tab === 'number' ? SLUG[tab] : tab}${end}`;
}
/** 地址按 / 切开、解过码的各段 → 要看什么；认不出的当首页 */
export function fromHash([kind, x = '', y = '']: string[]): Where {
  const dec = DECADES.some(d => `${d}` === y) ? y : '', q = kind === 'find' || kind === 'by' ? x.trim() : '';
  if (q) return { tab: 'all', q, dec, kind: '' };
  const i = x ? SLUG.indexOf(x) : -1, tab: Tab = kind !== 'in' ? 'all' : x === 'picks' || x === 'old' ? x : i < 0 ? 'all' : i;
  return { tab, q: '', dec: kind === 'in' && tab !== 'old' ? dec : '', kind: tab === 'old' ? OLD_KINDS[AGED.indexOf(y)] ?? '' : '' };
}
