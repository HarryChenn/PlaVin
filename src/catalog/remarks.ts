import type { Bag, Pressing, Side } from './types';
// 备注里写明、格式里没写的几样：折门封套、哪一面多少转、装在什么纸袋里、从里往外刻。
// 整份数据里的备注由 tools/pack-notes.mjs 用这里的 gist 收成几个字；连了 Discogs 时读的是原文。两边同一套认法。

export interface Remarks { /** 折门封套 */ fold?: true; /** 面号 → 转速 */ speed?: Record<string, 33 | 45>; bag?: Bag; /** 带不带侧标 */ obi?: boolean; /** 从里往外放的面（B）或曲目（B2）；空的是整张都是 */ out?: string[] }
/** 断句：“7". ”“No. 3”这类不算 */
export const sentences = (n: string) => n.split(/[\n·•]+|(?<!\b(?:no|vol|gr|approx|incl|ca|lim|ltd|ed|nr|r|p|m))[.!?;](?=\s|$)/i).map(s => s.replace(/\s+/g, ' ').trim()).filter(s => s && s.length < 300);
/** 说的是别的版本，或者只有一部分是这样 */
const ELSEWHERE = /\b(originally|previous(ly)?|earlier|unlike|instead of|as opposed to|compared (to|with)|another|exists?|existed|alternative|initially|first released|supposed|planned|erroneously|differs?|different(?! colou?r)|(some|other|most|early|later|first \d+|remaining) (copies|versions?|releases?|editions?|pressings?|issues?|variants?|have|come|came|were|are)|also (available|released?|issued|came|comes|exists?|pressed|sold|as|in|on)|versions? (with|without|in)|(1st|2nd|3rd|first|second|third) (press(ing)?|issue|edition|version) (has|had|have|was|is|came|comes|with|in)|may|might|possibly|probably)\b|\[(r|m)=?\d|\[url|\/release\//i;
const NO = String.raw`\b(?:non?|not|without|never|isn't|doesn't|lacks?|minus|w\/o|neither|nor|sans|omit\w*|nicht|kein|ohne)\b`, NOT = new RegExp(NO, 'i'), NOT_FOLD = new RegExp(`${NO}[^,;()]{0,28}\\bgate`, 'i');
const OBI = /\bobis?\b/i, NO_OBI = new RegExp(`${NO}[^,;()]{0,28}\\bobis?\\b`, 'i'), /** “25 copies come with Obi” */ PART_OBI = /\b\d+ (?:copies|of (?:these|them|the))\b[^,;]{0,20}\b(?:come|came|include|have|had|were|are|got)\b|\bresembl|\bassai\b|\bcds?\b/i;
const FOLD = /\bgate[ -]?fold/i, FOLDED_IN = /\bgate[ -]?fold(?:ed|er)?[ -]*(?:insert|inlay|booklet|poster|lyrics?|sheet|leaflet|card|brochure|book\b|flyer|inner)|\b(?:inner|insert|poster|booklet|leaflet|cd|cassette|digipa\w+)\b[^,;]{0,12}\bgate[ -]?fold/i;
/** “Side A”“Sides A, C and D”“Seite 1”“A-side” */
const AT = String.raw`(?:AA|[A-P]|\d)\b`, LIST = String.raw`${AT}(?:(?: ?[,&/+–-] ?| ?,? and | to | through )(?:sides? )?${AT}){0,5}`, FACE = String.raw`(?:\b(?:sides?|face|seite|lado|lato|kant)[ :]?["'(]?(${LIST})["')]?|\b(${AT})[- ]sides?\b)`, SPEED = String.raw`(33|45)(?: ?(?:⅓|1\/3|[.,]3+))?(?: ?(?:r\.?p\.?m\.?|tours|t\/min|upm|u\/min|giri|rev\w*|speed)\b)?`;
const SAID = new RegExp(`${FACE},?(?:(?!sides?\\b)[^.;,\\d]){0,24}?\\b${SPEED}(?![\\d:%'"]|[ .]\\d| ?(?:sec|min|cop|inch|years|songs|tracks))|\\b${SPEED}(?: ?(?:on|for|=|-|–|:|\\())? ?${FACE}`, 'gi'), FACES = new RegExp(FACE, 'gi');
const DOUBT = /\b(incorrect\w*|wrong\w*|mis\w+|states?|stated|stating|says?|reads?|indicat\w+|erron\w+|although|though|but|however|should|instead|printed|label(s|led)?|matrix|runouts?|total|time|durations?|minutes|playable|either|both speeds)\b/i;
const HUE = 'white|black|brown|red|blue|green|yellow|orange|pink|gr[ea]y|kraft', BAG = new RegExp(String.raw`(?:\b(${HUE}) )?\b(company|generic|die[- ]?cut|plain|stock|house)((?: (?!(?:on|of|in|with|from|by|at|for|and|the|to|is)\b)[\w"'-]{1,14}){0,3}?) (?:sleeve|cover|jacket|bag)\b`, 'i');
const OTHER_BAG = /\b(inner|innersleeves?|lined|poly\w*|plastic|picture|pic|laminated|printed on|artwork|photo|insert|gate[ -]?fold|sticker\w*|stamp\w*|hype|outer|obi|poster|box|cdr?)\b/i;
const OUT = /\bplay(?:s|ed|ing)?\b[^.;]{0,40}\b(?:inside[ -]?(?:to[ -])?out(?:side|wards?)?|from (?:the )?(?:inside|cent(?:er|re)|inner|label|middle)|outwards?)\b|\b(?:inside|cent(?:er|re))[ -]start\b|\bstarts? (?:at|from|on|in|near) (?:the )?(?:cent(?:er|re)|inside|label|inner|middle)\b|\breverse[ -]?(?:cut|grooves?)\b|\b(?:cut|pressed|mastered|grooves?)\b[^.;]{0,24}\b(?:inside[ -](?:to[ -])?out|from (?:the )?(?:inside|cent(?:er|re)) (?:out|to))/i;
const TRACK = /\b([A-P])(\d{1,2})\b/g, face = (s: string) => (/^\d$/.test(s) ? String.fromCharCode(64 + +s) : s).toUpperCase(), split = (s = ''): string[] => { const l = [...s.matchAll(/(-|–|\bto |\bthrough )?\s*(?:sides? )?\b(AA|[A-P]|\d)\b/gi)].map(m => ({ till: !!m[1], x: face(m[2]) })).filter(m => /^(AA|[A-P])$/.test(m.x)); return l.flatMap(({ till, x }, i) => { const a = l[i - 1]?.x.charCodeAt(0), b = x.charCodeAt(0); return till && x.length === 1 && a < b ? Array.from({ length: b - a }, (_, k) => String.fromCharCode(a + k + 1)) : [x]; }); };

export function remarksOf(notes = ''): Remarks {
  const r: Remarks = {}; let flat = false, obi = 0;
  for (const s of notes ? sentences(notes) : []) {
    const other = ELSEWHERE.test(s), no = NOT.test(s);
    if (!other && FOLD.test(s)) { if (NOT_FOLD.test(s)) flat = true; else if (!FOLDED_IN.test(s)) r.fold = true; }
    if (!other && OBI.test(s)) { if (NO_OBI.test(s)) obi |= 1; else if (!PART_OBI.test(s)) obi |= 2; }
    if (!other && !DOUBT.test(s)) for (const m of s.matchAll(SAID)) for (const x of [m[1], m[2], m[5], m[6]].flatMap(split)) (r.speed ??= {})[x] ??= +(m[3] ?? m[4]) as 33 | 45;
    if (!other && !no && !OTHER_BAG.test(s)) { const m = BAG.exec(s); if (m) r.bag ??= bagOf(m); }
    const out = other || no ? null : OUT.exec(s); if (!out) continue;
    // 说的是哪几面、哪几首：先看写在前头的
    const at = [s.slice(0, out.index + out[0].length), s].map(t => { const l = [...t.matchAll(TRACK)].map(m => m[0]); return l.length ? l : [...t.matchAll(FACES)].flatMap(m => split(m[1] ?? m[2])); }).find(l => l.length) ?? []; if (at.length || !/\btracks?\b[^.]{0,12}\d|\bcop(y|ies)\b/i.test(s)) r.out = [...new Set([...r.out ?? [], ...at])];
  }
  // 有的说有、有的说没有：说不准，当没写
  if (obi === 1 || obi === 2) r.obi = obi === 2; if (flat) delete r.fold; if (r.fold) delete r.bag; return r;
}
/** “Generic MCA sleeve”是厂牌的，“plain white sleeve”是素的 */
/** 备注里写明这一版有图片封套 */
export const picturedIn = (notes = '') => sentences(notes).some(x => { const s = x.replace(/^.*\bbut /i, ''); return /\b(picture|pic) (sleeve|cover)s?\b/i.test(s) && !ELSEWHERE.test(s) && !NOT.test(s); });
function bagOf(m: RegExpExecArray): Bag {
  const mid = m[3].trim(), hue = (new RegExp(`\\b(${HUE})\\b`, 'i').exec(mid)?.[1] ?? m[1])?.toLowerCase().replace('gray', 'grey'), rest = mid.replace(new RegExp(`\\b(${HUE}|cardboard|paper|die[- ]?cut|disco|center|centre|hole|cd|lp|single)\\b`, 'gi'), '').trim();
  const kind = /company|stock|house/i.test(m[0]) || /[A-Z]/.test(rest) ? 'house' : /^die/i.test(m[2]) && !hue && !/plain|generic/i.test(mid) ? undefined : 'plain'; return { ...(kind ? { kind } : {}), ...(hue ? { hue } : {}), ...(/die[- ]?cut|\bcent(?:er|re)[- ]?holed?\b/i.test(m.input) ? { cut: true as const } : {}) };
}
/** 只留下认得的几样，写成最短的话；remarksOf 读回来一样 */
export const gist = (r: Remarks): string => [r.fold && 'Gatefold sleeve', r.obi !== undefined && (r.obi ? 'With obi' : 'No obi'), ...Object.entries(r.speed ?? {}).map(([k, v]) => `Side ${k}: ${v} RPM`), r.bag && [r.bag.kind && (r.bag.kind === 'house' ? 'company' : 'plain'), r.bag.hue, r.bag.cut && 'die-cut', 'sleeve'].filter(Boolean).join(' ').replace(/^./, x => x.toUpperCase()), r.out && (r.out.length ? r.out.map(k => `${k.length > 1 && k !== 'AA' ? 'Track' : 'Side'} ${k} plays from the inside out`).join('. ') : 'Plays from the inside out')].filter(Boolean).join('. ');
/** 备注写了哪一面多少转的，照它。两面的碟只写了一面、格式又说两种都有（both），另一面就是另一种；格式只写了一种的，各面都写明才算 */
export function paced(sides: Side[], r: Remarks, both: boolean): Side[] {
  const v = r.speed; if (!v) return sides; const l = sides.map((s, i): 33 | 45 | undefined => v[s.name.toUpperCase()] ?? (s.name === 'AA' ? v.B : undefined) ?? v[String.fromCharCode(65 + i)]), said = l.filter(x => x);
  if (both && sides.length === 2 && said.length === 1) { const i = l.indexOf(undefined); l[i] = said[0] === 33 ? 45 : 33; } else if (!both && (said.length < l.length || new Set(l).size < 2)) return sides;
  return sides.map((s, i) => l[i] ? { ...s, rpm: l[i], told: true as const } : s);
}
/** 格式里自己写的几个字：“Inside-Out Cut (A Side)”“Reverse Groove”“Vertical Cut, Centre Start” */
const cutOf = (text = '') => remarksOf(text.replace(/\binside[ -]out[ -](cut|grooves?)\b|\breverse[ -]playing\b/gi, 'reverse cut')).out;
/** 格式里看得出的：写了侧标；试压片、私印的没有；日本的十二寸单曲，九十年代起几乎都没有 */
export const obiIn = (f: string, year: string): boolean | undefined => /\b(?:no|without|w\/o|minus) obi\b/i.test(f) ? false : OBI.test(f) ? true : /\b(?:test pressing|unofficial release)\b/i.test(f) || !/\bLP\b/.test(f) && +year >= 1990 ? false : undefined;
/** 该不该有侧标。没写明的：日本 1960 年以后的十二寸才算有（整份数据里数过：这些有两三成特意写了“带侧标”，七寸和十寸不到百分之一） */
export const wearsObi = (p: Pick<Pressing, 'obi' | 'country' | 'size' | 'inch' | 'year'>): boolean => p.obi ?? (/日本|japan|^JP$/i.test(p.country) && p.size === 12 && !p.inch && !(+p.year < 1960 && p.year));
/** 要不要画侧标。封面用的是这一版自己的照片时不画：看过 48 张日版 LP，41 张的照片里已经带着真侧标 */
export const obiOf = (p: Pressing): boolean => !(p.coverUrl && p.shots?.length) && wearsObi(p);
/** 标出从里往外刻的面：写了面号的照写的；只写了曲目的，那一面的歌全在里头才算 */
export function turned(sides: Side[], r: Remarks, text?: string): Side[] {
  const o = cutOf(text) ?? r.out; if (!o) return sides;
  return sides.map((s, i) => { const k = String.fromCharCode(65 + i); return s.tracks.length && (!o.length || o.includes(k) || o.includes(s.name) || s.tracks.every((_, j) => o.includes(`${k}${j + 1}`))) ? { ...s, out: true as const } : s; });
}
