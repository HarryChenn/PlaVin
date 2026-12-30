import type { Album, Pressing, Side } from './types';
import { picks } from './picks';
import { fillMusicBrainz, findMusicBrainz, loadMusicBrainz, searchMusicBrainz } from './musicbrainz';
import { CD } from '../medium';
import { cdFromDump } from '../cd/parse';
import { askedPic, discogsToken, dress, fillDiscogs, fitSides, fromDump, loadDiscogs, photosFor, picFor, picsBy, respin, searchDiscogs } from './discogs';
import { likeOthers, unsaid } from './speed';
import { loadIds } from './quick';
import { adopt, type Entry, fold, loadAll, peekRow, state } from './all';
import { deepAlbum, deepRow } from './deep';
import { albumFromApple, artistCovers, limited, storesOf } from './apple';
import { artOf, keepArt } from './arts';
import { blank, splitSides } from './guess';
import { fillOld, oldRecords } from './old';
import { readShelf } from './shelf';
import { tongues } from './words';
import { aloof } from '../pics';

export type Source = Album['source'];
/** Discogs 的接口都要登录。填了 token 就用它（版本和胶色最全），没填就用不用登录的 MusicBrainz。 */
const key = (src: Source, id: string) => `${src}/${id}/${src === 'discogs' && discogsToken.get() ? 't' : ''}`;
const cache = new Map<string, Album>();
/** 到数据库里搜目录以外的唱片，每找到一批交给 put 一次；put 返回 false 就停 */
export async function searchOnline(q: string, put: (l: Album[]) => boolean, known: Entry[] = []): Promise<void> {
  // 黑胶在自己的名单里已经全了：对不上的单曲就是没出过黑胶的，不列
  const whole = known.length > 0, adopted = (l: Album[]) => adopt(l, [...state.list, ...known]).filter(a => !(whole && a.source === 'musicbrainz' && a.kind === 's'));
  if (discogsToken.get()) return void await searchDiscogs(q, l => put(adopted(l))); let fill: ((l: Album[]) => void) | undefined, asked = false, last: Album[] = [];
  await searchMusicBrainz(q, (l, who, names) => { last = adopted(l); fill?.(last); if (who && !asked) { asked = true; const home = /^[A-W][A-Z]$/.test(who.country ?? '') ? who.country!.toLowerCase() : 'us'; void artistCovers(who.name, names ?? [], [...new Set([home, 'us'])]).then(f => { fill = f; f(last); put([...last]); }, () => {}); } return put(last); }, whole);
}
/** 同一个人的几种拼法：Tats、Tatsu、Tatsuro Yamashita。姓一样，名字一个是另一个的开头 */
export const kin = (x: string, y: string) => { const [a, b] = [fold(x).split(' '), fold(y).split(' ')], [s, l] = a[0].length < b[0].length ? [a[0], b[0]] : [b[0], a[0]]; return a.length === 2 && b.length === 2 && a[1] === b[1] && s.length > 2 && s !== l && l.startsWith(s); };
/** 问到过封面的艺人 */
const met = new Map<string, { who: string; names: string[]; stores: string[] }>();
/** 能不能按艺人的名字去找封面：合辑、精选、老唱片不行 */
const byName = (a: Album) => a.source !== 'picks' && a.source !== 'archive' && !/^(various|群星)/i.test(a.artist);
/** 排在前面还没有备用封面的，按艺人归到一起去 Apple 问，一次搜索最多问三位；补上了返回 true */
export async function spareCovers(l: Album[]): Promise<boolean> {
  let got = false; for (const a of l) if (!a.spareUrl) { a.spareUrl = artOf('s' + a.id); got ||= !!a.spareUrl; }
  const by = new Map<string, Album[]>(); for (const a of l) if (!a.spareUrl && byName(a)) { const k = tongues(a.artist)[0].split(/ \+ | feat(?:\.|uring)? | & |, /i)[0]; by.set(k, [...by.get(k) ?? [], a]); }
  const top = [...by].sort((x, y) => y[1].length - x[1].length).slice(0, 3);
  const lack = (as: Album[]) => as.some(a => !a.spareUrl), jobs = new Map<string, Promise<void>>();
  const one = async (who: string, as: Album[]) => {
    // 换一种拼法已经问过、正在问的，先用那边的答案，还缺的再按这个名字问
    const long = top.map(x => x[0]).filter(x => x.length > who.length && kin(x, who)).sort((x, y) => y.length - x.length)[0]; if (long) await job(long)?.catch(() => {});
    for (const m of met.values()) if (kin(m.who, who) && lack(as)) for (const full of [false, true]) (await artistCovers(m.who, m.names, m.stores, full))(as);
    // 刚被说问得太勤，就别接着再问一遍，等下一轮
    const t = performance.now(), names = [who, ...tongues(as[0].artist)].map(fold).filter(Boolean), stores = storesOf(as); for (const full of [false, true]) if (lack(as) && limited < t) (await artistCovers(who, names, stores, full))(as); if (limited < t) met.set(fold(who), { who, names, stores }); for (const a of as) if (a.spareUrl) { got = true; keepArt('s' + a.id, a.spareUrl); }
  }, job = (who: string): Promise<void> | undefined => { const as = by.get(who); let p = jobs.get(who); if (!p && as) jobs.set(who, p = one(who, as)); return p; };
  await Promise.all(top.map(([who]) => job(who)));
  return got;
}
/** 列表里看得见、又没有封面的，排着队慢慢问：Apple 一分钟只让问二十来次，还要给试听留着。返回的函数用来退出排队 */
/** 同一张专辑可能有几处在等：头像、格子、搜索框 */
const queue = new Map<Album, Set<() => void>>(), tell = (a: Album) => { const l = queue.get(a); queue.delete(a); l?.forEach(f => f()); }, mild = new WeakSet<Album>(), /** 已经按艺人问过的 */ swept = new Set<string>(), nameOf = (a: Album) => /^(various|群星)/i.test(a.artist) ? '' : tongues(a.artist)[0].split(/, | \/ /)[0]; let asking = false, /** Discogs 连不上、不认 token，到这个时候之前都不问它 */ shut = 0;
/** 连着 Discogs、手上只有封面库那张（常常没有，或者很慢）的，先去问 Discogs */
export const wants = (a: Album) => !!discogsToken.get() && a.source === 'discogs' && !askedPic(a.id) && (!a.coverUrl || a.coverUrl.startsWith('https://coverartarchive.org/')) && performance.now() > shut;
/** 几处都问过、确实没有封面的。没在这里面，就是还在找 */
const without = new WeakSet<Album>(), /** 什么时候排进来的 */ since = new WeakMap<Album, number>(); export const sought = (a: Album) => without.has(a) || !wants(a) && !byName(a);
/** done：找到了叫一声，问完了确实没有也叫一声。light：只问 Discogs，它没有就算了，先用手上那张 */
export function queueCover(a: Album, done: () => void, light = false): () => void { /* 上次问到过的，不用排队 */ if (!light && (a.spareUrl ??= artOf('s' + a.id))) { done(); return () => {}; } const l = queue.get(a) ?? new Set(); if (!light) mild.delete(a); else if (!l.size) mild.add(a); l.add(done); queue.set(a, l); since.set(a, performance.now()); void ask(); return () => { l.delete(done); if (!l.size && queue.get(a) === l) queue.delete(a); }; }
async function ask() {
  if (asking) return; asking = true;
  while (queue.size) {
    // 连着 Discogs：排着队的按艺人归到一起，一个请求取回他名下一百张的；只差一张的直接问那一张
    if (discogsToken.get() && performance.now() > shut) {
      const l = [...queue.keys()].reverse().filter(a => a.source === 'discogs' && !askedPic(a.id)); for (const a of [...queue.keys()]) if (dress(a)) tell(a);
      const a = l[0]; if (a) { const who = nameOf(a), k = fold(who), same = l.filter(x => nameOf(x) === who).length; try { if (who && same > 1 && !swept.has(k)) { swept.add(k); await picsBy(who); } else await picFor(a.id); } catch { shut = performance.now() + 30000; } continue; }
    }
    for (const a of [...queue.keys()]) if (mild.has(a)) queue.delete(a);
    if (!queue.size) break;
    // 最后滚到眼前的那一屏先问，同一屏里从头问起
    const all = [...queue.keys()], last = Math.max(...all.map(x => since.get(x)!)), a = all.find(x => since.get(x)! > last - 250)!, t = performance.now(), wait = (ms: number) => new Promise(r => setTimeout(r, ms)); await spareCovers([a]).catch(() => {});
    // 问得太勤就歇一会儿再问同一位；手上已经有答案的不用等
    if (limited > t && !a.spareUrl) { await wait(12000); continue; } if (!a.spareUrl) without.add(a); tell(a); if (limited > t) await wait(12000); else if (performance.now() - t > 30) await wait(3500);
  }
  asking = false;
}
/** 专辑页上的那一张：马上问；正好被限流，就排进队里歇一会儿再问。返回的函数用来退出 */
export function spareCover(a: Album, done: () => void): () => void {
  let on = true, leave = () => {}; const t = performance.now(); void spareCovers([a]).catch(() => false).then(ok => { if (!ok && limited <= t) without.add(a); if (!on) return; if (ok || limited <= t) done(); else leave = queueCover(a, done); }); return () => { on = false; leave(); };
}
/** 版本还没读到时，先拿手上有的名字、封面和收藏过的那一版显示 */
export function peekAlbum(src: Source, id: string, pid?: string): Album | undefined {
  const c = cache.get(key(src, id)); if (c) return c; const s = [...readShelf('saved'), ...readShelf('recent')].find(x => x.src === src && x.id === id && (!pid || x.pid === pid));
  return (src === 'discogs' ? peekRow(id) : undefined) ?? (s && { id, source: src, title: s.title, artist: s.artist, year: '', genre: '', coverUrl: s.coverUrl, palette: s.palette, plain: s.plain, pressings: [s.pressing] });
}
/** 目录里的名字和编号；不在目录里的去分片名单里找。是没取到、不是没有的，把错误交出去 */
const rowOf = async (id: string) => { const near = peekRow(id); if (near) return near; let bad: unknown; const r = await deepRow(id).catch(e => { bad = e; }); if (r) return r; await loadAll(); const row = peekRow(id); if (!row && bad) throw bad; return row; };
/** 有一家数据库没问到的：先用着，专辑页下次打开时（fresh）再问 */
const partial = new Set<string>();
/** 从目录里点开的唱片，没有 token 时返回的是 MusicBrainz 上的同一张（source 和 id 跟着变） */
export async function getAlbum(src: Source, id: string, fresh = false): Promise<Album> {
  if (src === 'archive') { const a = (await oldRecords()).find(x => x.id === id); if (!a) throw new Error('没有这张专辑'); cache.set(key(src, id), a); return a; }
  if (src !== 'discogs' && src !== 'musicbrainz') { const a = (await picks()).find(x => x.id === id); if (!a) throw new Error('没有这张专辑'); return a; }
  const k = key(src, id), c = cache.get(k); if (c && !(fresh && partial.has(k))) return c; let a: Album; partial.delete(k); /* 直接打开链接的，封面编号还没取 */ const ids = src === 'discogs' ? Promise.race([loadIds(), new Promise(ok => setTimeout(ok, 1200))]) : undefined;
  if (src === 'musicbrainz') a = await loadMusicBrainz(id);
  else { const pick = (await picks()).find(x => x.id === id), row = await rowOf(id).catch(e => { if (!pick && !discogsToken.get()) throw e; }) ?? pick, /* CD 的版本、曲目自己的资料里都全，连着 Discogs 时只向它要照片；资料里没有的（最近才登记的）才整张问它 */ mine = CD && row ? await fromList(row).catch(() => undefined) : undefined; if (mine) a = mine; else if (discogsToken.get()) a = { ...await loadDiscogs(id), mb: row?.mb, /* 唱机的 3D 里用不了 Discogs 的图取色，留一张别处的 */ spareUrl: [row?.coverUrl, row?.spareUrl].find(u => u && !aloof(u)) }; else {
    if (!row) throw new Error('要 token'); let lost = false, x = await fromList(row).catch(() => { lost = true; return undefined; });
    if (!x) { const m = await fromMusicBrainz(row).catch(() => null), p = m ? undefined : await albumFromApple(row).catch(() => null); x = m ?? p ?? undefined; lost ||= m === null || p === null; }
    a = x ?? { ...row, guess: lost ? 'missed' : 'none', pressings: [blank(row)] }; if (lost) partial.add(k);
  } }
  await ids; cache.set(k, a); return a;
}
/** 先选哪一版：资料里标明的原版排在头一行，不选年份登记早了一年的外国版。原版登记的是印错的、试压的、宣传用的、非官方的，换成一张普通的 */
export function leadRow(rows: string[][]): { star: string } | undefined {
  const [m] = rows, odd = (v: string[]) => /\b(?:Misprint|Mispress)\b/.test(v[5]) ? 1 : /\b(?:Unofficial|Test Pressing|White Label|Promo|Transcription)\b/.test(v[5]) ? 2 : 0, o = odd(m), far = (v: string[]) => Math.abs((+v[1].slice(0, 4) || 9999) - (+m[1].slice(0, 4) || 0)), discs = (v: string[]) => v[5].split(';').reduce((n, x) => n + (parseInt(x.replace('!', '')) || 1), 0);
  // 印错的也是当年的真唱片，只换成同一国、同一年的
  if (o) { const l = rows.filter(v => v[1] && !odd(v) && (o === 2 || far(v) === 0 && v[2] === m[2])), miss = (v: string[]) => Math.min(far(v), 60) + (v[2] === m[2] ? 0 : 1.5) + (discs(v) === discs(m) ? 0 : 1) + (v[3] === m[3] ? 0 : 0.5); if (l.length) return { star: l.reduce((a, b) => miss(b) < miss(a) ? b : a)[0] }; }
  return m[1] ? { star: m[0] } : undefined;
}
/** Discogs 整份数据里的版本和曲目，不用登录 */
async function fromList(row: Album): Promise<Album | undefined> { const d = await deepAlbum(row.id); if (d?.rows.length) return { ...row, ...(!row.star && leadRow(d.rows) || {}), pressings: alike(d.rows.map(v => { const p = (CD ? cdFromDump : fromDump)(v, d.lists[+v[6]]); for (const s of p.sides) for (const t of s.tracks) if (t.by === row.artist) delete t.by; return p; })) }; }
/** 没写转速的，同一张专辑别的版本写了就照它们的 */
const alike = (l: Pressing[]) => CD ? l : l.map(p => { const r = unsaid(p) && likeOthers(p, l); return r && r !== p.rpm ? respin(p, r) : p; });
const discsOf = (p: Pressing) => Number(/^(\d+) ?×/.exec(p.notes ?? '')?.[1] ?? 1), code = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const lent = new Map<string, Promise<Album | undefined>>();
/** 同一张专辑只问一次；没问到（网络不通、对方忙）的给 null，下次再问 */
const lend = (k: string, f: () => Promise<Album | undefined>): Promise<Album | undefined | null> => { let l = lent.get(k); if (!l) { lent.set(k, l = f()); l.catch(() => lent.delete(k)); } return l.catch(() => null); };
/** 这一版没登记曲目：借同一张专辑在 MusicBrainz 上最接近的那一版，再不行用 Apple 的，都没有就每面一整段 */
async function borrow(a: Album, p: Pressing): Promise<Pressing> {
  const discs = discsOf(p), done = (sides: Side[], borrowed: Pressing['borrowed']): Pressing => ({ ...p, borrowed, sides: CD ? (sides.length === discs * 2 ? sides : splitSides(sides.flatMap(s => s.tracks), discs)) : fitSides(sides.length === discs * 2 ? sides : splitSides(sides.flatMap(s => s.tracks), discs), p) });
  const near = (x: Pressing) => (code(x.catno) && code(x.catno) === code(p.catno) ? 8 : 0) + (discsOf(x) === discs ? 4 : 0) + (x.size === p.size ? 4 : 0) + (x.year === p.year ? 2 : 0) + (x.country && x.country === p.country ? 1 : 0);
  const fromMb = async () => { const mb = await lend(`m${a.id}`, () => fromMusicBrainz(a)); if (!mb) return mb; const best = [...mb.pressings].sort((x, y) => near(y) - near(x))[0], f = await getPressing(mb, best.id).catch(() => null); return f && (f.sides.some(s => s.tracks.length) ? done(f.sides, 'MusicBrainz') : undefined); };
  const fromApple = async () => { const ap = await lend(`a${a.id}`, () => albumFromApple(a, p)); if (ap) a.apple ??= ap.apple; return ap && done(ap.pressings[0].sides, 'Apple Music'); };
  // MusicBrainz 五秒还没回话，就同时去问 Apple，谁先有就用谁的
  const wait = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<null>(ok => setTimeout(() => ok(null), ms))]), one = wait(fromMb(), 20000), soon = await Promise.race([one, new Promise<'慢'>(ok => setTimeout(() => ok('慢'), 5000))]); if (soon && soon !== '慢') return soon;
  const two = fromApple(), got = await Promise.any([one, two].map(x => x.then(p => p ?? Promise.reject(new Error('没有'))))).catch(() => undefined); if (got) return got;
  return done(blank({ ...a, kind: p.size === 7 ? 's' : a.kind }, discs).sides, (await one) === null || (await two) === null ? 'missed' : 'none');
}
async function fromMusicBrainz(row: Album): Promise<Album | undefined> {
  const mb = row.mb ?? await findMusicBrainz(row); if (!mb) return; const a = await loadMusicBrainz(mb); if (!a.pressings.length) return;
  const x = { ...a, year: a.year || row.year, genre: row.genre }; cache.set(key('musicbrainz', a.id), x); return x;
}
/** 连着 Discogs 的 CD：版本和曲目手上都有，只差这一版的照片和条码 */
export const lacksPhotos = (a: Album, p: Pressing) => CD && a.source === 'discogs' && !!p.sides.length && !p.shots && !!discogsToken.get();
/** 照片来得慢就先不等，晚到的留给下一次打开；没取到的照样能看能放 */
async function withPhotos(a: Album, p: Pressing, wait: number): Promise<Pressing> {
  const got = photosFor(p).then(x => { const f = { ...p, ...x }, i = a.pressings.findIndex(y => y.id === p.id); if (i >= 0) a.pressings[i] = f; return f; }, () => p); return Promise.race([got, new Promise<Pressing>(ok => setTimeout(() => ok(p), wait))]);
}
export async function getPressing(a: Album, id: string, wait = 15000): Promise<Pressing> {
  const p = a.pressings.find(x => x.id === id); if (!p) throw new Error('没有这个版本'); if (p.sides.length) return lacksPhotos(a, p) ? withPhotos(a, p, wait) : p;
  const f = await (a.source === 'archive' ? fillOld(a, p) : a.source === 'musicbrainz' ? fillMusicBrainz(p) : discogsToken.get() ? fillDiscogs(p) : borrow(a, p)), i = a.pressings.findIndex(x => x.id === id); /* 那边登记了这张 CD，却没写曲目：整张当一首 */ if (CD && !f.sides.some(s => s.tracks.length)) f.sides = blank(a, Math.max(1, f.sides.length / 2)).sides; if (f.borrowed !== 'missed') a.pressings[i] = f; return f;
}
export const byYear = (l: Pressing[]) => [...l].sort((x, y) => (x.year || '9999').localeCompare(y.year || '9999'));
/** 没挑版本时用哪一版：精选指定的，或最早的 */
export const leadOf = (a: Album) => a.pressings.find(p => p.id === a.star) ?? byYear(a.pressings)[0];
/** 精选连厂牌、编号、胶色一起搜 */
const picked = new WeakMap<Album, { n: number; s: string }>();
/** 字母的要从词头对起：low 不是 Yellow */
export const matchPick = (a: Album, q: string) => { const k = fold(q); let x = picked.get(a); if (x?.n !== a.pressings.length) picked.set(a, x = { n: a.pressings.length, s: ` ${fold([a.title, a.artist, a.alias, a.genre, a.year, ...a.pressings.flatMap(p => [p.label, p.catno, p.look.text])].join(' '))}` }); return !!k && x!.s.includes(/^[\x00-\u024f]/.test(k) ? ` ${k}` : k); };
