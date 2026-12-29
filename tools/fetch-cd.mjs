// 取 Discogs 上 CD 专辑有多少人收藏（整份数据里没有），给搜索排序和“全部专辑”的先后用：DISCOGS_TOKEN=… node tools/fetch-cd.mjs 缓存目录（云端由代理带 token）
// 可以随时停，再跑会接着取。先取收藏多的，再一层层往下。先出黑胶后出 CD 的专辑不在这里，它们的人数 tools/fetch-all.mjs 已经取过。
import { appendFileSync, createWriteStream, existsSync, mkdirSync, readFileSync } from 'node:fs';
const dir = process.argv[2]; mkdirSync(dir, { recursive: true }); const log = `${dir}/done.txt`, sleep = ms => new Promise(r => setTimeout(r, ms)), auth = process.env.DISCOGS_TOKEN ? { Authorization: `Discogs token=${process.env.DISCOGS_TOKEN}` } : {};
const done = new Map((existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').filter(Boolean) : []).map(l => { const [k, n, have] = l.split('\t'); return [k, { n: +n, have: +have }]; })), out = createWriteStream(`${dir}/rows.ndjson`, { flags: 'a' });
let next = 0, count = 0; const turn = async () => { const t = Math.max(Date.now(), next); next = t + 1080; await sleep(t - Date.now()); };
async function page(q, p) {
  const key = `${q}|${p}`; if (done.has(key)) return done.get(key);
  for (let i = 0; i < 20; i++) {
    await turn(); const r = await fetch(`https://api.discogs.com/database/search?type=master&format=CD&sort=have&sort_order=desc&per_page=100&page=${p}&${q}`, { headers: { 'User-Agent': 'record-catalog/1.0', ...auth }, signal: AbortSignal.timeout(30000) }).catch(() => null);
    if (r?.status === 404) return { n: 0, have: 0 }; const j = r?.ok ? await r.json().catch(() => null) : null; if (!j) { await sleep(r?.status === 429 ? 10000 : 2000); continue; }
    for (const x of j.results) out.write(JSON.stringify([x.id, x.title, +/^\d{4}/.exec(x.year ?? '')?.[0] || 0, x.genre ?? [], x.community?.have ?? 0, x.country ?? '']) + '\n');
    const v = { n: j.results.length, have: j.results.at(-1)?.community?.have ?? 0 }; await new Promise(ok => out.write('', ok)); appendFileSync(log, `${key}\t${v.n}\t${v.have}\n`); done.set(key, v); if (++count % 50 === 0) console.log(new Date().toISOString().slice(11, 19), key, v.have, `共取 ${done.size} 页`); return v;
  } throw new Error('取不到 ' + key);
}
async function sweep(qs, few) { let live = qs.map(q => ({ q, p: 1 })); while (live.length) { const now = live.splice(0), again = []; await Promise.all(Array.from({ length: 4 }, async () => { for (let x; (x = now.shift());) for (let i = 0; i < 5; i++) { const v = await page(x.q, x.p); if (v.n < 100 || v.have < few || ++x.p > 100) break; if (i === 4) again.push(x); } })); live = again; } }
const YEAR = new Date().getFullYear(), years = Array.from({ length: YEAR - 1981 }, (_, i) => `year=${YEAR - i}`), east = ['Japan', 'Hong Kong', 'Taiwan', 'China', 'South Korea'];
for (const few of [1000, 300]) { console.log(`${few} 人以上`); await sweep(years, few); }
console.log('日本和华语'); await sweep(east.flatMap(c => years.map(y => `${y}&country=${encodeURIComponent(c)}`)), 40);
for (const few of [120, 50, 20, 8]) { console.log(`${few} 人以上`); await sweep(years, few); } await new Promise(ok => out.end(ok)); console.log('取完');
