// 按厂牌（Blue Note、ECM）逛的索引，写到 public/find/l：厂牌 → 第几张。先跑 pack-find.mjs，它读打好的切片，不用工作目录。
// 用法：node --max-old-space-size=8000 tools/pack-labels.mjs，再 tar --sort=name --mtime=@0 --owner=0 --group=0 -cf labels-期号.tar -C public/find/l .，放到 PlaVin-data 仓库 discogs-期号 分支的 vinyl/，改 tools/find.json
// 网站上限 1 GB，放不下全部：收有两个以上版本的，和只有一个版本但有不少人收藏的；一家最多留最热门的几百张，少于五张的厂牌不收。
// 一个文件：几家；每家的名字、共有几张、存了几张、占几字节；然后是各家的张号（差值 × 16 + 热门程度）
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
import { binOf, Bytes, folder, put } from '../src/catalog/words.ts';
/** 打好的包在哪个目录：黑胶在 public/find；做 CD 的时候写 FIND=目录 */
const HOME = process.env.FIND ?? 'public/find';
const BINS = 1024, MOST = +(process.env.MOST ?? 480), POP = +(process.env.POP ?? 4), NONE = /^(not on label.*|unknown.*|self[- ]released.*|none|inc\.?|ltd\.?|llc\.?|co\.?|limited|corp\.?)$/i;
/** 一张热门专辑对这家厂牌来说有多热门：只沾一点边的（Depeche Mode 有一个地区版挂着 Motown；麦当娜在台湾由飞碟代理，179 个版本里占一个）往后放。share 是所有版本里这家出的占多少，
 * early 是最早那一年的版本里占多少：Blue Note 首版、后来各家都再版过的，还算 Blue Note 的 */
export const weigh = (pop, share, early) => { const x = Math.max(share, early); return Math.max(0, pop - (x < 0.05 ? 12 : x < 0.2 ? 4 : 0)); };
/** 名单里每张排第几、有多热门（0–15）；each 顺带把每一行交出来 */
export function rowsOf(root, each) {
  const m = JSON.parse(readFileSync(`${root}/meta.json`, 'utf8')), un = f => gunzipSync(readFileSync(`${root}/${f}`)), pop = new Uint8Array(m.rows), at = new Map(); let i = 0;
  for (const f of readdirSync(`${root}/w`)) { const r = new Bytes(un(`w/${f}`)), k = []; for (let n = r.int(); n > 0; n--) { r.text(); r.int(); k.push(r.int()); r.int(); } for (const n of k) for (let j = 0, p = 0; j < n; j++) { const v = r.int(); p += Math.floor(v / 32); pop[p] = Math.max(pop[p], v % 32 >> 1); } }
  for (let k = 0; k * m.per < m.rows; k++) for (const l of un(`r/${k}.z`).toString().split('\n')) { const id = l.slice(0, l.indexOf('\t')); each?.(id, i, l.split('\t')); at.set(id, i++); }
  return { un, pop, at };
}
export function labels(root, t2s, LEAST = 5) {
  const fold = folder(t2s), { un, pop, at } = rowsOf(root);
  const by = new Map(); for (const f of readdirSync(`${root}/a`)) { const c = un(`a/${f}`).toString().split('\x02', 7).map(x => x.split('\n')); let v = 0; c[0].forEach((id, j) => {
    const q = +c[1][j], from = v, to = v += q, row = at.get(id); if (row === undefined) return;
    const first = Math.min(...c[4].slice(from, to).filter(Boolean).map(Number)), old = c[4].slice(from, to).filter(y => +y === first).length, by1 = new Map();
    for (let k = from; k < to; k++) { const had = new Set(); for (const x of (c[6][k] ?? '').split(/,\s+/)) { const key = x && !NONE.test(x) && fold(x); if (!key || had.has(key)) continue; had.add(key); let o = by1.get(key); if (!o) by1.set(key, o = { x, n: 0, old: 0 }); o.n++; if (+c[4][k] === first) o.old++; } }
    for (const [k, o] of by1) { let l = by.get(k); if (!l) by.set(k, l = { n: 0, names: new Map(), rows: [] }); l.n++; l.names.set(o.x, (l.names.get(o.x) ?? 0) + 1); if (q > 1 || pop[row] >= POP) l.rows.push([row, weigh(pop[row], o.n / q, old ? o.old / old : 0)]); }
  }); }
  rmSync(`${root}/l`, { recursive: true, force: true }); mkdirSync(`${root}/l`); const bins = Array.from({ length: BINS }, () => []); let n = 0, hits = 0, bytes = 0;
  for (const [k, l] of by) if (l.n >= LEAST && l.rows.length >= LEAST) bins[binOf(k, BINS)].push([k, l]);
  bins.forEach((x, b) => { /* 一家都没有的也写一个空的，网页去取才不会 404 */ const head = [], body = []; put(head, x.length); for (const [, l] of x.sort((p, q) => p[0] < q[0] ? -1 : 1)) { const u = Buffer.from([...l.names].sort((p, q) => q[1] - p[1])[0][0]), kept = l.rows.sort((p, q) => q[1] - p[1] || p[0] - q[0]).slice(0, MOST).sort((p, q) => p[0] - q[0]), from = body.length; let p = 0; for (const [r, w] of kept) { put(body, (r - p) * 16 + w); p = r; } put(head, u.length); head.push(...u); put(head, l.n); put(head, kept.length); put(head, body.length - from); n++; hits += kept.length; } const z = gzipSync(Buffer.concat([Buffer.from(head), Buffer.from(body)]), { level: 9 }); writeFileSync(`${root}/l/${b}.z`, z); bytes += z.length; });
  return { n, hits, bytes };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { const r = labels(HOME, JSON.parse(readFileSync('src/catalog/t2s.json', 'utf8'))); console.log(`${r.n} 家，${r.hits} 条，${(r.bytes / 1e6).toFixed(1)} MB`); }
