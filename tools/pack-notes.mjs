// 备注里写明、格式里没写的（折门封套、侧标、哪一面多少转、装在什么纸袋里、从里往外刻、胶色）收成几个字，补进切片的备注那一列。
// 用法：先 go run tools/dump/*.go … 工作目录 remarks，再 node --max-old-space-size=8000 tools/pack-notes.mjs 工作目录/remarks.tsv 输出.tar，放到 PlaVin-data 仓库 discogs-期号 分支的 vinyl/，改 tools/find.json（"notes": true）；构建时 tools/get-find.mjs 合进切片
// 认法只有一套，在 src/catalog/remarks.ts 和 discogs.ts 的 tintOf，网页读这几个字用的也是它。每条写完都读回来对一遍，对不上的不要。
import { spawnSync } from 'node:child_process';
import { createReadStream, existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
/** row 是切片里的一版（发行号、年份、国家、厂牌、编号、格式、第几份曲目、现有的备注），said 是这一版备注里的原句。返回补上以后的备注，没有要补的就是 undefined */
export function add({ fromRow, noted, tintOf, gist, remarksOf, bagOf, obiOf }, row, said) {
  const p = fromRow(row), had = row[7] ?? '', all = [had, ...said].filter(Boolean).join('\n'), r = remarksOf(all), old = remarksOf(had);
  if (p.packaging !== 'single' || old.fold) delete r.fold; if (p.packaging !== 'single' || r.fold || old.bag || bagOf(p)) delete r.bag; if (old.speed || !p.mixed && new Set(Object.values(r.speed ?? {})).size < 2) delete r.speed; if (old.out) delete r.out; if (old.obi !== undefined || r.obi === obiOf(p)) delete r.obi;
  const now = JSON.stringify(noted(p, had).look), tint = now === JSON.stringify(p.look) ? tintOf(p, said.join('\n')) : undefined, sum = t => JSON.stringify([remarksOf(t), noted(p, t).look]);
  const out = [had, gist(r), tint && tint[0].toUpperCase() + tint.slice(1)].filter(Boolean).join('. '); if (out === had) return;
  const want = { ...old, ...r }, got = remarksOf(out); return Object.keys({ ...want, ...got }).every(k => JSON.stringify(want[k]) === JSON.stringify(got[k])) && (!tint || JSON.stringify(noted(p, out).look) === JSON.stringify(noted(p, tint).look)) && sum(out) !== sum(had) ? out : undefined;
}
async function main() {
  if (existsSync('public/find/notes.txt')) throw new Error('这里的切片已经补过备注：先从 tools/find.json 里去掉备注那一包，删掉 public/find，重跑 tools/get-find.mjs'); const [src, tar] = process.argv.slice(2), { createServer } = await import('vite'), vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
  const tools = Object.assign({}, ...await Promise.all(['catalog/discogs', 'catalog/remarks', 'scene/house'].map(f => vite.ssrLoadModule(`/src/${f}.ts`)))), by = new Map();
  for await (const l of createInterface({ input: createReadStream(src) })) { const c = l.split('\t'); by.set(c[1], c.slice(4)); } console.log(`${by.size} 版有话可看`);
  const out = [], n = {}; let seen = 0;
  for (const f of readdirSync('public/find/a').filter(f => f.endsWith('.z')).sort((a, b) => parseInt(a) - parseInt(b))) {
    const c = gunzipSync(readFileSync(`public/find/a/${f}`)).toString().split('\x02', 11).map(x => x.split('\n'));
    c[3].forEach((id, k) => { const said = by.get(id); if (!said) return; seen++; const row = c.slice(3, 11).map(x => x[k]), t = add(tools, row, said); if (!t) return; out.push(`${parseInt(f)}\t${k}\t${t}`); const r = tools.remarksOf(t); for (const x in r) n[x] = (n[x] ?? 0) + 1; if (JSON.stringify(tools.noted(tools.fromRow(row), t).look) !== JSON.stringify(tools.noted(tools.fromRow(row), row[7]).look)) n.tint = (n.tint ?? 0) + 1; });
  }
  await vite.close(); const dir = mkdtempSync(`${tmpdir()}/notes-`); writeFileSync(`${dir}/notes.z`, gzipSync(out.join('\n'), { level: 9 })); const r = spawnSync('tar', ['--sort=name', '--mtime=@0', '--owner=0', '--group=0', '-cf', tar, '-C', dir, '.'], { stdio: 'inherit' }); if (r.status) process.exit(1); console.log(`对上 ${seen} 版，补了 ${out.length} 版`, n);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
