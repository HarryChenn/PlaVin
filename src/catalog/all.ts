import { useSyncExternalStore } from 'react';
import type { Album } from './types';
import t2s from './t2s.json';
import { aka, ALSO, folder, inYears, parties, split, tightHan, tongues } from './words';
import { packed } from '../again';
import { loadIds } from './quick';
import { dubsOf } from './nick';
/** “全部唱片”的目录，由 tools/fetch-index.mjs 生成：只有名字、年份、流派和编号，按拥有的人数排。版本、曲目、封面在打开时才取。 */
export type Row = [id: number, title: string, artist: string, year: number, genres: number, mb: string];
/** 流派位的顺序，和 tools/fetch-index.mjs 一致 */
export const GENRES = ['摇滚', '流行', '电子', '爵士', '放克与灵魂', '嘻哈', '古典', '民谣与世界音乐', '拉丁', '雷鬼', '蓝调', '影视音乐', '儿童', '非音乐', '铜管与军乐', '华语流行', '日本流行'];
/** Discogs 的写法 → 界面上的写法 */
const NAMES = ['Rock', 'Pop', 'Electronic', 'Jazz', 'Funk / Soul', 'Hip Hop', 'Classical', 'Folk, World, & Country', 'Latin', 'Reggae', 'Blues', 'Stage & Screen', "Children's", 'Non-Music', 'Brass & Military'];
export const genreName = (s = '') => GENRES[NAMES.indexOf(s)] ?? s;
export const caa = (mb: string) => `https://coverartarchive.org/release-group/${mb}/front-500`;
/** 22 位的 base64url → MusicBrainz 编号 */
const HEX = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, '0')), SIX = new Map([...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'].map((c, i) => [c.charCodeAt(0), i]));
export function uuid(s: string) { let h = '', n = 0, bits = 0, k = 0; for (let i = 0; i < s.length; i++) { bits = (bits << 6 | SIX.get(s.charCodeAt(i))!) & 0xffff; n += 6; if (n >= 8) { n -= 8; h += HEX[bits >> n & 255]; if (++k === 4 || k === 6 || k === 8 || k === 10) h += '-'; } } return h; }
export interface Entry { a: Album; bits: number; key: string }
/** 搜索时不分大小写、音调符号、繁简体和标点 */
export const fold = folder(t2s, ALSO);
export function toEntry([id, title, artist, year, bits, mb]: Row): Entry {
  const m = mb ? uuid(mb) : undefined, own = bits & 0x7fff, low = 31 - Math.clz32(own & -own), home = bits >> 15 & 1 ? 15 : bits >> 16 & 1 ? 16 : 0, /* 流行乐写“华语流行”“日本流行”；YMO 是电子，久石让是影视，照写 */ g = home && (!own || low === 1) ? home : low;
  return { bits, key: '', a: { id: String(id), source: 'discogs', title, artist, year: year ? String(year) : '', genre: GENRES[g] ?? '', mb: m, coverUrl: m && caa(m), link: `https://www.discogs.com/master/${id}`, pressings: [], ...(home ? { home: home === 15 ? 'zh' : 'ja' } : {}) } };
}
/** 搜索比对用的字：艺人、专辑名，加上俗名 */
export const keyOf = (a: Album) => [fold(`${a.artist} ${a.title}`), ...dubsOf(a.id) ?? []].join(' ');
/** 专辑名开头的 The、A 打不打都行：love supreme 就是 A Love Supreme */
export const titled = (t: string) => fold(t).replace(/^(?:the|an?) (?=.)/, '');
/** 整个的词（几个词连着也行）在不在里面 */
const has = (key: string, w: string) => { for (let i = key.indexOf(w); i >= 0; i = key.indexOf(w, i + 1)) if ((!i || key[i - 1] === ' ') && (i + w.length === key.length || key[i + w.length] === ' ')) return true; return false; };
/** 每个词都要出现，写了年份的按年份挑；名字一样的排前面，其余按原来的热门顺序。extra 是从分片名单里已经搜到的，接在后面一起排 */
export function find(list: Entry[], q: string, extra: Entry[] = []): Album[] {
  const s = split(q), k = fold(q), n = fold(s.name), w = n.split(' ').filter(Boolean); if (!w.length && !s.years.length) return [];
  const name = (e: Entry) => e.key ||= keyOf(e.a), at = new Map<Entry, number>(), hit = list.filter((e, i) => { const ok = w.every(x => /* 第五号的 5 不能对上 Op. 125 */ x.length < 3 && /^\d+$/.test(x) ? ` ${name(e)} `.includes(` ${x} `) : name(e).includes(x)) && inYears(s.years, name(e), e.a.year); if (ok) at.set(e, i); return ok; }); extra.forEach(name); hit.push(...extra);
  // 专辑和艺人同名时，看哪边更热门：搜 Radiohead 先出乐队的唱片，搜 Blue 先出那张专辑
  const bare = (x: string) => x.replace(/^the /, ''), q0 = bare(n || k), n0 = bare(n), t0 = titled(n || k), same = (x: string) => x === k || !!n && bare(x) === n0, /* 目录有七万张，打一个字母就对上一大半：先拿算好的 key 粗筛，像的才细看 */ heads = [k, ...n ? [n0, `the ${n0}`] : []], parts = [...new Set([k, n0, t0])].filter(Boolean), by = (e: Entry) => heads.some(x => e.key.startsWith(x)) && same(fold(e.a.artist)), /* 括号里的是副题：Legend (The Best Of…)、Gold (Greatest Hits)、Red (Taylor's Version) */ plain = (t: string) => t.replace(/(?<=\S)\s*[([].*$/, ''), called = (e: Entry) => parts.some(x => has(e.key, x)) && (same(fold(e.a.title)) || [e.a.title, plain(e.a.title)].some(t => titled(t) === t0)), album = hit.findIndex(e => called(e) && !by(e)), band = hit.findIndex(by), first = band >= 0 && (album < 0 || band < album);
  // 只打了姓或半个名字：Hendrix、Marley、Floyd、Stones。真叫这个名字的又远没有那么热门，就先出名气大的那位
  const seat = (e: Entry) => at.get(e) ?? Infinity, best = (l: Entry[]) => l.reduce((m, e) => Math.min(m, seat(e)), Infinity), on = (e: Entry) => e.key.startsWith(n || k), lead = best(hit.filter(on));
  const exact = Math.min(...[album, band].map(i => at.get(hit[i]) ?? Infinity)), tail = hit.filter(e => seat(e) * 4 < exact && has(e.key, q0) && ` ${bare(fold(e.a.artist))} `.indexOf(` ${q0} `) > 0), /* 打 fleetwood 说的是 Fleetwood Mac，不是 Mick Fleetwood */ halves = new Set(best(tail) < lead * 8 ? tail : []), half = (e: Entry) => halves.has(e);
  /** 打的正是这张的俗名（White Album、Led Zeppelin IV），或者艺人加专辑名都打全了 */
  const two = q0.includes(' '), sure = (e: Entry) => { if (!dubsOf(e.a.id) && !(two && e.key.length <= q0.length + 8)) return false; const a = bare(fold(e.a.artist)); return [fold(e.a.title), ...dubsOf(e.a.id) ?? []].some((t, i) => i && same(t) || [t, bare(t)].some(t => q0 === `${a} ${t}` || q0 === `${t} ${a}`)); };
  /** 照着“艺人加专辑名”的次序往下打的排在前面；但只打了专辑名中间一个词的（david bowie ziggy），名气大得多的那张不能落在后面 */
  const big = (e: Entry) => seat(e) * 4 < lead;
  const rank = (e: Entry) => sure(e) ? -2 : half(e) ? -1 : first && by(e) ? 0 : called(e) ? 1 : by(e) ? 2 : on(e) || lead < Infinity && big(e) ? 3 : w.length || e.key.includes(k) ? 4 : 5;
  const piles: Album[][] = Array.from({ length: 8 }, () => []); for (const e of hit) piles[rank(e) + 2].push(e.a); return piles.flat();
}

/** 这张是不是这位艺人的：名字要整个对上，搜 Prince 不会带出 Prince Buster。合作的、带乐队的也算；who 可以写成“英文名 = 原文名” */
export function isBy(a: Album, who: string): boolean {
  const bare = (x: string) => tightHan(fold(x)).replace(/^the /, ''), solo = (x: string) => !/ |[^\x00-\u024f]/.test(fold(x)), parts = parties(a.artist).flatMap(aka);
  return aka(who).some(name => {
    const w = bare(name), n = tightHan(fold(name)); if (!w) return false;
    return parts.some(x => {
      const k = bare(x); if (k === w || w.includes(' ') && k.startsWith(w + ' ') && /^(trio|quartet|quintet|sextet|septet|octet|orchestra|big band|group|band|ensemble)$/.test(k.slice(w.length + 1))) return true;
      // “Prince And The Revolution”是他，“Love And Rockets”不是 Love：只有一个词的名字，另一边得像个完整的名字
      const l = x.split(/\s*[,&、]\s*|\s+(?:\+|and|y|et|und|con|x)\s+/i); return l.length > 1 && l.some(p => tightHan(fold(p)) === n) && (!solo(name) || /\s\+\s/.test(x) || !l.every(solo));
    });
  });
}

/** part：最热门的已经取好，其余的等按分类、年代筛，或翻到底时再取 */
interface State { list: Entry[]; done: boolean; bad?: boolean; part?: boolean }
export let state: State = { list: [], done: false }, job: Promise<void> | undefined; const subs = new Set<() => void>(), byId = new Map<string, Album>();
const set = (s: State) => { state = s; subs.forEach(f => f()); };
/** 空闲时先把搜索用的字算好，一次几毫秒：等到打第一个字才算七万张，慢的手机要卡半秒 */
function ripen(l: Entry[], i = 0) { for (const end = performance.now() + 6; i < l.length && performance.now() < end;) for (const n = Math.min(l.length, i + 50); i < n; i++) l[i].key ||= keyOf(l[i].a); if (i < l.length) if (typeof requestIdleCallback === 'function') requestIdleCallback(() => ripen(l, i), { timeout: 1000 }); else setTimeout(() => ripen(l, i), 20); }
const load = async (n: string) => { const l = (await packed<Row[]>(n)).map(toEntry); l.forEach(e => byId.set(e.a.id, e.a)); ripen(l); return l; };
/** 先取最热门的几百张，再取两万多张。lazy：名单可以分片搜时，剩下的五万张先不取 */
export const loadAll = (lazy: Promise<unknown> = Promise.resolve()) => job ??= (async () => { const rest = load('rest'); rest.catch(() => {}); const [top] = await Promise.all([load('top'), /* 等它一下，头一屏就能用上；慢了不等 */ Promise.race([loadIds(), new Promise(ok => setTimeout(ok, 1500))])]); set({ list: top, done: false }); const all = [...top, ...await rest]; if (await lazy.catch(() => {})) return set({ list: all, done: true, part: true }); set({ list: all, done: false }); set({ list: [...all, ...await load('more')], done: true }); })().catch(() => { job = undefined; set({ ...state, done: true, bad: true }); });
export function loadMore() {
  if (!state.part || !state.done) return; const { list } = state; set({ list, done: false, part: true });
  load('more').then(l => set({ list: [...list, ...l], done: true }), () => set({ list, done: true, part: true, bad: true }));
}
export const useAll = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => state);
/** 流派对应的 Discogs 查询条件 */
export const discogsQuery = (t: number | 'all') => t === 'all' ? [''] : t === 15 ? ['style=Cantopop', 'style=Mandopop'] : t === 16 ? ['style=City+Pop', 'style=J-pop'] : ['genre=' + encodeURIComponent(NAMES[t])];
/** 封面取来了，正在看的列表重画一遍 */
export const freshen = () => set({ ...state });
/** 网上搜到的专辑，目录里已经有的换成目录里那张；那张原来没有 MusicBrainz 编号的，顺便补上封面和编号 */
export function adopt(l: Album[], list = state.list): Album[] {
  const byMb = new Map(list.flatMap(e => e.a.mb ? [[e.a.mb, e.a] as const] : [])), near = new Map<string, Entry[]>(), tight = (s: string) => fold(s).replace(/ /g, '');
  const rows = (a: Album) => { const k = `${a.artist}/${a.alias ?? ''}`; let r = near.get(k); if (!r) { const names = [a.artist, ...(a.alias ?? '').split(' / ')].map(fold).filter(Boolean); near.set(k, r = list.filter(e => !e.a.mb && names.some(n => (e.key ||= keyOf(e.a)).includes(n)))); } return r; };
  return [...new Set(l.map(a => { const same = byId.get(a.id) ?? byMb.get(a.mb ?? ''); if (same || a.source === 'discogs') return same ?? a; const t = tight(a.title), e = rows(a).find(e => tongues(e.a.title).some(x => tight(x) === t)); if (!e) return a; e.a.mb = a.mb; e.a.coverUrl = a.coverUrl; return e.a; }))];
}
/** 从分片名单里搜到的，记下来，点开时马上有名字 */
export const keep = (l: Entry[]) => { for (const e of l) { const a = byId.get(e.a.id); if (a) e.a = a; else byId.set(e.a.id, e.a); } return l; };
export const peekRow = (id: string) => byId.get(id);
/** 在按收藏人数排的目录里是第几，从 0 起；目录里没有的是 -1 */
export const rankOf = (id: string) => state.list.findIndex(e => e.a.id === id);
