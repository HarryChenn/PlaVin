import type { Album, Pressing } from '../catalog/types';
import { artistOf, songOf, titleOf } from '../catalog/named';
import { FONT, canvas, type Ctx, drawCover, fit, lum, paletteOf, trim, wrap } from '../scene/art';
import { deep, hottest, vivid } from '../scene/paper';
import { rng } from '../rng';

/** 光盘盘面上印的：没有真照片时照资料画，不仿哪一家的图案。坐标以圆心为原点、半径为 1 来想，画的时候乘 h */

const yearOf = (p: Pressing) => +/^\d{4}/.exec(p.year)?.[0]! || 1995;
/** 底子。按年份：八十年代多是银面单色字，九十年代起整面印色，后来的常常整面是一张图；band 是外圈一条色带 */
export type Print = 'silver' | 'solid' | 'halves' | 'art' | 'band';
export function printOf(p: Pressing): Print {
  const y = yearOf(p), R = rng(p.id + 'print')(); if (p.cd?.gold) return 'silver';
  if (p.cd?.small) /* 小碟能印的只有窄窄一圈 */ return y < 1990 || R < 0.5 ? 'silver' : 'solid';
  return y < 1990 ? 'silver' : y < 2000 ? R < 0.4 ? 'silver' : R < 0.75 ? 'solid' : R < 0.87 ? 'halves' : 'band' : R < 0.22 ? 'silver' : R < 0.6 ? 'solid' : R < 0.72 ? 'halves' : R < 0.84 ? 'band' : 'art';
}
/** 字怎么排。centre 名在上、曲目在下；early 厂牌名打头、曲目连着排（八十年代）；flank 曲目分在中孔两边；round 名字绕一圈；bold 名字大大的；quiet 只有三行小字 */
export type Setting = 'centre' | 'early' | 'flank' | 'round' | 'bold' | 'quiet';
const MIX: [number, [Setting, number][]][] = [[1990, [['early', 6], ['flank', 2], ['centre', 2]]], [2000, [['centre', 3], ['flank', 3], ['early', 1], ['round', 1], ['bold', 2]]], [9999, [['centre', 2], ['flank', 1], ['round', 2], ['bold', 3], ['quiet', 2]]]];
export function settingOf(p: Pressing, print = printOf(p)): Setting {
  if (print === 'band') return 'round'; /* 上下两色的，字不能骑在分界线上；整面印图的，不再压一张曲目表 */ const only = print === 'halves' ? ['centre', 'bold', 'quiet'] : print === 'art' ? ['bold', 'round', 'quiet'] : undefined, l = MIX.find(([y]) => yearOf(p) < y)![1].filter(([k]) => (!only || only.includes(k)) && (!p.cd?.small || k !== 'flank' && k !== 'round')); let r = rng(p.id + 'set')() * l.reduce((n, x) => n + x[1], 0); return l.find(x => (r -= x[1]) < 0)![0];
}

/** 沿着圆弧写一行字，gap 是字和字之间多空的角度 */
function arc(g: Ctx, text: string, r: number, mid: number, font: string, gap = 0) { g.save(); g.font = font; g.textAlign = 'center'; const l = [...text], w = l.reduce((n, c) => n + g.measureText(c).width / r + gap, 0); let a = mid - w / 2; for (const c of l) { const k = g.measureText(c).width / r + gap; g.save(); g.rotate(a + k / 2); g.fillText(c, 0, -r); g.restore(); a += k; } g.restore(); }
const mins = (n: number) => `${Math.floor(n / 60)}:${String(Math.round(n % 60)).padStart(2, '0')}`;

/** 透明的地方露出银面 */
export function drawDisc(a: Album, p: Pressing, k = 0, cover?: CanvasImageSource): HTMLCanvasElement {
  const S = 1024, [c, g] = canvas(S), h = S / 2, small = !!p.cd?.small, kind = cover || a.palette ? printOf(p) : 'silver', set = settingOf(p, kind), pal = paletteOf(a), ts = p.sides[k * 2]?.tracks ?? [], n = Math.ceil(p.sides.length / 2), hole = 0.23 / (small ? 0.4 : 0.6), edge = 0.978;
  const hot = hottest(pal), field = vivid(hot) > 40 ? hot : pal[0], on = lum(field) > 0.5 ? '#161616' : '#f6f3ea', R = rng(p.id + 'ink')();
  g.save(); g.translate(h, h); g.beginPath(); g.arc(0, 0, edge * h, 0, Math.PI * 2); g.arc(0, 0, hole * h, 0, Math.PI * 2, true); g.clip(); g.fillStyle = field;
  if (kind === 'solid') g.fillRect(-h, -h, S, S);
  else if (kind === 'halves') g.fillRect(-h, -h, S, S * 0.47);
  else if (kind === 'band') { g.beginPath(); g.arc(0, 0, h, 0, Math.PI * 2); g.arc(0, 0, 0.7 * h, 0, Math.PI * 2, true); g.fill(); }
  else if (kind === 'art') { /* 放大裁一块：封面上原来的字不跟盘面上的字打架 */ g.save(); g.scale(1.7, 1.7); if (cover) g.drawImage(cover, -h, -h * 1.1, S, S); else { g.translate(-h, -h); drawCover(g, S, a, true); } g.restore(); g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(-h, -h, S, S); }
  g.restore(); g.save(); g.translate(h, h); g.textBaseline = 'alphabetic';
  const base = kind === 'solid' ? on : kind === 'art' ? '#fbf8f0' : kind === 'silver' && R >= 0.55 ? deep(field, 0.2) : '#17181a';
  /** 这个高度该用什么颜色的墨 */ const inkAt = (y: number) => kind === 'halves' && y < -0.07 ? on : base;
  /** 这个高度，从圆心到边上能写多宽 */ const reach = (y: number) => Math.sqrt(Math.max(0, 0.92 ** 2 - y * y));
  /** 写一行：先缩小，缩到六成还放不下就截短 */
  const put = (text: string, x: number, y: number, size: number, max: number, weight = 500, align: CanvasTextAlign = 'center', stretch = 100) => { if (!text) return; g.fillStyle = inkAt(y); g.textAlign = align; fit(g, text, max * h, size * h, weight, stretch); if (parseFloat(/([\d.]+)px/.exec(g.font)![1]) < size * h * 0.6) { g.font = `${weight} ${size * h * 0.64}px ${FONT}`; text = trim(g, text, max * h); } g.fillText(text, x * h, y * h); };
  /** 大字：一行要缩到七成以下才放得下的，折成两行（most 是最多几行），每行一样大；y 是最后一行的位置 */
  const head = (text: string, y: number, size: number, wide: number, twice: number, stretch = 100, weight = 700, most = 2) => {
    fit(g, text, wide * h, size * h, weight, stretch); const one = parseFloat(/([\d.]+)px/.exec(g.font)![1]) / h, { lines } = one < size * 0.7 ? wrap(g, text, 1000, most) : { lines: [text] }; if (lines.length < 2) { put(text, 0, y, size, wide, weight, 'center', stretch); return; }
    // 越靠上圆越窄，字大了又会往上顶：来回算几次
    const w = lines.map(l => { fit(g, l, 1e9, 100, weight, stretch); return g.measureText(l).width / 100; }), up = (j: number) => (lines.length - 1 - j) * 1.1, most2 = (q: number) => Math.min(twice, ...w.map((v, j) => Math.min(wide, reach(y - q * (up(j) + 0.78)) * 1.9) / v)); let q = twice * 0.6; for (let i = 0; i < 6; i++) q = (q + most2(q)) / 2; q = Math.min(q, most2(q));
    if (q < 0.1 && stretch > 100) { head(text, y, size, wide, twice, 100, 800, most); return; } lines.forEach((l, j) => put(l, 0, y - up(j) * q, q, 9, weight, 'center', stretch));
  };
  const title = titleOf(a), who = artistOf(a.artist), brand = p.label.split(', ')[0], no = n > 1 ? `DISC ${k + 1}` : '', long = ts.length && !ts.some(t => t.assumed) ? mins(ts.reduce((s, t) => s + t.duration, 0)) : '';

  if (set === 'centre') {
    // 上半边：专辑名和艺人；中孔两边写编号和张数；下半边曲目
    const top = small ? 0.62 : 0.66; head(title, -top + 0.03, 0.15, 1.16, 0.095); put(who, 0, -top + 0.13, 0.066, 1.3);
    put(p.catno, -0.92, 0.02, 0.048, 0.5, 600, 'left'); put(no || brand, 0.92, 0.02, 0.048, 0.48, 600, 'right');
    const rows = ts.slice(0, small ? 5 : 14), two = rows.length > 7, line = two ? 0.052 : 0.058, half = two ? Math.ceil(rows.length / 2) : rows.length; g.font = `500 ${line * 0.8 * h}px ${FONT}`;
    rows.forEach((t, i) => { const col = two && i >= half ? 1 : 0, y = 0.5 + (i - col * half) * line, room = reach(y + line * 0.3), s = trim(g, `${i + 1}  ${songOf(t.title)}`, (two ? room * 0.92 : room * 1.7) * h); g.fillStyle = base; g.textAlign = two ? col ? 'left' : 'right' : 'center'; g.fillText(s, two ? (col ? 0.03 : -0.03) * h : 0, y * h); });
  } else if (set === 'early') {
    // 厂牌名打头，中孔两边各拉一道细线，曲目一首接一首地排
    put(brand, 0, -0.7, 0.12, 1.02, 800, 'center', 120); put(title, 0, small ? -0.6 : -0.54, 0.075, 1.24, 700); if (!small) put(who, 0, -0.45, 0.056, 1.3);
    g.fillStyle = base; for (const s of [-1, 1]) g.fillRect(s < 0 ? -0.92 * h : (hole + 0.05) * h, 0, (0.92 - hole - 0.05) * h, 0.004 * h);
    put(p.catno, -0.92, -0.025, 0.046, 0.48, 600, 'left'); put(no || 'COMPACT DISC', 0.92, -0.025, 0.042, 0.48, 600, 'right'); put(p.year.slice(0, 4), -0.92, 0.055, 0.04, 0.4, 500, 'left'); put(long, 0.92, 0.055, 0.04, 0.4, 500, 'right');
    const size = 0.041, step = 0.057, bits = (small ? [who, ...ts.map((t, i) => `${i + 1} ${songOf(t.title)}`)] : ts.map((t, i) => `${i + 1} ${songOf(t.title)}${t.assumed ? '' : ` ${mins(t.duration)}`}`)); g.font = `500 ${size * h}px ${FONT}`; g.textAlign = 'center'; g.fillStyle = base;
    let y = small ? 0.68 : 0.5, cur = ''; const last = small ? 0.83 : 0.84, out = () => { if (cur) g.fillText(trim(g, cur, reach(y) * 1.94 * h), 0, y * h); y += step; cur = ''; };
    for (const b of bits) { const next = cur ? `${cur}   ${b}` : b; if (cur && g.measureText(next).width > reach(y + 0.01) * 1.86 * h) { if (y + step > last) { cur += ' …'; break; } out(); cur = b; } else cur = next; } out();
  } else if (set === 'flank') {
    // 名字在上，曲目分在中孔两边，厂牌和编号在下
    head(title, -0.6, 0.125, 1.24, 0.095); put(who, 0, -0.49, 0.062, 1.4); const rows = ts.slice(0, 16), half = Math.ceil(rows.length / 2), line = Math.min(0.07, 0.62 / half);
    g.font = `500 ${Math.min(0.041, line * 0.78) * h}px ${FONT}`; rows.forEach((t, i) => { const col = +(i >= half), y = (i - col * half - (half - 1) / 2) * line + 0.015, w = reach(Math.abs(y) + 0.02), x = col ? hole + 0.05 : -0.88; g.fillStyle = inkAt(y - 0.02); g.textAlign = 'right'; g.fillText(`${i + 1}`, (x + 0.045) * h, y * h); g.textAlign = 'left'; g.fillText(trim(g, songOf(t.title), (col ? Math.min(0.9, w) - x - 0.065 : -(hole + 0.03) - x - 0.065) * h), (x + 0.065) * h, y * h); });
    put(brand, 0, 0.6, 0.085, 1.1, 800, 'center', 115); put([p.catno, no].filter(Boolean).join('   '), 0, 0.69, 0.046, 1, 600);
  } else if (set === 'round') {
    // 名字和艺人绕着圈写，写得下几遍写几遍
    const r = 0.8, size = 0.088, font = `700 ${size * h}px ${FONT}`, one = `${title}  ·  ${who}  ·  `; g.font = font; const w = [...one].reduce((s, ch) => s + g.measureText(ch).width, 0), all = Math.PI * 2 * r * h, times = Math.max(1, Math.floor(all / w)), k1 = Math.min(1, all / w); g.fillStyle = kind === 'band' ? on : base;
    const text = one.repeat(times); arc(g, text, r * h, 0, k1 < 1 ? `700 ${size * k1 * 0.98 * h}px ${FONT}` : font, Math.max(0, all - w * times * (k1 < 1 ? k1 * 0.98 : 1)) / (r * h) / [...text].length);
    put(brand, 0, 0.51, 0.062, 0.86, 700); put([p.catno, no].filter(Boolean).join('   '), 0, 0.58, 0.044, 0.7);
  } else if (set === 'bold') {
    // 名字大大的，占满上半边；一行太小就折两行
    head(title, small ? -0.62 : -0.45, small ? 0.2 : 0.3, small ? 1.2 : 1.55, small ? 0.1 : 0.2, 115, 900, small ? 2 : 3);
    put(who, 0, small ? 0.68 : 0.53, 0.085, 1.3, 700); put([p.catno, brand, no].filter(Boolean).join('   '), 0, small ? 0.76 : 0.62, 0.044, 1.2);
  } else {
    // 只有三行小字，靠下
    const y = small ? 0.66 : 0.54; put(title, 0, y, 0.058, 1.2, 700); put(who, 0, y + 0.07, 0.05, 1.2); put([p.catno, no].filter(Boolean).join('   '), 0, y + 0.14, 0.042, 0.9);
  }
  // 沿着下边一行小字：厂牌、年份、哪国发行
  const law = [set === 'round' || set === 'flank' ? '' : brand, p.year.slice(0, 4), p.country ? `Made for ${p.country}` : ''].filter(Boolean).join('  ·  '); if (law) { g.globalAlpha = 0.75; g.fillStyle = kind === 'band' ? on : base; g.rotate(Math.PI); arc(g, law, 0.905 * h, 0, `500 ${0.036 * h}px ${FONT}`); }
  g.restore(); return c;
}
