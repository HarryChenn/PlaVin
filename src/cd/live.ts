import type { Pressing, Side, Track } from '../catalog/types';
import { cdFromDump } from './parse';
/** 不从自己的资料来的 CD：连着 Discogs 时它的接口给的、MusicBrainz 登记的、只有曲目没有版本的。都先写成整份数据里那种格式，再走同一条路认 */
export interface Format { name: string; qty: string; text?: string; descriptions?: string[] }
export interface Row { position: string; type_: string; title: string; duration: string; sub_tracks?: Row[]; artists?: { name: string; anv?: string; join?: string }[] }
interface Base { id: string; year: string; country: string; label: string; catno: string }
/** 自己刻的 CDr 不算 */
export const isCd = (l?: { name: string }[]) => !l?.length || l.some(f => /^(?:CD|SACD|Hybrid)$/.test(f.name));
const tidy = (s = '') => s.replace(/[|;\n\t]+/g, ' ').trim();
/** 和 tools/dump/cd.go 写的一样：“张数|说明|类型”，SACD 前面 $、Hybrid 前面 %，同一套里别的东西“+张数|名字|说明|类型” */
export const cdLine = (l: Format[]) => l.map(f => { const mark = { CD: '', SACD: '$', Hybrid: '%' }[f.name]; return `${mark ?? '+'}${Math.max(1, +f.qty || 1)}|${mark === undefined ? tidy(f.name) + '|' : ''}${tidy(f.text)}|${(f.descriptions ?? []).map(d => tidy(d.replaceAll(',', ''))).join(',')}`; }).join(';');
const by = (t: Row) => t.artists?.map((a, i, l) => (a.anv || a.name.replace(/ \(\d+\)$/, '')) + (i < l.length - 1 ? ` ${a.join || ','} `.replace(' , ', ', ') : '')).join('') ?? '';
export const cdRows = (l: Row[]): string[][] => l.flatMap(t => [[t.type_ === 'heading' ? '' : t.position, t.title, t.duration, by(t)], ...(t.sub_tracks ?? []).map(s => ['>' + s.position, s.title, s.duration, by(s)])]);
/** notes 里只有提到包装的那几个词有用，整段交给它也认得出来 */
export const cdPressing = (b: Base, l: Format[], rows: string[][] = [], notes = ''): Pressing => { const p = cdFromDump([b.id, b.year, b.country, b.label, b.catno, cdLine(l), '', notes], rows); return rows.length ? p : { ...p, sides: [] }; };

/** MusicBrainz 上的格式名：8cm CD、Enhanced CD、SHM-CD、Hybrid SACD、CD-R……VCD 是影碟，不算 */
export const isMbCd = (f = '') => /(?:^|[\s-])(?:SA|HD)?CD(?=$|[\s(-])|DualDisc/i.test(f);
export const mbFormats = (names: string[], pack = '', note = ''): Format[] => names.map((f, i) => ({ name: /SACD/i.test(f) ? /hybrid/i.test(f) ? 'Hybrid' : 'SACD' : isMbCd(f) ? 'CD' : f, qty: '1', text: i ? '' : [/^(?:none|other)$/i.test(pack) ? '' : pack, note].filter(Boolean).join(', '), descriptions: /8cm|mini/i.test(f) ? ['Mini'] : [] }));
const clock = (s: number) => s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : '';
export const mbRows = (media: { tracks?: { title: string; number: string; length?: number | null }[] }[]) => media.flatMap((m, i) => (m.tracks ?? []).map((t, k) => [media.length > 1 ? `${i + 1}-${k + 1}` : String(k + 1), t.title, clock(Math.round((t.length ?? 0) / 1000)), '']));

/** 一张 CD 最多放 80 分钟：不知道有几张时按这个分，知道的按张数分匀 */
export function cdSides(ts: Track[], discs = 0): Side[] {
  const total = ts.reduce((n, t) => n + t.duration, 0), n = discs || Math.max(1, Math.ceil(total / 4800)), out: Side[] = Array.from({ length: n * 2 }, (_, i) => ({ name: i % 2 ? '' : `${i / 2 + 1}`, tracks: [] })); let at = 0, last = 0;
  for (const t of ts) { if (at) last = Math.max(last, Math.min(n - 1, Math.floor((at + t.duration / 2) / (total / n)))); out[last * 2].tracks.push(t); at += t.duration; } return out;
}
/** 只知道曲目的专辑：当作塑料盒装的普通 CD */
export const cdStandard = (ts: Track[], year: string): Pressing => { const sides = cdSides(ts); return { ...cdFromDump(['cd', year, '', '', '', `${sides.length / 2}||`]), sides }; };
