import { type Entry, find, fold, isBy, keep, keyOf, loadAll, rankOf, state, titled } from './all';
import { countryName } from './country';
import { backs, houseFirst, otherName, singers } from './artists';
import { type Coded, deepBy, deepMeta, findCodes, findDeep, findLabel, findMade, findSongs, findStyle, hotter, labelRows, type Made, type Song, styleHits } from './deep';
import { filmHits } from './films';
import { findLink, linkOf } from './bring';
import { barcodeOf, findBarcode } from './barcode';
import { discogsToken } from './discogs';
import { matchPick, searchOnline } from './index';
import { kindsIn, kinRows } from './kinds';
import { brew, joined, sounded, spelled, warm } from './near';
import { nicked, spelt } from './nick';
import { getLang, L, M } from '../i18n';
import { matchOld, oldRecords } from './old';
import { picks } from './picks';
import { looseAsk, plainAsk, shortAsk } from './plain';
import type { ShelfItem } from './shelf';
import type { Album } from './types';
import { inYears, split } from './words';
// 搜索的规则：首页和唱机页的唱片柜用同一套

/** 换个写法再找：of 是打进去的字，to 是猜的写法。same：只差空格或标点，排在前面；also：字面上也搜到几张，一起列 */
export interface Fix { of: string; to: string; same: boolean; also: boolean; /** 是拼音认出来的 */ han: boolean; /** 那张没有，只认出了歌手：列的是这位歌手的唱片 */ whose?: boolean; rows: Entry[] }
/** 手里有的几份名单 */
export interface Piles { pk: Album[]; all: Entry[]; deep: Entry[]; more: Album[]; old: Album[]; fix?: Fix; /** 打的是唱片编号 */ nos?: Coded[]; /** 一头打的是厂牌：lead 时排在按名字搜到的前面 */ made?: { lead: boolean; l: Entry[] }; /** 打的是一种风格：最热门的几张 */ kin?: Entry[]; /** 打的是一部片子：它的原声唱片 */ film?: Entry[]; /** 打的是一位有两个名字的艺人（细野晴臣、Haruomi Hosono）：两边的唱片合在一起 */ duo?: Entry[]; /** 打的是大厂牌的名字：这家最热门的几张 */ house?: Entry[]; /** 按歌名找到的 */ songs?: Song[] }

/** 打的正好是一位艺人，资料里他又有两种署名：两边的唱片合成一份，按热度排 */
export async function twoNames(text: string, rows: Entry[]): Promise<Entry[]> {
  if (rows.filter(e => fold(e.a.artist) === fold(text)).length < 3) return []; const own = await deepBy(text), one = own.map(e => e.a), alt = otherName(text, one, 1); if (!alt) return [];
  const more = await deepBy(alt), had = new Set<string>(); return !otherName(text, one) && !backs(otherName(alt, more.map(e => e.a)), text) ? [] : [...own, ...more].filter(e => !had.has(e.a.id) && had.add(e.a.id)).sort(hotter);
}

/** 按歌名找；打的是中文译名就连原名一起找，两边都有的（挪威的森林）先列照原样搜到的 */
export async function findTunes(text: string): Promise<Song[]> {
  const to = nicked(text), [a, b] = await Promise.all([findSongs(text), to ? findSongs(to) : []]); return [...b.length ? a.slice(0, 3) : a, ...b.filter(x => !a.some(y => y.a.id === x.a.id && y.title === x.title))].slice(0, 6);
}

/** 按名字到分片里找，每到一批交给 put */
type Deeper = (t: string, put?: (l: Entry[]) => void) => Promise<Entry[]>;
/** titanic ost：已经认出是哪部片子，就别再猜是不是拼错了 */
const scored = async (text: string) => !/[\u4e00-\u9fff]/.test(text) && (await filmHits(text).catch(() => [])).length > 0;
/** 打的是拼音就不用等整份名单：分片里没几张时马上去认，认出来先列，到一批列一批 */
export async function heard(text: string, rows: Entry[], deeper: Deeper, put: (f: Fix) => void): Promise<void> {
  if (await scored(text)) return;
  const nick = nicked(text), full = nick || spelt(text), loose = full || rows.length ? '' : looseAsk(text), to = full || loose || (rows.length > 12 ? '' : await sounded(text, rows.length > 0).catch(() => '')); if (!to) return; const show = (l: Entry[]) => { if (l.length) put({ of: text, to, same: !!full && !nick, also: (!full || !!nick) && rows.length > 0, han: !loose && (!full || !!nick), rows: l }); }; show(await deeper(to, show));
}
/** 中文连着打的（周杰伦范特西、宇多田光的初恋）：歌手的名字两到四个字，一种一种拆开试 */
const apartHan = (text: string) => /^[\u3040-\u30ff\u3400-\u9fff]{4,}$/.test(text) ? [3, 2, 4].flatMap(k => { const rest = text.slice(k).replace(/^的/, ''); return rest.length > 1 ? [`${text.slice(0, k)} ${rest}`] : []; }) : [];
/** 歌手认得出、专辑没有（陶喆 黑色柳丁 没出过黑胶）：从头尾截出歌手的名字。中文连着打的（陶喆黑色柳丁）也截 */
async function singerIn(text: string): Promise<{ who: string; /** 去掉歌手剩下的字 */ rest: string } | undefined> {
  const w = text.trim().split(/\s+/), n = w.length, cuts = n > 1 ? Array.from({ length: Math.min(n - 1, 4) }, (_, i) => Math.min(n - 1, 4) - i).flatMap(k => [w.slice(0, k).join(' '), w.slice(-k).join(' ')]) : /^[\u3400-\u9fff]{4,}$/.test(text) ? [4, 3, 2].filter(k => k < text.length).map(k => text.slice(0, k)) : [];
  // 只有一个英文单词的名字，要有几张唱片才算，免得把随便一个词当成乐队
  for (const c of cuts) { if (fold(c).length < 2) continue; const who = nicked(c) || c, k = fold(who), enough = /^[a-z0-9]+$/.test(k) ? 3 : 1, own = (l: Entry[]) => l.filter(e => isBy(e.a, who)).length >= enough; /* 手里的目录里就有的，不用去翻分片 */ if (own(state.list.filter(e => (e.key ||= keyOf(e.a)).includes(k))) || own(await deepBy(who, undefined, 3).catch(() => []))) return { who, rest: (text.startsWith(c) ? text.slice(c.length) : text.slice(0, -c.length)).trim().replace(/^的/, '') }; }
}
/** 打的就是一家厂牌（滚石唱片），没有哪张唱片叫这个名字：列这家最热门的几张 */
export async function stocked(text: string): Promise<Made | undefined> {
  const label = await findLabel(text).catch(() => undefined), l = label ? keep(await labelRows(label, 0, 48).catch(() => [])) : []; return label && l.length ? { label, who: '', l } : undefined;
}
/** 打的是大厂牌的名字（blue note、motown）：先列这家的唱片，名字里碰巧带这几个字的接在后面。rows 是按名字搜到的 */
export async function ownHouse(text: string, rows: Entry[]): Promise<Entry[]> {
  const label = kindsIn(text).length ? undefined : await findLabel(text).catch(() => undefined), sure = () => houseFirst(text, label, singers(text, rows.map(e => e.a)), rankOf, true);
  /* 名人是照目录里的次序认的，目录还没到就等它 */ if (!label || !sure()) return []; await loadAll(deepMeta()).catch(() => {}); return sure() ? (await stocked(text))?.l ?? [] : [];
}
/** 看看打的字是不是换个写法更对。rows 是照原样搜到的 */
export async function mend(text: string, rows: Entry[], pk: Album[], deeper: Deeper): Promise<Fix | undefined> {
  if (await scored(text)) return;
  const nick = nicked(text), near = nick || spelt(text) || joined(state.list, text), hot = find(state.list, text), found = Math.max(rows.length, hot.length, pk.filter(x => matchPick(x, text)).length), /* 多打了“mono”“再版”这类词，或者专辑名只打了首字母 */ alt = near || found ? '' : looseAsk(text) || shortAsk(state.list, text), said = near || alt || found > 12 ? '' : await sounded(text, found > 0).catch(() => ''),
    // 拼错了又碰巧搜到几张冷门的（micheal jackson、madona）：没有艺人叫这个，改对了又正好是一位有名的，也列出来
    typo = near || alt || said || hot.length > 3 || rows.filter(e => isBy(e.a, text)).length > 3 ? '' : await (async l => { await brew(l); return spelled(l, text); })(state.list), to = near || alt || said || (!found || state.list.slice(0, 6000).some(e => e.a.artist === typo) ? typo : ''), more = to ? await deeper(to) : [];
  /* 歌名对上了（晴天 周杰伦）：已经找到，不用再猜 */ if (!to && !found && !(await findTunes(text).catch(() => [])).length) { for (const t of apartHan(text)) { const l = await deeper(nicked(t) || t); if (l.length) return { of: text, to: t, same: true, also: false, han: false, rows: l }; } const s = await singerIn(text), who = s?.who ?? ''; /* 久石让 千与千寻：打的是片名的译名，唱片上写的是原名 */ if (s?.rest) { const l = (await filmHits(s.rest).catch(() => [])).filter(e => isBy(e.a, who)); if (l.length) return { of: text, to: `${who} ${s.rest}`, same: true, also: false, han: false, rows: l }; } /* 周杰伦的歌：就是要他的唱片 */ if (who) return { of: text, to: who, same: /^(歌曲?|作品|唱片)$/.test(s!.rest), also: false, han: false, whose: true, rows: await deeper(who) }; }
  return to ? { of: text, to, same: !!near && !nick, also: (!!nick || !near) && found > 0, han: !!said || !!nick, rows: more } : undefined;
}
/** 几份名单并成一份，同一张只列一次。guess：照原样一张都没有，列的是猜的写法；named：打的是一整类、一种风格，或并过两种署名时，只按名字搜到的那些 */
export function merge(text: string, { pk, all, deep, more, old, fix, nos = [], made, kin: like, film, duo = [], house, songs }: Piles): { list: Album[]; guess: boolean; named?: Album[] } {
  const mine = new Map(pk.map(a => [a.id, a])), look = (t: string, d: Entry[]) => find(all, t, d).map(x => mine.get(x.id) ?? x), { years } = split(text), f = fix?.of === text ? fix : undefined, near = f ? look(f.to, f.rows) : [], words = fold(text).split(' ').filter(Boolean), ids = new Set<string | undefined>();
  const hits = pk.filter(x => matchPick(x, text)), /* 只是年份、厂牌、流派对上的精选，不排在名字对上的前面：搜 1984 先出 Van Halen 那张 */ says = (s: string) => words.every(w => ` ${fold(s)}`.includes(/^[\x00-\u024f]/.test(w) ? ` ${w}` : w)), /* 打的是乐队里的一个人（细野晴臣），他自己有唱片的，乐队那张不排在他前面 */ solo = deep.filter(e => fold(e.a.artist) === fold(text)).length > 2, named = (x: Album) => says(`${x.artist} ${x.title}`) || !solo && says(`${x.artist} ${x.title} ${x.alias ?? ''}`);
  const straight = look(text, deep), own2 = duo.length && straight[0] && isBy(straight[0], text) ? [...new Set([...duo.map(e => mine.get(e.a.id) ?? e.a), ...straight])] : straight;
  const got = [...f?.same ? near : [], ...hits.filter(named), ...own2, /* 精选里没有这一版的，换成有全部版本的那一份 */ ...nos.map(x => { const m = mine.get(x.e.a.id); return m?.pressings.some(p => p.id === x.p.id) ? m : x.e.a; }), ...hits, ...more.filter(x => inYears(years, fold(x.title), x.year)), ...words.length ? old.filter(x => matchOld(x, words)) : []];
  const press = made?.l.map(x => mine.get(x.a.id) ?? x.a) ?? [], own = f?.also ? got.filter(x => isBy(x, text)).length > (f.han ? 3 : 0) ? [...got, ...near] : [...near, ...got] : got.length ? got : near, list = (made?.lead ? [...press, ...own] : [...own, ...press]).filter(x => { if (ids.has(x.id) || x.mb && ids.has(x.mb)) return false; ids.add(x.id); if (x.mb) ids.add(x.mb); return true; }), guess = !!f && !got.length && !press.length && !!near.length;
  // 打的是一整类、一种风格、一部片子：正好叫这个名字的几张在前，接着是这一类里热门的、这部片子的原声
  const kin = film?.length ? film : kinRows(text, all) ?? like ?? [], had = new Set<string>(), t = fold(titled(split(text).name)); if (kin.length) return { list: [...list.filter(a => fold(titled(a.title)) === t).slice(0, 4), ...kin.map(e => mine.get(e.a.id) ?? e.a), ...list].filter(a => !had.has(a.id) && had.add(a.id)), guess: false, named: years.length || film?.length ? [] : list };
  if (house?.length) return { list: [...house.map(e => mine.get(e.a.id) ?? e.a), ...list].filter(a => !had.has(a.id) && had.add(a.id)), guess: false, named: list };
  // 只有歌名对上：列这几首歌在的唱片
  return list.length || !songs ? { list, guess, /* 认是哪位歌手，还照原来的次序 */ named: own2 === straight ? undefined : [...hits.filter(named), ...straight] } : { list: [...new Set(songs.map(x => mine.get(x.a.id) ?? x.a))], guess };
}

/** 条码、链接没找到时怎么说；都不是就是空的 */
export const noBarcode = (text: string) => { const b = barcodeOf(text), l = linkOf(text); return l && !l.master && !l.words && !discogsToken.get() ? L('这条链接里只有编号，没有名字，对不出是哪一张。换成带名字的链接，或者直接搜艺人和专辑名。', 'This link has a number but no name, so it cannot be matched. Use the full link, or search by artist and title.') : l ? M('没有找到这一张。它可能不是黑胶，也可能是最近才登记的。', 'This one was not found. It may not be a vinyl release, or it was added to Discogs recently.', '没有找到这一张。它可能不是 CD，也可能是最近才登记的。', 'This one was not found. It may not be a CD release, or it was added to Discogs recently.') : !b ? '' : b.ok ? M('没有找到这个条码。试试书脊上的编号，或者搜艺人和专辑名。', 'No record found for this barcode. Try the catalog number on the spine, or search by artist and title.', '没有找到这个条码。试试盒脊上的编号，或者搜艺人和专辑名。', 'No CD found for this barcode. Try the catalog number on the spine, or search by artist and title.') : L('条码的最后一位对不上，可能打错了一位。', 'The last digit does not match, so one digit may be wrong.'); };
/** 先把搜索要用的名单取好，打字时就不用等 */
export const ready = () => { if (getLang() === 'zh') warm(); void picks(); void loadAll(deepMeta()).catch(() => {}); };
const said = new WeakMap<ShelfItem, string>();
/** 在收藏里找：艺人、专辑、厂牌、编号、年份、国家、颜色都行，中文叫法和缩写也认 */
export function sift(l: ShelfItem[], q: string): ShelfItem[] {
  const ways = [q, plainAsk(q), nicked(q) || spelt(q)].map(t => fold(t).split(' ').filter(Boolean)).filter(w => w.length); if (!ways.length) return l;
  return l.filter(x => { const p = x.pressing; let t = said.get(x); if (!t) said.set(x, t = `${keyOf({ ...x, source: x.src, year: '', genre: '', pressings: [] } as Album)} ${fold([p.label, p.catno, /* 编号连着打也认 */ p.catno?.replace(/[^\da-z]/gi, ''), p.year, p.country, countryName(p.country ?? ''), p.look?.text].filter(Boolean).join(' '))}`); return ways.some(w => w.every(k => t.includes(k))); });
}
export interface Found { of: string; list: Album[]; songs: Song[]; fix?: Fix; guess: boolean; nos: Coded[]; /** 都找过了 */ done: boolean; /** 网上的数据库没问到 */ err?: unknown }
/** 唱片柜里的搜索：有多少先给多少，live 变成假就停。自己的名单里一张都没有时，才去网上的数据库问 */
export async function searchAll(text: string, put: (f: Found) => void, live: () => boolean): Promise<void> {
  const p: Piles = { pk: [], all: [], deep: [], more: [], old: [] }, meta = deepMeta(), tunes = findTunes(text).catch(() => []); let songs: Song[] = [], n = 0, err: unknown;
  const show = (done = false) => { if (!live()) return; const { list, guess } = merge(text, { ...p, all: state.list }); n = list.length; if (n || songs.length || done) put({ of: text, list, songs, fix: p.fix, guess, nos: p.nos ?? [], done, err }); };
  if (linkOf(text)) { await findLink(text).then(l => { p.nos = l; }, e => { err = e; }); keep(p.nos?.map(x => x.e) ?? []); return show(true); }
  const nos = findCodes(text).then(l => { p.nos = l; if (l.length) { keep(l.map(x => x.e)); show(); } return l.length; }).catch(() => 0);
  const rows = findDeep(text, undefined, l => { p.deep = keep(l); void Promise.all([tunes, ownHouse(text, p.deep)]).then(([, l]) => { p.house = l; show(); }); }).then(keep).catch(() => []), old = text.length > 1 ? oldRecords().then(l => { p.old = l; }, () => {}) : undefined;
  const deeper: Deeper = async (t, put) => keep(await findDeep(t, undefined, put && (l => put(keep(l)))).catch(() => [])); let sure = false;
  void rows.then(async l => await nos || kind ? undefined : heard(text, l, deeper, f => { if (!sure) { p.deep = l; p.fix = f; show(); } })).catch(() => {});
  // 一整类、一种风格、厂牌带年份：直接列那些唱片
  const kind = kindsIn(text).length > 0, like = kind ? undefined : findStyle(text).then(async s => { if (s) { p.kin = keep(await styleHits(s.name, text, l => { p.kin = keep(l); show(); })); show(); } }).catch(() => {});
  const film = filmHits(text).then(l => { if (l.length) { p.film = keep(l); show(); } }).catch(() => {});
  [p.pk, songs] = await Promise.all([picks(), tunes]); show(); p.deep = await rows; p.house = await ownHouse(text, p.deep); show(); void twoNames(text, p.deep).then(l => { if (l.length) { p.duo = keep(l); show(); } }).catch(() => {}); if (!kind && (p.deep.length <= 12 || split(text).years.length)) { const x = await findMade(text, undefined, x => { if (x.l.length >= p.deep.length) { p.made = { lead: true, l: keep(x.l) }; show(); } }).catch(() => undefined); if (x?.l.length && (p.deep.length <= 12 || !x.who)) { keep(x.l); p.made = { lead: x.l.length >= p.deep.length, l: x.l }; show(); } }
  if (!p.deep.length && !songs.length && !p.made && !kind && !barcodeOf(text) && !await nos) { const x = await stocked(text); if (x) { p.made = { lead: true, l: x.l }; show(); } }
  const bar = barcodeOf(text); if (bar && !await nos && !p.deep.length) { if (bar.ok && live()) await findBarcode(bar.code).then(r => { p.nos = r.l; p.more = r.more; }, e => { err = e; }); return show(true); }
  await Promise.all([loadAll(meta).catch(() => {}), old]); if (!live()) return;
  await Promise.all([like, film]); if (!await nos && !kind && !p.kin?.length && !(p.made && !p.deep.length)) p.fix = await mend(text, p.deep, p.pk, deeper).catch(() => p.fix); sure = true; show(); if (n || !live() || text.length < 2 && !/[^\x00-\x7f]/.test(text)) return show(true);
  await searchOnline(text, l => { p.more = l; show(); return live(); }, p.deep).catch(e => { err = e; }); show(true);
}
