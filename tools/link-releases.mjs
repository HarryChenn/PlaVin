// 目录里还没有 MusicBrainz 编号的专辑（封面要靠它去 Cover Art Archive 取），按它的各个版本再对一次：MusicBrainz 上专辑没登记 Discogs 链接的，某个版本多半登记过。
// 用法：node tools/link-releases.mjs 缓存目录 [每张最多问几个版本=15] [这次最多问几次=不限]；要先有 public/find（tools/get-find.mjs）。在 fetch-index.mjs 之后跑，改写 public/catalog/{top,rest,more}.json 的最后一列。
// 一秒半问一次，一次一百个链接；可以中断，再跑接着来。只用缓存、不联网：加 --offline。MusicBrainz 的核心资料是 CC0
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { kindFirst } from '../src/catalog/words.ts';
const [dir, most = 15, turns = Infinity] = process.argv.slice(2).filter(x => x[0] !== '-').map((x, i) => i ? +x : x), offline = process.argv.includes('--offline'); if (!dir) throw new Error('缺缓存目录'); mkdirSync(dir, { recursive: true });
const file = `${dir}/link-releases.json`, cache = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { rel: {}, group: {} }, save = () => writeFileSync(file, JSON.stringify(cache)), sleep = ms => new Promise(r => setTimeout(r, ms));
const names = ['top', 'rest', 'more'], parts = names.map(n => JSON.parse(readFileSync(`public/catalog/${n}.json`, 'utf8'))), rows = parts.flat(), front = new Set(Array.from({ length: 17 }, (_, g) => kindFirst(rows, g, r => r[4]).slice(0, 288)).flat()), /* 各流派排在前面的先问，再按热门 */ need = rows.filter(r => !r[5]).sort((a, b) => +front.has(b) - +front.has(a)), albums = JSON.parse(readFileSync('public/find/meta.json', 'utf8')).albums;
// 各张有哪些版本：按片读一遍（写法见 tools/dump/pack.go）
const by = new Map(), of = new Map(); for (const r of need) (by.get(r[0] % albums) ?? by.set(r[0] % albums, []).get(r[0] % albums)).push(r[0]);
for (const [n, ids] of by) { const c = gunzipSync(readFileSync(`public/find/a/${n}.z`)).toString().split('\x02').slice(0, 4).map(x => x.split('\n')), want = new Set(ids.map(String)); for (let i = 0, v = 0; i < c[0].length; v += +c[1][i++]) if (want.has(c[0][i])) of.set(+c[0][i], c[3].slice(v, v + Math.min(most, +c[1][i]))); }
// 它忙的时候回 503：照它说的歇，一次比一次久
const ask = async path => { for (let k = 0; k < 40; k++) { const t = Date.now(), r = await fetch('https://musicbrainz.org/ws/2/' + path, { headers: { 'User-Agent': 'record-catalog/1.0', Accept: 'application/json' } }).catch(e => e); if (r.ok) { const j = await r.json(); await sleep(Math.max(0, 1500 - (Date.now() - t))); return j; } if (r.status === 404) { await sleep(1500); return; } busy++; await sleep(Math.max(+(r.headers?.get('retry-after') ?? 0) * 1000, Math.min(60000, 4000 * (k + 1)))); } save(); throw new Error('MusicBrainz 一直不答'); }; let busy = 0;
if (!offline) {
  // 1. 版本的 Discogs 链接 → MusicBrainz 的哪个版本。热门的先问；没登记的记成空，不再问
  const todo = need.flatMap(r => of.get(r[0]) ?? []).filter(x => !(x in cache.rel)); console.log(need.length, '张没有编号，还要问', todo.length, '个版本');
  for (let i = 0; i < Math.min(todo.length, turns * 100); i += 100) { const l = todo.slice(i, i + 100), j = await ask('url?inc=release-rels&fmt=json&' + l.map(x => 'resource=' + encodeURIComponent('https://www.discogs.com/release/' + x)).join('&')); for (const x of l) cache.rel[x] = 0; for (const u of j?.urls ?? (j ? [j] : [])) { const m = u.relations?.map(r => r.release?.id).find(Boolean), x = u.resource?.split('/').pop(); if (m) cache.rel[x] = m; } if (i % 500 === 0) { save(); console.log(new Date().toISOString().slice(11, 19), i, '/', todo.length, '，登记过的', Object.values(cache.rel).filter(Boolean).length, '，遇忙', busy, '次'); } }
  // 2. 版本 → 专辑
  const left = [...new Set(Object.values(cache.rel))].filter(x => x && !(x in cache.group)); console.log('查', left.length, '个版本属于哪张专辑');
  for (let i = 0; i < left.length; i += 100) { const l = left.slice(i, i + 100), j = await ask(`release?limit=100&fmt=json&query=${encodeURIComponent('reid:(' + l.join(' OR ') + ')')}`); for (const x of l) cache.group[x] = 0; for (const x of j?.releases ?? []) if (x['release-group']?.id) cache.group[x.id] = x['release-group'].id; if (i % 5000 === 0) { save(); console.log(i, '/', left.length); } } save();
}
// 几个版本指向不同专辑的，取最多的那张；别的专辑已经用了的编号不再用（两张会变成同一张）
const used = new Set(rows.map(r => r[5]).filter(Boolean)); let n = 0, same = 0;
for (const r of need) { const c = new Map(); for (const x of of.get(r[0]) ?? []) { const g = cache.group[cache.rel[x]]; if (g) c.set(g, (c.get(g) ?? 0) + 1); } const g = [...c].sort((a, b) => b[1] - a[1])[0]?.[0]; if (!g) continue; const id = Buffer.from(g.replace(/-/g, ''), 'hex').toString('base64url'); if (used.has(id)) { same++; continue; } used.add(id); r[5] = id; n++; }
names.forEach((f, i) => writeFileSync(`public/catalog/${f}.json`, '[\n' + parts[i].map(r => JSON.stringify(r)).join(',\n') + '\n]\n')); console.log('补上', n, '张；已被别的专辑用了的', same, '张；还没有的', need.length - n, '张');
