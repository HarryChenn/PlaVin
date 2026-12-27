// 目录来自 Discogs 的搜索接口，它把“艺人 - 专辑名”拼成一串，署名里自己带“ - ”的会断错地方（Beethoven / Berliner Philharmoniker ‧ Karajan - Symphonie Nr.5）。
// 整份数据里两项是分开的：拼起来一字不差的，照它的断法重切；写法不同的不动。用法：node tools/resplit.mjs，要先有 public/find；在 fetch-index.mjs 之后跑，跑几遍都一样。
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const names = ['top', 'rest', 'more'], parts = names.map(n => JSON.parse(readFileSync(`public/catalog/${n}.json`, 'utf8'))), want = new Map(parts.flat().filter(r => / - /.test(r[1] + r[2])).map(r => [String(r[0]), r])), same = s => s.replace(/\*| \(\d+\)/g, '').replace(/\s+/g, ' ').trim(); let n = 0;
for (const f of readdirSync('public/find/r')) { let who = ''; for (const l of gunzipSync(readFileSync(`public/find/r/${f}`)).toString().split('\n')) { const [id, title, a] = l.split('\t'); who = a || who; const r = want.get(id); if (r && r[1] !== title && same(`${r[2]} - ${r[1]}`) === same(`${who} - ${title}`)) { r[1] = title; r[2] = who; n++; } } }
names.forEach((f, i) => writeFileSync(`public/catalog/${f}.json`, '[\n' + parts[i].map(r => JSON.stringify(r)).join(',\n') + '\n]\n')); console.log('重切', n, '张');
