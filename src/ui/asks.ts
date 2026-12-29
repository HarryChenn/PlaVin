import { CD } from '../medium';
/** 最近搜过的词，留在这台设备上：搜完点开了结果、或按了回车的才记 */
const KEY = CD ? 'cd-asked' : 'vinyl-asked', MOST = 8;
export const asks = (): string[] => { try { const l = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(l) ? l.filter(x => typeof x === 'string').slice(0, MOST) : []; } catch { return []; } };
const save = (l: string[]) => { try { localStorage.setItem(KEY, JSON.stringify(l.slice(0, MOST))); } catch { /* 存不下就算了 */ } };
const low = (s: string) => s.trim().toLowerCase();
export const remember = (q: string) => { if (q.trim().length > 60 || !low(q)) return; save([q.trim(), ...asks().filter(x => low(x) !== low(q))]); };
export const forget = (q: string) => save(asks().filter(x => x !== q));
/** 搜索框空着时举的几个例子：中文的词、英文的词、说的是什么 */
const WAYS: [string, string, string, string][] = [
  ['周杰伦', 'miles davis', '歌手', 'Artist'], ['晴天 周杰伦', 'heroes david bowie', '歌名和歌手', 'Song and artist'], ['龙猫', 'blade runner ost', '电影、动画、游戏的原声', 'Soundtrack'],
  ['city pop 80s', 'city pop 80s', '风格和年代', 'Style and decade'], ['blue note 1960', 'blue note 1960', '厂牌和年份', 'Label and year'], ['SHVL 804', 'SHVL 804', '封套上的编号', 'Catalog number on the sleeve'],
];
/** 搜过几次的人已经会了，就不再列 */
export const ways = (zh: boolean): [string, string][] => { const had = asks(); return had.length > 3 ? [] : WAYS.map(([a, b, c, d]): [string, string] => zh ? [a, c] : [b, d]).filter(([q]) => !had.some(x => low(x) === low(q))); };
