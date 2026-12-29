import type { CdCase, CdSpec, Pressing, Side, Track } from '../catalog/types';
/** Discogs 整份数据里 CD 的一行 → 版本。格式写法见 tools/dump/cd.go：CD 是“张数|说明|类型,类型”，SACD 前面加 $，Hybrid 加 %，同一套里别的东西是“+张数|名字|说明|类型” */
interface Item { mark: string; n: number; name: string; text: string; tags: string[] }
export const itemsOf = (f: string): Item[] => f.split(';').filter(Boolean).map(x => { const mark = /^[$%+]/.exec(x)?.[0] ?? '', l = x.slice(mark.length).split('|'), [n, a = '', b = '', c = ''] = l; return mark === '+' ? { mark, n: +n || 1, name: a, text: b, tags: c.split(',').filter(Boolean) } : { mark, n: +n || 1, name: 'CD', text: a, tags: b.split(',').filter(Boolean) }; });

/** 装在什么里。先看格式说明，再看备注；越具体的越靠前 */
const CASES: [CdCase, RegExp][] = [
  ['mini', /\bmini[- ]?lp\b|\bpaper ?sleeve collection\b|紙ジャケ|\blp[- ]?(?:style |replica )?(?:mini )?(?:sleeve|replica)|\bvinyl replica\b/i],
  ['snap', /\bsnap[- ]?pack\b|\btanzaku\b|短冊|\b3["”]? ?snap/i],
  ['book', /\bdigi ?book|\bhard ?(?:cover|back)|\bmedia ?book|\bear ?book|\bbook(?:let)? (?:style|format|case)|\bbound book|(?:^|, )book(?=,|$)/i],
  ['digipak', /\bdigi[- ]?pa(?:c|k|ck)s?\b|\bdigi[- ]?file|\bdigifile|\beco[- ]?pac?k|\bgatefold digi|(?:^|, )digi(?=,|$)/i],
  ['card', /\bcard(?:board)?[- ]?(?:sleeve|wallet|cover|case|slip(?! ?case)|jacket)|(?:^|, )card(?:board)?(?=,|$)|\bcarboard sleeve|\bcardsleeve|\bdigi[- ]?sleeve|\bgatefold(?: (?:sleeve|cover|card\w*|wallet))?\b|\bwallet\b|\bjakebox|\bsoftpack/i],
  ['paper', /\bpaper[- ]?(?:sleeve|wallet)|\bplastic sleeve|\bpvc (?:sleeve|wallet)/i],
  ['fat', /\b(?:fat|double|2 ?cd|multi)[- ]?(?:jewel|box|case)|\bfatbox/i],
  ['slim', /\bslim(?:line|case)?\b|\bmaxi[- ]?(?:single )?case/i],
  ['box', /\bbox ?set\b|\bclam ?shell|\btin\b|\bwooden box|\bbox\b(?! ?\w*case)/i],
  ['jewel', /\bjewel/i],
];
/** 美国早年的长条外盒（longbox）里头照样是塑料盒，不是套装盒 */
const LONG = /\blong[- ]?box\b/i;
export const caseIn = (t: string): CdCase | undefined => { const s = t.replace(/\blong[- ]?box\b/gi, ''); return CASES.find(([, r]) => r.test(s))?.[0]; };
export const TECH: [string, RegExp][] = [['SHM-SACD', /\bshm[- ]?sacd/i], ['SHM-CD', /\bshm[- ]?cd/i], ['Blu-spec CD2', /\bblu[- ]?spec ?cd ?2|\bbscd ?2/i], ['Blu-spec CD', /\bblu[- ]?spec(?! ?cd ?2)/i], ['UHQCD', /\buhq ?cd/i], ['HQCD', /\bhq ?cd|\bhi ?quality ?cd/i], ['K2HD', /\bk2 ?hd/i], ['XRCD', /\bxrcd/i], ['HDCD', /\bhdcd\b/i], ['MQA-CD', /\bmqa/i]];
const HUE = /\b(clear|transparent|black|white|gr[ae]y|red|blue|yellow|green)[- ](?:cd |disc |inner )?tray/i;
/** 八十年代的盒子托盘是灰的、黑的，1993 年前后透明的托盘才普遍 */
export function specOf(f: string, notes = '', year = 0, land = 'Japan'): { cd: CdSpec; discs: number; assumed: string[] } {
  const l = itemsOf(f), cds = l.filter(x => x.mark !== '+'), all = l.map(x => x.text).join(', '), tags = new Set(l.flatMap(x => x.tags)), told = /^(?:.*\W)?([2-9]|1\d) ?x? ?cds?\b/i.exec(all), qty = cds.reduce((n, x) => n + x.n, 0), /* 张数那格填了 1，说明里写着 2CD */ discs = Math.max(1, Math.min(60, qty < 2 && told ? +told[1] : qty)), assumed: string[] = [];
  const small = tags.has('Mini') || /\b(?:3 ?(?:["”]|inch)|8 ?cm|mini[- ]?(?:cd|disc))/i.test(all), boxed = l.some(x => x.mark === '+' && /box set/i.test(x.name)), single = tags.has('Single') || tags.has('Maxi-Single');
  let kind = caseIn(all) ?? (boxed ? 'box' : undefined) ?? caseIn(notes) ?? (LONG.test(`${all} ${notes}`) ? 'jewel' : undefined); /* 日本的八厘米单曲装在长条的短冊里，别处的不是 */ const strip = small && single && /japan/i.test(land); if (kind === 'card' && strip) kind = 'snap'; /* 日本说的 Paper Sleeve 是“紙ジャケ”：照黑胶封套缩小的硬纸套 */ if (kind === 'paper' && /japan/i.test(land)) kind = 'mini'; if (boxed && kind && kind !== 'box' && discs > 2) kind = 'box';
  if (!kind) { assumed.push('包装'); kind = strip ? 'snap' : discs > 4 ? 'box' : discs > 2 ? 'fat' : single && !small ? 'slim' : 'jewel'; }
  if (kind === 'jewel' && discs > 2) kind = 'fat'; const cd: CdSpec = { kind: cds.some(x => x.mark === '%') || tags.has('Hybrid') ? 'hybrid' : cds.some(x => x.mark === '$') ? 'sacd' : 'cd', case: kind };
  if (small) cd.small = true; if (/\bgold (?:cd|disc|plated)|\b24[- ]?(?:k|kt|karat)\b/i.test(`${all} ${notes}`)) cd.gold = true;
  const tech = TECH.filter(([, r]) => r.test(all) || [...tags].some(t => r.test(t))).map(x => x[0]); if (tech.length) cd.tech = tech; const tray = HUE.exec(`${all} ${notes}`)?.[1]?.toLowerCase(); if (tray) cd.tray = tray === 'transparent' ? 'clear' : tray.replace('gray', 'grey'); else if (kind === 'snap') cd.tray = 'white'; else if (year) cd.tray = year < 1988 ? 'grey' : year < 1995 ? 'black' : 'clear';
  const pages = +(/(\d+)[- ]?(?:page|pg|pp)/i.exec(`${all} ${notes}`)?.[1] ?? 0); if (pages) cd.pages = pages; if (/\bgatefold|\btri[- ]?fold|\bfold[- ]?out (?:sleeve|cover)/i.test(`${all} ${notes}`)) cd.fold = true;
  const extra = [...new Set(l.filter(x => x.mark === '+' && !/box set|all media/i.test(x.name)).map(x => x.n > 1 ? `${x.n} × ${x.name}` : x.name))]; if (extra.length) cd.extra = extra; return { cd, discs, assumed };
}

/** 同一套里别的东西上的曲目，和增强碟里的录像 */
const ELSEWHERE = /^(?:DVD|BD|BR|Blu|LP|MC|MP3|VHS|USB|File|Video|Vid|V\d|Data|ROM|Enh)/i;
export const sec = (d = '') => { const l = d.split(/[:.]/).map(Number); if (!d || l.some(x => !Number.isFinite(x))) return 0; const s = l.length > 3 ? 0 : l.reduce((n, x) => n * 60 + x, 0); return s > 0 && s < 6000 ? s : 0; };
/** 一行曲目：位置、曲名、时长、艺人；位置前面有 > 的是上一行里的一段 */
export function discsOf(list: string[][], discs = 1): Side[] {
  interface Row { at: string; title: string; len: number; by?: string; head?: string }
  const flat: Row[] = []; let head = '', group = false; const any = list.some(t => t[0] && t[0] !== '>');
  for (let i = 0; i < list.length; i++) {
    const [at, title, d, by] = list[i]; if (at[0] === '>') continue; const subs: string[][] = []; while (list[i + 1]?.[0][0] === '>') subs.push(list[++i]);
    if (subs.length) {
      // 一部作品里的几段：各有各的号就各算一首，都没有号的整部是一首
      const own = subs.filter(s => s[0].length > 1), whole = !own.length || !!at && own.every(s => /^\d+(?:[-.]\d+)?[a-z]$/.test(s[0].slice(1)) || s[0].slice(1).startsWith(at + '.')); head = ''; group = false;
      if (whole) flat.push({ at: at || own[0]?.[0].slice(1) || '', title, len: sec(d) || subs.reduce((n, s) => n + sec(s[2]), 0), by }); else for (const s of own) flat.push({ at: s[0].slice(1), title: s[1], len: sec(s[2]), by: s[3] || by, head: title });
    } else if (!at && any) { head = /^(?:(?:cd|disc|disk|disque)\b.{0,6}|\P{L}*)$/iu.test(title.trim()) ? '' : title.replace(/\s*:$/, ''); group = true; flat.push({ at: '#', title, len: 0 }); } else flat.push({ at, title, len: sec(d), by, head: group && head ? head : undefined });
  }
  const rows = flat.filter(r => !ELSEWHERE.test(r.at) || /^(?:DVD|BD)/i.test(r.at) && !flat.some(x => /^(?:CD|\d)/i.test(x.at))), out: Side[] = [], put = (k: number, r: Row, n: number) => { while (out.length <= k * 2 + 1) out.push({ name: out.length % 2 ? '' : `${out.length / 2 + 1}`, tracks: [] }); const t: Track = { id: `${r.at || n + 1}-${r.title}`, title: r.title, duration: r.len || 210 }; if (r.head) t.head = r.head; if (!r.len) t.assumed = true; if (r.by) t.by = r.by; out[k * 2].tracks.push(t); };
  // “1-1”“CD2-3”“2.04”：前面是第几张。只有一张碟时，“1-1”的前一个数没有意义
  const pair = (s: string) => /^(?:SA)?(?:CD|DISC|DISK|D)?[ .-]*(\d{1,2}|[A-Z])[ ]?[-–.:/][ ]?(\d{1,3})[a-z]?$/i.exec(s) ?? /^(?:CD|DISC) ?(\d{1,2})[ -](\d{1,3})$/i.exec(s), real = rows.filter(r => r.at !== '#'), two = real.filter(r => pair(r.at)).length > real.length * 0.7;
  const names: string[] = []; let k = 0, last = 0, seen = 0; const cut = rows.some((r, i) => r.at === '#' && i > 0);
  for (const r of rows) {
    if (r.at === '#') continue; const m = pair(r.at); if (two) { const key = m?.[1].toUpperCase() ?? names.at(-1) ?? '1'; let i = names.indexOf(key); if (i < 0) { names.push(key); i = names.length - 1; } put(discs < 2 ? 0 : i, r, seen++); continue; }
    // 只写了数字：又从 1 数起，就是下一张
    const n = parseInt(r.at) || 0; if (n === 1 && last >= 1 && (discs > 1 || cut) && k + 1 < Math.max(discs, 1)) k++; if (n) last = n; put(k, r, seen++);
  }
  while (out.length < discs * 2) out.push({ name: out.length % 2 ? '' : `${out.length / 2 + 1}`, tracks: [] });
  const ts = out[0]?.tracks ?? []; return discs > 1 && ts.length >= discs && out.every((x, i) => !i || !x.tracks.length) ? spread(ts, rows.filter(r => r.at !== '#').map(r => r.at), discs, out) : out;
}
/** 几张碟的曲目接着往下数，没写在哪儿换碟：有 A、B 的照字母，没有的按时长分匀 */
function spread(ts: Track[], at: string[], discs: number, out: Side[]): Side[] {
  const key = at.map(x => /^([A-Z])\d/.exec(x)?.[1] ?? ''), u = [...new Set(key)], total = ts.reduce((n, t) => n + t.duration, 0); let on = 0;
  const of = ts.map((t, i) => { if (u.length === discs && key.every(Boolean)) return u.indexOf(key[i]); const mid = on + t.duration / 2; on += t.duration; return Math.min(discs - 1, Math.floor(mid / total * discs)); });
  return out.map((s, k) => k % 2 ? s : { ...s, tracks: ts.filter((_, i) => of[i] === k / 2) });
}
/** 名单里的一行 → CD 的一个版本 */
export function cdFromDump([id, year, country, label, catno, f = '', , notes = '']: string[], list: string[][] = []): Pressing {
  const { cd, discs, assumed } = specOf(f, notes, +year.slice(0, 4) || 0, country), l = itemsOf(f), sides = discsOf(list, discs), n = Math.max(discs, sides.length / 2), none = /^not on label/i.test(label), own = /self[- ]released/i.test(label), tags = [...new Set(l.filter(x => x.mark !== '+').flatMap(x => [...x.tags, ...x.text.split(/,\s*/)]))].filter(Boolean);
  return { id, year, country, label: none ? '' : label, catno: /^none$/i.test(catno) ? '' : catno, cd, ...(none ? { indie: own ? 'self' as const : 'none' as const } : {}), size: 12, rpm: 33, weight: 140, look: { style: 'black', colors: ['#0c0c0d'], opacity: 1, text: '' }, packaging: cd.case === 'box' ? 'box' : cd.fold ? 'gatefold' : 'single', inner: 'white', obi: obiIn(country, notes, tags), notes: `${n > 1 ? `${n} × ` : ''}${tags.join(', ')}`, sides, ...(assumed.length ? { assumed } : {}) };
}
/** 日本版的塑料盒几乎都有侧标；备注说有的也算 */
const obiIn = (land: string, notes: string, tags: string[]) => /\bobi\b/i.test(notes) || land === 'Japan' && !tags.some(t => /promo|unofficial|club/i.test(t));
