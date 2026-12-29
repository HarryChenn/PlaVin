import { adopt, type Entry, fold, keep, state } from './all';
import { type Coded, deepAlbum, deepRow, findBars, findCodes, findDeep } from './deep';
import { CD } from '../medium';
import { cdFromDump } from '../cd/parse';
import { discogsToken, fromDump, listBarcode, searchDiscogs } from './discogs';
import { listed } from './musicbrainz';
import { picks } from './picks';
import { tongues } from './words';
import type { Album } from './types';
// 照着封底的条码找到手里那一版

/** 条码的最后一位是前面算出来的，打错一位多半能看出来 */
const last = (d: string) => String((10 - [...d].reverse().reduce((n, x, i) => n + +x * (i % 2 ? 1 : 3), 0) % 10) % 10);
/** 打的是不是条码：12 位（美国、加拿大）或 13 位数字，空格、横线不算。八十年代的美国封套常把最后一位省了不印，补上再找。ok 是最后一位对得上 */
export function barcodeOf(q: string): { code: string; ok: boolean } | undefined {
  const d = q.normalize('NFKC').replace(/[\s.·-]/g, '').replace(/^0(?=\d{13}$)/, ''); if (!/^\d{11,13}$/.test(d)) return;
  const code = d.length === 11 ? d + last(d) : d; return { code, ok: last(code.slice(0, -1)) === code.at(-1) };
}
export interface Scanned { /** 对到了哪一版 */ l: Coded[]; /** 只知道是哪张专辑 */ more: Album[] }
const kept = new Map<string, Promise<Scanned>>();
/** 先查自己的索引，不用登录。没有的：连了 Discogs 就问它（可能是这期数据以后才登记的），没连就问 MusicBrainz 是哪张、什么编号，再拿编号到自己的数据里对出是哪一版 */
export function findBarcode(code: string): Promise<Scanned> {
  const k = code + !!discogsToken.get(), had = kept.get(k); if (had) return had; const p = byPicks(code).then(async l => l.length ? l : findBars(code.padStart(13, '0')).catch(() => [])).then(l => l.length ? { l, more: [] } : discogsToken.get() ? viaDiscogs(code) : viaMusicBrainz(code)); kept.set(k, p); p.catch(() => kept.delete(k)); return p;
}
/** 精选唱片自己带着条码，不用上网 */
async function byPicks(code: string): Promise<Coded[]> {
  const bare = (s: string) => barcodeOf(s)?.code.replace(/^0+/, ''), k = bare(code); return (await picks().catch(() => [])).flatMap(a => { const p = a.pressings.find(p => p.barcode && bare(p.barcode) === k); return p ? [{ e: { a, bits: 0, key: '' }, no: p.catno, p }] : []; });
}
async function viaDiscogs(code: string): Promise<Scanned> {
  const l = (await Promise.all((await listBarcode(code)).map(async ({ album, id }): Promise<Coded[]> => {
    const a = await deepRow(album), d = a && await deepAlbum(album), v = d?.rows.find(r => r[0] === id); return v ? [{ e: { a: a!, bits: 0, key: '' }, no: v[4], p: (CD ? cdFromDump : fromDump)(v, d!.lists[+v[6]]) }] : [];
  }).map(p => p.catch(() => [])))).flat(), ids = new Set<string>();
  return l.length ? { l: l.filter(x => !ids.has(x.e.a.id) && ids.add(x.e.a.id)), more: [] } : { l: [], more: await searchDiscogs(code) };
}
async function viaMusicBrainz(code: string): Promise<Scanned> {
  const got = await listed(code), l: Coded[] = [], more: Album[] = [];
  for (const { a, nos } of got) {
    const same = (e: Entry) => tongues(e.a.title).some(t => { const x = fold(t), y = fold(a.title); return !!x && !!y && (x.includes(y) || y.includes(x)); });
    const hit = (await Promise.all(nos.map(n => findCodes(n).catch(() => [])))).flat().find(x => same(x.e));
    if (hit) { if (!l.some(x => x.e.a.id === hit.e.a.id)) l.push(hit); continue; }
    more.push(...adopt([a], [...state.list, ...keep(await findDeep(`${a.artist} ${a.title}`).catch(() => []))]));
  }
  // 条码是 CD 的：同名专辑出过黑胶才列
  return { l, more: [...new Set(more)].filter(a => (a.source === 'discogs' || got.some(g => g.vinyl && g.a.id === a.id)) && !l.some(x => x.e.a === a)) };
}
