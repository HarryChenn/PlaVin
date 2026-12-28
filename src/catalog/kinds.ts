import { type Entry, fold } from './all';
import { inYears, kindFirst, split } from './words';

/** 搜的是一整类唱片时会打的字，次序和 GENRES 一样 */
const SAID = ['rock 摇滚 摇滚乐', 'pop 流行 流行乐 流行音乐', 'electronic electronica 电子 电子乐 电子音乐', 'jazz 爵士 爵士乐 ジャズ', 'soul funk 灵魂乐 灵魂 放克 ソウル', 'hip-hop rap 嘻哈 说唱', 'classical 古典 古典乐 古典音乐 クラシック', 'folk 民谣 民乐 世界音乐 フォーク', 'latin 拉丁 拉丁乐 拉丁音乐', 'reggae 雷鬼 雷鬼乐 レゲエ', 'blues 蓝调 布鲁斯 ブルース', 'screen soundtrack soundtracks ost 影视 影视音乐 电影原声 原声 サントラ', '', '', '', 'chinese c-pop mandopop 华语 华语流行 华语音乐 中文 国语', 'japanese 日本 日本流行 日语 邦楽'];
const KINDS = SAID.map(s => new Set(s.split(' ').map(w => fold(w).replace(/ /g, '')).filter(Boolean)));
const kindOf = (t: string) => KINDS.findIndex(l => l.has(t));
/** 搜的是不是一整类唱片：“爵士”“摇滚 70年代”“jazz 1959”；“日本 爵士”“华语摇滚”是两类都要占的，音乐种类在前 */
export function kindsIn(q: string): number[] {
  const w = fold(split(q).name).split(' ').filter(Boolean), t = w.join(''), one = t ? kindOf(t) : -1; if (one >= 0 || !t) return one >= 0 ? [one] : [];
  const cuts = w.length === 2 ? [w] : w.length === 1 && /^[\u3400-\u9fff]{4,6}$/.test(t) ? [[t.slice(0, 2), t.slice(2)]] : [];
  for (const c of cuts) { const l = c.map(kindOf).sort((a, b) => a - b); if (l[0] >= 0 && l[0] < 15 && l[1] >= 15) return l; } return [];
}
/** 打的是一整类：这一类里热门的，带着年代的只要那几年；不是就没有 */
export function kinRows(q: string, all: Entry[]): Entry[] | undefined {
  if (last?.q === q && last.all === all && last.n === all.length) return last.l; const l = kindsIn(q), { years } = split(q); if (!l.length) return;
  last = { q, all, n: all.length, l: kindFirst(all, l[0], e => e.bits).filter(e => l.every(g => e.bits >> g & 1) && inYears(years, '', e.a.year)) }; return last.l;
}
let last: { q: string; all: Entry[]; n: number; l: Entry[] } | undefined;
