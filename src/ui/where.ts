import { OLD_KINDS } from '../catalog/old';
import { fold } from '../catalog/all';
import { split } from '../catalog/words';
import { L } from '../i18n';

/** 找唱片那页的地址。搜索词、分类、年代都写在里面：刷新、存书签、发给别人，打开还是这些唱片 */
export type Tab = 'all' | 'picks' | 'old' | number;
export interface Where { tab: Tab; q: string; dec: string; /** “整首”里选的流派 */ kind: string }
/** 流派在地址里的写法，次序和 GENRES 一样；没有单独一类的留空 */
const SLUG = ['rock', 'pop', 'electronic', 'jazz', 'soul', 'hiphop', 'classical', 'folk', 'latin', 'reggae', 'blues', 'screen', '', '', '', 'chinese', 'japanese'];
/** 搜的是一整类唱片时会打的字，次序和 GENRES 一样 */
const SAID = ['rock 摇滚 摇滚乐', 'pop 流行 流行乐 流行音乐', 'electronic electronica 电子 电子乐 电子音乐', 'jazz 爵士 爵士乐 ジャズ', 'soul funk 灵魂乐 灵魂 放克 ソウル', 'hip-hop rap 嘻哈 说唱', 'classical 古典 古典乐 古典音乐 クラシック', 'folk 民谣 民乐 世界音乐 フォーク', 'latin 拉丁 拉丁乐 拉丁音乐', 'reggae 雷鬼 雷鬼乐 レゲエ', 'blues 蓝调 布鲁斯 ブルース', 'soundtrack soundtracks ost 影视 影视音乐 电影原声 原声 サントラ', '', '', '', 'chinese c-pop mandopop 华语 华语流行 华语音乐 中文 国语', 'japanese 日本 日本流行 日语 邦楽'];
const KINDS = SAID.map((s, i) => new Set([...s.split(' '), SLUG[i]].map(w => fold(w).replace(/ /g, '')).filter(Boolean)));
/** 搜的是不是一整类唱片：“爵士”“摇滚 70年代”“jazz 1959” */
export const kindIn = (q: string): number | undefined => { const t = fold(split(q).name).replace(/ /g, ''), i = t ? KINDS.findIndex(l => l.has(t)) : -1; return i < 0 ? undefined : i; };
/** “整首”里的流派在地址里的写法，次序和 OLD_KINDS 一样 */
const AGED = ['blues', 'jazz', 'opera', 'classical', 'dance', 'hawaiian', 'band', 'folk', 'sacred', 'comedy'];
const seg = encodeURIComponent;
export const DECADES = [2020, 2010, 2000, 1990, 1980, 1970, 1960, 1950];
/** 厂牌页、风格页的地址；dec：直接看哪个年代 */
export const listAt = (kind: 'label' | 'style', name: string, dec = '') => `#/${kind}/${seg(name)}${dec ? `/${dec}` : ''}`;
export const isDecade = (x?: string) => DECADES.some(d => `${d}` === x);
/** 年代的叫法 */
export const eraName = (dec: string | number) => `${dec}` === '1950' ? L('1950 年代及更早', '1950s and earlier') : L(`${dec} 年代`, `${dec}s`);
/** 搜的字里写着哪个年代：“blue note 1965”“city pop 80s”；没写、写了好几个、只写了年份（专辑《1984》）就是空的 */
export const eraIn = (q: string) => { const { name, years: [y, z] } = split(q); return !name || !y || z ? '' : `${Math.max(1950, Math.floor(y.from / 10) * 10)}`; };
/** 是不是这个年代的；1950 连更早的也算。没写年份的哪个都不算 */
export const inDecade = (a: { year: string }, dec: string) => !!a.year && +a.year < +dec + 10 && (dec === '1950' || +a.year >= +dec);
/** 按年份排：new 从新到旧，别的从早到晚；没写年份的放最后 */
export const byYear = (way: string) => (a: { year: string }, b: { year: string }) => !a.year || !b.year ? +!a.year - +!b.year : way === 'new' ? +b.year - +a.year : +a.year - +b.year;
export function toHash({ tab, q, dec, kind }: Where): string {
  const t = q.trim(), aged = tab === 'old' ? AGED[OLD_KINDS.indexOf(kind)] ?? '' : dec, end = aged ? `/${aged}` : '';
  if (t) return `#/find/${seg(t)}${end}`;
  return tab === 'all' && !dec ? '#/' : `#/in/${typeof tab === 'number' ? SLUG[tab] : tab}${end}`;
}
/** 地址按 / 切开、解过码的各段 → 要看什么；认不出的当首页 */
export function fromHash([kind, x = '', y = '']: string[]): Where {
  const dec = isDecade(y) ? y : '', q = kind === 'find' ? x.trim() : '';
  if (q) return { tab: 'all', q, dec, kind: '' };
  const i = x ? SLUG.indexOf(x) : -1, tab: Tab = kind !== 'in' ? 'all' : x === 'picks' || x === 'old' ? x : i < 0 ? 'all' : i;
  return { tab, q: '', dec: kind === 'in' && tab !== 'old' ? dec : '', kind: tab === 'old' ? OLD_KINDS[AGED.indexOf(y)] ?? '' : '' };
}
