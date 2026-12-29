import type { Want } from './bring';
import { facesOf } from './faces';
import { centreOf } from './hole';
import { discsIn } from './edition';
import { guessSpeed, unsaid } from './speed';
import type { Album, DiscSize, Plate, Pressing, Rpm, Side } from './types';
import { obiIn, paced, picturedIn, type Remarks, remarksOf, sentences, turned } from './remarks';
import { getJson } from './musicbrainz';
import { fold, genreName } from './all';
import { splitSides } from './guess';
import { CD } from '../medium';
import { cdPressing, cdRows, isCd } from '../cd/live';
import { inchOf, share } from '../audio/groove';
import { holoNotes, parseHolo, parseShape } from './shape';
import { parseCrawl, parseInch, parseMixed, parsePackaging, parseRpm, parseSpin, parseSize, parseVinylLook, parseWeight } from './parseVinyl';

const API = 'https://api.discogs.com', KEY = 'discogs-token', KIND = CD ? 'CD' : 'Vinyl';
export const discogsToken = { get: () => localStorage.getItem(KEY) ?? '', set: (t: string) => t ? localStorage.setItem(KEY, t.trim()) : localStorage.removeItem(KEY) };
const get = <T,>(path: string) => getJson<T>(API + path, { headers: { Authorization: `Discogs token=${discogsToken.get()}` } });

/** 没有图的给的是一张空白 */
const picOf = (u?: string) => !u || /spacer\.gif/.test(u) ? undefined : u;
/** 连着 Discogs 时，搜索、榜单、艺人名单里带回来的封面都记在这里：专辑号 → 地址，空的是它也没有。列表、专辑页、唱机共用 */
const pics = new Map<string, string>(); const keepPic = (id: string, u?: string) => { const v = picOf(u); if (v || !pics.has(id)) pics.set(id, v ?? ''); return v; };
/** 问过了没有 */
export const askedPic = (id: string) => pics.has(id);
/** 手上有 Discogs 的封面就用上：排在 Apple 的后面、封面库的前面（那边常常很慢）。用上了返回 true */
export function dress(a: Album): boolean { const u = a.source === 'discogs' ? pics.get(a.id) : ''; if (!u) return false; if (a.coverUrl === u || a.spareUrl === u) return true; if (!a.coverUrl || a.coverUrl.startsWith('https://coverartarchive.org/')) { a.spareUrl = a.coverUrl ?? a.spareUrl; a.coverUrl = u; } else a.spareUrl = u; return true; }
/** 这位艺人名下一百张的封面；只差一张的，直接问那一张 */
export const picsBy = async (who: string, page = 1) => { const r = await get<{ results: Hit[]; pagination?: { pages: number } }>(`/database/search?type=master&format=${KIND}&artist=${encodeURIComponent(who)}&per_page=100&page=${page}`); for (const h of r.results) keepPic(String(h.id), h.cover_image); return r.pagination?.pages ?? 1; };
/** 歌手的照片，名字要整个对上；没连着、没有照片的就没有 */
const faces = new Map<string, Promise<string | undefined>>(), same = (s: string) => s.replace(/ \(\d+\)$/, '').normalize('NFKC').toLowerCase().replace(/^the /, '').replace(/[^\p{L}\p{N}]/gu, '');
export function faceOf(who: string): Promise<string | undefined> {
  if (!discogsToken.get()) return Promise.resolve(undefined); let p = faces.get(who); if (p) return p; const l = who.split(/\s+=\s+/), names = new Set(l.map(same));
  faces.set(who, p = get<{ results: Hit[] }>(`/database/search?type=artist&q=${encodeURIComponent(l[l.length - 1])}&per_page=10`).then(r => picOf(r.results.find(h => names.has(same(h.title)) && picOf(h.cover_image))?.cover_image), () => { faces.delete(who); return undefined; })); return p;
}
export const picFor = async (id: string) => { try { const r = await get<{ images?: { uri: string }[] }>(id[0] === 'r' ? `/releases/${id.slice(1)}` : `/masters/${id}`); keepPic(id, r.images?.[0]?.uri); } catch (e) { if (e instanceof Error && e.message === 'HTTP 404') pics.set(id, ''); else throw e; } };
interface Hit { id: number; master_id?: number; title: string; year?: string; genre?: string[]; cover_image?: string }
interface Found { id: number; master_id: number; year?: string; country?: string; label?: string[]; catno?: string; formats?: Fmt[] }
interface Fmt { name: string; qty: string; text?: string; descriptions?: string[] }
interface Entry { position: string; type_: string; title: string; duration: string; sub_tracks?: Entry[]; artists?: { name: string; anv?: string; join?: string }[] }
interface Release { formats?: Fmt[]; tracklist: Entry[]; images?: { uri: string; uri150?: string; width: number; height: number }[]; title?: string; identifiers?: { type: string; value: string }[]; notes?: string }

/** 按黑胶发行来搜，再归到专辑：先出 CD、后来才有黑胶的，按专辑搜会漏。没有归到专辑的单独发行，编号写成 r 加发行号 */
export async function searchDiscogs(q: string, put: (l: Album[]) => boolean = () => true): Promise<Album[]> {
  const out = new Map<string, Album>(), w = fold(q).split(' '), named = (a: Album) => { const k = fold(`${a.artist} ${a.title}`); return w.every(x => k.includes(x)); }, all = () => { const l = [...out.values()]; return [...l.filter(named), ...l.filter(a => !named(a))]; };
  const add = (h: Hit, master: boolean) => { const id = master ? String(h.id) : h.master_id ? String(h.master_id) : `r${h.id}`, i = h.title.indexOf(' - '), old = out.get(id), pic = keepPic(id, h.cover_image); if (old) { if (master) old.year = h.year ?? ''; old.coverUrl ??= pic; return; } out.set(id, { id, source: 'discogs', artist: h.title.slice(0, i).split(', ').map(x => bareName(x.replace(/\*$/, ''))).join(', '), title: h.title.slice(i + 3), year: master || id[0] === 'r' ? h.year ?? '' : '', genre: genreName(h.genre?.[0]), coverUrl: pic, link: `https://www.discogs.com/${id[0] === 'r' ? `release/${h.id}` : `master/${id}`}`, pressings: [] }); };
  const ask = (type: string, n: number) => get<{ results: Hit[] }>(`/database/search?q=${encodeURIComponent(q)}&type=${type}&format=${KIND}&per_page=${n}`).then(r => r.results);
  for (const h of await ask('release', 100)) add(h, false); if (!put(all())) return all(); for (const h of await ask('master', 50)) add(h, true); put(all()); return all();
}
/** 是不是这一边要的：黑胶那边只要黑胶，CD 那边只要 CD */
const isOurs = (l?: Fmt[]) => CD ? isCd(l) : !l?.length || l.some(f => /vinyl|shellac|flexi|lathe|acetate/i.test(f.name));
interface Mine { id: number; date_added?: string; basic_information: { master_id?: number; title: string; cover_image?: string; artists?: { name: string }[]; labels?: { catno?: string }[]; formats?: Fmt[] } }
/** 连着的账号里的收藏，新收的在前；other 是 CD、磁带这些 */
export async function owned(): Promise<{ list: Want[]; other: number }> {
  const { username } = await get<{ username: string }>('/oauth/identity'), seen = new Set<number>(), list: Want[] = []; let other = 0;
  for (let page = 1, pages = 1; page <= pages; page++) {
    const r = await get<{ pagination: { pages: number }; releases: Mine[] }>(`/users/${encodeURIComponent(username)}/collection/folders/0/releases?sort=added&sort_order=desc&per_page=100&page=${page}`); pages = r.pagination.pages;
    for (const { id, date_added, basic_information: b } of r.releases) { if (seen.has(id)) continue; seen.add(id); if (!isOurs(b.formats)) { other++; continue; } list.push({ id: String(id), album: b.master_id ? String(b.master_id) : undefined, no: b.labels?.[0]?.catno, artist: b.artists?.map(x => x.name).join(', ') ?? '', title: b.title, pic: picOf(b.cover_image), at: Date.parse(date_added ?? '') || undefined }); }
  }
  return { list, other };
}
/** 印着这个条码的版本：专辑号和发行号 */
export const listBarcode = (code: string) => get<{ results: Hit[] }>(`/database/search?barcode=${code}&type=release&format=${KIND}&per_page=20`).then(r => r.results.map(h => ({ album: h.master_id ? String(h.master_id) : `r${h.id}`, id: String(h.id) })));
/** 按目录同样的条件翻 Discogs 的榜，一次记下一百张的封面 */
export const listCovers = (q: string, page: number) => get<{ results: Hit[] }>(`/database/search?type=master&format=${KIND}&sort=have&sort_order=desc&per_page=100&page=${page}&${q}`).then(r => { for (const h of r.results) keepPic(String(h.id), h.cover_image); });
/** 搜索结果或名单里的一条发行 → 版本 */
const toPressing = (b: Base, formats: Fmt[]): Pressing => { if (CD) return cdPressing({ ...b, label: bareName(b.label) }, formats); const { full, text, qty, discs, plates, parts } = readFormats(formats), p = fromFormat({ ...b, label: bareName(b.label) }, full, text, discs, plates); return { ...crate(p, qty, parts), notes: withQty(qty, p.notes) }; };
/** 四张起、没写包装的，多半是盒装（写了的里头，盒装是折门封套的三倍多）；分几份登记、其中有折门封套的，是盒子里装着几个封套 */
const crate = (p: Pressing, qty: number, parts: number): Pressing => qty > 3 && (p.packaging === 'single' || p.packaging === 'gatefold' && parts > 1) ? { ...p, packaging: 'box', assumed: [...p.assumed ?? [], '包装'] } : p;
/** 名单里的格式写法：每种介质“张数|说明|类型,类型”，用 ; 隔开，虫胶唱片前面加 ! */
export const fromRow = ([id, year, country, label, catno, f = '']: string[]): Pressing => toPressing({ id, year, country, label, catno }, f.split(';').map(x => { const [qty, text, d = ''] = x.split('|'); return { name: qty[0] === '!' ? 'Shellac' : 'Vinyl', qty: qty.replace('!', ''), text, descriptions: d.split(',').filter(Boolean) }; }));
/** 用搜索接口列版本：它带胶色说明，版本列表接口不带 */
type Whole = Release & { id: number; master_id?: number; title: string; year?: number; country?: string; artists: { name: string; anv?: string }[]; genres?: string[]; labels?: { name: string; catno: string }[] };
const single = (id: string, r: Whole): Album => { const l = r.labels?.[0], year = String(r.year || ''); return { id: 'r' + id, source: 'discogs', title: r.title, artist: r.artists.map(a => a.anv || bareName(a.name)).join(', '), year, genre: genreName(r.genres?.[0]), coverUrl: r.images?.[0]?.uri, link: `https://www.discogs.com/release/${id}`, pressings: [detail({ id, year, country: r.country ?? '', label: bareName(l?.name ?? ''), catno: l?.catno ?? '' }, r)] }; };
/** 连着 Discogs 时，整份数据里没有的（最近才登记的）去问它。不是黑胶的、已经删掉的返回空 */
export async function askLink(id: string, master = false): Promise<{ a: Album; p: Pressing } | undefined> {
  try {
    if (master) { const a = await loadDiscogs(id), p = a.pressings[0]; return p && { a, p }; }
    const r = await get<Whole>(`/releases/${id}`), a = single(id, r); return isOurs(r.formats) ? { a: r.master_id ? { ...a, id: String(r.master_id) } : a, p: a.pressings[0] } : undefined;
  } catch (e) { if (e instanceof Error && e.message === 'HTTP 404') return; throw e; }
}
export async function loadDiscogs(id: string): Promise<Album> {
  if (id[0] === 'r') return single(id.slice(1), await get<Whole>(`/releases/${id.slice(1)}`));
  const m = await get<{ title: string; year: number; artists: { name: string; anv?: string }[]; genres?: string[]; images?: { uri: string }[] }>(`/masters/${id}`), vs: Found[] = [];
  for (let page = 1; page <= 5; page++) { const r = await get<{ results: Found[]; pagination: { pages: number } }>(`/database/search?master_id=${id}&type=release&format=${KIND}&per_page=100&page=${page}`); vs.push(...r.results.filter(v => String(v.master_id) === id)); if (page >= r.pagination.pages) break; }
  keepPic(id, m.images?.[0]?.uri); return { id, source: 'discogs', title: m.title, artist: m.artists.map(a => a.anv || bareName(a.name)).join(', '), year: String(m.year || ''), genre: genreName(m.genres?.[0]), coverUrl: m.images?.[0]?.uri, link: `https://www.discogs.com/master/${id}`, pressings: vs.map(v => toPressing({ id: String(v.id), year: /^[12]\d{3}/.exec(v.year ?? '')?.[0] ?? '', country: v.country ?? '', label: v.label?.[0] ?? '', catno: v.catno ?? '' }, v.formats ?? [])) };
}
const bareName = (s: string) => s.replace(/ \(\d+\)$/, '');
export const withQty = (q: number, s?: string) => [q > 1 ? `${q} ×` : '', s].filter(Boolean).join(' ');
const hued = (x: string) => /\bblack\b/i.test(x) || parseVinylLook(x).style !== 'black';
/** 双碟写“Red & Blue”，是一张红一张蓝：单色的说明正好和张数一样多，就一张分一种 */
function perDisc(t: string, n: number): string[] {
  // “Disc 1 White, Disc 2 Black”
  const by = n > 1 && n < 9 ? t.split(/[\s,;/&+]*\b(?:discs?|disks?|lps?|records?|vinyl)\s*#?([1-8])\b\s*[:=–-]?\s*/i) : []; if (by.length === n * 2 + 1 && !by[0].trim() && by.every((x, i) => i % 2 ? +x === (i + 1) / 2 : !i || hued(x))) return by.filter((_, i) => i && i % 2 === 0);
  const l = n > 1 && n < 9 ? colorWords(t).split(/\s*(?:,|;|&|\+|\band\b)\s*/i).filter(Boolean) : []; return l.length === n && !/\/|[ab][ -]side/i.test(t) && l.every(x => ['solid', 'translucent', 'clear'].includes(parseVinylLook(x).style) || /^black$/i.test(x)) ? l : Array<string>(n).fill(t);
}
type Cut = Pick<Plate, 'size' | 'rpm' | 'inch' | 'shape' | 'mixed'>;
/** 第 i 张碟：大小转速不一样的套装，每张是自己的 */
export const discOf = (p: Pressing, i: number): Pressing => { const d = p.plates?.[i]; return d ? { ...p, inch: undefined, largeHole: undefined, mixed: undefined, ...d } : p; };
/** 一个版本的格式：全部文字、专写胶色工艺的那段、张数；几张碟大小转速不同时，各张的 */
export function readFormats(all: Fmt[]) { const fs = all.filter(x => /vinyl|shellac/i.test(x.name)), text = [...new Set(fs.map(x => x.text?.trim()).filter(Boolean))].join(', '); // 画胶写在类型里，不在说明里；一套里只有几张是画胶时，分到每张碟上
  const pic = (x: Fmt) => !!x.descriptions?.includes('Picture Disc'), some = fs.some(pic) && !fs.every(pic), discs = fs.flatMap(x => perDisc(!some ? x.text?.trim() ?? '' : pic(x) ? 'Picture Disc' : x.text?.trim() || 'Black', Number(x.qty) || 1)); const old = fs.some(x => x.name === 'Shellac'), odd = !fs.every(x => x.descriptions?.includes('Shape')), plates = fs.flatMap(x => { const d = (x.descriptions ?? []).join(', '), size = parseSize(d), cut = odd && x.descriptions?.includes('Shape') ? parseShape(`${x.text ?? ''}, Shape`) : undefined; return Array<Cut>(Math.min(60, Number(x.qty) || 1)).fill({ size, rpm: old ? 78 : parseRpm(d, size), inch: parseInch(d), mixed: old ? undefined : parseMixed(d), ...(cut && cut !== 'unknown' ? { shape: cut } : {}) }); });
  return { text, discs: new Set(discs).size > 1 ? discs : undefined, plates: new Set(plates.map(x => `${x.inch ?? x.size}/${x.mixed ? 'mixed' : x.rpm}/${x.shape ?? ''}`)).size > 1 ? plates : undefined, full: [...new Set([text, ...fs.flatMap(x => x.descriptions ?? []).map((d, _, l) => { const n = l.filter(e => e === 'Shape').length; return d === 'Shape' && n < fs.length ? `Shape (${n} of ${fs.length})` : d; }), ...all.filter(x => /^(Shellac|Box Set)$/.test(x.name)).map(x => x.name)].filter(Boolean))].join(', '), qty: fs.reduce((n, x) => n + (Number(x.qty) || 1), 0), parts: fs.length }; }
type Base = Pick<Pressing, 'id' | 'title' | 'year' | 'country' | 'label' | 'catno'>;
/** f 是完整格式文字；detail 是版本详情里专写胶色和工艺的那一段；discs 是每张碟各自的说明 */
export function fromFormat(b: Base, f: string, detail?: string, discs?: string[], cuts?: Cut[]): Pressing {
  const obi = obiIn(f, b.year);
  const big = cuts?.reduce((m, x) => inchOf(x) > inchOf(m) ? x : m), size = big?.size ?? parseSize(f), inch = big ? big.inch : parseInch(f), w = parseWeight(f), old = /shellac/i.test(f), shape = parseShape(f), holo = parseHolo(f), pic = /\bpicture disc\b/i.test(f), said = colorWords(detail ?? f), words = pic && !/pic/i.test(said) ? [said, 'Picture Disc'].filter(Boolean).join(', ') : said, look = parseVinylLook(words), spin = old ? parseSpin(f) : parseCrawl(f), mixed = old ? undefined : big ? big.mixed : parseMixed(f), rpm = old && (spin || /\b78\b/.test(f) || !/\b(33|45)\b[^,]*RPM/i.test(f)) ? 78 : big?.rpm ?? parseRpm(f, size), told = discs?.map(colorWords), /* 分开登记、只有这一张没写颜色的，是黑胶 */ each = told?.some(Boolean) ? told.map(x => x || 'Black') : told, looks = each && new Set(each).size > 1 && each.every(Boolean) ? each.map(parseVinylLook) : undefined;
  const heft = (z: number, i?: string) => w ?? (i && parseFloat(i) < 10 ? Math.round((old ? 90 : 40) * (parseFloat(i) / 7) ** 2) : old ? 200 : z === 7 ? 40 : 140), wide = (size: DiscSize, rpm: Rpm, inch?: string) => centreOf({ ...b, size, rpm, inch, notes: f }) === 'wide';
  return { ...b, ...(/^not on label\b/i.test(b.label) ? { label: '', indie: /self[- ]?released/i.test(b.label) ? 'self' as const : 'none' as const } : {}), size, rpm, ...(mixed ? { mixed } : {}), ...(spin ? { spin } : {}), weight: heft(size, inch), ...(cuts ? { plates: cuts.map(x => ({ size: x.size, rpm: x.rpm, ...(x.mixed ? { mixed: x.mixed } : {}), weight: x.size === 7 && !x.inch && !old ? 40 : heft(x.size, x.inch), ...(x.inch ? { inch: x.inch } : {}), ...(x.shape ? { shape: x.shape } : {}), ...(wide(x.size, x.rpm, x.inch) && !x.shape ? { largeHole: true } : {}) })) } : {}), look: looks ? { ...looks[0], text: look.text } : words ? look : { ...look, text: old ? 'Shellac' : 'Black' }, ...(looks ? { looks } : {}), packaging: old ? 'paper' : parsePackaging(f), inner: old ? 'kraft' : 'white', ...(wide(size, rpm, inch) && !shape ? { largeHole: true } : {}), inch, ...(shape && shape !== 'unknown' ? { shape } : {}), holo, ...(obi === undefined ? {} : { obi }), notes: f, sides: [], assumed: [shape === 'unknown' ? '外形' : '', old || words ? !looks && look.loose || '' : '胶色', w || old || size === 7 ? '' : '克重'].filter(Boolean) };
}
/** 从格式文字里留下真正说胶色和工艺的几段 */
const colorWords = (t: string) => t.split(',').map(x => x.replace(PRINTED, '').trim()).map(x => NOT_DISC.test(x) && DISC.test(x) ? discOnly(x) : x).filter(x => x && !NOT_COLOR.test(x) && !NOT_DISC.test(x) && !NOT_DISC_EITHER.test(x) && (/black|\b(noire?|schwarz\w*|negro|nero|blk)\b/i.test(x) || parseVinylLook(x).style !== 'black')).join(', ');
/** 说的确实是唱片：“Red Vinyl / Yellow Cover” 里还夹着封套的，只把封套那几个字去掉 */
const DISC = /\b(vinyls?|marbled?|\w*splatter(ed)?|swirl|smoke|translucent|transparent)\b/i;
/** 印在唱片上的那层墨：“Orange w/ Black Ink”，胶还是橙的 */
const PRINTED = /\s*(?:\bw\/|\/w\b|\bwith\b)\s*(?:[\w-]+\s){0,3}(?:ink|silk[ -]?screen\w*|screen[ -]?print\w*)\b.*$/i;
const discOnly = (x: string) => { const y = x.replace(/[[(]([^\])]*)[\])]/g, (m, k: string) => DISC.test(k) ? ` ${k} ` : NOT_DISC.test(k) ? ' ' : m).replace(/\b(?:(?:numbered|japanese|mini map) )*obi(?: strip)?\b/gi, ' ').replace(/(?:\b[\w-]+ )?\b(?:labels?|\w*sleeves?|\w*covers?(?: \d+)?|jackets?|borders?|artwork|inserts?|posters?|booklets?|slipcase)\b/gi, ' ').replace(/^[\s/&+•|-]+|(?:[\s/&+•|-]|\b(?:w|with|in|on|and))+$/gi, '').replace(/ +/g, ' ').trim(); return DISC.test(y) && !NOT_DISC.test(y) && !/\b(screen|painted|ink)\b/i.test(y) ? y : x; };
const NOT_COLOR = /^(?!\d+ ?x.*\b(?:vinyls?|marbled?|splatter|swirl)\b)(LP|EP|Album|Single|Reissue|Remastered|Repress|Stereo|Mono|Gatefold|(Deluxe|Limited|Special) Edition|Test Pressing|White Label|Promo|Mispress|Compilation|Numbered|\d+(\.\d+)?\s*(g|gr|grams?)|\d+\s*["×x].*)$/i;
/** 说的是标芯、封套、贴纸或压片厂，里面的颜色不是胶色 */
const NOT_DISC = /\b(labels?|\w*sleeves?|\w*covers?|jackets?|stickers?|obi|inserts?|inners?|logos?|text|print(ed|ing)?|fonts?|lettering|poster|booklet|pressing plant|pressed (at|by)|GmbH|Records Press\w*|rim|boxed|back|borders?|titles?|artwork|stereo|mono|letters|barcode|frame|number|injection|top bar|award|seal|boxes|liner notes|foil|slipcase|spine|360 sound|\d-?eye|deep groove)\b/i;
/** 同上，不过写明了 vinyl、花纹或透光的，说的还是唱片（White Vinyl / Target Exclusive） */
const NOT_DISC_EITHER = /^(?!.*\b(vinyls?|wax|marbled?|splatter|swirl|smoke|translucent|transparent|clear)\b)(.*\b(lbls?|targets?|backgrounds?|inscriptions?|fronts?|rear|tm|outlines?|tongue|banner|stem|stamp(s|ed)?|textured|press kit|mastering|misprint|parlophone|capitol|asylum|cbs|emi|columbia|for .* sale only|ink|writing|linings?|tags?|cherry hill|navy department|blood press|paper|cardboard|cards?|lenticular|silk[ -]?screen\w*|cent(?:er|re)labels?|corner|(?:solid|large|small|push[ -]?out) cent(?:re|er)s?|blue note|gold(?:en)? series|(?:gold|silver)(?:en)? anniversary|(?:gold|silver) (?:issue|edition))\b|[\w ]*\w (gatefold|box|circle|ring|dot|bag)$)|\bshrink\b/i;
/** 时长写错的也认：“423”是 4:23，“2:323”是 2:32，“04:30:040”是 4:30（黑胶放不了四个半小时） */
export const sec = (d: string) => { const l = (/^\d{3,4}$/.test(d) ? d.replace(/(..)$/, ':$1') : d ?? '').split(/[:.]/).map((x, i) => Number(i ? x.slice(0, 2) : x)), of = (q: number[]) => q.reduce((s, x) => s * 60 + x, 0), s = l.length > 2 && of(l) > 7200 ? of(l.slice(0, 2)) : of(l); return s > 0 && s < 1e4 ? s : 210; };
/** 套装里 CD、DVD、蓝光、磁带的曲目，不算唱片上的 */
const NOT_VINYL = /^(?:CD|cd|SACD|DVD|dvd|BD|BR|MC|MP|VHS|Blu|File|No)(?=\d|$|[ .\-])/;
/** 位置 A1、B、AA2、AAA → 面；Ba、Bb 是 B 面里的几段，单一个 Aa 是双 A 面 */
const sideOf = (p: string, _?: number, all: string[] = []) => { /* 几十张的套装真有 BD 面，前面会有 BC */ if (NOT_VINYL.test(p) && !(/^[A-Z]{2}/.test(p) && all.some(x => x.startsWith(p[0] + String.fromCharCode(p.charCodeAt(1) - 1))))) return undefined; const m = /^([A-Z])([a-z])(?=(\d)|$|[.\-])/.exec(p); return m && (m[3] || m[1].toLowerCase() !== m[2] || all.includes(m[1] + 'b')) ? m[1] : /^([A-Z]{1,2}|([A-Z])\2{2,3})(?=\d|$|[.\-])/i.exec(p)?.[1]?.toUpperCase(); };
/** “A 1”“A/1”“A!”“A (a)”“Side A”“A Side”都是 A 面；罗马数字的（AI、AII、BIII）前面那个字母是面 */
const ROMAN = /^([A-Z])\s?(?:X{0,2}(?:IX|IV|V?I{1,3}|V)|X{1,2}|i{1,3}|iv|vi{0,3}|ix|x)[a-z]?$/;
function plain(ps: string[]): string[] {
  const l = ps.map(p => NOT_VINYL.test(p) ? p : p.replace(/^['"“”#*]+(?=[A-Z])/, '').replace(/^([A-Z]{1,2})\s*[-:/. !]\s*(?=\d)/, '$1').replace(/^([A-Z]{1,2})(?:[!*:.]+| ?\(.*)$/, '$1').replace(/^(?:side|sida|face|seite|lado|cara|lato|strona|kant)[ .]*([A-Z]{1,2})(?=\d|$|[ .\-:])[ .\-:]*/i, (_, x: string) => x.toUpperCase()).replace(/^([A-Z]|AA|BB)[ -]?(?:[Ss]ide|SIDE)(?=\d|$|[ .\-:])[ .\-:]*/, '$1'));
  return l.some(p => /^[A-Z]\s?(?:II|ii)/.test(p)) ? l.map(p => ROMAN.exec(p)?.[1] ?? p) : l;
}
/** 前面写明是哪张碟的：“LP1-A1”“10"-A1”“Seven Inch-B”“EP01-A2”“8519 A1” */
const OF_DISC = /^(?!\d{1,2}[-.]\d)(?!(?!LP|EP)[A-Z]{1,2}\d*[a-z]?[ .\-:])(.*(?:["”″']|\b(?:inch|vinyl|disc|record|single|flexi|bonus)|lp|ep|\d)(?:\s?\d{1,2})?)[ .\-:]+(?:side )?([A-Z]{1,2})(?=\d|$|[ .\-:])/i;
/** 每首在哪一面。也有写成“1A1”“2-B3”（第几张、哪一面，每张都从 A 数起的接着往下排），或者“1A 2A 1B”（第几首、哪一面）的；discs 是一共几张 */
const sidesOf = (raw: string[], discs = 1): (string | undefined)[] => {
  const flat = plain(raw), many = (keys: (string | undefined)[]) => { const u = [...new Set(keys.filter(Boolean))]; return { keys, u, fits: u.length <= discs * 2 }; }, named = (x: { keys: (string | undefined)[]; u: (string | undefined)[] }) => x.keys.map(k => k && nameOf(x.u.indexOf(k)));
  // 写明哪张碟的：几张都从 A 数起的，接着往下排
  const pre = flat.map(p => NOT_VINYL.test(p) ? null : OF_DISC.exec(p)); if (pre.some(m => m && /[A-Z]/.test(m[2]) && (!/^\d{1,2}$/.test(m[1]) || /* “A1 … D，7-A、7-B” */ flat.some((p, i) => !pre[i] && sideOf(p, i, flat))))) {
    const k = many(flat.map((p, i) => { const m = pre[i]; if (m) return `${m[1].toLowerCase()}|${m[2].toUpperCase()}`; const x = sideOf(p, i, flat); return x && `|${x}`; })), letters = k.keys.map(x => x?.split('|')[1]); if (new Set(letters.filter(Boolean)).size === k.u.length) return letters; if (k.fits) return named(k);
  }
  const ps = flat.map(p => p.replace(/^LP(?=[ \d.\-])[-. ]*/i, '')), l = ps.map(p => /^(\d{1,2})[-. ]?([A-Z])(?![a-z])(.?)/.exec(p)), lp = l.filter((_, i) => !NOT_VINYL.test(ps[i])); if (!lp.length || lp.some(m => !m)) {
    const got = ps.map(sideOf); if (discs < 2 && ps.length === 2 && got.filter(Boolean).length === 1 && !ps.some(p => NOT_VINYL.test(p) || !p)) return ['A', 'B']; /* 只写数字的跟着前面那一面：“Side A 1 2 3 Side B 1 2”；“1 2 3 B1 B2”开头那几首是 A 面 */ const num = (p?: string) => /^\d{1,2}$/.test(p ?? ''), one = got.findIndex(Boolean), /* 不然就是附带那张 CD 的曲目 */ runs = one >= 0 && num(ps[one + 1]); let on = got.includes('B') && !got.includes('A') ? 'A' : undefined; const at = got.map((x, i) => { if (x) { on = runs ? x : undefined; return x; } return num(ps[i]) ? on : undefined; }); if (discs < 2) return at; const n = new Set(at.filter(Boolean)).size; if (n >= discs * 2) return at;
    // “A1-1 A1-2 A2-1 B1-1”：字母后面的数字也是面；第二张又从 A1 数起
    const pair = many(ps.map(p => NOT_VINYL.test(p) ? undefined : /^([A-Z]\d)[-.]\d{1,2}$/.exec(p)?.[1])); if (pair.u.length === discs * 2 && pair.keys.every((k, i) => k || !at[i])) return named(pair);
    // “X1A X2A X1B Y1C”：最后那个字母才是面
    const tail = many(ps.map(p => /^[A-Z]\d{1,2}([A-Z])$/.exec(p)?.[1])); if (tail.u.length === discs * 2) return tail.keys;
    let g = 0, was = '', had = new Set<string>(); const again = many(at.map((x, i) => { if (!x) return undefined; if (x !== was && had.has(x) && !/^[A-Z]{1,2}0?(?:[2-9]|1\d)/i.test(ps[i])) { g++; had = new Set(); } had.add(x); was = x; return `${g}|${x}`; })); return g && again.fits ? named(again) : at;
  }
  const disc = lp.some(m => m![3]) || !lp.some((m, i) => i && m![2] === lp[i - 1]![2]), keys = [...new Set(lp.map(m => m![1] + m![2]))], again = new Set(lp.map(m => m![2])).size < keys.length;
  return l.map(m => !m ? undefined : disc && again ? nameOf(keys.indexOf(m[1] + m[2])) : m[2]);
};
/** 有整面空白的：面号跳过的那几面补上，后面的碟才对得上；一面双槽的（BA、BB）算一面 */
function seat(sides: Side[], discs: number): Side[] {
  if (sides.length > discs * 2 && sides.some(s => /^[A-Z]{2,4}$/.test(s.name))) { const m = new Map<string, Side>(); for (const s of sides) { const k = s.name[0], x = m.get(k); if (x) x.tracks.push(...s.tracks); else m.set(k, { ...s, name: k }); } if (m.size <= discs * 2) sides = [...m.values()]; }
  const at = sides.map(s => s.name.length === 1 ? s.name.charCodeAt(0) - 65 : -1), top = at.at(-1) ?? 0; if (top < discs * 2 && at.every((x, i) => x >= 0 && (!i || x > at[i - 1]))) sides = Array.from({ length: top + 1 }, (_, i) => sides[at.indexOf(i)] ?? { name: nameOf(i), tracks: [] });
  return sides.length % 2 ? [...sides, { name: nameOf(sides.length), tracks: [] }] : sides;
}
/** 第几面叫什么：A…Z、AA、BB */
const nameOf = (i: number) => String.fromCharCode(65 + i % 26).repeat(Math.floor(i / 26) + 1);
/** 只说第几面、第几张的小标题，面号已经说了 */
const PLAIN_HEAD = /^(?:(?:side|face|seite|lado|cara|disc|disk|disque|record|platte|lp|vinyl|cd|dvd)s?\b\s*(?:\w{1,3}|one|two|three|four|five|six)?|untitled|\P{L}*|\p{L})$/iu, headOf = (s: string) => { const t = s.trim().replace(/\s*:$/, ''); return PLAIN_HEAD.test(t) ? undefined : t; };
/** 一段的后半截：“3. Scherzo”“III. Adagio” */
const LATER = /^(?:[2-9]|1\d|i[vx]|v?i{2,3}|vi{0,3}|x)\s*[.:)]/i;
export function discogsSides(list: Release['tracklist'], discs = 1): Side[] {
  // 组曲：小段有自己的位置就按小段，否则整组算一首
  // 小标题管到哪：组曲是整组；单独写一行的，管到下一行小标题
  interface Head { of?: string; group: boolean } let head: Head | undefined; const heads = new Map<Entry, Head | undefined>(), under = (t: Entry, h = head) => { heads.set(t, h); return t; };
  const flat = list.flatMap(x => { if (x.type_ === 'heading') { head = { of: headOf(x.title), group: false }; return []; } if (x.type_ === 'track') return [under(x)]; if (x.type_ !== 'index') return []; const l = x.sub_tracks ?? []; if (!l.some(t => t.position)) return [under({ ...x, position: x.position || l[0]?.position || '' })]; const h = { of: l.length === 1 && l[0].title === x.title ? undefined : headOf(x.title), group: true }; head = undefined; return l.map(t => under(t, h)); }), at = sidesOf(flat.map(t => t.position), discs), lettered = at.some(Boolean);
  let was = '', over: Head | undefined; const m = new Map<string, Side>(), had = new Set<Head>(); for (const [i, t] of flat.entries()) { const k = at[i] ?? (lettered ? undefined : 'A'); if (!k) continue; if (!m.has(k)) m.set(k, { name: k, tracks: [] });
    // 单独写的一行，翻了面还算不算说不准：这一面从“3. Scherzo”接着数的才算
    const h = heads.get(t); if (h && k !== was && !h.group && had.has(h)) over = LATER.test(t.title) ? undefined : h; if (h) had.add(h); was = k; const of = h === over ? undefined : h?.of;
    m.get(k)!.tracks.push({ id: `${t.position}-${t.title}`, title: t.title, ...(of ? { head: of } : {}), duration: sec(t.duration), ...(t.duration ? {} : { assumed: true }), ...(t.artists?.length ? { by: t.artists.map((x, i, l) => (x.anv || bareName(x.name)) + (i < l.length - 1 ? x.join && x.join !== ',' ? ` ${x.join} ` : ', ' : '')).join('') } : {}) }); }
  return seat([...m.values()], discs);
}
/** 格式里只写“红”，备注写明“透明红胶”的，按备注 */
export function seeNotes(l: Pressing['look'], notes = ''): string | undefined {
  if (l.style !== 'solid') return undefined; const m = /\b(clear|transparent|translucent)[ -](\w+)[ -](coloured |colored )?vinyl|\b(\w+) (transparent|translucent|clear) vinyl/i.exec(notes)?.[0], x = m && parseVinylLook(m); return x && x.style === 'translucent' && x.colors[0] === l.colors[0] ? m : undefined;
}
export const withNotes = (p: Pressing, see?: string): Pressing => see ? { ...p, look: { ...parseVinylLook(see), text: p.look.text } } : p;
/** 备注里专讲别的版本、只有一部分是彩胶、或者对着光才看得出颜色的，都不算数 */
const NOT_THIS = /\b(some|also|other|another|exists?|available|first \d|black|versions?|held|hold|light source|promo|mistake|originally|different|standard|regular|remaining|only one|sleeves?|covers?|wallet|copies (?:are|were|come|have|pressed)|and \d+)\b|(?<!\b(?:of|to|:) ?)\b(?!180)\d+ ?(?:x |on |in |pressed |copies (?:on|in|of)\b)|\b(?:test|tp)\b|release\/|\[|\bbrown\b/i;
const HUE = '(?:light |dark |deep |pale |neon |opaque |solid )?(?:red|blue|green|yellow|orange|pink|purple|white|gold|silver|gr[ea]y|violet|turquoise|magenta|amber|lilac|lavender|teal|mint|cream|beige|maroon|burgundy|olive|aqua|navy|coral|peach|bronze|copper|clear|transparent)', LIKE = 'clear|transparent|translucent|opaque|marbled?|splatter(?:ed)?|swirl(?:ed)?|smoke|haze';
const NOTED = new RegExp(`^(?:[\\w ,'"&:-]*?\\b(?:on|in) (?:a )?)?(?:(?:strictly )?limited (?:edition )?)?(?:180 ?g(?:r|ram)?s? )?((?:(?:translucent|coloured|colored) )?${HUE}(?:(?:[ /,&-]| and )+(?:${LIKE}|${HUE})){0,3})(?: colou?red)? vinyl\\b((?: with (?:[\\w,]+ ){0,5}(?:splatter|smoke|swirl|marble|speckles|glitter))?)`, 'i'), TINTED = new RegExp(`\\b(?:${HUE}|black|brown|${LIKE}|colou?red)\\b.{0,30}\\b(?:vinyls?|wax)\\b|\\b(?:vinyls?|wax)\\b.{0,30}\\b(?:available|black|colou?rs?)\\b`, 'i');
/** 格式里没写胶色，备注写明这一版是什么胶的（“Pressed on transparent orange vinyl”），只留那几个字 */
export function tintOf(p: Pressing, notes = ''): string | undefined {
  if (!p.assumed?.includes('胶色') || p.looks || !notes) return; const l = sentences(notes).filter(s => TINTED.test(s)); if (l.some(s => NOT_THIS.test(s))) return;
  const said = new Map(l.map(s => NOTED.exec(s)).filter(Boolean).map(m => [m![1].toLowerCase(), m!])); if (said.size !== 1) return; const [m] = said.values(), look = parseVinylLook((m[1] + m[2]).trim()); return look.style === 'black' || look.loose === '胶色' ? undefined : `${m[1]} vinyl${m[2]}`;
}
export function noted(p: Pressing, notes = ''): Pressing {
  const see = seeNotes(p.look, notes); if (see) return withNotes(p, see); const t = tintOf(p, notes)?.replace(/ vinyl\b/, ''); if (!t) return p; const look = parseVinylLook(t);
  return { ...p, look: { ...look, text: t.toLowerCase().replace(/(^|[ /-])[a-z]/g, x => x.toUpperCase()).replace(/ (With|And) /g, x => x.toLowerCase()) }, assumed: p.assumed!.filter(x => x !== '胶色').concat(look.loose ?? []) };
}
/** 备注里写明、格式里没写的：折门、纸袋；盒装和本来就写了的不动 */
export const wrapped = (q: Pressing, r: Remarks): Pressing => { const p = r.obi === undefined || q.obi ? q : { ...q, obi: r.obi }; return p.packaging !== 'single' ? p : r.fold ? { ...p, packaging: 'gatefold' } : r.bag ? { ...p, bag: r.bag } : p; };
/** 一面 33、一面 45 的，备注写明是哪一面就照它 */
function spun(p: Pressing, sides: Side[], r: Remarks): { p: Pressing; sides: Side[] } { sides = turned(sides, r, p.notes); const l = paced(sides, r, !!p.mixed || !!p.plates?.some(x => x.mixed)); return l === sides || p.mixed || p.plates ? { p, sides: l } : { p: { ...p, mixed: [...new Set(l.flatMap(s => s.rpm ?? []))] }, sides: l }; }
/** 转速是猜的：七寸的中孔跟着转速走 */
export function respin(p: Pressing, rpm: 33 | 45): Pressing {
  const { largeHole: _, ...q } = p, big = centreOf({ ...p, rpm }) === 'wide'; return { ...q, rpm, ...(big ? { largeHole: true } : {}), assumed: [...new Set([...p.assumed ?? [], '转速'])] };
}
/** 备注说明了两面各是几转的，就不算没写 */
const sure = (p: Pressing): Pressing => p.mixed && p.assumed?.includes('转速') ? { ...p, assumed: p.assumed.filter(x => x !== '转速') } : p;
const paceOf = (p: Pressing, sides: Side[]) => unsaid(p) ? respin(p, guessSpeed(p, sides)) : p;
/** 盘面图案：格式文字说有什么，备注说在哪一面；有整面空白又写了 Etched 的，是蚀刻 */
export function findHolo(p: Pressing, sides: Side[], notes = ''): Pressing['holo'] {
  const blank = sides.findIndex(s => !s.tracks.length), f = parseHolo(p.notes ?? '', blank >= 0), n = f?.kind === 'foil' || f?.kind === 'etched' ? undefined : holoNotes(notes); if (!f && !n) return undefined;
  const side = n?.side ?? (f?.kind === 'foil' ? undefined : blank >= 0 ? blank : undefined), kind = f?.kind ?? n!.kind; return { kind, ...(side !== undefined && side < sides.length ? { side } : {}) };
}
/** 整份数据里的一版：规格和曲目都是这一版自己登记的。v 和 list 的写法见 deep.ts 的 Pressed */
export function fromDump(v: string[], list: string[][] = []): Pressing {
  const one = /^(\d+)\|([^;]*)$/.exec(v[5] ?? ''), qty = one && discsIn(+one[1], one[2], list.map(t => latin(t[0])).filter(x => x[0] !== '>')); if (qty && qty !== +one[1]) v = v.map((x, i) => i === 5 ? `${qty}|${one[2]}` : x);
  const p = fromRow(v), notes = v[7] ?? '', all: Entry[] = [], any = list.some(t => t[0]);
  for (const [at, title, duration, by] of list) { const e = (position: string): Entry => ({ position, title, duration, type_: position || !any ? 'track' : 'heading', ...(by ? { artists: [{ name: by }] } : {}) }), last = all.at(-1); if (at[0] === '>' && last) { last.type_ = 'index'; (last.sub_tracks ??= []).push(e(latin(at.slice(1)))); } else all.push(e(latin(at))); }
  const discs = Number(/^(\d+) ?×/.exec(p.notes ?? '')?.[1] ?? 1); let sides = discogsSides(all, discs), guessed = false;
  // 只写了数字的：从 1 重新数起就是翻面了；两首一面一首；其余按时长分，标明是估的
  const ps = all.flatMap(t => t.type_ === 'heading' ? [] : t.sub_tracks?.some(x => x.position) ? t.sub_tracks : [{ position: t.position || t.sub_tracks?.[0]?.position || '' }]).map(t => t.position);
  if (sides.length && !sidesOf(ps, discs).some(Boolean)) {
    const ts = sides.flatMap(s => s.tracks), same = ps.length === ts.length, no = ps.map(p => parseInt(p) || 0), cut = same ? no.flatMap((n, i) => i && n === 1 && (no[i - 1] > 1 || ps[i] === ps[i - 1]) ? [i] : []) : [];
    // “1.1 … 2.1”：前一个数比张数多，说的是第几面；不然是第几张，一张分两面
    const pair = ps.map(p => /^(\d{1,2})[.-]\d{1,3}[a-z]?$/.exec(p)?.[1]), groups = [...new Set(pair)];
    if (same && groups.length > 1 && !groups.includes(undefined)) { const each = groups.map(g => ts.filter((_, i) => pair[i] === g)); if (groups.length > discs) sides = each.map((tracks, i) => ({ name: nameOf(i), tracks })); else { sides = each.flatMap(l => splitSides(l, 1)).map((x, i) => ({ ...x, name: nameOf(i) })); guessed = true; } if (sides.length % 2) sides.push({ name: nameOf(sides.length), tracks: [] }); }
    else if (cut.length || ts.length === 2) { const c = [0, ...(cut.length ? cut : [1]), ts.length]; sides = c.slice(1).map((e, i) => ({ name: nameOf(i), tracks: ts.slice(c[i], e) })); if (sides.length % 2) sides.push({ name: nameOf(sides.length), tracks: [] }); } else if (ts.length > 2) { sides = splitSides(ts, discs); guessed = true; }
  }
  const r = remarksOf(notes), x = spun(wrapped(noted(paceOf(p, sides), notes), r), fitSides(sides, p), r); return { ...sure(x.p), holo: findHolo(p, x.sides, notes), sides: x.sides, ...(guessed ? { assumed: [...x.p.assumed ?? [], '分面'] } : {}) };
}
/** 俄文、希腊文的 А、В 和拉丁字母长得一样 */
const latin = (s: string) => s.replace(/^[АΑ]/, 'A').replace(/^[ВΒБ]/, 'B').replace(/^[СΓ]/, 'C').replace(/^[ДΔ]/, 'D');
/** 一面 33、一面 45 的，资料只说两种都有：长的那些面是 33，短的是 45；差不多长就按写的先后 */
function pace(sides: Side[], p: Pick<Pressing, 'plates' | 'mixed'>): Side[] {
  const both = (i: number) => p.plates ? p.plates[i >> 1]?.mixed : p.mixed, len = sides.map(s => s.tracks.reduce((n, t) => n + (t.assumed ? 210 : t.duration), 0)), on = sides.flatMap((_, i) => both(i) && len[i] ? [i] : []); if (on.length < 2) return sides;
  const l = on.map(i => len[i]).sort((a, b) => b - a), gaps = l.slice(1).map((x, i) => l[i] / x), top = Math.max(...gaps), least = top > 1.08 ? l[gaps.indexOf(top)] : 0;
  return sides.map((s, i) => { const k = on.indexOf(i), o = both(i); return k < 0 || !o ? s : { ...s, rpm: least ? len[i] >= least ? 33 : 45 : o[k < on.length / 2 ? 0 : 1] }; });
}
/** 没登记时长的曲目先按 3 分半估；一面装不下时，把剩下的时间平分给它们 */
export function fitSides(sides: Side[], p: Pick<Pressing, 'size' | 'plates' | 'inch' | 'mixed'>): Side[] {
  return pace(sides, p).map((s, i) => { const d0 = p.plates?.[i >> 1] ?? p, room = { 12: 1320, 10: 840, 7: 330 }[d0.size] * (d0.inch ? share(d0) : 1); const u = s.tracks.filter(t => t.assumed).length, known = s.tracks.reduce((n, t) => n + (t.assumed ? 0 : t.duration), 0), d = u ? Math.max(30, Math.min(210, Math.round((room - known) / u))) : 210; return d === 210 ? s : { ...s, tracks: s.tracks.map(t => t.assumed ? { ...t, duration: d } : t) }; });
}
const photos = (r: Release): Pick<Pressing, 'barcode' | 'shots'> => ({ barcode: r.identifiers?.find(i => i.type === 'Barcode')?.value, shots: r.images?.flatMap(i => picOf(i.uri) && i.width > 0 && i.height > 0 ? [{ u: i.uri, t: i.uri150 || i.uri, w: i.width, h: i.height }] : []) });
const shotsOf = (p: Pressing, r: Release): Partial<Pressing> => { const x = photos(r); return { ...x, ...facesOf({ ...p, ...x }) }; };
/** CD 这一版的照片和条码 */
export const photosFor = async (p: Pressing): Promise<Partial<Pressing>> => { const x = shotsOf(p, await get<Release>(`/releases/${p.id}`)); return { ...x, shots: x.shots ?? [] }; };
/** 版本详情 → 规格、曲目、封面 */
function detail(b: Base, r: Release, p?: Pressing): Pressing {
  if (CD) { const x = cdPressing(b, r.formats ?? [], cdRows(r.tracklist), r.notes); return { ...x, title: r.title, ...shotsOf(x, r) }; }
  const f = r.formats?.filter(x => x.name === 'Vinyl') ?? []; if (f.length === 1) { const q = +f[0].qty, n = discsIn(q, [f[0].text, ...f[0].descriptions ?? []].join(','), r.tracklist.filter(t => t.type_ === 'track').map(t => t.position)); if (n !== q) r = { ...r, formats: r.formats!.map(x => x === f[0] ? { ...x, qty: String(n) } : x) }; }
  const { full, text, qty, discs, plates, parts } = readFormats(r.formats ?? []), x = full || !p ? crate(fromFormat(b, full, text, discs, plates), qty, parts) : p, say = remarksOf(r.notes), sides = fitSides(discogsSides(r.tracklist, qty), x), y = spun(wrapped(noted(paceOf(x, sides), r.notes), say), sides, say);
  const out: Pressing = { ...sure(y.p), holo: findHolo(x, y.sides, r.notes), notes: withQty(qty, x.notes), sides: y.sides, title: r.title, ...photos(r), pictured: picturedIn(r.notes) || undefined }; return { ...out, ...facesOf(out) };
}
export const fillDiscogs = async (p: Pressing): Promise<Pressing> => p.sides.length ? p : detail(p, await get<Release>(`/releases/${p.id}`), p);
