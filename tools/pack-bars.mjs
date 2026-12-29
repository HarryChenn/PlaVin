// 按封底的条码找唱片的索引，写到 public/find/b：条码 → 第几张的第几版。先跑 pack-find.mjs（要它的名单和切片），条码由 go run tools/dump/*.go … barcodes 取出来。
// 用法：node --max-old-space-size=8000 tools/pack-bars.mjs 工作目录/bars.tsv，再 tar --sort=name --mtime=@0 --owner=0 --group=0 -cf bars-期号.tar -C public/find/b .，放到 PlaVin-data 仓库 discogs-期号 分支的 vinyl/，改 tools/find.json
// 同一张专辑几个版本用同一个条码的，记最早的那版。一个文件：几条；各条的记号（差值）；各条是第几张（三个字节分三列，好压）；各条是第几版。同一个条码里热门的在前。
import { createReadStream, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { barAt, put, SLOT } from '../src/catalog/words.ts';
import { ranked } from './pack-codes.mjs';
/** 打好的包在哪个目录：黑胶在 public/find；做 CD 的时候写 FIND=目录 */
const HOME = process.env.FIND ?? 'public/find';
/** 同一个条码最多记几张：有的厂牌一个条码印在所有唱片上 */
const SAME = 12;
/** list：一行一个 [专辑编号, 发行号, 13 位条码] */
export async function bars(root, list) {
  const { at, pop, un } = ranked(root), by = new Map(); for await (const [id, rel, code] of list) { const l = by.get(id); if (l) l.push(rel, code); else by.set(id, [rel, code]); }
  const slots = Array.from({ length: SLOT }, () => []); let n = 0, bytes = 0, lost = 0;
  for (const f of readdirSync(`${root}/a`)) { const c = un(`a/${f}`).toString().split('\x02', 4).map(x => x.split('\n')); let v = 0; c[0].forEach((id, j) => { const from = v, l = by.get(id), row = at.get(id); v += +c[1][j]; if (!l) return; if (row === undefined) { lost += l.length / 2; return; } const nth = new Map(c[3].slice(from, v).map((r, k) => [r, k])), first = new Map(); for (let k = 0; k < l.length; k += 2) { const x = nth.get(l[k]); if (x !== undefined && !(first.get(l[k + 1]) <= x)) first.set(l[k + 1], x); } for (const [code, x] of first) { const [s, mark] = barAt(code); slots[s].push([mark, row, x]); } }); }
  rmSync(`${root}/b`, { recursive: true, force: true }); mkdirSync(`${root}/b`);
  slots.forEach((l, s) => { let same = 0, last = -1; l.sort((x, y) => x[0] - y[0] || pop[y[1]] - pop[x[1]] || x[1] - y[1]); l = l.filter(([k]) => { same = k === last ? same + 1 : 0; last = k; return same < SAME; }); if (!l.length) return; const o = []; put(o, l.length); let p = 0; for (const [k] of l) { put(o, k - p); p = k; } for (const d of [16, 8, 0]) for (const [, r] of l) o.push(r >> d & 255); for (const [, , x] of l) put(o, x); const z = gzipSync(Buffer.from(o), { level: 9 }); writeFileSync(`${root}/b/${s}.z`, z); n += l.length; bytes += z.length; });
  return { n, bytes, lost };
}
async function* read(f) { for await (const l of createInterface({ input: createReadStream(f), crlfDelay: Infinity })) if (l) yield l.split('\t'); }
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { const { n, bytes, lost } = await bars(HOME, read(process.argv[2])); console.log(`${n} 条，${(bytes / 1e6).toFixed(1)} MB，名单里没有的 ${lost} 条`); }
