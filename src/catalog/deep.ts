import type { Album, Pressing } from './types';
import { own } from '../again';
import { CD, FIND, OTHER } from '../medium';
import { cdFromDump } from '../cd/parse';
import { type Entry, fold, isBy, peekRow, toEntry, type Row } from './all';
import { fromDump } from './discogs';
import { makersOf, nicked, spelt } from './nick';
import { STYLES } from './styles';
import { barAt, binOf, Bytes, codeOf, codesOf, formsOf, inYears, keyOf, loose, rawsOf, slotOf, split, tongues, wordsOf } from './words';
// 目录以外的唱片：名单切成小块放在 find/ 里（tools/pack-find.mjs 生成），搜到哪个词才取哪一块，不用登录。
interface Meta { rows: number; total: number; per: number; bins: number; ids: number; /** 版本和曲目分成几个文件，没有就是没打包 */ albums?: number }
/** 一个词出现在哪些张里；part 表示太常见，只存了最热门的一部分 */
interface Hits { at: Map<number, number>; part: boolean }
const kept = new Map<string, Promise<unknown>>(), /** 版本切片拆开以后每个占一两兆，只留最近的；别的小得多 */ ROOM = (k: string) => /^a\d/.test(k) ? 40 : 600;
/** 取过的留着，太多了从最早用过的丢起；没取到的下次再取 */
function once<T>(k: string, f: () => Promise<T>): Promise<T> {
  let p = kept.get(k) as Promise<T> | undefined; if (p) { kept.delete(k); kept.set(k, p); return p; } kept.set(k, p = f()); p.catch(() => { if (kept.get(k) === p) kept.delete(k); });
  const like = /^a\d/.test(k), all = [...kept.keys()].filter(x => /^a\d/.test(x) === like); if (all.length > ROOM(k)) kept.delete(all.find(x => !/meta$|^styles$/.test(x))!); return p;
}
const file = async (n: string, home = FIND) => { const r = await own(home + n); if (r.status === 404 || r.headers.get('content-type')?.startsWith('text/html')) return; if (!r.ok) throw new Error(`HTTP ${r.status}`); return r; };
/** 碎片都是 gzip 过的：网站上限 1 GB，不压放不下 */
const open = async (n: string) => { const r = await file(n + '.z'); return r?.body ? new Response(r.body.pipeThrough(new DecompressionStream('gzip'))) : undefined; };
/** 一片版本和曲目：黑胶的是 gzip，CD 的多数是自家压的，看第一个字节（tools/press.mjs） */
const slab = async (n: number) => { if (!CD) return (await open(`a/${n}`))?.text(); const r = await file(`a/${n}.z`); if (!r) return; const b = new Uint8Array(await r.arrayBuffer()); return b[0] === 0x50 ? (await import('../cd/press')).unpress(b) : new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); };
const bin = (n: string) => once(n, async () => { const r = await open(n); return r && new Uint8Array(await r.arrayBuffer()); });
export const deepMeta = (at = '') => once(at + 'meta', async () => { const r = await file(at + 'meta.json'); /* CD 只有这一份资料：连总表都没有是没连上，不是没有这张 */ if (!r && CD) throw new Error('HTTP 404'); return r && await r.json() as Meta; });
const rows = (m: Meta, n: number, at = '') => once(at + 'r' + n, async () => { let who = ''; return ((await (await open(`${at}r/${n}`))?.text()) ?? '').split('\n').map(l => { const [id, title, a, y, bits, mb, kind] = l.split('\t'); who = a || who; const e = toEntry([+id || 0, title, who, +y || 0, parseInt(bits, 36), mb] as Row); if (id[0] === 'r') { e.a.id = id; e.a.link = `https://www.discogs.com/release/${id.slice(1)}`; } if (kind === 's' || kind === 'e') e.a.kind = kind; return e; }); });
const row = async (m: Meta, i: number, at = '') => (await rows(m, Math.floor(i / m.per), at))[i % m.per];

async function hits(m: Meta, w: string | string[], dir = ''): Promise<Hits> {
  const [l, ...more] = await Promise.all([w].flat().flatMap(rawsOf).map(x => listOf(m, x, dir))); if (!more.length) return l;
  const at = new Map(l.at); for (const x of more) for (const [i, v] of x.at) at.set(i, Math.max(at.get(i) ?? 0, v)); return { at, part: [l, ...more].some(x => x.part) };
}
async function listOf(m: Meta, w: string, dir: string): Promise<Hits> {
  const at = new Map<number, number>(); let part = false; const b = await bin(`${dir}w/${binOf(w, m.bins)}`); if (!b) return { at, part };
  const r = new Bytes(b), like = loose(w), take: { from: number; n: number; exact: boolean }[] = []; let off = 0;
  for (let n = r.int(); n > 0; n--) { const t = r.text(), all = r.int(), kept = r.int(), len = r.int(); if (t === w || like && t.startsWith(w)) { take.push({ from: off, n: kept, exact: t === w }); if (kept < all) part = true; } off += len; }
  const head = r.at; for (const x of take) { r.at = head + x.from; for (let i = 0, p = 0; i < x.n; i++) { const v = r.int(); p += Math.floor(v / 32); at.set(p, Math.max(at.get(p) ?? 0, v % 32 * 2 + (x.exact ? 1 : 0))); } }
  return { at, part };
}
/** 按名字搜，热门的在前；艺人名对上的比专辑名对上的靠前。名字分批取，每到一批就把目前有的交给 put，后来的只接在后面 */
export async function findDeep(q: string, max = 160, put?: (l: Entry[]) => void): Promise<Entry[]> {
  const s = split(q), years = s.name ? s.years : [], words = wordsOf(fold(s.name || q)), m = words.length ? await deepMeta() : undefined; if (!m) return [];
  const forms = formsOf(words), lists = await Promise.all(forms.map(w => hits(m, w))); if (lists.some(l => !l.at.size)) return [];
  // 太常见的词名单不全，只用来排序，取到名字以后再核对；在名单里找到的不用核对，那也可能是艺人的另一种写法
  const full = lists.filter(l => !l.part), use = [...full.length ? full : lists].sort((a, b) => a.at.size - b.at.size), found: [number, number][] = [];
  for (const i of use[0].at.keys()) if (use.every(l => l.at.has(i))) { let pop = 0, who = 0, exact = 0; for (const l of lists) { const v = l.at.get(i); if (v === undefined) continue; pop = Math.max(pop, v >> 2); who += v >> 1 & 1; exact += v & 1; } found.push([i, pop + who / lists.length * 5 + exact / lists.length * 4]); }
  found.sort((a, b) => b[1] - a[1] || a[0] - b[0]); const out: Entry[] = [], asked = new Set<number>();
  // 头一批小一点，先有东西看；取多少还是每 24 张看一次
  for (let k = 0, end = 12; k < found.length && (k === 12 || out.length < max && asked.size < 36); k = end, end = k === 12 ? 24 : k + 24) {
    const some = found.slice(k, end); some.forEach(([i]) => asked.add(Math.floor(i / m.per)));
    // 下一批和这一批一起上路，不用等这一批看完
    if (asked.size < 36) for (const [i] of found.slice(end, end === 12 ? 24 : end + 24)) void row(m, i).catch(() => {});
    for (const [k, e] of (await Promise.all(some.map(([i]) => row(m, i)))).entries()) { if (!e) continue; const doubt = forms.filter((_, w) => !lists[w].at.has(some[k][0])); if (years.length && !inYears(years, e.key ||= fold(`${e.a.artist} ${e.a.title}`), e.a.year)) continue; if (doubt.length) { const have = wordsOf(e.key ||= fold(`${e.a.artist} ${e.a.title}`)); if (!doubt.every(f => f.some(w => have.some(h => h === w || loose(w) && h.startsWith(w))))) continue; } out.push(e); }
    if (out.length && end < found.length) put?.(out.slice(0, max));
  }
  return out.slice(0, max);
}
/** 索引里写着的热度，几份名单并在一起时照它排 */
const heat = new Map<string, number>();
export const hotter = (x: Entry, y: Entry) => (heat.get(y.a.id) ?? 0) - (heat.get(x.a.id) ?? 0);
/** 一位艺人的全部唱片，热门的在前。名单按艺人排：先从索引里找到他的一张，再顺着往两头读，就是他名下的全部；和别人合写的散在别处，从索引里挑 */
export async function deepBy(name: string, put?: (l: Entry[]) => void, /** 有这么多张就够了，不用找全 */ enough = Infinity): Promise<Entry[]> {
  const n = fold(name), words = wordsOf(n), m = words.length ? await deepMeta() : undefined; if (!m) return [];
  const lists = await Promise.all(words.map(w => hits(m, w))), full = lists.filter(l => !l.part), use = [...full.length ? full : lists].sort((a, b) => a.at.size - b.at.size), found: [number, number][] = [];
  // 每个词都整个落在艺人名里的；太常见的词名单不全，取到名字以后再核对
  for (const i of use[0].at.keys()) { const l = lists.map(x => x.at.get(i)); if (use.every(x => x.at.has(i)) && l.every(v => ((v ?? 3) & 3) === 3)) found.push([i, Math.max(...l.map(v => (v ?? 0) >> 2))]); }
  found.sort((a, b) => b[1] - a[1] || a[0] - b[0]); const out: Entry[] = [], got = new Set<Entry>(), asked = new Set<number>(), rare = full.length > 0 && use[0].at.size < (words.length > 1 ? 3000 : 400); let home = -1, near = -1;
  const add = (e?: Entry) => {
    if (!e || got.has(e)) return; const a = wordsOf(fold(e.a.artist));
    // 索引说是他、署名里却缺了几个词的，那是他的另一种写法（Gushima N.、Getz / Gilberto）；名字里都是常见词时靠不住
    if (isBy(e.a, name) || rare && words.some(w => !a.includes(w))) { got.add(e); out.push(e); }
  };
  const some = async (from: number, to: number) => { const part = found.slice(from, to), l = await Promise.all(part.map(([i]) => row(m, i))); part.forEach(([i], j) => { const at = Math.floor(i / m.per); asked.add(at); if (l[j]) { heat.set(l[j].a.id, part[j][1]); const k = fold(l[j].a.artist); if (home < 0 && k === n) home = at; else if (near < 0 && k.startsWith(n + ' ')) near = at; } add(l[j]); }); if (to < found.length) put?.([...out]); };
  await some(0, 24); if (out.length >= enough) return out; await some(24, 48); if (out.length >= enough) return out;
  if (home < 0) home = near; if (home >= 0) {
    const his = (e?: Entry) => !!e && `${fold(e.a.artist)} `.startsWith(n + ' '), mid = await rows(m, home), run = [...mid];
    for (let i = home, l = mid; i > 0 && home - i < 8 && his(l[0]);) { l = await rows(m, --i); run.unshift(...l); }
    for (let i = home, l = mid; (i + 1) * m.per < m.rows && i - home < 8 && his(l[l.length - 1]);) { l = await rows(m, ++i); run.push(...l); }
    run.filter(his).forEach(add);
  }
  for (let k = 48; k < found.length && asked.size < 40; k += 24) await some(k, k + 24);
  return out;
}
/** 一首歌和收它的最热门的那张唱片 */
export interface Song { title: string; artist: string; a: Album }
/** 按曲名搜，可以带上艺人：“dreams fleetwood”。索引由 tools/pack-songs.mjs 生成，只收最热门的十几万张里的歌 */
export async function findSongs(q: string, max = 6): Promise<Song[]> {
  const words = wordsOf(fold(q)), dir = 's/', m = words.length ? await deepMeta(dir) : undefined; if (!m) return [];
  const lists = await Promise.all(words.map(w => hits(m, w, dir))); if (lists.some(l => !l.at.size)) return [];
  // 打的就是一位艺人的名字（queen）：他最热门的唱片有多热门，歌要比这还热门才列
  const main = await deepMeta(), who = main ? await Promise.all(words.map(w => hits(main, w))) : []; let star = -1; for (const [i, v] of who[0]?.at ?? []) if (who.every(l => ((l.at.get(i) ?? 0) & 3) === 3)) star = Math.max(star, v >> 2);
  const full = lists.filter(l => !l.part), use = [...full.length ? full : lists].sort((a, b) => a.at.size - b.at.size), found: [number, number][] = [];
  // 每个词都落在艺人名里的，搜的是艺人，不是歌
  for (const i of use[0].at.keys()) if (use.every(l => l.at.has(i)) && !lists.every(l => (l.at.get(i) ?? 0) >> 1 & 1)) { let pop = 0, exact = 0; for (const l of lists) { const v = l.at.get(i); if (v === undefined) continue; pop = Math.max(pop, v >> 2); exact += v & 1; } if (pop > star) found.push([i, pop + exact / lists.length * 6]); }
  found.sort((a, b) => b[1] - a[1] || a[0] - b[0]); const near = (w: string, l: string[]) => l.some(h => h === w || loose(w) && h.startsWith(w)), out: { e: Entry; s: number; whole: boolean }[] = [];
  // 分批取，一批一个来回：先取最热门的几首，够数了、后面的就算全对上也排不进来，就不取了
  const top = () => out.filter(x => x.whole).sort((a, b) => b.s - a.s)[max - 1]?.s ?? -1;
  for (let from = 0, to = 12; from < Math.min(40, found.length) && top() < found[from][1] + 21; from = to, to = 40) for (const [n, e] of (await Promise.all(found.slice(from, to).map(([i]) => row(m, i, dir)))).entries()) {
    const k = from + n; if (!e) continue; const t = wordsOf(fold(e.a.title)), who = wordsOf(fold(e.a.artist)), inside = words.filter(w => near(w, t)).length;
    // 不在曲名里的词，得是这位艺人的名字，或他的另一种写法（只记在名单里）
    if (!inside || inside < t.length * 0.4 || words.some((w, j) => !near(w, t) && !near(w, who) && !((lists[j].at.get(found[k][0]) ?? 0) >> 1 & 1)) || words.every(w => near(w, who))) continue; out.push({ e, whole: inside === words.length, s: found[k][1] + inside / t.length * 9 + inside / words.length * 12 });
  }
  // 有歌名整个对上的，就不要拿艺人名凑数的
  const han = /^[\u3400-\u9fff\s\d]+$/.test(q), got = out.filter(x => x.whole || !out.some(y => y.whole)).sort((a, b) => b.s - a.s).slice(0, han ? max * 2 : max);
  const l = (await Promise.all(got.map(async ({ e }) => { const a = peekRow(e.a.id) ?? await deepRow(e.a.id); return a && { title: e.a.title, artist: e.a.artist, a }; }))).filter(x => !!x);
  // 全用汉字打的：歌名一字不差的在前，其中华语唱片又在前。日本也有很多叫“夜曲”“晴天”的歌
  const fit = (x: Song) => (fold(x.title) === fold(q) ? 2 : 0) + (x.a.home === 'zh' || x.a.home !== 'ja' && /[\u3400-\u9fff]/.test(x.artist) && !/[\u3040-\u30ff]/.test(x.artist) ? 1 : 0); return (han ? l.sort((a, b) => fit(b) - fit(a)) : l).slice(0, max);
}
/** 按唱片编号找到的：哪张专辑的哪一版，no 是它登记的写法 */
export interface Coded { e: Entry; p: Pressing; no: string }
/** 打的是印在封套上的编号（SHVL 804、Columbia CL 1355）：索引由 tools/pack-codes.mjs 生成，只说大概是哪几张，取到版本再核对 */
export async function findCodes(q: string, max = 12): Promise<Coded[]> {
  const t = /\d/.test(q) ? q.trim().split(/\s+/) : [], m = t.length ? await deepMeta() : undefined; if (!m) return [];
  // 前面可能写着厂牌、艺人：去掉几个字再看，去掉的要在厂牌、署名或专辑名里
  const forms = t.slice(0, 5).map((_, i) => ({ code: codeOf(t.slice(i).join('')), rest: t.slice(0, i).map(fold) })).filter(f => f.code && !/^(19|20)\d\d$/.test(f.code));
  for (const [f, l] of await Promise.all(forms.map(async f => [f, await marked(f.code)] as const))) {
    const out = (await Promise.all(l.slice(0, max * 2).map(async i => {
      const e = await row(m, i), g = e && await part(e.a.id); if (!g) return []; const { c, at, sum } = g, v = sum(c[1], at);
      for (let k = v; k < v + +c[1][at]; k++) if (codesOf(c[7][k]).has(f.code)) { const by = fold(`${c[6][k]} ${e.a.artist} ${e.a.title}`); if (!f.rest.every(w => by.includes(w))) continue; return [{ e, no: c[7][k].split(/,\s+/).find(x => codesOf(x).has(f.code)) ?? c[7][k], p: version(g, k) }]; }
      return [];
    }))).flat(); if (out.length) return out.slice(0, max);
  }
  return [];
}
/** 编号对得上的是哪几张专辑，热门的在前。还没核对过版本 */
export async function codedAs(no: string, max = 40): Promise<Entry[]> { const m = await deepMeta(); if (!m) return []; const l = (await Promise.all([...codesOf(no)].slice(0, 4).map(marked))).flat(); return (await Promise.all([...new Set(l)].slice(0, max).map(i => row(m, i)))).filter(e => !!e); }
/** 这张专辑里发行号是 id 的那一版；没有就是空的 */
export async function pressedAs(e: Entry, id: string): Promise<Coded | undefined> { const g = await part(e.a.id); if (!g) return; const v = g.sum(g.c[1], g.at), k = g.c[3].indexOf(id, v); return k >= 0 && k < v + +g.c[1][g.at] ? { e, no: g.c[7][k], p: version(g, k) } : undefined; }
/** 名字不一定全对得上时：对上的词越多、越少见的越靠前 */
export async function findLoose(name: string, max = 24): Promise<Entry[]> {
  const words = wordsOf(fold(name)).slice(0, 16), m = words.length ? await deepMeta() : undefined; if (!m) return []; const at = new Map<number, number>();
  for (const l of await Promise.all(words.map(w => hits(m, w)))) { const rare = Math.log(m.rows / (l.at.size + 1)); for (const [i, v] of l.at) at.set(i, (at.get(i) ?? 0) + rare + (v >> 2) / 100); }
  return (await Promise.all([...at].sort((a, b) => b[1] - a[1]).slice(0, max).map(([i]) => row(m, i)))).filter(e => !!e);
}
/** 编号索引里记着的几张，热门的在前 */
const marked = async (code: string): Promise<number[]> => { const [s, mark] = slotOf(code), b = await bin(`c/${s}`); return b ? listed(b, mark).l.map(x => x[1]) : []; };
/** 一个文件里记号对得上的：文件里的第几条、名单里的第几张；r 停在这几列后面 */
function listed(b: Uint8Array, mark: number): { l: [at: number, row: number][]; r: Bytes } {
  const r = new Bytes(b), n = r.int(), l: [number, number][] = []; let from = -1, to = 0;
  for (let i = 0, p = 0; i < n; i++) { p += r.int(); if (p === mark) { if (from < 0) from = i; to = i + 1; } } for (let i = from; i >= 0 && i < to; i++) l.push([i, b[r.at + i] << 16 | b[r.at + n + i] << 8 | b[r.at + n * 2 + i]]); r.at += n * 3; return { l, r };
}
/** 封底印着这个条码（13 位）的是哪几张专辑的哪一版。索引由 tools/pack-bars.mjs 生成；几个版本用同一个条码的给最早的那版 */
export async function findBars(code: string): Promise<Coded[]> {
  const [s, mark] = barAt(code), [m, b] = await Promise.all([deepMeta(), bin(`b/${s}`)]); if (!m || !b) return []; const { l, r } = listed(b, mark), nth = new Map<number, number>(); if (!l.length) return [];
  for (let i = 0; i <= l.at(-1)![0]; i++) { const v = r.int(); if (i >= l[0][0]) nth.set(i, v); }
  return (await Promise.all(l.map(async ([i, at]) => { const e = await row(m, at), g = e && await part(e.a.id); if (!g) return []; const k = g.sum(g.c[1], g.at) + nth.get(i)!; return [{ e, no: g.c[7][k], p: version(g, k) }]; }))).flat();
}
/** 一家厂牌：共出过几张，手里有的是名单里的第几张，热门的在前 */
export interface Label { name: string; total: number; rows: number[] }
const PLAIN = new Set('records record recordings recording music label labels sound lab productions discos disques discs entertainment group ltd limited inc musik schallplatten tapes tape & and'.split(' ')), /** “飞碟”就是飛碟唱片 */ PLAIN_HAN = /^(?:唱片|音乐|レコード|有声)/;
interface Shelf { name: string; key: string; total: number; kept: number; from: number; b: Uint8Array }
/** 名字对得上的厂牌，大的在前。loose：少打了 Records 这类字也认，“ecm”就是 ECM Records。索引由 tools/pack-labels.mjs 生成 */
async function shelves(q: string, loose = true): Promise<Shelf[]> {
  const t = fold(q); if (!t || !await deepMeta()) return []; const c0 = [...t][0], /* 多打了 Records 的：blue note records */ w = t.split(' '), n = w.reduce((k, x, i) => PLAIN.has(x) ? k : i + 1, 0), less = loose && n ? w.slice(0, n).join(' ') : t;
  const all = (await Promise.all([...new Set(rawsOf(c0).map(c => binOf(c + t.slice(c0.length), 1024)))].map(n => once('label' + n, async () => { const b = await bin(`l/${n}`); if (!b) return []; const r = new Bytes(b), l = Array.from({ length: r.int() }, () => { const name = r.text(); return { name, key: fold(name), total: r.int(), kept: r.int(), len: r.int(), from: 0 }; }); let p = r.at; for (const x of l) { x.from = p; p += x.len; } return l.map(x => ({ ...x, b })); })))).flat();
  return all.filter(x => x.key === t || x.key === less || loose && x.key.startsWith(t) && (x.key[t.length] === ' ' && x.key.slice(t.length + 1).split(' ').every(w => PLAIN.has(w)) || PLAIN_HAN.test(x.key.slice(t.length)))).sort((a, b) => b.total - a.total);
}
/** 一家厂牌存着的张号和热门程度 */
const popsIn = (x: Shelf) => { const r = new Bytes(x.b), l: [row: number, pop: number][] = []; r.at = x.from; for (let i = 0, p = 0; i < x.kept; i++) { const v = r.int(); p += Math.floor(v / 16); l.push([p, v % 16]); } return l; };
const asLabel = (x: Shelf): Label => ({ name: x.name, total: x.total, rows: popsIn(x).sort((a, b) => b[1] - a[1]).map(y => y[0]) });
/** 按名字找厂牌；打的是中文叫法或缩写（滚石、DG）、后面带着年代（blue note 60s）也认 */
export async function findLabel(q: string, loose = true): Promise<Label | undefined> { const w = split(q), l = loose && w.name && w.years.length ? [q, w.name] : [q]; for (const n of loose ? l.flatMap(x => [x, ...makersOf(x)]) : l) { const [x] = await shelves(n, loose); if (x) return asLabel(x); } }
/** “blue note coltrane”“滚石 罗大佑”：一头是厂牌，剩下的 who 是艺人或专辑名；“blue note 1960”没有 who，是这家那几年的 */
export interface Made { label: Label; who: string; l: Entry[] }
export async function findMade(q: string, max = 48, /** 只打了厂牌和年代的，取到一批交一批 */ put?: (x: Made) => void): Promise<Made | undefined> {
  const s = split(q), years = s.name ? s.years : [], t = (years.length ? s.name : q).trim().split(/\s+/), m = t.length > 1 && t.length < 9 || years.length ? await deepMeta() : undefined; if (!m) return;
  const cuts: [string, string][] = years.length ? [[t.join(' '), '']] : []; for (let n = t.length - 1; n > 0; n--) cuts.push([t.slice(0, n).join(' '), t.slice(n).join(' ')], [t.slice(-n).join(' '), t.slice(0, -n).join(' ')]);
  // 同一个牌子常登记成几家：Factory 和 Factory Records、Rock Records 和 Rock Records & Tapes
  const got = await Promise.all(cuts.map(async ([name, who]) => ({ who, l: [...new Set((await Promise.all([name, ...makersOf(name)].map(n => shelves(n)))).flat())] })));
  for (const { who, l } of got) {
    if (!l.length) continue; if (!who) { const label = asLabel(l[0]); return { label, who, l: await inTurn(label, e => inYears(years, '', e.a.year), put && (l => put({ label, who, l }))) }; }
    const forms = formsOf(wordsOf(fold(nicked(who) || spelt(who) || who))), lists = forms.length ? await Promise.all(forms.map(w => hits(m, w))) : []; if (!lists.length || lists.some(x => !x.at.size)) continue;
    /* 卡片上写对上最多的那家 */ const all = l.map(x => ({ x, at: new Map(popsIn(x)), n: 0 })), pops = new Map<number, number>(); for (const x of all) for (const [i, p] of x.at) pops.set(i, Math.max(p, pops.get(i) ?? 0));
    // 艺人名对上的在前。太常见的词名单不全，取到名字再核对
    const near = [...pops].filter(([i]) => lists.every(x => x.part || x.at.has(i)) && lists.some(x => x.at.has(i))).map(([i, p]) => { let who = 0; for (const x of lists) who += (x.at.get(i) ?? 0) >> 1 & 1; return [i, p + who / lists.length * 9] as const; }).sort((a, b) => b[1] - a[1]).slice(0, max);
    const out = (await Promise.all(near.map(async ([i]) => { const e = await row(m, i); if (!e) return []; const key = e.key ||= fold(`${e.a.artist} ${e.a.title}`), doubt = forms.filter((_, w) => !lists[w].at.has(i)); if (years.length && !inYears(years, key, e.a.year)) return []; if (doubt.length) { const have = wordsOf(key); if (!doubt.every(f => f.some(w => have.some(h => h === w || loose(w) && h.startsWith(w))))) return []; } for (const x of all) if (x.at.has(i)) x.n++; return [e]; }))).flat();
    const said = nicked(who) || spelt(who) || who;
    // 大厂只存了最热门的几百张，没找到几张时，把这位最热门的那些拿来，看有没有这家出的版本
    if (out.length < 12 && l.some(x => x.kept < x.total)) {
      const had = new Set(out.map(e => e.a.id)), more = (await findDeep(years.length ? `${said} ${years.map(y => y.word).join(' ')}` : said, 24)).filter(e => !had.has(e.a.id));
      out.push(...(await Promise.all(more.map(async e => { const g = await part(e.a.id); if (!g) return []; const v = g.sum(g.c[1], g.at); const by = new Set(g.c[6].slice(v, v + +g.c[1][g.at]).flatMap(x => x.split(', ').map(fold))), hit = all.filter(x => by.has(x.x.key)); for (const x of hit) x.n++; return hit.length ? [e] : []; }))).flat());
    }
    if (out.length) return { label: asLabel(all.reduce((a, b) => b.n > a.n ? b : a).x), who: said, l: out };
  }
}
/** 厂牌名下的第几张到第几张 */
export async function labelRows(l: Label, from: number, to: number): Promise<Entry[]> { const m = await deepMeta(); return m ? (await Promise.all(l.rows.slice(from, to).map(i => row(m, i)))).filter(e => !!e) : []; }
/** 一份名单分几批取，一起上路，照次序到一批交一批：几百张全取完要好几秒 */
async function inTurn(l: Label, fit: (e: Entry) => boolean, put?: (l: Entry[]) => void): Promise<Entry[]> {
  const out: Entry[] = [], jobs: Promise<Entry[]>[] = []; for (let k = 0; k < l.rows.length; k += 60) { const j = labelRows(l, k, k + 60); j.catch(() => {}); jobs.push(j); }
  for (const j of jobs) { out.push(...(await j).filter(fit)); if (out.length) put?.([...out]); } return out;
}
/** 有哪些风格，多的在前；by 是每个流派底下最热门的几种。索引由 tools/pack-styles.mjs 生成 */
interface Styles { list: [string, number][]; by: number[][] }
const styles = () => once('styles', async () => { const r = await file('y/names.json'); return r && await r.json() as Styles; });
/** 一个流派底下的风格 */
export async function stylesIn(genre: number): Promise<string[]> { const s = await styles(); return !s ? [] : EAST[genre]?.filter(x => s.list.some(y => y[0] === x)) ?? (s.by[genre] ?? []).map(i => s.list[i][0]); }
const EAST: Record<number, string[]> = { 15: ['Cantopop', 'Mandopop', 'Hokkien Pop', 'Chinese Classical'], 16: ['City Pop', 'J-pop', 'J-Rock', 'Kayōkyoku', 'Enka', 'Anison', 'Min\'yō'] };
/** 风格名前后写着哪里的：日本 环境音乐、japanese ambient。15 华语、16 日本，和 GENRES 的次序一样 */
const LAND: [number, RegExp][] = [[15, /^(?:华语|中文|中国|chinese)|(?:华语|中文|中国|chinese)$/], [16, /^(?:日本|日系|japanese)|(?:日本|日系|japanese)$/]];
const landOf = (q: string): { land: number; rest: string } => { const t = fold(split(q).name); for (const [land, r] of LAND) { const rest = t.replace(r, '').trim(); if (rest && rest !== t) return { land, rest }; } return { land: 0, rest: '' }; };
/** 风格的别的叫法 */
const ALSO: Record<string, string> = { 城市流行: 'City Pop', 'jazz fusion': 'Fusion', 环境音乐: 'Ambient', 环境乐: 'Ambient', 氛围音乐: 'Ambient', 粤语: 'Cantopop', 粤语歌: 'Cantopop', 广东歌: 'Cantopop', 国语歌: 'Mandopop', 闽南语歌: 'Hokkien Pop', 台语歌: 'Hokkien Pop', 韩流: 'K-pop', 韩国流行: 'K-pop', 昭和歌谣: 'Kayōkyoku', 动漫: 'Anison', 动漫歌曲: 'Anison' };
/** 打的是不是一种风格的名字，中英文都认 */
export async function findStyle(q: string): Promise<{ name: string; total: number } | undefined> { const w = split(q), /* 带着年代的：city pop 80s */ l = [q, ...w.years.length ? [w.name] : [], landOf(q).rest].map(x => plain(ALSO[fold(x)] ?? x)).filter(Boolean), s = l.length ? await styles() : undefined, x = l.map(t => s?.list.find(([n]) => plain(n) === t || plain(STYLES[n] ?? '') === t)).find(Boolean); return x && { name: x[0], total: x[1] }; }
/** 这种风格最热门的几百张 */
export async function styleRows(name: string): Promise<Label | undefined> {
  const s = await styles(), i = s?.list.findIndex(x => x[0] === name) ?? -1; if (i < 0) return; const b = await bin('y/' + i); if (!b) return;
  const r = new Bytes(b), total = r.int(), l: [number, number][] = []; for (let n = r.int(), p = 0; n > 0; n--) { const v = r.int(); p += Math.floor(v / 16); l.push([p, v % 16]); } return { name, total, rows: l.sort((a, b) => b[1] - a[1]).map(y => y[0]) };
}
/** 搜的是一种风格：最热门的几十张；带着年代的，几百张里挑那几年的 */
export async function styleHits(name: string, q: string, put?: (l: Entry[]) => void): Promise<Entry[]> { const l = await styleRows(name), { years } = split(q), own = plain(STYLES[name] ?? ''), { land } = [q, split(q).name].some(x => plain(x) === plain(name) || plain(x) === own) ? { land: 0 } : landOf(q); return !l ? [] : years.length || land ? inTurn(l, e => inYears(years, '', e.a.year) && (!land || !!(e.bits >> land & 1)), put) : labelRows(l, 0, 48); }
/** 一张专辑是什么风格；没多少人收藏的没有记 */
export async function stylesOf(id: string): Promise<string[]> {
  const k = keyOf(id); if (!Number.isFinite(k)) return []; const [s, b] = await Promise.all([styles(), bin(`y/a/${Math.floor(k / 2) % 1024}`)]); if (!s || !b) return [];
  // 先是各张的编号（差值），再是各有几种，最后是哪几种
  const r = new Bytes(b), n = r.int(); let at = -1, skip = 0, len = 0; for (let i = 0, p = 0; i < n; i++) { p += r.int(); if (p === k) at = i; } if (at < 0) return []; for (let i = 0; i < n; i++) { const c = r.int(); if (i < at) skip += c; else if (i === at) len = c; }
  while (skip--) r.int(); return Array.from({ length: len }, () => s.list[r.int()][0]);
}
/** 这张专辑在另一边（黑胶、CD）有没有：只看编号，不取名单 */
export async function deepTwin(id: string): Promise<boolean> {
  const k = keyOf(id); if (!Number.isFinite(k)) return false; const m = await once('twin-meta', async () => { const r = await file('meta.json', OTHER); return r && await r.json() as Meta; }); if (!m) return false;
  const b = await once(`twin-i${Math.floor(k / 2) % m.ids}`, async () => { const r = await file(`i/${Math.floor(k / 2) % m.ids}.z`, OTHER); return r?.body ? new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : undefined; }); if (!b) return false;
  const r = new Bytes(b); for (let p = 0; !r.end;) { p += r.int(); r.int(); if (p === k) return true; if (p > k) return false; } return false;
}
/** 按编号取一张 */
export async function deepRow(id: string): Promise<Album | undefined> {
  const m = await deepMeta(), k = keyOf(id); if (!m || !Number.isFinite(k)) return; const b = await bin(`i/${Math.floor(k / 2) % m.ids}`); if (!b) return;
  const r = new Bytes(b); for (let p = 0; !r.end;) { p += r.int(); const i = r.int(); if (p === k) return (await row(m, i)).a; if (p > k) return; }
}
/** 一张专辑的全部黑胶版本和曲目，原版在前，其余按年份。
 * rows 每行：发行号、年份、国家、厂牌、编号、格式、用第几份曲目、备注；lists 每首：面号、曲名、时长、艺人 */
export interface Pressed { rows: string[][]; lists: string[][][] }
/** 只差大小写、标点的算同一首，和 tools/dump/pack.go 的 plain 一样 */
export const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
/** 这张专辑里哪些歌有整首的视频：按曲名查 */
export async function deepVideos(id: string): Promise<(title: string) => { id: string; len: number } | undefined> {
  // 曲名先要一样，再看繁简、译名：“獨上西樓”和“独上西楼”，“Radarman”和“Radarman = レーダーマン”
  const names = (t: string) => tongues(t).map(x => plain(fold(x))).filter(Boolean);
  const g = await part(id), none = () => undefined; if (!g?.c[19]) return none; const { c, at, sum } = g, by = new Map<string, { id: string; len: number }>(), near = new Map<string, { id: string; len: number }>(), v = sum(c[16], at), l = sum(c[2], at), t = sum(c[11], l), n = c[11].slice(l, l + +c[2][at]).reduce((s, x) => s + +x, 0);
  for (let i = t; i < t + n; i++) if (c[19][i]) { const k = v + +c[19][i], x = { id: c[17][k], len: +c[18][k] }; by.set(plain(c[13][i]), x); for (const n of names(c[13][i])) if (!near.has(n)) near.set(n, x); }
  return title => { const x = by.get(plain(title)); if (x) return x; for (const n of names(title)) { const y = near.get(n); if (y) return y; } };
}
/** 一首歌在这张唱片里排第几、共几首：各版本的曲名可能换一种文字写，位置一样 */
export async function deepSpot(id: string, title: string): Promise<{ i: number; n: number } | undefined> {
  const g = await part(id); if (!g) return; const { c, at, sum } = g, l = sum(c[2], at), want = plain(title); let t = sum(c[11], l);
  for (let k = l; k < l + +c[2][at]; k++) { // 没有面号的是小标题，不算一首
    const all = c[13].slice(t, t += +c[11][k]).filter((_, j, l) => c[12][t - l.length + j]), i = all.findIndex(x => tongues(x).some(y => plain(y) === want)); if (i >= 0) return { i, n: all.length }; }
}
export async function deepAlbum(id: string): Promise<Pressed | undefined> {
  const g = await part(id); if (!g) return; const { c, at, sum } = g, v = sum(c[1], at), l = sum(c[2], at); let t = sum(c[11], l);
  return { rows: Array.from({ length: +c[1][at] }, (_, i) => c.slice(3, 11).map(x => x[v + i])), lists: Array.from({ length: +c[2][at] }, (_, i) => { const len = +c[11][l + i], from = t; t += len; return Array.from({ length: len }, (_, j) => c.slice(12, 16).map(x => x[from + j])); }) };
}
/** 这张专辑所在的那片，和它是片里的第几张 */
async function part(id: string) {
  const m = await deepMeta(), k = keyOf(id); if (!m?.albums || !Number.isFinite(k)) return; const n = Math.floor(k / 2) % m.albums;
  // 按列存的，写法见 tools/dump/pack.go
  const c = await once('a' + n, async () => { const t = await slab(n); return t?.split('\x02').map(x => x.split('\n')); }), at = c?.[0].indexOf(/* CD 的片里只写除以片数的商 */ CD ? (id[0] === 'r' ? 'r' : '') + Math.floor(k / 2 / m.albums) : id) ?? -1; if (!c || at < 0) return;
  return { c, at, sum: (l: string[], n: number) => { let s = 0; for (let i = 0; i < n; i++) s += +l[i]; return s; } };
}
/** 切片里的第 k 个版本，带上它那份曲目 */
function version({ c, at, sum }: NonNullable<Awaited<ReturnType<typeof part>>>, k: number): Pressing { const n = sum(c[2], at) + +c[9][k], s = sum(c[11], n); return (CD ? cdFromDump : fromDump)(c.slice(3, 11).map(x => x[k]), Array.from({ length: +c[11][n] }, (_, j) => c.slice(12, 16).map(x => x[s + j]))); }
