import { fold } from './all';

/** 一个版本能拿来找的几样：年份、国家（“美国、加拿大”两个都算）、条码，和别的字（编号、厂牌、胶色、备注） */
export interface Told { year: string; lands: string[]; code: string; text: string }
/** 标点、空格、大小写都不算：1C 062-05 249 和 1c06205249 一样 */
export const bare = (s: string) => fold(s).replace(/[^\p{L}\p{N}]+/gu, '');
export const wordsIn = (x: { year: string; lands: string[]; code?: string; rest: (string | undefined)[] }): Told => ({ year: x.year, lands: x.lands.flatMap(l => [l, ...l.split(/ & |、|, | and /)]).map(bare).filter(Boolean), code: bare(x.code ?? ''), text: x.rest.map(s => bare(s ?? '')).filter(Boolean).join('|') });
/** 日版、美版这样的说法；usa 和资料里的 US 是一回事 */
const SAID: Record<string, string> = { 美版: '美国', 英版: '英国', 日版: '日本', 德版: '德国', 法版: '法国', 荷版: '荷兰', 意版: '意大利', 加版: '加拿大', 澳版: '澳大利亚', 韩版: '韩国', 港版: '香港', 台版: '台湾', 欧版: '欧洲', 俄版: '俄罗斯', 首版: '第1版', 初版: '第1版', usa: 'us', america: 'us', england: 'uk', britain: 'uk', holland: 'netherlands' };
const SAY = new Map(Object.entries(SAID).map(([k, v]) => [bare(k), bare(v)]));
/** 在一张专辑的几百个版本里找：打的几个词都得对上。写的正好是年份、国家的，就只按年份、国家 */
export function pickOut<T>(l: T[], q: string, say: (x: T) => Told): T[] {
  let left = l.map(x => ({ x, t: say(x) }));
  for (const raw of q.split(/\s+/).map(bare)) {
    if (!raw) continue; const w = SAY.get(raw) ?? raw, year = left.filter(({ t }) => t.year === w), land = left.filter(({ t }) => t.lands.includes(w));
    left = year.length ? year : land.length ? land : left.filter(({ t }) => t.text.includes(w) || w.length > 5 && t.code.includes(w));
  }
  return left.map(o => o.x);
}
