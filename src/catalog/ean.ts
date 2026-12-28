// 从相机画面里认条码（EAN-13，前面补个 0 就是美国的 UPC-A）。全在本机算，画面不出去

/** 左边每个数字的四条宽窄；倒过来是另一种写法，两种怎么交替决定第一位 */
const L = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112'].map(s => [...s].map(Number)), G = L.map(p => [...p].reverse());
const FIRST = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
/** 四条宽窄最像哪个数字。黑条常印得偏粗或偏细，所以也比相邻两条加起来的宽度，那个不受影响 */
function digit(w: number[], at: number, sets: number[][][]): { n: number; set: number; off: number } {
  const s = 7 / (w[at] + w[at + 1] + w[at + 2] + w[at + 3]), r = [0, 1, 2, 3].map(i => w[at + i] * s); let best = { n: 0, set: 0, off: 99 };
  sets.forEach((ps, set) => ps.forEach((p, n) => { let off = 0; for (let i = 0; i < 4; i++) off += (r[i] - p[i]) ** 2 * 0.5; for (let i = 0; i < 3; i++) off += (r[i] + r[i + 1] - p[i] - p[i + 1]) ** 2; if (off < best.off) best = { n, set, off }; })); return best;
}
const good = (d: string) => [...d].reduce((n, x, i) => n + +x * (i % 2 ? 3 : 1), 0) % 10 === 0;
/** 一串宽窄（从一条黑的开始数）里有没有一个完整的条码 */
function read(w: number[]): string | undefined {
  for (let i = 0; i + 59 <= w.length; i += 2) {
    let all = 0; for (let k = 0; k < 59; k++) all += w[i + k]; const u = all / 95, one = (k: number) => w[i + k] > u * 0.35 && w[i + k] < u * 1.9;
    // 两头和中间的标记都是一格宽；外面要有一段空白
    if (!one(0) || !one(1) || !one(2) || !one(27) || !one(28) || !one(29) || !one(30) || !one(31) || !one(56) || !one(57) || !one(58) || i && w[i - 1] < u * 3 || i + 59 < w.length && w[i + 59] < u * 3) continue;
    let kind = '', out = '', off = 0; for (let k = 0; k < 12 && off < 99; k++) { const d = digit(w, i + (k < 6 ? 3 + k * 4 : 32 + (k - 6) * 4), k < 6 ? [L, G] : [L]); if (d.off > 1.6) off = 99; if (k < 6) kind += 'LG'[d.set]; out += d.n; }
    const first = FIRST.indexOf(kind); if (off < 99 && first >= 0 && good(first + out)) return first + out;
  }
}
/** 一行亮度切成一段黑一段白的宽窄，从黑的开始。分界取周围 h 个像素里最亮和最暗的中间，暗一边、反点光也不怕；位置算到一格以内 */
export function runsOf(g: ArrayLike<number>, n: number, h: number): number[] {
  const w: number[] = [], lo = new Float32Array(n), hi = new Float32Array(n); let top = 0;
  for (let i = 0; i < n; i++) { let a = Infinity, b = -Infinity; for (let j = Math.max(0, i - h), e = Math.min(n - 1, i + h); j <= e; j += 2) { const v = g[j]; if (v < a) a = v; if (v > b) b = v; } lo[i] = a; hi[i] = b; if (b - a > top) top = b - a; } if (top < 36) return w;
  let dark = false, from = -1; const flat = Math.max(20, top * 0.25);
  for (let i = 1; i < n; i++) {
    const span = hi[i] - lo[i], c = (hi[i] + lo[i]) / 2, slack = span * 0.08; if (span < flat ? !dark : dark ? g[i] <= c + slack : g[i] >= c - slack) continue;
    let j = i; while (j > 1 && (dark ? g[j - 1] > c : g[j - 1] < c)) j--; const p = g[j - 1], x = j - 1 + (p === g[j] ? 0.5 : Math.min(1, Math.max(0, (c - p) / (g[j] - p)))); if (from >= 0) w.push(x - from); from = x; dark = !dark;
  }
  if (from >= 0) w.push(n - from); return w;
}
/** 一行亮度 → 条码；拿倒了就反过来再认，糊了就锐化一下再认 */
export function readRow(g: ArrayLike<number>, n = g.length): string | undefined {
  for (const [half, k] of [[n / 24, 0], [n / 12, 0], [n / 24, 2], [n / 24, 3]]) {
    let r = g; if (k) { const s = r = new Float32Array(n); for (let i = 0; i < n; i++) s[i] = g[i] * 3 - g[Math.max(0, i - k)] - g[Math.min(n - 1, i + k)]; }
    const w = runsOf(r, n, Math.max(6, Math.round(half))), got = read(w) ?? read([...w].reverse().slice(w.length % 2 ? 0 : 1)); if (got) return got;
  }
}
/** 一帧画面：横着、竖着各看几行，每行把旁边几个像素平均掉噪点。同一个号认出两行才算 */
export function readFrame(d: Uint8ClampedArray, w: number, h: number): string | undefined {
  const row = new Float32Array(Math.max(w, h)), seen = new Map<string, number>(), look = (len: number, far: number, at: (a: number, b: number) => number) => {
    for (let k = 1; k < 24; k++) { const b = Math.round(far * (k % 2 ? 12 + (k >> 1) + 0.5 : 12 - (k >> 1)) / 24); for (let a = 0; a < len; a++) { let s = 0; for (let q = -1; q <= 1; q++) { const i = at(a, Math.min(far - 1, Math.max(0, b + q))) * 4; s += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; } row[a] = s / 3; } const c = readRow(row, len); if (c) { const n = (seen.get(c) ?? 0) + 1; if (n > 1) return c; seen.set(c, n); } }
  };
  return look(w, h, (a, b) => b * w + a) ?? look(h, w, (a, b) => a * w + b);
}
