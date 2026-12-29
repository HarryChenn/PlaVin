// CD 首页的轻目录：出过 CD 的专辑里收藏人数最多的七万多张，写法和 public/catalog/*.json 一样，压好放进 PlaVin-data 的 cd/catalog/。
// 用法：node --max-old-space-size=8000 tools/cd-list.mjs 工作目录 缓存目录[,缓存目录…] 输出目录
// 工作目录是 `sh tools/dump/run.sh … cd` 产出的；收藏人数由 tools/fetch-cd.mjs、fetch-all.mjs 取。“华语”“日本”按艺人的唱片多半在哪里发行来定，查过国籍的（tools/region.json）按国籍。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { folder, tongues } from '../src/catalog/words.ts';
import { load } from './pack-find.mjs';
const [, , work, cache, out] = process.argv; if (!out) throw new Error('要写工作目录、缓存目录和输出目录'); mkdirSync(`${out}/catalog`, { recursive: true });
// 收藏的人多半在欧美，只按人数排，华语的进不来几张：华语、日本的另外保底，按各自的先后补在后面
const MAX = 75000, LEAST = [0, 5000, 8000], json = f => JSON.parse(readFileSync(f, 'utf8')), all = await load(work, cache), have = all.have, ranked = all.filter(r => have.has(r[0])).sort((a, b) => b[7] - a[7] || +a[0] - +b[0]);
// 每位艺人、每张专辑有几成是在日本、在华语地区出的
const fold = folder(json('src/catalog/t2s.json')), keyOf = a => fold(tongues(a)[0].replace(/\(\d+\)|\*/g, '')).replace(/ /g, ''), CN = /Hong Kong|Taiwan|China|Singapore|Malaysia|Macau/, KANA = /[\u3040-\u30fa\u30fc-\u30ff]/, HAN = /[\u3400-\u9fff々]/, VARIOUS = /^(various|群星|unknown)/i;
const born = json('tools/region.json').who, east = r => /[\u3040-\u30fa\u30fc-\u30ff\u3400-\u9fff々]/.test(r[1] + r[2]) || /^(JP|HK|TW|CN|SG|MY|MO)$/.test(born[keyOf(r[2])] ?? ''), pool = [...ranked.slice(0, MAX), ...ranked.slice(MAX).filter(east).slice(0, 60000)];
const want = new Set(pool.map(r => keyOf(r[2]))), of = new Map(), who = new Map(), rows = new Map(pool.map(r => [String(r[0]), undefined])); for (const r of all) { const k = keyOf(r[2]); if (want.has(k)) of.set(String(r[0]), k); }
for (let n = 0; n < 16384; n++) { const c = gunzipSync(readFileSync(`${work}/a/${n}.z`)).toString().split('\x02', 6).map(x => x.split('\n')); let v = 0; c[0].forEach((id, i) => { const l = c[5].slice(v, v += +c[1][i]).filter(Boolean), k = of.get(id); if (!l.length || !k) return; const cn = l.filter(x => CN.test(x)).length / l.length, jp = l.filter(x => x === 'Japan').length / l.length; if (rows.has(id)) rows.set(id, { cn, jp }); const t = who.get(k) ?? who.set(k, { n: 0, cn: 0, jp: 0 }).get(k); t.n++; t.cn += cn; t.jp += jp; }); }
// 黑胶那边逐位核过的艺人（tools/region.mjs）先用；没有的才按发行地和名字推。同名的人用 Discogs 的编号分开，如 Sugar (5)
const known = new Map(), same = new Map([[123383, 0] /* 瑞士的 Double，不是日本那位 */]); for (const f of ['top', 'rest', 'more']) for (const r of json(`public/catalog/${f}.json`)) if (!VARIOUS.test(r[2])) { same.set(r[0], r[4] >> 15 & 1 ? 1 : r[4] >> 16 & 1 ? 2 : 0); const t = known.get(r[2]) ?? known.set(r[2], [0, 0, 0]).get(r[2]); t[r[4] >> 15 & 1 ? 1 : r[4] >> 16 & 1 ? 2 : 0]++; }
const HIRA = /[\u3040-\u309f]/, writes = new Set(all.filter(r => HAN.test(r[1] + r[2]) && !KANA.test(r[1] + r[2])).map(r => keyOf(r[2]))), SAY = new Map(Object.entries({ 偏執症者: 0, '偏執症者 (Paranoid)': 0, '光田 康典': 2, 光田康典: 2, 'Meitei / 冥丁': 2, 冥丁: 2, 'Shiroh Sagisu': 2, Christopher: 0, Tina: 0, 'ザ・フー': 0, 'タイニー・ティム': 0, 'Red Garland Trio': 0 }));
const home = r => {
  if (same.has(r[0])) return same.get(r[0]); /* 同一张专辑，黑胶那边核过 */ const k = keyOf(r[2]), t = who.get(k), x = rows.get(String(r[0])), text = r[1] + r[2], sure = known.get(r[2]), say = SAY.get(r[2].split(' = ')[0]); if (say !== undefined) return say; if (sure) { const h = sure.indexOf(Math.max(...sure)); if (sure[h] / (sure[0] + sure[1] + sure[2]) > 0.6) return h; } if (!t || !x) return 0;
  const cn = t.cn / t.n, jp = t.jp / t.n, han = HAN.test(r[2]), kana = KANA.test(r[2]), latin = !han && !kana, land = VARIOUS.test(r[2]) ? '' : born[k] ?? '';
  if (VARIOUS.test(r[2])) return x.jp > 0.8 && KANA.test(text) ? 2 : x.cn > 0.8 && HAN.test(text) && !KANA.test(text) ? 1 : 0;
  if (land === 'JP') return latin && !KANA.test(text) && !HAN.test(text) && x.jp < 0.6 ? 0 /* 同名的外国人，如 Tina、Exile */ : 2; if (/^(HK|TW|CN|MO)$/.test(land)) return writes.has(k) ? 1 : 0; if (land && !/^(SG|MY)$/.test(land)) return 0;
  if (KANA.test(text)) return !HIRA.test(text) && !HAN.test(text) ? 0 /* 全是片假名，多半是外国人的译名 */ : jp >= (latin ? 0.75 : 0.4) ? 2 : 0;
  if (han) return cn >= jp && cn >= 0.3 ? 1 : jp >= 0.4 ? 2 : 0; return jp >= 0.85 && x.jp >= 0.6 && t.n >= 3 ? 2 : cn >= 0.6 && t.n >= 2 && writes.has(k) ? 1 : 0;
};
const tally = [0, 0, 0], hot = pool.filter((r, i) => { const h = r.home = home(r); if (i >= MAX && (!h || tally[h] >= LEAST[h])) return false; tally[h]++; return true; }), list = hot.map(r => { const h = r.home; return [r[0], r[1], r[2], r[3], r[4] & ~(3 << 15) | (h && 1 << 14 + h), r[5]]; }), put = (n, l) => { const z = gzipSync(JSON.stringify(l), { level: 9 }); writeFileSync(`${out}/catalog/${n}.z`, z); return z.length; };
console.log(`${list.length} 张，最少 ${ranked[MAX - 1][7]} 人收藏；华语 ${tally[1]}，日本 ${tally[2]}；对得上 MusicBrainz 的 ${list.filter(r => r[5]).length}`, put('top', list.slice(0, 600)), put('rest', list.slice(600, 25000)), put('more', list.slice(25000)));
