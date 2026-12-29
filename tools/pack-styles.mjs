// 按风格（City Pop、Shoegaze）逛的索引，写到 public/find/y。先跑 pack-find.mjs，再从整份数据里取风格：go run tools/dump/*.go discogs_YYYYMMDD_releases.xml.gz 工作目录 styles
// 用法：node --max-old-space-size=8000 tools/pack-styles.mjs 工作目录/styles.tsv，再 tar --sort=name --mtime=@0 --owner=0 --group=0 -cf styles-期号.tar -C public/find/y .，放到 PlaVin-data 仓库 discogs-期号 分支的 vinyl/，改 tools/find.json
// names.json：list 是 [风格, 共有几张]，多的在前；by 是每个流派底下最热门的几种（记它在 list 里排第几）。
// <第几种>.z：共有几张、存了几张、各张的号（差值 × 16 + 热门程度）。a/<n>.z：一张专辑是什么风格：几张；各张编号的差值；各有几种；是哪几种。没什么人收藏的不收
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { keyOf, put } from '../src/catalog/words.ts';
import { rowsOf } from './pack-labels.mjs';
/** 打好的包在哪个目录：黑胶在 public/find；做 CD 的时候写 FIND=目录 */
const HOME = process.env.FIND ?? 'public/find';
const BINS = 1024, MOST = 480, POP = 5, SHOW = 14, GENRES = 15;
export function styles(root, tsv, LEAST = 40) {
  const bits = [], { pop, at } = rowsOf(root, (id, i, l) => { bits[i] = parseInt(l[4], 36) || 0; }), by = new Map(), mine = [];
  for (const l of tsv.split('\n')) { const [id, s] = l.split('\t'), row = at.get(id); if (row === undefined || !s) continue; const names = [...new Set(s.split('|').map(x => x === 'Bossanova' ? 'Bossa Nova' : x))]; for (const x of names) { let y = by.get(x); if (!y) by.set(x, y = { name: x, rows: [], hot: new Uint32Array(GENRES) }); y.rows.push(row); if (pop[row] >= POP) for (let g = 0; g < GENRES; g++) if (bits[row] >> g & 1) y.hot[g]++; } if (pop[row] >= POP) mine.push([keyOf(id), names]); }
  rmSync(`${root}/y`, { recursive: true, force: true }); mkdirSync(`${root}/y/a`, { recursive: true }); let bytes = 0; const save = (f, b) => { const z = gzipSync(Buffer.from(b), { level: 9 }); writeFileSync(`${root}/y/${f}.z`, z); bytes += z.length; };
  const list = [...by.values()].filter(x => x.rows.length >= LEAST).sort((a, b) => b.rows.length - a.rows.length), no = new Map(list.map((x, i) => [x.name, i]));
  list.forEach((x, i) => { const kept = x.rows.sort((p, q) => pop[q] - pop[p] || p - q).slice(0, MOST).sort((p, q) => p - q), b = []; let p = 0; put(b, x.rows.length); put(b, kept.length); for (const r of kept) { put(b, (r - p) * 16 + pop[r]); p = r; } save(i, b); });
  const bins = Array.from({ length: BINS }, () => []); for (const [k, names] of mine) { const l = names.map(x => no.get(x)).filter(x => x !== undefined); if (l.length) bins[Math.floor(k / 2) % BINS].push([k, l]); }
  bins.forEach((l, n) => { const b = [], c = [], d = []; let p = 0; for (const [k, s] of l.sort((x, y) => x[0] - y[0])) { put(b, k - p); c.push(s.length); s.forEach(x => put(d, x)); p = k; } const o = []; put(o, l.length); save(`a/${n}`, [...o, ...b, ...c, ...d]); });
  // 一种风格归到它最常见的那个流派
  const top = Array.from({ length: GENRES }, () => []); list.forEach((x, i) => { const g = x.hot.indexOf(Math.max(...x.hot)); if (x.hot[g] >= LEAST) top[g].push([i, x.hot[g]]); });
  writeFileSync(`${root}/y/names.json`, JSON.stringify({ list: list.map(x => [x.name, x.rows.length]), by: top.map(l => l.sort((a, b) => b[1] - a[1]).slice(0, SHOW).map(x => x[0])) }));
  return { n: list.length, albums: mine.length, bytes };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { const r = styles(HOME, readFileSync(process.argv[2], 'utf8')); console.log(`${r.n} 种风格，${r.albums} 张专辑，${(r.bytes / 1e6).toFixed(1)} MB`); }
