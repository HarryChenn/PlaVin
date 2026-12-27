import { fold } from './all';
import type { Album } from './types';
/** 古典唱片怎么在 Apple 上找：署名里作曲家、独奏、指挥、乐团排成一串，曲名各国写法不同，整串拿去搜是搜不到的 */

/** 作曲家在店里的英文写法 */
const WHO: [RegExp, string][] = ([
  ['bach', 'Bach'], ['beethoven', 'Beethoven'], ['mozart', 'Mozart'], ['brahms', 'Brahms'], ['ts?s?ch?ai?j?ko(v|w|vs|ff)s?ky?i?j?', 'Tchaikovsky'], ['chopin', 'Chopin'], ['schubert', 'Schubert'], ['schumann', 'Schumann'], ['mendelssohn', 'Mendelssohn'], ['haydn', 'Haydn'], ['ha?e?ndel', 'Handel'], ['vivaldi', 'Vivaldi'],
  ['dvorak', 'Dvorak'], ['sibelius', 'Sibelius'], ['mahler', 'Mahler'], ['bruckner', 'Bruckner'], ['debussy', 'Debussy'], ['ravel', 'Ravel'], ['rac(h|hm)?maninow?f*v?', 'Rachmaninoff'], ['prokof[ij]e*(ff|v|w)', 'Prokofiev'], ['d?s?ch?ostako(v|w)i(t?s?ch|c)', 'Shostakovich'], ['stra(v|w)insky', 'Stravinsky'], ['liszt', 'Liszt'], ['wagner', 'Wagner'], ['verdi', 'Verdi'], ['puccini', 'Puccini'], ['bizet', 'Bizet'], ['rossini', 'Rossini'],
  ['berlioz', 'Berlioz'], ['saens', 'Saint-Saens'], ['grieg', 'Grieg'], ['mou?ssorgsk[yi]j?', 'Mussorgsky'], ['rimsk[yi]j?', 'Rimsky-Korsakov'], ['bartok', 'Bartok'], ['smetana', 'Smetana'], ['holst', 'Holst'], ['elgar', 'Elgar'], ['gershwin', 'Gershwin'], ['orff', 'Orff'], ['paganini', 'Paganini'], ['bruch', 'Bruch'], ['franck', 'Franck'], ['faure', 'Faure'], ['satie', 'Satie'], ['rodrigo', 'Rodrigo'], ['telemann', 'Telemann'], ['pachelbel', 'Pachelbel'], ['albinoni', 'Albinoni'],
  ['scarlatti', 'Scarlatti'], ['purcell', 'Purcell'], ['monteverdi', 'Monteverdi'], ['janacek', 'Janacek'], ['borodin', 'Borodin'], ['strauss', 'Strauss'], ['offenbach', 'Offenbach'], ['donizetti', 'Donizetti'], ['bellini', 'Bellini'], ['copland', 'Copland'], ['britten', 'Britten'], ['scriabin|skr?jabin', 'Scriabin'], ['lalo', 'Lalo'], ['falla', 'Falla'], ['respighi', 'Respighi'], ['khachaturian', 'Khachaturian'],
] as const).map(([r, n]) => [new RegExp(`\\b(${r})\\b`), n]);
export const composerOf = (s: string) => { const t = fold(s); return WHO.find(([r]) => r.test(t))?.[1]; };
const BAND = /orch|orq|orkest|philh?arm|filarm|symphon|sinfon|quart|ensemble|cho(i|e|o)?r|coro|academy|akademie|staatskapelle|kapelle|collegium|players|concertgebouw|gewandhaus|musici|soli(sti|sten)|soloists|camerata|consort|festival|\btrio\b|theat|opera|scala|virtuosi|sinfonietta/;
/** 署名里谁是作曲家、谁在演奏。独奏和指挥排在乐团前面 */
export function castOf(artist: string): { composers: string[]; players: string[] } {
  const l = artist.replace(/\*| \(.*?\)/g, '').split(/\s+[-–—=|]+\s+|\s*[‧•·∙●/,;&:]\s*|\s+(?:and|und|et|with|mit|conducts?|conducting|conducted by|dirigiert|dirigent|dir\.?|direction|leitung|plays|playing|spielt)\s+/i).map(x => x.trim()).filter(Boolean), composers: string[] = [], players: string[] = [], bands: string[] = [];
  for (const x of l) { const c = composerOf(x); if (c && !BAND.test(fold(x))) composers.push(c); else if (BAND.test(fold(x))) bands.push(x); else players.push(x); }
  return { composers: [...new Set(composers)], players: [...players, ...bands] };
}
/** 曲名里说的是哪部作品：“Symphonie Nr. 3 Es-dur Op. 55”“Symphony No. 3 in E-Flat, Op. 55” 都是 op55、symphony3 */
export function workOf(s: string) {
  const t = ` ${fold(s)} `, tool = /klavier|piano|pianoforte/.test(t) ? 'piano' : /violin|violon(?!cel)|geige/.test(t) ? 'violin' : /cello|violoncel/.test(t) ? 'cello' : '', u = t.replace(/ \S*(symphon|sinfon|konzert|concert|sonat|quart[eu])\S*/g, (_, k: string) => ' ' + (/fon$|phon$/.test(k) ? 'symphony' : /^[kc]on/.test(k) ? 'concerto' : k === 'sonat' ? 'sonata' : 'quartet')).replace(/ (nr|nos|number|n[oº]?) ?(?=\d)/g, ' no ');
  const op = / op(?:us)? ?(\d+)(?: ?no (\d+))?/.exec(u), c = / (bwv|kv?|hwv|rv|hob|d) ?(\d+)/.exec(u), no = / (symphony|concerto|sonata|quartet) (?:\D* )?no (\d+)/.exec(u), kind = no?.[1] ?? / (symphony|concerto|sonata|quartet) /.exec(u)?.[1] ?? '';
  return { op: op?.[1], of: op?.[2], cat: c ? c[1][0] + c[2] : undefined, no: no?.[2], kind, tool };
}
export type Work = ReturnType<typeof workOf>;
/** 有编号、认得准的 */
export const known = (w: Work) => !!(w.op || w.cat || w.no);
export function sameWork(a: Work, b: Work): boolean {
  if (a.op && b.op) return a.op === b.op && (!a.of || !b.of || a.of === b.of); if (a.cat && b.cat) return a.cat === b.cat;
  if (!a.kind || a.kind !== b.kind || a.tool && b.tool && a.tool !== b.tool) return false; return a.no && b.no ? a.no === b.no : !a.no && !b.no || a.kind === 'concerto' && !!a.tool && a.tool === b.tool && !a.no !== !b.no;
}
const ORDER: [RegExp, number][] = [[/^(first|erster|premier|1st|1er)\b/i, 1], [/^(second|zweiter|deuxi[eè]me|2nd)\b/i, 2], [/^(third|dritter|troisi[eè]me|3rd)\b/i, 3], [/^(fourth|vierter|quatri[eè]me|4th)\b/i, 4], [/^(fifth|5th)\b/i, 5]];
/** 第几乐章：“: 2. ”“: II. ”“First Movement”“3. Satz” 的那个数，没有就是 0 */
export function movement(s: string): number {
  const by = /(?:^|: ?)((\w+) (?:movement|satz|mouvement|mvt))/i.exec(s)?.[1], n = by && ORDER.find(([r]) => r.test(by))?.[1]; if (n) return n;
  const x = /(?:^|: ?)(\d{1,2}|[IVX]+)[.)] /.exec(s)?.[1]; return !x ? 0 : /\d/.test(x) ? +x : [...x].reduce((k, c, i) => { const v = { I: 1, V: 5, X: 10 } as Record<string, number>; return k + (v[c] < (v[x[i + 1]] ?? 0) ? -v[c] : v[c]); }, 0);
}
/** 去掉第几乐章，只剩速度、标题 */
export const tempo = (s: string) => fold(s.replace(/^\s*(\d{1,2}|[ivx]+)[.:)]\s*(satz|movement|mouvement)?/i, '').replace(/^(\w+ (movement|satz|mouvement))/i, ''));

interface Song { trackName?: string; artistName: string; collectionName: string; collectionId?: number; collectionViewUrl: string; previewUrl?: string; trackTimeMillis?: number; releaseDate?: string }
interface Part { title: string; head?: string }
export interface Group { term: string; work: Work; composers: string[]; /** 没有编号的作品靠名字认 */ words: string[]; at: number[] }
const DULL = /^(the|a|an|der|die|das|le|la|les|in|von|of|and|und|et|for|fur|no|nr|major|minor|dur|moll|flat|sharp|op|opus|complete|opera|ballet|suite|highlights|original|recording|\d+|[a-h])$/;
/** 搜人只用姓：各国的名拼法不同（Svjatoslav / Sviatoslav Richter）；乐团要全名 */
const key = (who: string) => { const f = fold(who).replace(/^the /, ''); return BAND.test(f) ? f : f.split(' ').at(-1)!; };
/** 这张唱片里有哪几部作品，各去搜什么 */
export function worksOn(a: Pick<Album, 'title' | 'artist'>, parts: Part[]): Group[] {
  const { composers, players } = castOf(a.artist), lead = players[0], out = new Map<string, Group>(); if (!lead) return [];
  // 小标题多而且都没有编号的，是一部作品里分的几段（《布兰诗歌》），作品名是专辑名
  const last = key(lead), heads = new Set(parts.map(t => t.head).filter(Boolean)); parts.forEach((t, i) => {
    const own = [t.head, t.title].find(x => x && known(workOf(x))), from = own ?? (t.head && heads.size < 3 && !/^(act|part|side)\b/i.test(t.head) ? t.head : a.title), work = workOf(from), who = composerOf(from) ?? composerOf(t.head ?? ''), cs = who ? [who] : composers, words = known(work) || work.kind ? [] : fold(from).split(' ').filter(w => !DULL.test(w) && !cs.some(c => fold(c) === w) && !fold(a.artist).split(' ').includes(w));
    if (!known(work) && !work.kind && !words.length) return; const what = work.kind ? [work.kind === 'symphony' || work.kind === 'quartet' ? '' : work.tool, work.kind, work.no ?? (work.op ? `op ${work.op}` : '')] : work.cat ? [work.cat.slice(1)] : work.op ? [`op ${work.op}`] : words.slice(0, 4), term = [last, cs.length === 1 ? cs[0] : '', ...what].filter(Boolean).join(' '), g = out.get(term); if (g) g.at.push(i); else out.set(term, { term, work, composers: cs, words, at: [i] });
  }); return [...out.values()];
}
/** 从搜到的曲目里挑：同一位演奏者、同一部作品；几张唱片都有的，要对得上最多、年份最近的那张 */
export function pickWork(songs: Song[], a: Pick<Album, 'artist' | 'year'>, parts: Part[], g: Group): { at: number; song: Song; /** 不是那一年的录音 */ other: boolean }[] {
  const who = castOf(a.artist).players.slice(0, 3).map(key), by = new Map<string, Song[]>(), mine = g.at.map(i => parts[i]);
  for (const s of songs) { if (!s.trackName || !s.previewUrl) continue; const w = workOf(s.trackName), all = ` ${fold(`${s.trackName} ${s.collectionName} ${s.artistName}`)} `; const by1 = ` ${fold(s.artistName)} `; if (!who.some(x => by1.includes(` ${x} `))) continue;
    if (g.words.length ? !g.words.every(x => all.includes(` ${x}`)) : !sameWork(g.work, w) || !(g.work.op && w.op || g.work.cat && w.cat) && g.composers.length > 0 && !g.composers.some(c => all.includes(` ${fold(c)} `))) continue;
    const k = String(s.collectionId ?? s.collectionName), l = by.get(k); if (l) l.push(s); else by.set(k, [s]); }
  let best: { at: number; song: Song; other: boolean }[] = [], top = -1;
  for (const l of by.values()) {
    const used = new Set<Song>(), hit = mine.map(t => { const m = movement(t.title), text = tempo(t.title), s = l.find(x => !used.has(x) && (m ? movement(x.trackName!) === m : text.length > 5 && fold(x.trackName!).includes(text))); if (s) used.add(s); return s; });
    // 曲数一样的按次序补；整部作品登记成一首的，放第一乐章
    if (l.length === mine.length) hit.forEach((s, i) => { if (!s && !used.has(l[i])) { hit[i] = l[i]; used.add(l[i]); } }); else if (!hit[0] && !movement(mine[0].title) && !used.has(l[0])) hit[0] = l[0];
    const gap = Math.abs((+(l[0].releaseDate ?? '').slice(0, 4) || 9999) - (+a.year || 0)), n = hit.filter(Boolean).length, score = n * 1000 - Math.min(gap, 900); if (n && score > top) { top = score; best = hit.flatMap((s, i) => s ? [{ at: g.at[i], song: s, other: gap > 1 }] : []); }
  }
  return best;
}
export const isClassic = (a: Album) => a.genre === '古典' && castOf(a.artist).players.length > 0 && castOf(a.artist).composers.length > 0;
