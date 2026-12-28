import { fold, isBy, titled } from './all';
import type { Album } from './types';
import { aka, credits, east, nobody, tightHan } from './words';

/** 一位歌手或一个乐队：raw 是资料里的原样，拿去找他的全部唱片；top 是最热门的一张；n 是眼下看到他的几张 */
export interface Artist { raw: string; top: Album; n: number }
const bare = (s: string) => tightHan(fold(s)).replace(/^the /, ''), forms = (raw: string) => [...new Set([raw, ...aka(raw)].map(bare))].filter(Boolean);
/** 署名里的一个个名字；“群星”“佚名”不算人 */
const names = (a: Pick<Album, 'artist'>) => credits(a.artist).filter((x, i) => i % 2 === 0 && !nobody(x)).map(x => x.trim());

/** 名单里有写着两种名字的（宇多田ヒカル = Utada Hikaru），只写其中一种的也算同一个人 */
function ties(l: Album[]): (raw: string) => Set<string> {
  const both = [...new Set(l.flatMap(names))].map(forms).filter(f => f.length > 1), had = new Map<string, Set<string>>();
  return raw => { let s = had.get(raw); if (!s) { s = new Set(forms(raw)); for (const f of both) if (f.some(x => s!.has(x))) f.forEach(x => s!.add(x)); had.set(raw, s); } return s; };
}
/** 搜出来的这些唱片里，打的字指的是哪几位歌手：名字对得上的在前，都对不上时看是不是搜到了他的专辑 */
export function singers(q: string, list: Album[], max = 4): Artist[] {
  const k = bare(q), w = fold(q).split(' ').filter(Boolean), out: Artist[] = []; if (!w.length) return out; const l = list.slice(0, 240), kin = ties(l), his = (a: Album, raw: string) => isBy(a, raw) || names(a).some(x => forms(x).some(f => kin(raw).has(f)));
  const has = (x: string) => { const n = ` ${fold(x)}`; const l = (end: string) => w.every(y => /^[\x00-\u024f]+$/.test(y) ? `${n} `.includes(` ${y}${end}`) : n.includes(y)); return l(' ') ? 2 : l('') ? 1 : 0; }, mine = (a: Album) => out.find(x => his(a, x.raw)), add = (raw: string, a: Album) => { if (out.length < max) out.push({ raw, top: a, n: 0 }); };
  // 名字整个对上的先占住，免得他和别人合写的署名又算成一位
  for (const a of l) { if (out.length) break; const x = names(a).find(x => forms(x).includes(k)); if (x) add(x, a); }
  // 只对上一部分的（Prince → Prince Buster）：排得太后面的多半不相干
  for (const a of l.slice(0, 80)) { if (mine(a)) continue; for (const x of names(a)) if (has(x) && !out.some(o => forms(o.raw).some(f => forms(x).some(g => g === f || g.startsWith(f + ' ') && /[,&/+、]/.test(x) || /* 带乐队的同一位：The New Miles Davis Quintet */ f.includes(' ') && ` ${g} `.includes(` ${f} `))))) add(x, a); }
  // 有整个词对上的，就不要只对上开头几个字母的
  if (out.some(x => has(x.raw) > 1)) out.splice(0, out.length, ...out.filter(x => has(x.raw) > 1));
  // 打的是专辑名：头一张就叫这个名字，唱它的人也要有，哪怕另有人就叫这个名字
  if (l.length && titled(l[0].title) === titled(q) && !mine(l[0])) { const x = names(l[0])[0]; if (x) { if (out.length >= max) out.pop(); add(x, l[0]); } }
  // 打的是外号、别的写法：前面大半都是同一位的
  if (!out.length && l.length) { const x = names(l[0])[0], head = l.slice(0, 12); if (x && head.length > 3 && head.filter(a => his(a, x)).length > head.length * 0.6) add(x, l[0]); }
  // 打的是“歌手 + 专辑名”（frank ocean blonde、周杰伦 范特西）：头几张里，名字整个写在打的字里的那位
  if (!out.length) for (const a of l.slice(0, 3)) { const x = names(a).find(x => forms(x).some(f => f.length > 1 && f !== k && (east(f) ? k.includes(f) : ` ${k} `.includes(` ${f} `)))); if (x) { add(x, a); break; } }
  // 有的唱片只写着他另一种文字的名字：两个名字一起带到他的页面去
  for (const x of out) { if (aka(x.raw).length > 1 || l.every(a => !his(a, x.raw) || isBy(a, x.raw))) continue; const other = l.flatMap(names).flatMap(y => aka(y).length > 1 ? aka(y) : []).find(y => east(y) !== east(x.raw) && kin(x.raw).has(bare(y))); if (other) x.raw = `${x.raw} = ${other}`; }
  for (const a of l) { const x = mine(a); if (x) x.n++; }
  // 只署了姓的（Karajan）和写全名的是一位，唱片多的那边留下；Kiss 不会让给 French Kiss
  const last = (x: Artist) => !fold(x.raw).includes(' ') && out.some(y => y !== x && y.n > x.n && !/[,&/+、]| and /i.test(y.raw) && fold(y.raw).endsWith(' ' + fold(x.raw)));
  // 热门的在前：只打 miles，先出 Miles Davis，再出就叫 Miles 的那位
  return out.filter(x => !last(x)).sort((a, b) => l.indexOf(a.top) - l.indexOf(b.top));
}
/** 打的是大厂牌的名字（blue note、motown），碰巧也有小歌手叫这个：厂牌排在前面。就叫这个名字又有名的（The Verve），有名的专辑就叫这个的（Neil Young 的 Harvest），还是人在前。rank：最热门那张在目录里排第几；any：名字只对上一部分的名人（Fiona Apple）也算；Columbia 这样上万张的大厂不怕这个（Columbia Symphony Orchestra） */
export function houseFirst(q: string, house: { name: string; total: number } | undefined, stars: Artist[], rank: (id: string) => number, any = false): boolean {
  const k = bare(q); if (!house || house.total < 200 || !k || !` ${bare(house.name)} `.startsWith(` ${k} `)) return false;
  return !stars.some(x => { const it = forms(x.raw).includes(k) || titled(x.top.title) === titled(q), r = it || any && house.total < 10000 ? rank(x.top.id) : -1; return r >= 0 && r < (it ? 25000 : 8000); });
}
/** 按 Jay Chou 找来的唱片里，没署这个名字的多半都署“周杰倫”：是同一个人换了一种文字写。list 是索引认作他的那些。只有一张、名字只有一个词的（Sora 和 이소라 是两个人）靠不住，least 给 1 才给出来，要再反过来查一遍，用 backs 核对 */
export function otherName(who: string, list: Album[], least = 2): string | undefined {
  if (aka(who).length > 1) return; const at = new Map<string, { raw: string; n: number }>(); let rest = 0;
  for (const a of list) { if (isBy(a, who)) continue; rest++; const l = names(a), k = l.length === 1 && east(l[0]) !== east(who) && fold(l[0]); if (!k) continue; const o = at.get(k); if (o) o.n++; else at.set(k, { raw: l[0], n: 1 }); }
  const top = [...at.values()].sort((a, b) => b.n - a.n)[0]; return top && top.n >= least && top.n >= rest / 2 && (least < 2 || east(who) || who.trim().includes(' ')) ? top.raw : undefined;
}
/** 按另一个名字反过来查，查到的 back 是不是又指回 who。Akina 查到中森明菜，中森明菜查到 Akina Nakamori，也算 */
export const backs = (back: string | undefined, who: string) => !!back && (isBy({ artist: back } as Album, who) || forms(who).some(w => !w.includes(' ') && !east(w) && forms(back).some(f => f.split(' ').includes(w))));
/** 名字是哪种文字写的 */
const script = (s: string) => /[\u3040-\u30ff]/.test(s) ? 'kana' : /\p{Script=Hangul}/u.test(s) ? 'hangul' : /\p{Script=Han}/u.test(s) ? 'han' : 'latin';
/** 他用过的别的署名：王菲早年署“王靖雯”，在日本署“テレサ・テン”的鄧麗君。索引认作他、一个人署名不止一次的才算。只拿来归类，不拿去找唱片，同名的可能是别人 */
export function penNames(who: string, list: Album[]): string[] {
  const me = forms(who), mine = new Set(aka(who).map(script)), sure = aka(who).some(w => east(w) || w.trim().includes(' ')), han = (s: string) => /^\p{Script=Han}{2,5}$/u.test(s), at = new Map<string, { raw: string; n: number }>();
  for (const a of list) { const l = names(a), x = l[0]; if (l.length !== 1 || isBy(a, who)) continue; const k = bare(x), o = at.get(k); if (o) o.n++; else at.set(k, { raw: x, n: 1 }); }
  return [...at].filter(([k, x]) => x.n > 1 && (/* 换一种文字写的就是他 */ sure && !mine.has(script(x.raw)) ||
    /* 都是汉字的，改名多半留着姓，或者留着两个字；别的常是别人的唱片里有他 */ han(k) && me.some(w => han(w) && (w[0] === k[0] || [...k].filter(c => w.includes(c)).length > 1)))).map(([, x]) => x.raw);
}
/** 只差拼法或缩写：Riuichi Sakamoto、Gushima N.。姓要一样，别的词开头的字母要对得上，Janet Jackson 不是 Michael Jackson */
const spelt = (x: string, who: string) => { const w = who.split(' '), l = x.split(' '); return w.length > 1 && l.some(y => y.length > 2 && w.includes(y)) && l.every(y => w.includes(y) || w.some(z => !l.includes(z) && z[0] === y[0])); };
/** 是不是只有他一个人署名。a 得是已经认作他的唱片 */
export const alone = (a: Album, who: string) => { const f = forms(who), l = names(a); return forms(a.artist).some(x => f.includes(x)) || l.length === 1 && forms(l[0]).some(x => f.some(y => spelt(x, y))); };
/** 和他一起署名的人，合作得多的、热门的在前 */
export function mates(who: string, list: Album[], max = 8): Artist[] {
  const me = new Set(forms(who)), at = new Map<string, Artist>();
  for (const a of list) { if (alone(a, who)) continue; const l = names(a).flatMap(x => { const y = x.split(/\s*[,&、]\s+/); return y.length > 1 && y.some(z => me.has(bare(z))) ? y : [x]; }).filter(x => !nobody(x) && !forms(x).some(f => me.has(f) || [...me].some(y => spelt(f, y))) && !isBy({ artist: x } as Album, who)); for (const x of l) { const k = forms(x)[0], o = at.get(k); if (o) o.n++; else at.set(k, { raw: x, top: a, n: 1 }); } }
  return [...at.values()].map((x, i) => ({ x, i })).sort((p, q) => q.x.n - p.x.n || p.i - q.i).slice(0, max).map(p => p.x);
}
/** 一串唱片里出现的不同歌手，给“同样风格的歌手”用 */
export function others(who: string, list: Album[], max = 8): Artist[] {
  const out: Artist[] = [], had = new Set(forms(who)); for (const a of list) { const x = names(a); if (x.length !== 1 || out.length >= max) continue; const f = forms(x[0]); if (f.some(y => had.has(y)) || isBy(a, who)) continue; f.forEach(y => had.add(y)); out.push({ raw: x[0], top: a, n: 1 }); } return out;
}
/** 歌名和人一起打的（晴天 周杰伦）：唱这首歌的那位 */
export function voices(q: string, songs: { artist: string; a: Album }[]): Artist[] {
  const t = ` ${fold(q)} `; for (const x of songs) for (const raw of names({ artist: x.artist })) if (forms(raw).some(f => f && (/^[\x00-\u024f]+$/.test(f) ? t.includes(` ${f} `) : t.includes(f)))) return [{ raw, top: x.a, n: 0 }]; return [];
}
