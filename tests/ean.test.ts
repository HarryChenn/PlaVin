import { describe, expect, it } from 'vitest';
import { readFrame, readRow } from '../src/catalog/ean';
import { rng } from '../src/rng';

const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'], P = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'], not = (s: string) => [...s].map(x => x === '1' ? '0' : '1').join('');
const bars = (c: string) => { const d = [...c].map(Number); return '101' + d.slice(1, 7).map((x, i) => P[d[0]][i] === 'L' ? L[x] : [...not(L[x])].reverse().join('')).join('') + '01010' + d.slice(7).map(x => not(L[x])).join('') + '101'; };
/** 一张假的相机画面：unit 一格几个像素，turn 歪几度，ink 黑条印粗多少，blur 糊几个像素，noise 噪点，dim 右边比左边暗多少 */
function shot(code: string, { w = 640, h = 360, unit = 2.4, turn = 0, ink = 0, blur = 0.8, noise = 6, dim = 0, dark = 40, light = 210 } = {}) {
  const b = bars(code), R = rng(code + unit + turn), a = turn * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a), out = new Uint8ClampedArray(w * h * 4), long = 95 * unit, tall = Math.min(h * 0.6, 60 * unit), S = 16;
  // 先沿着条码算好每一处有多黑（十六分之一格一个数），画的时候只要查
  const raw = Array.from({ length: 99 * S }, (_, i) => { const u = i / S - 2, q = ink / 2; return b[Math.floor(u)] === '1' || b[Math.floor(u - q)] === '1' || b[Math.floor(u + q)] === '1' ? 1 : 0; }), far = Math.round((blur * 1.2 + 0.4) / unit * S), black = raw.map((_, i) => { let s = 0; for (let k = -far; k <= far; k++) s += raw[i + k] ?? 0; return s / (far * 2 + 1); });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = x - w / 2, Y = y - h / 2, k = Math.abs(Y * cos - X * sin) < tall / 2 ? black[Math.round(((X * cos + Y * sin) / unit + 49.5) * S)] ?? 0 : 0, paper = Math.abs(X) < long / 2 + 14 * unit ? light : 120, g = (paper + (dark - paper) * k) * (1 - dim * x / w) + (R() - 0.5) * 2 * noise, i = (y * w + x) * 4; out[i] = out[i + 1] = out[i + 2] = g; out[i + 3] = 255; }
  return readFrame(out, w, h);
}
const CODES = ['0888837168618', '5099902987613', '4547366588132', '0724352775316', '0093624979340', '9787799172767', '1234567890128'];
describe('相机认条码', () => {
  it('正着、倒着、竖着都认得', () => { for (const c of CODES) { expect(shot(c), c).toBe(c); expect(shot(c, { turn: 180 }), c).toBe(c); expect(shot(c, { turn: 90, w: 480, h: 480 }), c).toBe(c); } });
  it('有点歪、印得粗、糊、暗一边、噪点多', () => { for (const c of CODES) { for (const o of [{ turn: 8 }, { turn: -12 }, { ink: 0.35 }, { blur: 1.2, unit: 3 }, { dim: 0.55 }, { noise: 22, unit: 3 }, { dark: 95, light: 170 }, { unit: 1.8, blur: 0.5 }]) expect(shot(c, o), c + JSON.stringify(o)).toBe(c); } });
  it('不是条码的画面不乱认', () => { const R = rng('x'); for (let k = 0; k < 400; k++) { const n = 640, g = new Float32Array(n); let v = 200, left = 0; for (let i = 0; i < n; i++) { if (left-- <= 0) { v = v > 120 ? 40 : 210; left = 1 + R() * 9; } g[i] = v + (R() - 0.5) * 20; } expect(readRow(g)).toBeUndefined(); } });
});
