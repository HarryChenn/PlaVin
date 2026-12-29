import { fold } from './all';
import type { Pressing } from './types';

/** 一个版本能拿来找的几样：年份、国家（“美国、加拿大”两个都算）、条码，和别的字（编号、厂牌、胶色、备注） */
export interface Told { year: string; lands: string[]; code: string; text: string; /** 包装、尺寸、转速、几张：要整个词对上，免得“45”把编号里带 45 的都带出来 */ tags: string[] }
/** 标点、空格、大小写都不算：1C 062-05 249 和 1c06205249 一样 */
export const bare = (s: string) => fold(s).replace(/[^\p{L}\p{N}]+/gu, '');
export const wordsIn = (x: { year: string; lands: string[]; code?: string; tags?: string[]; rest: (string | undefined)[] }): Told => ({ tags: x.tags ?? [], year: x.year, lands: x.lands.flatMap(l => [l, ...l.split(/ & |、|, | and /)]).map(bare).filter(Boolean), code: bare(x.code ?? ''), text: x.rest.map(s => bare(s ?? '')).filter(Boolean).join('|') });
const PACKED: Record<Pressing['packaging'], string[]> = { single: ['单封套'], gatefold: ['gatefold', '折门', '折门封套', '折页', '对开', '双开'], paper: ['纸套', '纸袋', '开窗纸套'], box: ['box', 'set', 'boxset', '盒装', '盒子', '套装'] };
/** 登记在格式里、备注文字里不一定写的几样，中英文的叫法都认 */
export const tagsOf = (p: Pick<Pressing, 'packaging' | 'size' | 'inch' | 'rpm' | 'notes'>) => { const n = /^(\d+) ?×/.exec(p.notes ?? '')?.[1] ?? '1', z = p.inch ?? p.size; return [...PACKED[p.packaging], `${z}inch`, `${p.rpm}rpm`, `${n}张`, ...(p.size === 12 ? [`${n}lp`] : [])]; };
/** 7"、七寸、45 转、2×LP 这些写法合成一种 */
const NUM: Record<string, string> = { 七: '7', 十: '10', 十二: '12' };
const tidy = (q: string) => q.replace(/(十二|七|十)(?=[寸吋])/g, x => NUM[x]).replace(/(\d\d?)\s*(?:["″”]|''|英?寸|吋|-?\s?inch(?:es)?\b)/gi, '$1inch ').replace(/(\d\d)\s*(?:转|rpm\b)/gi, '$1rpm ').replace(/(\d\d?)\s*[x×]\s*lp\b/gi, '$1lp ').replace(/(\d\d?)\s+张/g, '$1张 ');
/** 日版、美版这样的说法；usa 和资料里的 US 是一回事 */
const SAID: Record<string, string> = { 美版: '美国', 英版: '英国', 日版: '日本', 德版: '德国', 法版: '法国', 荷版: '荷兰', 意版: '意大利', 加版: '加拿大', 澳版: '澳大利亚', 韩版: '韩国', 港版: '香港', 台版: '台湾', 欧版: '欧洲', 俄版: '俄罗斯', 首版: '第1版', 初版: '第1版', usa: 'us', america: 'us', england: 'uk', britain: 'uk', holland: 'netherlands' };
const SAY = new Map(Object.entries(SAID).map(([k, v]) => [bare(k), bare(v)]));
/** 在一张专辑的几百个版本里找：打的几个词都得对上。写的正好是年份、国家的，就只按年份、国家 */
export function pickOut<T>(l: T[], q: string, say: (x: T) => Told): T[] {
  let left = l.map(x => ({ x, t: say(x) }));
  for (const raw of tidy(q).split(/\s+/).map(bare)) {
    if (!raw) continue; const w = SAY.get(raw) ?? raw, year = left.filter(({ t }) => t.year === w), land = left.filter(({ t }) => t.lands.includes(w));
    left = year.length ? year : land.length ? land : left.filter(({ t }) => t.tags.includes(w) || t.text.includes(w) || w.length > 5 && t.code.includes(w));
  }
  return left.map(o => o.x);
}
