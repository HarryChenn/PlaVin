/** 真封底：Cover Art Archive 上的图写明了哪张是封底，不用猜，也能贴进 3D。Discogs 的照片认不准、或者没连 Discogs 时，去那里找这一版的。
 *  MusicBrainz 一次把这张专辑登记过的版本都列出来，带着 Discogs 的版本号、唱片编号和有没有封底。编号一样的再版，封底也一样。
 *  随机看过 60 张热门专辑：打开时先选的那一版，17 张对得上版本号，连编号相同的一起算有 38 张 */
import { codeOf } from './country';
import { getJson, MB, type MbRelease } from './musicbrainz';
import type { Album, Pressing } from './types';

export interface Listed extends MbRelease { relations?: { url?: { resource: string } }[]; 'cover-art-archive'?: { front: boolean; back: boolean; darkened?: boolean; artwork?: boolean; count?: number } }
const plain = (s?: string | null) => (s ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''), LAND: Record<string, string> = { Europe: 'XE', Worldwide: 'XW' }, landOf = (s: string) => LAND[s] ?? codeOf(s);
/** 几张里最像这一版、又有封底的：版本号对上最准，其次条码、编号；编号相同的挑同一个国家、年份近的。sure 是不用再往后翻了。cd：找 CD 的，要的是一整套扫描图，不止封底 */
export function backFrom(l: Listed[], p: Pick<Pressing, 'id' | 'catno' | 'barcode' | 'country' | 'year'>, cd = false): { id: string; sure: boolean } | undefined {
  const nos = p.catno.split(/\s*[,/;]\s*|\s+-\s+/).map(plain).filter(x => x.length > 2 && /\d/.test(x)), bar = plain(p.barcode), land = landOf(p.country), y = parseInt(p.year) || 0; let best: { id: string; n: number } | undefined;
  for (const r of l) {
    const c = r['cover-art-archive']; if (!(cd ? c?.artwork && c.count! > 1 : c?.back) || c!.darkened || !r.media?.some(m => (cd ? /\bCD\b|SACD|HDCD/i : /vinyl|shellac/i).test(m.format ?? ''))) continue;
    const self = r.relations?.some(x => x.url?.resource.endsWith('/release/' + p.id)), code = bar.length > 7 && plain(r.barcode).endsWith(bar.replace(/^0+/, '')), no = r['label-info']?.some(x => nos.includes(plain(x['catalog-number']))); if (!self && !code && !no) continue;
    const n = (self ? 100 : code ? 60 : 40) + (land && r.country === land ? 15 : 0) - (y && r.date ? Math.min(10, Math.abs(parseInt(r.date) - y) / 5) : 5) + (cd ? Math.min(8, c!.count!) : 0); if (!best || n > best.n) best = { id: r.id, n };
  }
  return best && { id: best.id, sure: best.n >= 50 };
}

/** 问到过的记在这台设备上：找到的留一个月，没有的一星期后再问 */
const KEY = 'vinyl-back-1', MOST = 800, today = () => Math.floor(Date.now() / 864e5);
type Row = [pid: string, release: string, day: number]; const rows = (): Row[] => { try { const l = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Row[]; return Array.isArray(l) ? l.filter(x => Array.isArray(x) && /^[\w-]*$/.test(x[1]) && Math.abs(today() - x[2]) < (x[1] ? 30 : 7)) : []; } catch { return []; } };
const keep = (pid: string, id: string) => { try { localStorage.setItem(KEY, JSON.stringify([...rows().filter(x => x[0] !== pid), [pid, id, today()]].slice(-MOST))); } catch { /* 存不下就算了 */ } };
const asked = new Map<string, Promise<{ releases?: Listed[]; 'release-count'?: number }>>(); export const page = (mb: string, off: number) => { const k = `${mb}/${off}`; let p = asked.get(k); if (!p) { asked.set(k, p = getJson(`${MB}/release?release-group=${mb}&inc=labels+media+url-rels&limit=100&offset=${off}&fmt=json`)); p.catch(() => asked.delete(k)); } return p; };
/** 这一版写明是封底的那张图的地址；没有就是没有。装厂牌纸袋的没有封底，不用问 */
export async function knownBack(a: Album, p: Pressing): Promise<string | undefined> {
  if (a.source === 'archive' || a.source === 'musicbrainz' || !a.mb || !/^\d+$/.test(p.id) || p.bare || p.bagUrl || p.bag) return; const url = (id: string) => id ? `https://coverartarchive.org/release/${id}/back-500` : undefined, had = rows().find(x => x[0] === p.id); if (had) return url(had[1]);
  let id = ''; for (let off = 0; off < 300; off += 100) { const r = await page(a.mb, off), b = backFrom(r.releases ?? [], p); if (b && (b.sure || !id)) id = b.id; if (b?.sure || off + 100 >= (r['release-count'] ?? 0)) break; }
  keep(p.id, id); return url(id);
}
