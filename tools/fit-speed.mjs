// 猜转速用的系数：node --max-old-space-size=6000 tools/fit-speed.mjs → src/catalog/speed.json
// 用 public/find 里写明了转速的版本，按“国家×年代、国家×一面几首、国家×种类、一面多长×几首”做逻辑回归；留一成对答案。
import { readFileSync, writeFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib'; import { createServer } from 'vite';
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' }); globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { fromDump } = await vite.ssrLoadModule('/src/catalog/discogs.ts'), { clues, YEARS, CUTS, KINDS, SPANS } = await vite.ssrLoadModule('/src/catalog/speed.ts'), PLACES = { 12: 40, 10: 20, 7: 60 };
const bag = { 12: [], 10: [], 7: [] }; let seen = 0;
for (let i = 0; i < 16384; i++) {
  const c = gunzipSync(readFileSync(`public/find/a/${i}.z`)).toString().split('\x02').map(x => x.split('\n')), from = []; let s = 0, v = 0, l = 0; for (const x of c[11]) { from.push(s); s += +x || 0; } const list = L => Array.from({ length: +c[11][L] || 0 }, (_, j) => c.slice(12, 16).map(x => x[from[L] + j]));
  c[0].forEach((id, a) => { const lists = new Map(); for (let k = v; k < v + +c[1][a]; k++) { const f = c[8][k]; if (f[0] === '!' || f.includes(';') || /\bLP\b/.test(f) || !/RPM/.test(f)) continue; const L = l + +c[9][k]; if (!lists.has(L)) lists.set(L, list(L)); const p = fromDump(c.slice(3, 11).map(x => x[k]), lists.get(L)); if (p.mixed || p.plates || p.spin || p.rpm === 78) continue; const x = clues(p, p.sides); bag[p.size].push([p.rpm === 45 ? 1 : 0, p.country, x.year, x.cuts, x.kind, x.span]); seen++; } v += +c[1][a]; l += +c[2][a]; });
}
const out = {}; for (const size of [12, 10, 7]) {
  const rows = bag[size], count = new Map(); for (const r of rows) count.set(r[1], (count.get(r[1]) ?? 0) + 1); const places = [...count].filter(x => x[0]).sort((a, b) => b[1] - a[1]).slice(0, PLACES[size]).map(x => x[0]), where = new Map(places.map((x, i) => [x, i + 1]));
  const dims = [(places.length + 1) * YEARS, (places.length + 1) * CUTS, (places.length + 1) * KINDS, SPANS * CUTS], ix = rows.map(([, c, y, n, k, s]) => { const p = where.get(c) ?? 0; return [p * YEARS + y, p * CUTS + n, p * KINDS + k, s * CUTS + n]; }), w = dims.map(n => new Float64Array(n)), train = rows.map((_, i) => i % 10 !== 7), z = new Float64Array(rows.length);
  for (let e = 0; e < 14; e++) for (let g = 0; g < 4; g++) { const G = new Float64Array(dims[g]), H = new Float64Array(dims[g]).fill(2); rows.forEach((r, i) => { if (!train[i]) return; const p = 1 / (1 + Math.exp(-z[i])); G[ix[i][g]] += r[0] - p; H[ix[i][g]] += p * (1 - p); }); const d = G.map((x, i) => (x - 2 * w[g][i]) / H[i]); d.forEach((x, i) => { w[g][i] += x; }); rows.forEach((_, i) => { z[i] += d[ix[i][g]]; }); }
  const q = w.map(l => [...l].map(x => Math.max(-13, Math.min(12, Math.round(x * 3))))); let ok = 0, n = 0, was = 0; rows.forEach((r, i) => { if (train[i]) return; n++; ok += (q.reduce((s, l, g) => s + l[ix[i][g]], 0) > 0) === (r[0] === 1); was += (size === 7) === (r[0] === 1); });
  console.log(`${size} 寸：${rows.length} 版，原来 ${(was / n * 100).toFixed(1)}% → ${(ok / n * 100).toFixed(1)}%`); const [year, cuts, kind, span] = q.map(l => l.map(x => String.fromCharCode(78 + x)).join('')); out[size] = { places, year, cuts, kind, span };
}
writeFileSync('src/catalog/speed.json', '{\n' + Object.entries(out).map(([k, v]) => `"${k}": ${JSON.stringify(v)}`).join(',\n') + '\n}\n'); await vite.close();
