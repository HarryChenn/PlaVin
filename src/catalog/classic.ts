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
/** 乐团名后面单写的城市 */
const TOWN = /^(amsterdam|berlin|dresden|wien|vienna|london|paris|leningrad|moscow|prague|praha|münchen|new york|chicago|boston)$/i;
/** 署名里谁是作曲家、谁在演奏。独奏和指挥排在乐团前面 */
export function castOf(artist: string): { composers: string[]; players: string[] } {
  const l = artist.replace(/\*| \(.*?\)/g, '').split(/\s+[-–—=|]+\s+|\s*[‧•·∙●▪⋆★/,;&:]\s*|\s+['’Ι]\s+|\s+(?:and|und|et|with|mit|conducts?|conducting|conducted by|dirigiert|dirigent|dir\.?|direction|leitung|plays|playing|spielt)\s+/i).map(x => x.trim()).filter(Boolean), composers: string[] = [], players: string[] = [], bands: string[] = [];
  for (const x of l) { if (TOWN.test(x)) continue; const c = composerOf(x); if (c && !BAND.test(fold(x))) composers.push(c); else if (BAND.test(fold(x))) bands.push(x); else players.push(x); }
  return { composers: [...new Set(composers)], players: [...players, ...bands] };
}
/** 曲名里说的是哪部作品：“Symphonie Nr. 3 Es-dur Op. 55”“Symphony No. 3 in E-Flat, Op. 55” 都是 op55、symphony3 */
export function workOf(s: string) {
  const t = ` ${fold(s)} `, tool = /klavier|piano|pianoforte/.test(t) ? 'piano' : /violin|violon(?!cel)|geige/.test(t) ? 'violin' : /cello|violoncel/.test(t) ? 'cello' : '', u = t.replace(/ \S*?(?:(symphon|s[iy][mn]fon)(?:y|i[ae]s?|ien)|(konzert|concert|sonat|quart[eu])\S*)(?= )/g, (_, y?: string, k = '') => ' ' + (y ? 'symphony' : /^[kc]on/.test(k) ? 'concerto' : k === 'sonat' ? 'sonata' : 'quartet')).replace(/ (nr|nos|number|n[oº]?) ?(?=\d)/g, ' no ');
  const op = / op(?:us)? ?(\d+)(?: ?no (\d+))?/.exec(u), c = / (bwv|kv?|hwv|rv|hob|d) ?(\d+)/.exec(u), no = / (symphony|concerto|sonata|quartet) (?:\D* )?no (\d+)/.exec(u), th = no ? undefined : / (?:(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth)|(?<! (?:op|opus|no|bwv|k|kv) )([1-9]|v?i{1,3}|i?v|ix)) (?:symphony|concerto|sonata|quartet) /.exec(u), nth = th?.[1] ? String('first second third fourth fifth sixth seventh eighth ninth'.split(' ').indexOf(th[1]) + 1) : th?.[2] ? String(roman(th[2].toUpperCase())) : undefined, kind = no?.[1] ?? / (symphony|concerto|sonata|quartet) /.exec(u)?.[1] ?? '';
  return { op: op?.[1], of: op?.[2], cat: c ? c[1][0] + c[2] : undefined, no: no?.[2] ?? nth, kind, tool };
}
export type Work = ReturnType<typeof workOf>;
/** 有编号、认得准的 */
export const known = (w: Work) => !!(w.op || w.cat || w.no);
export function sameWork(a: Work, b: Work): boolean {
  if (a.op && b.op) return a.op === b.op && (!a.of || !b.of || a.of === b.of); if (a.cat && b.cat) return a.cat === b.cat;
  if (!a.kind || a.kind !== b.kind || a.tool && b.tool && a.tool !== b.tool) return false; return a.no && b.no ? a.no === b.no : !a.no && !b.no || a.kind === 'concerto' && !!a.tool && a.tool === b.tool && !a.no !== !b.no;
}
const ORDER = [/^(first|erster?s?|premier|1st|1er|prim(o|er))$/i, /^(second|zweiter?s?|deuxi[eè]me|2nd|2e|secondo|segundo)$/i, /^(third|dritter?s?|troisi[eè]me|3rd|3e|terzo|tercer)$/i, /^(fourth|vierter?s?|quatri[eè]me|4th|4e|[qc]uarto)$/i, /^(fifth|5th|quinto)$/i];
const MOVE = '(?:movement|satz|mouvement|mvmt|mvt|mov|movimiento|movimento|tempo)\\b';
const roman = (x: string) => /^\d+$/.test(x) ? +x : /^[IVX]+$/.test(x) ? [...x].reduce((k, c, i) => { const v = { I: 1, V: 5, X: 10 } as Record<string, number>; return k + (v[c] < (v[x[i + 1]] ?? 0) ? -v[c] : v[c]); }, 0) : 0;
/** 第几乐章：“: 2. ”“: II. ”“First Movement”“3. Satz”“I Mov.” 的那个数，没有就是 0 */
export function movement(s: string): number {
  const by = new RegExp(`(?:^|: ?|[.)] )([\\w]+)[.°]? ${MOVE}`, 'i').exec(s)?.[1], n = by ? ORDER.findIndex(r => r.test(by)) + 1 || +(/^(\d)[a-zªº]{0,3}$/i.exec(by)?.[1] ?? 0) || roman(by) : 0;
  return n || roman(/(?:^|: ?)(\d{1,2}|[IVX]+)[.)] /.exec(s)?.[1] ?? '');
}
/** 变奏曲的第几变奏；“Variations 16-30” 从第 16 段起 */
const variation = (s: string) => +(/\bvar(?:iat\w*|\.)?\s*(?:n[ro]s?\.? ?)?(\d{1,2})\b/i.exec(s)?.[1] ?? 0);
/** 去掉第几乐章，只剩速度、标题 */
export const tempo = (s: string) => fold(s.replace(new RegExp(`^\\s*(?:(?:\\d{1,2}|[ivx]+)[.:)]\\s*)?(?:\\w+[.°]? ${MOVE})?(?:${MOVE.replace('|tempo', '')})?`, 'i'), ''));

interface Song { trackName?: string; artistName: string; collectionName: string; collectionId?: number; collectionViewUrl: string; previewUrl?: string; trackTimeMillis?: number; releaseDate?: string; trackNumber?: number; discNumber?: number }
interface Part { title: string; head?: string; duration?: number; assumed?: boolean }
export interface Group { term: string; /** 第一位搜不全时，换指挥再搜 */ also?: string; work: Work; composers: string[]; /** 没有编号的作品靠名字认 */ words: string[]; at: number[] }
const DULL = /^(the|a|an|der|die|das|le|la|les|in|von|of|and|und|et|for|fur|no|nr|major|minor|dur|moll|flat|sharp|op|opus|complete|opera|ballet|suite|highlights|original|recording|\d+|[a-h])$/;
/** 搜人只用姓：各国的名拼法不同（Svjatoslav / Sviatoslav Richter）；乐团要全名 */
const key = (who: string) => { const f = fold(who).replace(/^the /, ''); return BAND.test(f) ? f : f.split(' ').at(-1)!; };
/** 这张唱片里有哪几部作品，各去搜什么 */
export function worksOn(a: Pick<Album, 'title' | 'artist'>, parts: Part[]): Group[] {
  const { composers, players } = castOf(a.artist), lead = players[0], stick = players.filter(x => !BAND.test(fold(x))).at(-1), out = new Map<string, Group>(); if (!lead) return [];
  // 小标题多而且都没有编号的，是一部作品里分的几段（《布兰诗歌》），作品名是专辑名
  const last = key(lead), next = stick && key(stick) !== last ? key(stick) : '', heads = new Set(parts.map(t => t.head).filter(Boolean)); parts.forEach((t, i) => {
    const own = [t.head, t.title].find(x => x && known(workOf(x))), from = own ?? (t.head && heads.size < 3 && !/^(act|part|side)\b/i.test(t.head) ? t.head : a.title), work = workOf(from), who = composerOf(from) ?? composerOf(t.head ?? ''), cs = who ? [who] : composers, words = known(work) || work.kind ? [] : fold(from).split(' ').filter(w => !DULL.test(w) && !cs.some(c => fold(c) === w) && !fold(a.artist).split(' ').includes(w));
    if (!known(work) && !work.kind && !words.length) return; const what = work.kind ? [work.kind === 'symphony' || work.kind === 'quartet' ? '' : work.tool, work.kind, work.no ?? (work.op ? `op ${work.op}` : '')] : work.cat ? [work.cat.slice(1)] : work.op ? [`op ${work.op}`] : words.slice(0, 4), find = (who: string) => [who, cs.length === 1 ? cs[0] : '', ...what].filter(Boolean).join(' '), term = find(last), g = out.get(term); if (g) g.at.push(i); else out.set(term, { term, ...(next ? { also: find(next) } : {}), work, composers: cs, words, at: [i] });
  }); return [...out.values()];
}
/** 写着“Recorded 1977”“Recordings from 1961-62” 的才是录音的年份；releaseDate 多半是再版那年 */
const madeIn = (s: Song) => +(/record(?:ed|ing)s?\D{0,14}((?:19|20)\d\d)/i.exec(`${s.trackName} ${s.collectionName}`)?.[1] ?? 0);
/** 是不是这张唱片上的那次录音：写明了哪年录的看年份；时长对得很准，或上架的年份挨着，是；只是上架的年份晚，说不准。唱片背面印的时长多是约数（20:00），差得多不能当证据 */
function rate(s: Song, t: Part, year: number): { other: boolean | 'maybe'; worth: number } {
  const ms = s.trackTimeMillis ?? 0, near = !!t.duration && !t.assumed && t.duration % 30 > 0 && Math.abs(ms / 1000 - t.duration) < Math.max(2, t.duration * 0.01), made = madeIn(s), out = +(s.releaseDate ?? '').slice(0, 4), close = (y: number) => !!y && !!year && y >= year - 3 && y <= year + 1;
  if (made && year) return close(made) ? { other: false, worth: 3 } : { other: true, worth: 0 }; if (near) return { other: false, worth: 4 };
  return close(out) ? { other: false, worth: 2 } : out && year && out < year - 3 ? { other: true, worth: 0 } : { other: 'maybe', worth: 1 };
}
const NTH = ['one', 'two', 'three', 'four', 'five'], ACT = '(?:act|akt|atto|acte|acto|part|pt|parte|teil)\\.? ';
/** 第几幕：歌剧一面登记成一条“Act 1 (Part 1)” */
const actOf = (s: string, head = false) => { const x = new RegExp(`${head ? '^\\W*' : '\\b'}(?:${ACT}(\\d|[ivx]+|one|two|three|four|five|primo|secondo|terzo|quarto)\\b|(\\d)\\. (?:akt|aufzug))`, 'i').exec(s), v = (x?.[1] ?? x?.[2] ?? '').toLowerCase(); return !v ? 0 : NTH.indexOf(v) + 1 || ORDER.findIndex(r => r.test(v)) + 1 || roman(v.toUpperCase()); };
/** 单写一个“合唱团”“乐团”认不出是哪家 */
const ANY = /^(chor|chorus|choir|coro|choeurs?|orchest(er|ra|re)|his orchestra|ensemble|soloists|festival orchestra|symphony orchestra)$/;
/** 从搜到的曲目里挑：同一位演奏者、同一部作品。同一张里对得上最多、最像那次录音的先用，缺的乐章从别张补 */
export function pickWork(songs: Song[], a: Pick<Album, 'artist' | 'year'>, parts: Part[], g: Group): { at: number; song: Song; /** 不是这次录音；maybe 是说不准 */ other: boolean | 'maybe' }[] {
  const who = castOf(a.artist).players.slice(0, 12).map(key).filter(x => !ANY.test(x)), by = new Map<string, Song[]>(), mine = g.at.map(i => parts[i]);
  for (const s of songs) { if (!s.trackName || !s.previewUrl) continue; const w = workOf(s.trackName), all = ` ${fold(`${s.trackName} ${s.collectionName} ${s.artistName}`)} `, by1 = ` ${fold(s.artistName)} `; if (!who.some(x => by1.includes(` ${x} `))) continue;
    if (g.words.length ? !g.words.every(x => all.includes(` ${x}`)) : !sameWork(g.work, w) || !(g.work.op && w.op || g.work.cat && w.cat) && g.composers.length > 0 && !g.composers.some(c => all.includes(` ${fold(c)} `))) continue;
    const k = String(s.collectionId ?? s.collectionName), l = by.get(k); if (l) l.push(s); else by.set(k, [s]); }
  const acts = mine.map(t => actOf(t.title, true)), seat = (s: Song) => (s.discNumber ?? 1) * 1000 + (s.trackNumber ?? 0);
  const sets = [...by.values()].map(l => {
    l.sort((x, y) => seat(x) - seat(y)); const full = ` ${fold(l[0].artistName)} `, used = new Set<Song>(), hit = mine.map((t, i) => {
      // 一面是一幕的一段：同一幕分成几段，就从那一幕的头上、中间各取一首
      if (acts[i]) { const same = l.filter(x => actOf(x.trackName!) === acts[i]), s = same[Math.floor(acts.slice(0, i).filter(x => x === acts[i]).length * same.length / acts.filter(x => x === acts[i]).length)]; if (s) used.add(s); return s; }
      const m = movement(t.title), v = /^aria\b/i.test(t.title) ? -1 : variation(t.title), text = tempo(t.title), s = l.find(x => !used.has(x) && (v ? v < 0 ? /\baria\b/i.test(x.trackName!) : variation(x.trackName!) === v : m ? movement(x.trackName!) === m : text.length > 5 && fold(x.trackName!).includes(text))); if (s) used.add(s); return s; });
    // 曲数一样的按次序补；整部作品登记成一首的，放第一乐章
    if (l.length === mine.length) hit.forEach((s, i) => { if (!s && !used.has(l[i])) { hit[i] = l[i]; used.add(l[i]); } }); else if (!hit[0] && !movement(mine[0].title) && !used.has(l[0])) hit[0] = l[0];
    const seen = hit.map((s, i) => s && { at: g.at[i], song: s, ...rate(s, mine[i], +a.year || 0) }), n = seen.filter(x => !!x); return { seen, score: n.length ? n.length / mine.length * 2 + n.reduce((k, x) => k + x.worth, 0) / n.length + who.filter(x => full.includes(` ${x} `)).length / who.length : -1 };
  }).sort((x, y) => y.score - x.score);
  return mine.flatMap((_, i) => { const x = sets.map(s => s.seen[i]).find(Boolean); return x ? [{ at: x.at, song: x.song, other: x.other }] : []; });
}
export const isClassic = (a: Album) => a.genre === '古典' && castOf(a.artist).players.length > 0 && castOf(a.artist).composers.length > 0;
