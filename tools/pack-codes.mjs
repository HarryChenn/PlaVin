// 按编号（SHVL 804、BLP 1577）找唱片的索引，写到 public/find/c：编号 → 第几张。先跑 pack-find.mjs，它读打好的切片，不用工作目录。
// 用法：node --max-old-space-size=8000 tools/pack-codes.mjs，再 tar --sort=name --mtime=@0 --owner=0 --group=0 -cf codes-期号.tar -C public/find/c .，放到 PlaVin-data 仓库 discogs-期号 分支的 vinyl/，改 tools/find.json
// 网站上限 1 GB，放不下全部：收有两个以上版本的，和只有一个版本但有人收藏的。一个文件：几条；各条的记号（差值）；各条是第几张（三个字节分三列，好压）。同一个编号里热门的在前。
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
import { Bytes, codesOf, put, SLOT, slotOf } from '../src/catalog/words.ts';
/** 打好的包在哪个目录：黑胶在 public/find；做 CD 的时候写 FIND=目录 */
const HOME = process.env.FIND ?? 'public/find';
/** 同一个编号最多记几张：1001 这样的谁家都有 */
const SAME = 40;
/** 每张专辑是名单里的第几张、有多热门 */
export function ranked(root) {
  const m = JSON.parse(readFileSync(`${root}/meta.json`, 'utf8')), un = f => gunzipSync(readFileSync(`${root}/${f}`)), pop = new Uint8Array(m.rows), at = new Map(); let i = 0;
  // 热门程度记在词的索引里
  for (const f of readdirSync(`${root}/w`)) { const r = new Bytes(un(`w/${f}`)), k = []; for (let n = r.int(); n > 0; n--) { r.text(); r.int(); k.push(r.int()); r.int(); } for (const n of k) for (let j = 0, p = 0; j < n; j++) { const v = r.int(); p += Math.floor(v / 32); pop[p] = Math.max(pop[p], v % 32 >> 1); } }
  for (let k = 0; k * m.per < m.rows; k++) for (const l of un(`r/${k}.z`).toString().split('\n')) at.set(l.slice(0, l.indexOf('\t')), i++);
  return { at, pop, un };
}
export function codes(root) {
  const { at, pop, un } = ranked(root); let n = 0, bytes = 0;
  const slots = Array.from({ length: SLOT }, () => []); for (const f of readdirSync(`${root}/a`)) { const c = un(`a/${f}`).toString().split('\x02', 8).map(x => x.split('\n')); let v = 0; c[0].forEach((id, j) => { const q = +c[1][j], to = v + q, row = at.get(id), all = new Set(); for (; v < to; v++) for (const x of codesOf(c[7][v] ?? '')) all.add(x); if (row === undefined || q < 2 && pop[row] < 2) return; for (const x of all) { const [s, mark] = slotOf(x); slots[s].push([mark, row]); } }); }
  rmSync(`${root}/c`, { recursive: true, force: true }); mkdirSync(`${root}/c`);
  slots.forEach((l, s) => { let same = 0, last = -1; l.sort((x, y) => x[0] - y[0] || pop[y[1]] - pop[x[1]] || x[1] - y[1]); l = l.filter(([k]) => { same = k === last ? same + 1 : 0; last = k; return same < SAME; }); if (!l.length) return; const o = []; put(o, l.length); let p = 0; for (const [k] of l) { put(o, k - p); p = k; } for (const d of [16, 8, 0]) for (const [, r] of l) o.push(r >> d & 255); const z = gzipSync(Buffer.from(o), { level: 9 }); writeFileSync(`${root}/c/${s}.z`, z); n += l.length; bytes += z.length; });
  return { n, bytes };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { const { n, bytes } = codes(HOME); console.log(`${n} 条，${(bytes / 1e6).toFixed(1)} MB`); }
