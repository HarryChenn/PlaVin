// CD 首页的轻目录：出过 CD 的专辑里收藏人数最多的七万多张，写法和 public/catalog/*.json 一样，压好放进 PlaVin-data 的 cd/catalog/。
// 用法：node --max-old-space-size=8000 tools/cd-list.mjs 工作目录 缓存目录[,缓存目录…] 输出目录
// 工作目录是 `go run tools/dump/*.go … cd` 产出的；收藏人数由 tools/fetch-cd.mjs、fetch-all.mjs 取。“华语”“日本”按艺人的唱片多半在哪里发行来定，查过国籍的（tools/region.json）按国籍。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { folder, tongues } from '../src/catalog/words.ts';
import { load } from './pack-find.mjs';
const [, , work, cache, out] = process.argv; if (!out) throw new Error('要写工作目录、缓存目录和输出目录'); mkdirSync(`${out}/catalog`, { recursive: true });
const MAX = 75000, all = await load(work, cache), have = all.have, hot = all.filter(r => have.has(r[0])).sort((a, b) => b[7] - a[7] || +a[0] - +b[0]).slice(0, MAX), json = f => JSON.parse(readFileSync(f, 'utf8'));
// 每位艺人、每张专辑有几成是在日本、在华语地区出的
const fold = folder(json('src/catalog/t2s.json')), keyOf = a => fold(tongues(a)[0].replace(/\(\d+\)|\*/g, '')).replace(/ /g, ''), CN = /Hong Kong|Taiwan|China|Singapore|Malaysia|Macau/, KANA = /[\u3040-\u30fa\u30fc-\u30ff]/, HAN = /[\u3400-\u9fff々]/, VARIOUS = /^(various|群星|unknown)/i;
const want = new Set(hot.map(r => keyOf(r[2]))), of = new Map(), who = new Map(), rows = new Map(hot.map(r => [String(r[0]), undefined])); for (const r of all) { const k = keyOf(r[2]); if (want.has(k)) of.set(String(r[0]), k); }
for (let n = 0; n < 16384; n++) { const c = gunzipSync(readFileSync(`${work}/a/${n}.z`)).toString().split('\x02', 6).map(x => x.split('\n')); let v = 0; c[0].forEach((id, i) => { const l = c[5].slice(v, v += +c[1][i]).filter(Boolean), k = of.get(id); if (!l.length || !k) return; const cn = l.filter(x => CN.test(x)).length / l.length, jp = l.filter(x => x === 'Japan').length / l.length; if (rows.has(id)) rows.set(id, { cn, jp }); const t = who.get(k) ?? who.set(k, { n: 0, cn: 0, jp: 0 }).get(k); t.n++; t.cn += cn; t.jp += jp; }); }
const born = json('tools/region.json').who, home = r => {
  const k = keyOf(r[2]), t = who.get(k), x = rows.get(String(r[0])), text = r[1] + r[2]; if (!t || !x) return 0; const cn = t.cn / t.n, jp = t.jp / t.n, land = VARIOUS.test(r[2]) ? '' : born[k] ?? '';
  if (land === 'JP') return 2; if (/^(HK|TW|CN|SG|MY|MO)$/.test(land)) return 1; if (land) return 0;
  if (VARIOUS.test(r[2])) return x.jp > 0.8 && KANA.test(text) ? 2 : x.cn > 0.8 && HAN.test(text) && !KANA.test(text) ? 1 : 0;
  if (KANA.test(text) && jp >= 0.4) return 2; if (HAN.test(text) && !KANA.test(text)) return cn >= jp && cn >= 0.3 ? 1 : jp >= 0.4 ? 2 : 0; return jp >= 0.85 && t.n >= 2 ? 2 : cn >= 0.85 && t.n >= 2 ? 1 : 0;
};
const tally = [0, 0, 0], list = hot.map(r => { const h = home(r); tally[h]++; return [r[0], r[1], r[2], r[3], r[4] & ~(3 << 15) | (h && 1 << 14 + h), r[5]]; }), put = (n, l) => { const z = gzipSync(JSON.stringify(l), { level: 9 }); writeFileSync(`${out}/catalog/${n}.z`, z); return z.length; };
console.log(`${list.length} 张，最少 ${hot.at(-1)[7]} 人收藏；华语 ${tally[1]}，日本 ${tally[2]}；对得上 MusicBrainz 的 ${list.filter(r => r[5]).length}`, put('top', list.slice(0, 600)), put('rest', list.slice(600, 25000)), put('more', list.slice(25000)));
