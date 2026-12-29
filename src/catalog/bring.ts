import { type Coded, codedAs, deepAlbum, deepRow, findLoose, pressedAs } from './deep';
import { askLink, discogsToken } from './discogs';
import { leadRow } from './index';
import { CD } from '../medium';
import { fold, type Entry } from './all';
// 从 Discogs 带过来：贴进来的唱片链接、导出的收藏。都写着发行号，名字和编号只用来找到是哪张专辑，最后拿发行号核对，不会认错

/** 要找的一版。words 是链接里的名字，艺人和专辑名连在一起 */
export interface Want { id: string; no?: string; artist?: string; title?: string; words?: string; /** 知道是哪张专辑的，直接去核对 */ album?: string; /** 这一版自己的封面 */ pic?: string; at?: number }
const words = (s: string) => { try { return decodeURIComponent(s).replace(/[-_+]+/g, ' ').trim(); } catch { return s.replace(/[-_+]+/g, ' ').trim(); } };
/** Discogs 的网址：/release/369892-Queen-We-Are-The-Champions、早年的 /Queen-We-Are-The-Champions/release/369892、/master/6649；也认论坛里写的 [r369892]、[m6649] */
export function linkOf(q: string): (Want & { master?: boolean }) | undefined {
  const s = q.trim(), short = /^\[([rm])=?(\d{1,9})\]$/i.exec(s); if (short) return { id: short[2], ...(short[1].toLowerCase() === 'm' ? { master: true } : {}) };
  const m = /\bdiscogs\.com\/(?:[a-z]{2}(?:[-_][a-z]{2})?\/)?(?:sell\/)?(?:([^/?#\s]+)\/)?(release|master)s?\/(?:view\/)?(\d{1,9})(?:-([^/?#\s]*))?/i.exec(s);
  return m ? { id: m[3], words: words(m[4] || m[1] || ''), ...(m[2].toLowerCase() === 'master' ? { master: true } : {}) } : undefined;
}
const bare = (s: string) => s.replace(/\s\(\d+\)(?=$|[,\s])/g, '');
/** 是哪张专辑的哪一版。没有的（不是黑胶、太新、已经删掉）返回空 */
export async function locate(w: Want): Promise<Coded | undefined> {
  const tried = new Set<string>(), check = async (l: Entry[]) => { const some = l.filter(e => !tried.has(e.a.id) && tried.add(e.a.id)); for (let i = 0; i < some.length; i += 4) { const x = (await Promise.all(some.slice(i, i + 4).map(e => pressedAs(e, w.id)))).find(Boolean); if (x) return x; } };
  const a = w.album && await deepRow(w.album), hit = a && await check([{ a, bits: 0, key: '' }]); if (hit) return hit;
  // 没有归到哪张专辑底下的版本，自己就是一张
  const lone = await deepRow('r' + w.id); if (lone) return pressedAs({ a: lone, bits: 0, key: '' }, w.id);
  // 先按编号，名字像的先核对；再按名字
  const title = fold(bare(w.title ?? '')), far = (e: Entry) => { const a = fold(e.a.title); return a === title ? 0 : a && title && (title.includes(a) || a.includes(title)) ? 1 : 2; };
  return await check((await codedAs(w.no ?? '')).sort((a, b) => far(a) - far(b)).slice(0, 12)) ?? check(await findLoose(w.words ?? bare(`${w.artist ?? ''} ${w.title ?? ''}`)));
}
/** 贴的是 Discogs 链接时，它说的那一张 */
export async function findLink(q: string): Promise<Coded[] | undefined> {
  const l = linkOf(q); if (!l) return; const x = l.master ? await lead(l.id) : await locate(l); if (x) return [x]; if (!discogsToken.get()) return [];
  const y = await askLink(l.id, l.master), known = y && !l.master && await locate({ id: l.id, album: y.a.id }); return known ? [known] : y ? [{ e: { a: { ...y.a, pressings: [] }, bits: 0, key: '' }, p: y.p, no: y.p.catno }] : [];
}
/** 专辑的链接：用它的默认版本 */
async function lead(id: string): Promise<Coded | undefined> {
  const a = await deepRow(id), v = a && leadRow((await deepAlbum(id))?.rows ?? [])?.star; return v ? pressedAs({ a, bits: 0, key: '' }, v) : undefined;
}

/** 带引号、引号里能换行的 CSV */
export function table(t: string): string[][] {
  const out: string[][] = []; let row: string[] = [], s = '', q = false; t = t.replace(/^\uFEFF/, '');
  for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c !== '"') s += c; else if (t[i + 1] === '"') { s += c; i++; } else q = false; } else if (c === '"' && !s) q = true; else if (c === ',') { row.push(s); s = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(s); s = ''; if (row.some(Boolean)) out.push(row); row = []; } else s += c; }
  row.push(s); if (row.some(Boolean)) out.push(row); return out;
}
/** Format 一栏：“LP, Album, RE”“2xLP”“7", EP”是黑胶，“CD, EP”“Cass”不是 */
const VINYL = /(?:^|[+;,]\s*)(?:\d+x)?(?:LP|Vinyl|Flexi|Shellac|Lathe|Acetate|\d+(?:[.½¼¾]\d*)?")/i, /** CDr 不算 */ DISCS = /(?:^|[+;,]\s*)(?:\d+x)?(?:CD|SACD|Hybrid)\b/i;
/** Discogs 导出的收藏：列按名字找。不是这种文件就是空的；other 是 CD、磁带这些 */
export function wanted(t: string, cd = CD): { list: Want[]; other: number } | undefined {
  const [head, ...rows] = table(t), at = (n: string) => head?.findIndex(x => x.trim().toLowerCase() === n) ?? -1, id = at('release_id'), [no, artist, title, format, added] = ['catalog#', 'artist', 'title', 'format', 'date added'].map(at); if (id < 0) return;
  const seen = new Set<string>(), all = rows.filter(r => /^\d+$/.test(r[id]?.trim() ?? '') && !seen.has(r[id]) && seen.add(r[id])), list = all.filter(r => !r[format]?.trim() || (cd ? DISCS : VINYL).test(r[format]));
  return { other: all.length - list.length, list: list.map(r => ({ id: r[id].trim(), no: r[no] || undefined, artist: r[artist] ?? '', title: r[title] ?? '', at: Date.parse((r[added] ?? '').replace(' ', 'T')) || undefined })) };
}
/** 选进来的文件：CSV，或者装着它的 zip */
export async function textOf(f: Blob): Promise<string> {
  const b = new DataView(await f.arrayBuffer()); if (b.byteLength < 30 || b.getUint32(0, true) !== 0x04034b50) return f.text();
  // 从末尾的目录里读第一个文件在哪、多长
  let e = b.byteLength - 22; while (e > 0 && b.getUint32(e, true) !== 0x06054b50) e--; const d = b.getUint32(e + 16, true), way = b.getUint16(d + 10, true), size = b.getUint32(d + 20, true), at = b.getUint32(d + 42, true), from = at + 30 + b.getUint16(at + 26, true) + b.getUint16(at + 28, true), raw = f.slice(from, from + size);
  return way ? new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : raw.text();
}
