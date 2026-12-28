import { fold, isBy } from './all';
import type { Album } from './types';
import { credits, nobody, tongues } from './words';

/** 一位歌手或一个乐队：raw 是资料里的原样，拿去找他的全部唱片；top 是最热门的一张；n 是眼下看到他的几张 */
export interface Artist { raw: string; top: Album; n: number }
const bare = (s: string) => fold(s).replace(/^the /, ''), forms = (raw: string) => [...new Set([raw, ...tongues(raw)].map(bare))].filter(Boolean);
/** 署名里的一个个名字；“群星”“佚名”不算人 */
const names = (a: Album) => credits(a.artist).filter((x, i) => i % 2 === 0 && !nobody(x)).map(x => x.trim());

/** 搜出来的这些唱片里，打的字指的是哪几位歌手：名字对得上的在前，都对不上时看是不是搜到了他的专辑 */
export function singers(q: string, list: Album[], max = 4): Artist[] {
  const k = bare(q), w = fold(q).split(' ').filter(Boolean), out: Artist[] = []; if (!w.length) return out; const l = list.slice(0, 240);
  const has = (x: string) => { const n = ` ${fold(x)}`; const l = (end: string) => w.every(y => /^[\x00-\u024f]+$/.test(y) ? `${n} `.includes(` ${y}${end}`) : n.includes(y)); return l(' ') ? 2 : l('') ? 1 : 0; }, mine = (a: Album) => out.find(x => isBy(a, x.raw)), add = (raw: string, a: Album) => { if (out.length < max) out.push({ raw, top: a, n: 0 }); };
  // 名字整个对上的先占住，免得他和别人合写的署名又算成一位
  for (const a of l) { if (out.length) break; const x = names(a).find(x => forms(x).includes(k)); if (x) add(x, a); }
  // 只对上一部分的（Prince → Prince Buster）：排得太后面的多半不相干
  for (const a of l.slice(0, 80)) { if (mine(a)) continue; for (const x of names(a)) if (has(x) && !out.some(o => forms(o.raw).some(f => forms(x).some(g => g === f || g.startsWith(f + ' ') && /[,&/+、]/.test(x) || /* 带乐队的同一位：The New Miles Davis Quintet */ f.includes(' ') && ` ${g} `.includes(` ${f} `))))) add(x, a); }
  // 有整个词对上的，就不要只对上开头几个字母的
  if (out.some(x => has(x.raw) > 1)) out.splice(0, out.length, ...out.filter(x => has(x.raw) > 1));
  // 打的是专辑名、外号、别的写法：头一张就叫这个名字，或者前面大半都是同一位的
  if (!out.length && l.length) { const x = names(l[0])[0], head = l.slice(0, 12); if (x && (bare(l[0].title) === k || head.length > 3 && head.filter(a => isBy(a, x)).length > head.length * 0.6)) add(x, l[0]); }
  for (const a of l) { const x = mine(a); if (x) x.n++; }
  // 热门的在前：只打 miles，先出 Miles Davis，再出就叫 Miles 的那位
  return out.sort((a, b) => l.indexOf(a.top) - l.indexOf(b.top));
}
/** 是不是只有他一个人署名 */
export const alone = (a: Album, who: string) => { const f = forms(who); return forms(a.artist).some(x => f.includes(x)); };
/** 和他一起署名的人，合作得多的、热门的在前 */
export function mates(who: string, list: Album[], max = 8): Artist[] {
  const me = new Set(forms(who)), at = new Map<string, Artist>();
  for (const a of list) { if (alone(a, who)) continue; const l = names(a).flatMap(x => { const y = x.split(/\s*[,&、]\s+/); return y.length > 1 && y.some(z => me.has(bare(z))) ? y : [x]; }).filter(x => !nobody(x) && !forms(x).some(f => me.has(f)) && !isBy({ artist: x } as Album, who)); for (const x of l) { const k = forms(x)[0], o = at.get(k); if (o) o.n++; else at.set(k, { raw: x, top: a, n: 1 }); } }
  return [...at.values()].map((x, i) => ({ x, i })).sort((p, q) => q.x.n - p.x.n || p.i - q.i).slice(0, max).map(p => p.x);
}
/** 一串唱片里出现的不同歌手，给“同样风格的歌手”用 */
export function others(who: string, list: Album[], max = 8): Artist[] {
  const out: Artist[] = [], had = new Set(forms(who)); for (const a of list) { const x = names(a); if (x.length !== 1 || out.length >= max) continue; const f = forms(x[0]); if (f.some(y => had.has(y)) || isBy(a, who)) continue; f.forEach(y => had.add(y)); out.push({ raw: x[0], top: a, n: 1 }); } return out;
}
