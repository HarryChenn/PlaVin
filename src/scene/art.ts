import { printed, printedBy } from '../catalog/named';
import { CD } from '../medium';
import { L } from '../i18n';
import type { Album, Pressing, Track, VinylLook } from '../catalog/types';
import { rng } from '../rng';
import { dimsOf, fmt, inchOf, type GrooveMap } from '../audio/groove';
import { outline } from '../catalog/shape';
import { gapsOf } from './hub';
import { paperOf } from './paper';

export const FONT = '"Archivo Variable", "Noto Sans SC Variable", "Noto Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "WenQuanYi Zen Hei", sans-serif';
/** 中文字体按字分包，画进画布前要先把用到的字载入 */
export const loadArtFont = (text: string) => Promise.race([Promise.resolve(document.fonts?.load(`700 40px ${FONT}`, text + '面转正反')).catch(() => []), new Promise(r => setTimeout(r, 4000))]);
export type Ctx = CanvasRenderingContext2D;
export function canvas(w: number, h = w): [HTMLCanvasElement, Ctx] { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!]; }
export const rgb = (hex: string) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
export const lum = (hex: string) => { const [r, g, b] = rgb(hex); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
const disc = (g: Ctx, x: number, y: number, r: number, f: string) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
/** 画的封面上那张 CD：银色盘面，两道对着的彩虹反光，中间一圈透明的、一个大孔 */
function compact(g: Ctx, x: number, y: number, r: number, paper: string) {
  const c = g.createConicGradient(-0.75, x, y), hue = [['#c3c7cc', 0], ['#cfd3d8', 0.05], ['#f3d3dd', 0.075], ['#f8ecc4', 0.095], ['#ccefd6', 0.115], ['#c6dff6', 0.135], ['#dccff3', 0.155], ['#d3d6db', 0.185], ['#b4b9bf', 0.3], ['#c3c7cc', 0.5]] as const; for (const o of [0, 0.5]) for (const [k, at] of hue) c.addColorStop(o + at, k);
  disc(g, x, y, r, '#a9aeb4'); g.fillStyle = c; g.beginPath(); g.arc(x, y, r * 0.985, 0, 7); g.fill(); g.lineWidth = r * 0.012; g.strokeStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(x, y, r * 0.955, 0, 7); g.stroke();
  disc(g, x, y, r * 0.38, paper); g.save(); g.globalAlpha = 0.5; disc(g, x, y, r * 0.37, '#d9dde1'); g.globalAlpha = 0.5; g.strokeStyle = '#8f959c'; g.lineWidth = r * 0.012; for (const k of [0.37, 0.29]) { g.beginPath(); g.arc(x, y, r * k, 0, 7); g.stroke(); } g.restore(); disc(g, x, y, r * 0.125, paper);
}
export function fit(g: Ctx, text: string, max: number, size: number, weight = 700, stretch = 100) {
  let s = size; do { g.font = `${weight} ${s}px ${FONT}`; (g as unknown as { fontStretch: string }).fontStretch = stretch < 90 ? 'condensed' : stretch > 110 ? 'expanded' : 'normal'; s *= 0.94; } while (g.measureText(text).width > max && s > 8);
}

/** 一行放不下时先缩小，缩到六成还放不下（古典唱片常把乐团、指挥、独唱全署上）就只写前几位，后面用省略号；字体同时设好 */
export function brief(g: Ctx, text: string, max: number, size: number, weight = 500): string {
  fit(g, text, max, size, weight); if (parseFloat(/([\d.]+)px/.exec(g.font)![1]) >= size * 0.6) return text; g.font = `${weight} ${size * 0.72}px ${FONT}`; return trim(g, text, max);
}
/** 用现在的字号，放不下就从后面整个名字、整个词地去掉 */
export function trim(g: Ctx, text: string, max: number): string {
  const wide = (s: string) => g.measureText(s).width <= max; if (wide(text)) return text; const cut = (l: string[], by: string) => { let n = l.length; while (n && !wide(l.slice(0, n).join(by) + '…')) n--; return l.slice(0, n).join(by); }, names = text.split(/(?<=[,/&、+]) /);
  return (cut(names, ' ') || cut(text.split(' '), ' ') || cut([...text], '')).replace(/(?: (?:op|nr|no|vol|pt|in|the|and|for))*[ .,/&、+:;(-]*$/i, '') + '…'; // 不停在“Nr.”“Op.”这种半截上
}

const PALETTES = [['#e6e1d5', '#22302f', '#b5472f', '#8b9a92'], ['#dfe3e6', '#1d2b45', '#c98a2b', '#8a97a6'], ['#efe6da', '#3a2430', '#2f7a78', '#c0a08a'], ['#e3e6dc', '#26331f', '#a8442f', '#9aa886']];
/** 封面取色；没有封面时按标题固定挑一组 */
export const paletteOf = (a?: Pick<Album, 'title' | 'palette' | 'plain'>) => a?.plain ? ['#c4a474', '#3b2a1d', '#7a2a1e', '#e9dcc0'] : a?.palette ?? PALETTES[(a?.title.length ?? 0) % PALETTES.length];
/** 从封面像素里挑四种颜色：最多的在前，彼此拉开距离，鲜艳的优先 */
export function paletteFrom(d: ArrayLike<number>): string[] {
  const m = new Map<number, number[]>(); for (let i = 0; i < d.length; i += 4) { const k = (d[i] >> 5) << 10 | (d[i + 1] >> 5) << 5 | d[i + 2] >> 5, v = m.get(k) ?? [0, 0, 0, 0]; v[0] += d[i]; v[1] += d[i + 1]; v[2] += d[i + 2]; v[3]++; m.set(k, v); }
  const all = [...m.values()].map(v => ({ c: [v[0] / v[3], v[1] / v[3], v[2] / v[3]], n: v[3] })).sort((a, b) => b.n - a.n), out = [all[0].c], far = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  while (out.length < 4) { let best = all[0], top = -1; for (const x of all) { const s = Math.sqrt(x.n) * (0.35 + (Math.max(...x.c) - Math.min(...x.c)) / 255) * Math.min(1, Math.min(...out.map(o => far(o, x.c))) / 130) ** 2; if (s > top) { top = s; best = x; } } out.push(best.c); }
  return out.map(c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join(''));
}
/** 两种颜色放在一起看不看得清（1 到 21，正文要 4.5） */
export const ratio = (a: string, b: string) => { const y = (c: string) => { const [r, g, b] = rgb(c).map(v => { const k = v / 255; return k <= 0.04045 ? k / 12.92 : ((k + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }, [p, q] = [y(a), y(b)]; return (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05); };
/** 印在 bg 上的字用什么颜色：主色里和它差得最远的；还看不清就把这个颜色往深、往浅里调，调到看得清。场景里的光会冲淡一些，所以比 4.5 再高一点 */
export const inkOn = (bg: string, pal: string[]) => {
  const x = [...pal].sort((a, b) => ratio(b, bg) - ratio(a, bg))[0] ?? bg, ends = ['#161616', '#f5f1e6'].sort((a, b) => ratio(b, bg) - ratio(a, bg)), near = ends.find(e => lum(e) > lum(bg) === lum(x) > lum(bg)), end = near && ratio(near, bg) >= 4.5 ? near : ends[0];
  if (ratio(x, bg) < 1.5) return end; /* 主色都和底色差不多，没有颜色可留 */ const A = rgb(x), B = rgb(end); for (let k = 0; k < 1; k += 0.125) { const m = k ? '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('') : x; if (ratio(m, bg) >= 5.5) return m; } return end;
};

let sheet = false;
/** 网页里老唱片纸套用的牛皮纸，全站一张，挂在 --kraft 上 */
export function kraftSheet() { if (sheet) return; sheet = true; kraft(480).toBlob(b => { if (b) document.documentElement.style.setProperty('--kraft', `url(${URL.createObjectURL(b)})`); }, 'image/jpeg', 0.85); }
function kraft(N: number) {
  const [c, g] = canvas(N), R = rng('kraft'); g.fillStyle = '#c8ab7e'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 2600; i++) { const x = R() * N, y = R() * N, a = R() * 7, l = 2 + R() * 7; g.strokeStyle = R() < 0.5 ? `rgba(255,255,255,${0.09 * R()})` : `rgba(60,40,20,${0.1 * R()})`; g.lineWidth = 0.5 + R() * 0.7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  const e = g.createRadialGradient(N / 2, N / 2, N * 0.36, N / 2, N / 2, N * 0.72); e.addColorStop(0, 'rgba(120,80,30,0)'); e.addColorStop(1, 'rgba(110,70,25,.24)'); g.fillStyle = e; g.fillRect(0, 0, N, N);
  for (const [w, k] of [[9, 0.035], [4, 0.05], [1.2, 0.08]]) { g.strokeStyle = `rgba(70,45,20,${k})`; g.lineWidth = w; g.beginPath(); g.arc(N / 2, N / 2, N * 0.482, 0, 7); g.stroke(); }
  return c;
}
/** 老唱片的纸套：中间开孔，露出标芯的照片 */
export function drawBag(g: Ctx, N: number, label?: HTMLImageElement) {
  g.drawImage(kraft(480), 0, 0, N, N); const c = N / 2, r = N * 0.215; g.save(); g.beginPath(); g.arc(c, c, r, 0, 7); g.clip(); g.fillStyle = '#1a1918'; g.fillRect(0, 0, N, N);
  if (label) { const k = Math.min(label.naturalWidth, label.naturalHeight), d = r * 2.32; g.drawImage(label, (label.naturalWidth - k) / 2, (label.naturalHeight - k) / 2, k, k, c - d / 2, c - d / 2, d, d); }
  g.lineWidth = N * 0.012; g.strokeStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(c, c + N * 0.003, r, 0, 7); g.stroke(); g.restore();
}

/** 没有封面图时的占位：纯排版，不假装是真封面。inside 是折门内页，只留底色。坐标系 1000×1000 */
/** 长名字折成几行：按词断，中日文按字断，“/”“-”这类符号不放在行首；挑字最大的折法 */
export function wrap(g: Ctx, text: string, w: number, max = 3): { lines: string[]; size: number } {
  const bits = text.match(/[\u3040-\u30ff\u3400-\u9fff][ー々、。・！？）」』]*|[^\s\u3040-\u30ff\u3400-\u9fff]+|\s+/g)?.flatMap(b => /* 一长串没有空格的，从中间断开 */ b.length > 26 ? b.match(/[^]{1,13}/gu)! : b) ?? [text]; let best = { lines: [text], size: 0 };
  g.font = `700 100px ${FONT}`; const at = bits.map(b => g.measureText(b).width), all = at.reduce((s, x) => s + x, 0);
  for (let n = 1; n <= max; n++) for (const k of n === 1 ? [9] : [1, 1.08, 1.18, 1.32]) {
    const cap = all / n * k, lines: string[] = []; let cur = '', cw = 0, wide = 0; const push = () => { const t = cur.trim(); if (t) { lines.push(t); wide = Math.max(wide, g.measureText(t).width); } cur = ''; cw = 0; };
    bits.forEach((b, i) => { if (cw && cw + at[i] > cap && b.trim() && !/^[/=&+\-–—]$/.test(b)) push(); cur += b; cw += at[i]; }); push(); if (lines.length > n) continue;
    const size = Math.min([112, 100, 84][n - 1], w / wide * 100); if (size > best.size * (n > 1 ? 1.12 : 1)) best = { lines, size };
  }
  return best;
}
/** left：左边被侧标盖住的宽度（按 1000 算），字往右让 */
export function drawCover(g: Ctx, size: number, a: Pick<Album, 'title' | 'artist' | 'palette' | 'plain'> & { /** 真封面还在路上：左下角说一声，免得当成没有资料 */ due?: boolean }, inside = false, left = 0) {
  const pal = paletteOf(a), [p0, p1, p2] = pal, R = rng(a.title + a.artist), ink = inkOn(p0, pal), pair = (y: number, s: number) => { g.fillStyle = ink; const x = Math.max(62, left + 40), w = 938 - x; const t = wrap(g, printed(a.title), w), z = Math.min(s, t.size), top = y - (s - z) * 0.55; g.font = `700 ${z}px ${FONT}`; t.lines.forEach((l, i) => g.fillText(l, x, top + i * z * 1.12)); g.fillText(brief(g, printedBy(a.artist), w, 46, 500), x + 2, top + (t.lines.length - 1) * z * 1.12 + 68); };
  g.save(); g.scale(size / 1000, size / 1000); g.beginPath(); g.rect(0, 0, 1000, 1000); g.clip(); g.fillStyle = p0; g.fillRect(0, 0, 1000, 1000);
  if (a.plain) { g.strokeStyle = p1; g.lineWidth = 6; g.strokeRect(46, 46, 908, 908); g.strokeRect(62, 62, 876, 876); if (!inside) { // 两面各一首的，歌名分两行
    const name = printed(a.title), two = name.split(' / '), pair = two.length === 2 && name.length > 24; g.textAlign = 'center'; g.fillStyle = p2; if (pair) two.forEach((t, i) => { fit(g, t, 780, 50, 800); g.fillText(t, 500, 146 + i * 60); }); else { g.fillText(brief(g, printed(a.title), 760, 84, 800), 500, 200); } g.fillStyle = p1; g.fillText(brief(g, printedBy(a.artist), 760, 44, 500), 500, 262); g.textAlign = 'left'; } }
  else if (!inside) { const q = Math.abs(lum(p1) - lum(p0)) > 0.12 ? p1 : ink; if (CD) compact(g, 690, 690, 250, p0); else { disc(g, 690, 690, 250, q); disc(g, 690, 690, 86, p2); disc(g, 690, 690, 10, p0); } pair(166, 112); }
  if (a.due && !inside) { const x = Math.max(62, left + 40), t = L('封面加载中', 'Loading cover'); g.fillStyle = g.strokeStyle = a.plain ? p2 : ink; g.lineWidth = 5; g.lineCap = 'round'; const y = a.plain ? 880 : 908; g.globalAlpha = 0.25; g.beginPath(); g.arc(x + 18, y, 16, 0, 7); g.stroke(); g.globalAlpha = 1; g.beginPath(); g.arc(x + 18, y, 16, -1.6, 0.4); g.stroke(); g.font = `550 42px ${FONT}`; g.fillText(t, x + 50, y + 15); }
  // 纸张颗粒
  g.globalAlpha = 0.05; for (let i = 0; i < 2600; i++) { g.fillStyle = i % 2 ? '#fff' : '#000'; g.fillRect(R() * 1000, R() * 1000, 2.2, 2.2); }
  g.restore();
}

/** 圆头像里没有封面图时：画一张小唱片，不留被圆边切断的字。配色照名字挑，几位并排不全是一个颜色 */
export function drawFace(g: Ctx, size: number, a: Pick<Album, 'artist'>) {
  const pal = PALETTES[a.artist.length % PALETTES.length], [p0, p1, p2] = pal, q = Math.abs(lum(p1) - lum(p0)) > 0.12 ? p1 : inkOn(p0, pal); g.save(); g.scale(size / 1000, size / 1000); g.fillStyle = q; g.fillRect(0, 0, 1000, 1000); if (CD) { compact(g, 500, 500, 340, q); g.restore(); return; }
  g.strokeStyle = p0; g.lineWidth = 3; g.globalAlpha = 0.16; for (let r = 230; r < 480; r += 34) { g.beginPath(); g.arc(500, 500, r, 0, 7); g.stroke(); } g.globalAlpha = 1; disc(g, 500, 500, 176, p2); disc(g, 500, 500, 22, p0); g.restore();
}
/** 封面上哪一块最有看头：缩成 24×24 再比明暗起伏，细小的字缩没了，不会专挑有字的地方 */
function lively(cover: CanvasImageSource, w: number, h: number): [number, number] {
  const N = 24, [, g] = canvas(N); g.drawImage(cover, 0, 0, N, N); let p: Uint8ClampedArray; try { p = g.getImageData(0, 0, N, N).data; } catch { return [0.5, 0.4]; }
  let best: [number, number] = [0.5, 0.4], top = -1; for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { const x0 = Math.round((N - w * N) * i / 4), y0 = Math.round((N - h * N) * j / 4); let n = 0, a = 0, b = 0; for (let y = y0; y < y0 + h * N - 0.5; y++) for (let x = x0; x < x0 + w * N - 0.5; x++) { const q = (y * N + x) * 4, v = 0.3 * p[q] + 0.59 * p[q + 1] + 0.11 * p[q + 2]; n++; a += v; b += v * v; } const s = b / n - (a / n) ** 2; if (s > top) { top = s; best = [i / 4, j / 4]; } }
  return best;
}
/** 封面的一块放大，压成两种颜色，像印在封底上的配图。zoom 是放大几倍 */
export function duotone(cover: CanvasImageSource, zoom: number, dark: string, light: string, w = 1, h = 1, W = 480) {
  const big = Math.max(w, h) * zoom, [x, y] = lively(cover, w / big, h / big), H = Math.round(W * h / w), [c, g] = canvas(W, H), iw = (cover as HTMLImageElement).naturalWidth || (cover as HTMLCanvasElement).width, k = iw / zoom / Math.max(w, h); g.drawImage(cover, (iw - k * w) * x, (iw - k * h) * y, k * w, k * h, 0, 0, W, H);
  try { const d = g.getImageData(0, 0, W, H), a = rgb(dark), b = rgb(light), p = d.data; let lo = 255, hi = 0; const L = new Float32Array(W * H); for (let i = 0; i < L.length; i++) { const v = L[i] = 0.3 * p[i * 4] + 0.59 * p[i * 4 + 1] + 0.11 * p[i * 4 + 2]; if (v < lo) lo = v; if (v > hi) hi = v; } const m = Math.max(40, hi - lo); for (let i = 0; i < L.length; i++) { const t = (L[i] - lo) / m; for (const q of [0, 1, 2]) p[i * 4 + q] = a[q] + (b[q] - a[q]) * t; } g.putImageData(d, 0, 0); } catch { return null; }
  return c;
}
/** 两种拉得开的颜色，给配图用 */
export const pairOf = (pal: string[]) => { const l = [...pal].sort((a, b) => lum(a) - lum(b)), a = l[0], b = l[l.length - 1]; return lum(b) - lum(a) > 0.25 ? [a, b] : [a, '#e9e2d2']; };
/** 一面印几行：换了一段先印那段的名字（第几交响曲、套装里的哪张），再是曲目 */
export const linesOf = (ts: Track[]): { head?: string; t: Track; i: number }[] => ts.flatMap((t, i) => t.head && t.head !== ts[i - 1]?.head ? [{ head: t.head, t, i }, { t, i }] : [{ t, i }]);
/** 一面一段，排成几栏；返回最低处 */
function sidesList(g: Ctx, p: Pressing, x: number, y: number, w: number, room: number, cols: number, ink: string) {
  const list = p.sides.filter(s => s.tracks.length); if (list.length > 12) cols = Math.max(cols, 4); const rows = Math.ceil(list.length / cols), gap = cols > 3 ? 26 : 40, head = list.length > 12 ? 40 : 58, cw = (w - gap * (cols - 1)) / cols, most = Math.max(1, ...list.map(s => linesOf(s.tracks).length)), lh = Math.min(33, (room / Math.max(1, rows) - head) / most), z = Math.min(23, lh * 0.72); let low = y; g.fillStyle = ink;
  list.forEach((s, i) => {
    const X = x + (i % cols) * (cw + gap), row = Math.floor(i / cols), Y = y + row * (most * lh + head); g.textAlign = 'left'; g.font = `800 ${Math.max(18, z)}px ${FONT}`; g.fillText(p.cd ? list.length > 1 ? `DISC ${i + 1}` : '' : L(`${s.name} 面`, `Side ${s.name}`), X, Y);
    linesOf(s.tracks).forEach(({ head, t, i: no }, k) => { const v = Y + 3 + lh * (k + 1), time = t.duration && !t.assumed ? fmt(t.duration) : ''; g.textAlign = 'left'; low = Math.max(low, v); if (head) { g.fillText(brief(g, head, cw, z, 700), X, v); return; } g.font = `500 ${z}px ${FONT}`; g.fillText(`${no + 1}`, X, v); let n = printed(t.title, true); const max = cw - z * 1.4 - (time ? g.measureText(time).width + 16 : 0); while (g.measureText(n).width > max && n.length > 4) n = n.slice(0, -2) + '…'; g.fillText(n, X + z * 1.4, v); g.textAlign = 'right'; g.fillText(time, X + cw, v); });
  }); g.textAlign = 'left'; return low;
}
const imprint = (p: Pressing) => [p.label, p.catno, p.year, p.country].filter(Boolean).join('   ');
function barcode(g: Ctx, p: Pressing, x = 740, y = 850) { if (!p.barcode) return; g.fillStyle = '#fff'; g.fillRect(x, y, 200, 92); g.fillStyle = '#111'; const R = rng(p.barcode); let q = x + 14; while (q < x + 184) { const w = 1.5 + R() * 4; g.fillRect(q, y + 10, w, 62); q += w + 1.5 + R() * 4; } g.textAlign = 'left'; g.font = `500 13px ${FONT}`; g.fillText(p.barcode, x + 14, y + 88); }

/** 没有封底图时画的封底：曲目、厂牌和编号都来自资料，配图取自封面。坐标系 1000×1000；off 是右边被侧标盖住多宽，字都让开 */
export function drawBack(g: Ctx, size: number, a: Album, p: Pressing, cover?: CanvasImageSource, off = 0) {
  const pal = paletteOf(a), bg = pal[0], ink = inkOn(bg, pal), R = rng(a.title + 'back'), [d, l] = pairOf(pal), many = p.sides.length > 4 || Math.max(...p.sides.map(s => linesOf(s.tracks).length), 0) > 9, kind = !cover || many ? 0 : 1 + Math.floor(R() * 3);
  g.save(); g.scale(size / 1000, size / 1000); g.fillStyle = bg; g.fillRect(0, 0, 1000, 1000); const pic = (x: number, y: number, w: number, h: number, zoom: number) => { const c = duotone(cover!, zoom, d, l, w, h); if (c) g.drawImage(c, x, y, w, h); }, foot = () => { g.fillStyle = ink; g.textAlign = 'left'; g.font = `600 20px ${FONT}`; fit(g, imprint(p), 660 - off, 20, 600); g.fillText(imprint(p), 60, 936); barcode(g, p, 740 - off); }, W = 880 - off;
  if (kind === 1) { // 上半幅配图
    const four = p.sides.length > 2, u = four ? 400 : 470; pic(0, 0, 1000, u, 1.5); g.fillStyle = ink; g.fillText(brief(g, printed(a.title), 580 - off, 46, 800), 60, u + 68); g.textAlign = 'right'; g.fillText(brief(g, printedBy(a.artist), 280, 28, 500), 940 - off, u + 68); g.textAlign = 'left'; g.fillRect(60, u + 88, W, 2); sidesList(g, p, 60, u + 132, W, 740 - u, 2, ink); foot();
  } else if (kind === 2) { // 右边一条配图
    pic(600, 0, 400, 1000, 1.8); g.fillStyle = ink; g.fillText(brief(g, printed(a.title), 480, 64, 800), 60, 116); g.fillText(brief(g, printedBy(a.artist), 480, 30, 500), 60, 160); sidesList(g, p, 60, 250, 480, 610, 1, ink); g.fillStyle = ink; fit(g, imprint(p), 480, 20, 600); g.fillText(imprint(p), 60, 936); barcode(g, p, 770 - off, 878);
  } else if (kind === 3) { // 中间一小幅，四周留白
    const four = p.sides.length > 2, u = four ? 260 : 340; const mid = 500 - off / 2; pic(mid - u / 2, 80, u, u, 1.04); g.fillStyle = ink; g.textAlign = 'center'; g.fillText(brief(g, printed(a.title), 820 - off, 50, 800), mid, u + 156); g.fillText(brief(g, printedBy(a.artist), 700, 28, 500), mid, u + 196); g.textAlign = 'left'; sidesList(g, p, 130 - off / 2, u + 262, 740, 610 - u, 2, ink); foot();
  } else { g.fillStyle = ink; g.fillText(brief(g, printed(a.title), W, 64, 800), 60, 110); g.fillText(brief(g, printedBy(a.artist), W, 34, 500), 60, 156); g.fillRect(60, 186, W, 3); sidesList(g, p, 60, 246, W, 590, p.sides.length > 6 ? 3 : 2, ink); foot(); }
  g.restore();
}
/** 歌词本里的一页图：整幅封面居中，四周留白，底色和对面那页曲目一样 */
export function drawPlate(g: Ctx, size: number, a: Album, cover?: CanvasImageSource) {
  const pal = paletteOf(a), u = size * 0.62, x = (size - u) / 2; g.fillStyle = pal[0]; g.fillRect(0, 0, size, size); if (!cover) return drawCover(g, size, a, true);
  g.drawImage(cover, x, x, u, u); /* 封面的底色和纸一样时，也看得出图到哪里为止 */ g.strokeStyle = inkOn(pal[0], pal); g.globalAlpha = 0.16; g.lineWidth = Math.max(1, size / 900); g.strokeRect(x, x, u, u); g.globalAlpha = 1;
}
/** 折页打开后的里面：左页铺配图，右页曲目 */
export function drawGate(g: Ctx, size: number, a: Album, p: Pressing, left: boolean, cover?: CanvasImageSource) {
  const pal = paletteOf(a), [d, l] = pairOf(pal), bg = pal[0], ink = inkOn(bg, pal); g.save(); g.scale(size / 1000, size / 1000); g.fillStyle = bg; g.fillRect(0, 0, 1000, 1000);
  if (left) { const c = cover && /* 整幅，不放大：裁到一半，封面上的字会断开 */ duotone(cover, 1, d, l, 1, 1, 800); if (c) g.drawImage(c, 0, 0, 1000, 1000); else { const R = rng(a.title); g.fillStyle = pal[1]; for (let i = 0; i < 5; i++) { g.globalAlpha = 0.18; g.beginPath(); g.arc(500, 500, 460 - i * 88 + R() * 20, 0, 7); g.fill(); } g.globalAlpha = 1; } }
  else { g.fillStyle = ink; g.fillText(brief(g, printed(a.title), 880, 52, 800), 60, 108); g.fillText(brief(g, printedBy(a.artist), 880, 28, 500), 60, 150); g.fillRect(60, 180, 880, 2); sidesList(g, p, 60, 240, 880, 640, 2, ink); g.fillStyle = ink; g.font = `500 18px ${FONT}`; g.fillText(imprint(p), 60, 940); }
  g.restore();
}

/** 值噪声 fbm */
function noise(seed: string) {
  const R = rng(seed), P = new Float32Array(4096).map(() => R());
  const v = (x: number, y: number) => { const xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi, u = a * a * (3 - 2 * a), w = b * b * (3 - 2 * b), k = xi * 73 + yi * 179; /* 格子上四个角：往右一格 +73，往下一格 +179 */ return (P[k & 4095] * (1 - u) + P[k + 73 & 4095] * u) * (1 - w) + (P[k + 179 & 4095] * (1 - u) + P[k + 252 & 4095] * u) * w; };
  // 一层一层转个角度，最粗的那层再被细的推一推：不然格子的横竖线会露出来，花纹有直边、有对称的十字
  /** 只有粗的两层，推花纹用：带着细碎的去推，会推出一个个小圆眼 */
  const soft = (x: number, y: number) => v(x + 0.31 * Math.sin(y * 1.9), y + 0.31 * Math.sin(x * 2.1 + 1)) * 0.72 + v(x * 1.32 - y * 0.93 + 9, x * 0.93 + y * 1.32) * 0.28;
  return Object.assign((x: number, y: number) => { const b = v(x * 1.72 - y * 1.21 + 9, x * 1.21 + y * 1.72), c = v(x * 1.05 + y * 4.17, y * 1.05 - x * 4.17 + 5); return v(x + (b - 0.5) * 0.9, y + (c - 0.5) * 0.9) * 0.5 + b * 0.27 + c * 0.15 + v(x * 8.3 - y * 3.2, x * 3.2 + y * 8.3) * 0.08; }, { soft });
}

/** 逐点算花纹用多大的格子：封面后面露出来的那种小图不用一点对一点 */
const grid = (S: number) => S <= 256 ? S : S <= 512 ? Math.max(256, Math.round(S * 0.8)) : Math.min(S, 640);
/** 掺在胶里的云母粉：压片时胶从中间往外流，粉顺着流向排开，留下一缕缕亮纹 */
const near = (l: number[][], r: number, g: number, b: number) => { let d = 1e9; for (const q of l) d = Math.min(d, Math.abs(q[0] - r) + Math.abs(q[1] - g) + Math.abs(q[2] - b)); return Math.min(1, Math.max(0, (130 - d) / 70)); };
const streaks = (seed: string) => { const N = noise(seed + 'mica'); return (x: number, y: number) => { const r = Math.hypot(x, y), a = Math.atan2(y, x) + (N.soft(x * 1.1 + 4, y * 1.1) - 0.5) * 1.7 + r * 0.5, u = Math.cos(a), v = Math.sin(a), f = N(u * 9 + r * 0.8, v * 9 - r * 0.6) * 0.5 + N(u * 34 + r * 1.6, v * 34 + 7 - r * 1.2) * 0.5, t = Math.min(1, Math.max(0, (f - 0.36) / 0.3)); return { wide: N(x * 1.6 + u * 0.4, y * 1.6 + 3), line: t * t * (3 - 2 * t) }; }; };
function flow(g: Ctx, S: number, seed: string, sheen: NonNullable<VinylLook['sheen']>) {
  const n = grid(S), [c, q] = canvas(n); q.drawImage(g.canvas, 0, 0, n, n); const im = q.getImageData(0, 0, n, n), d = im.data, l = sheen.colors.map(rgb), f = streaks(seed), soft = sheen.kind === 'pearl' ? 0.7 : 1;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, k = near(l, d[i], d[i + 1], d[i + 2]) * soft; if (!k) { d[i + 3] = 0; continue; } const s = f(x / n * 2 - 1, y / n * 2 - 1), m = 1 + k * (0.19 * (s.wide - 0.5) + 0.1 * (s.line - 0.5)), a = k * 12 * s.line; for (let j = 0; j < 3; j++) d[i + j] = d[i + j] * m + a * (0.55 + d[i + j] / 420); }
  q.putImageData(im, 0, 0); g.drawImage(c, 0, 0, S, S);
}
function glitter(g: Ctx, S: number, seed: string, hues: string[]) { const R = rng(seed + 'glitter'); for (let i = 0; i < 6400; i++) { const a = R() * 7, r = Math.sqrt(R()) * S / 2, z = S * (0.0007 + R() ** 4 * 0.0026), c = rgb(hues[i % hues.length]), k = 0.7 + R() * 0.8; g.fillStyle = `rgba(${c.map(v => Math.min(255, v * k) | 0)},${0.5 + R() * 0.5})`; g.fillRect(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r, z * 2, z * (1 + R())); } }
/** 哪里是金属、珠光、闪粉：蓝色通道，给材质的 metalnessMap 用 */
export function drawSheen(skin: HTMLCanvasElement, look: VinylLook, seed: string): HTMLCanvasElement {
  const n = 384, [c, q] = canvas(n); q.fillStyle = '#000'; q.fillRect(0, 0, n, n); if (look.sheen) { q.drawImage(skin, 0, 0, n, n); const im = q.getImageData(0, 0, n, n), d = im.data, l = look.sheen.colors.map(rgb), f = streaks(seed), top = look.sheen.kind === 'pearl' ? 0.35 : 1; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, k = near(l, d[i], d[i + 1], d[i + 2]), s = f(x / n * 2 - 1, y / n * 2 - 1); d[i] = d[i + 1] = d[i + 2] = 255 * k * top * (0.78 + 0.22 * s.line); d[i + 3] = 255; } q.putImageData(im, 0, 0); }
  if (look.glitter) { q.globalCompositeOperation = 'lighter'; glitter(q, n, seed, ['#7a7a7a']); } return c;
}

/** 胶体颜色（平面俯视图，alpha 即不透明度） */
export function drawVinyl(S: number, look: VinylLook, seed: string, a?: Album, cover?: CanvasImageSource): HTMLCanvasElement {
  const [c, g] = canvas(S), h = S / 2, R = rng(seed + look.text), C = look.colors, c0 = C[0], c1 = C[1] ?? C[0], c2 = C[2] ?? c1;
  const clear = '#dfe6e4';
  const fill = (hex: string, al: number) => { const [r, gg, b] = rgb(hex); g.fillStyle = `rgba(${r},${gg},${b},${al})`; g.fillRect(0, 0, S, S); };
  const pixels = (f: (x: number, y: number, r: number, th: number) => [number[], number]) => {
    const n = grid(S), [t, q] = canvas(n), im = q.createImageData(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x / n * 2 - 1, Y = y / n * 2 - 1, r = Math.hypot(X, Y); if (r > 1.02) continue; const [col, al] = f(X, Y, r, Math.atan2(Y, X)), i = (y * n + x) * 4; im.data[i] = col[0]; im.data[i + 1] = col[1]; im.data[i + 2] = col[2]; im.data[i + 3] = al * 255; }
    q.putImageData(im, 0, 0); g.drawImage(t, 0, 0, S, S);
  };
  /** 平滑的场（推花纹用）先在粗格子上算好，再插值：省一多半时间 */
  const coarse = (f: (x: number, y: number) => number) => { const n = S <= 256 ? 40 : 96, m = n + 1, T = new Float32Array(m * m); for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) T[j * m + i] = f(i / n * 2.1 - 1.05, j / n * 2.1 - 1.05); return (x: number, y: number) => { const X = (x + 1.05) / 2.1 * n, Y = (y + 1.05) / 2.1 * n, i = Math.min(n - 1, Math.max(0, X | 0)), j = Math.min(n - 1, Math.max(0, Y | 0)), u = X - i, v = Y - j, o = j * m + i; return (T[o] * (1 - u) + T[o + 1] * u) * (1 - v) + (T[o + m] * (1 - u) + T[o + m + 1] * u) * v; }; };
  const mix = (p: number[], q: number[], k: number) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k], sm = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  /** 两块料压到一起的那道缝：离得远的一边是 0、另一边是 1；料是从中间往外流的，缝顺着流向轻轻弯，两边拉出细丝互相渗进去。off 离缝多远，run 沿着缝走到哪儿，n 是第几道缝 */
  const seam = (N: ReturnType<typeof noise>, n: number, r: number) => (off: number, run: number) => { const f = 0.012 + r * 0.03, k = sm(-f, f, off + (N.soft(run * 1.5 + 5, n * 9 + 2) - 0.5) * 0.22 + (N.soft(run * 5 + 3, n * 9 + 6) - 0.5) * 0.05); return Math.min(1, Math.max(0, k + (N(off * 30 + 7, run * 2.6 + n * 5) - 0.5) * k * (1 - k) * 5)); };
  const A = rgb(c0), B = rgb(c1), D = rgb(c2), /* 混色里的黑、白是不透的，除非写明 */ firm = C.length > 1 && !/trans\w*[ -]+(black|white)|(black|white) trans|black ice/i.test(look.text) ? ['#0c0c0d', '#f1efe9'] : [], al = (hex: string) => hex === clear ? 0.18 : firm.includes(hex) ? 1 : look.opacity, a0 = al(c0), a1 = al(c1), a2 = al(c2);
  switch (look.style) {
    case 'black': fill('#0b0b0c', 1); break;
    case 'solid': case 'clear': case 'translucent': case 'glow': fill(c0, look.opacity); break;
    // 两团颜色的胶一起压开：先按两个方向各推一把，边上拉出细丝，块面里也有浓淡
    case 'marble': { const N = noise(seed), W = N.soft, V = C.slice(2, 6).map(rgb), push = (o: number, e: number) => coarse((x, y) => { const X = x * 1.5, Y = y * 1.5, a = (W(X + 3, Y + 3) - 0.5) * 2.6, b = (W(X + 31, Y + 17) - 0.5) * 2.6; return (W(X * 1.3 + a + o, Y * 1.3 + b + e) - 0.5) * 3.4; }), P = push(7, 0), Q = push(41, 23); pixels((x, y) => { const X = x * 1.5, Y = y * 1.5, p = P(x, y), q = Q(x, y), d = N(X * 1.9 + p * 2.3, Y * 1.9 + q * 2.3) - 0.5, soft = (n: number, lo: number, hi: number) => { const m = sm(lo, hi, n); return Math.min(1, Math.max(0, m + d * (0.55 + m * (1 - m) * 3.4))); }, k = soft(N(X + p, Y + q), 0.38, 0.64); let o = mix(A, B, k), a = al(c0) + (al(c1) - al(c0)) * k; V.forEach((v, i) => { const m = soft(N(X - q + 11 * (i + 1), Y + p + 7 * i), 0.5, 0.68); o = mix(o, v, m); a += (al(C[i + 2]) - a) * m; }); return [o, a]; }); break; }
    case 'smoke': { const N = noise(seed), base = c0 === clear ? rgb('#c9cfcd') : A, thin = c0 === clear ? 0.36 : 0.66, P = coarse((x, y) => (N.soft(x * 1.6 + 3, y * 1.6) - 0.5) * 3.8), Q = coarse((x, y) => (N.soft(x * 1.6 + 23, y * 1.6 + 11) - 0.5) * 3.8); pixels((x, y) => { const k = sm(0.33, 0.72, N(x * 1.8 + P(x, y), y * 1.8 + Q(x, y))); return [mix(base, B, k), thin + k * (0.92 - thin)]; }); break; }
    // 两块料压在一起，交界处互相渗进去
    case 'merge': { const N = noise(seed), V = C.slice(0, 6).map(rgb), n = V.length, O = C.map(al), P = coarse((x, y) => (N.soft(x * 1.4 + 5, y * 1.4) - 0.5) * 3), Q = coarse((x, y) => (N.soft(x * 1.4 + 25, y * 1.4 + 13) - 0.5) * 3); pixels((x, y) => { const w = P(x, y), h = Q(x, y), u = Math.min(n - 1, Math.max(0, (x * 0.62 + (N(x * 1.7 + w, y * 1.7 + h) - 0.5) * 1.5) * n / 2 + (n - 1) / 2)), i = Math.min(V.length - 2, Math.floor(u)), k = sm(0.3, 0.7, u - i); return [mix(V[i], V[i + 1], k), O[i] + (O[i + 1] - O[i]) * k]; }); break; }
    // 风车是弯的，cornetto 是直的楔形；写了几辐就画几辐
    case 'pinwheel': { const N = noise(seed), said = /(\w+)[- ]spoke/i.exec(look.text)?.[1].toLowerCase() ?? '', arms = ({ three: 3, four: 4, five: 5, six: 6, eight: 8 } as Record<string, number>)[said] ?? 6, bend = /cornetto|spoke/i.test(look.text) ? 0.5 : 3.4, thin = /spinner/i.test(look.text) ? 0.55 : 0, V = C.map(rgb), O = C.map(al), n = Math.max(1, C.length - 1); pixels((x, y, r, th) => { const a = th + r * bend + (N(x * 2.5, y * 2.5) - 0.5) * 0.45, v = Math.sin(a * arms), i = C.length > 2 ? 1 + ((Math.floor(a * arms / (Math.PI * 2)) % n) + n) % n : 1, k = sm(thin - 0.12, thin + 0.12, v); return [mix(A, V[i] ?? B, k), O[0] + ((O[i] ?? O[0]) - O[0]) * k]; }); break; }
    case 'burst': { const N = noise(seed); pixels((x, y, r, th) => { const e = 0.6 + (N(Math.cos(th) * 7 + 9, Math.sin(th) * 7 + 9) - 0.5) * 1.5 + (N(x * 3, y * 3) - 0.5) * 0.2, k = sm(e - 0.09, e + 0.09, r), q = C.length > 2 ? sm(0.24, 0.3, r - e) : 0; return [mix(mix(B, A, k), D, q), al(c1) + (al(c0) - al(c1)) * k]; }); break; }
    case 'quad': { const N = noise(seed), V = C.map(rgb), O = C.map(al), n = C.length > 3 ? 4 : 2; pixels((x, y, r) => { const kx = seam(N, y > 0 ? 3 : 4, r)(x, y), ky = seam(N, x > 0 ? 5 : 6, r)(y, x), at = n === 4 ? [0, 1, 3, 2] : [0, 1, C.length > 2 ? 2 : 1, 0], m = (p: number, q: number, k: number): [number[], number] => [mix(V[p], V[q], k), O[p] + (O[q] - O[p]) * k], [u, a1] = m(at[0], at[1], kx), [v, a2] = m(at[2], at[3], kx); return [mix(u, v, ky), a1 + (a2 - a1) * ky]; }); break; }
    case 'sides': fill(c0, al(c0)); break;
    // 顺着旋臂拉出细丝，两色的边是融开的
    case 'swirl': { const N = noise(seed), V = C.slice(0, 7).map(rgb), n = V.length, O = C.map(al), P = coarse((x, y) => N.soft(x * 1.7 + 4, y * 1.7) - 0.5), wisp = (a: number, r: number) => N(Math.cos(a) * 4.5 + r * 1.2 + 6, Math.sin(a) * 4.5 - r) - 0.5; pixels(n > 2 ? (x, y, r, th) => { /* 三种以上，一圈里挨个排 */ const m = n > 3 ? 1 : 2, a = th * m + r * 7 + P(x, y) * 5, f = a / (Math.PI * 2) * n + wisp(a, r) * 1.6, i = Math.floor(f), at = (j: number) => V[((j % n) + n) % n], k = sm(0.25, 0.75, f - i), o = (j: number) => O[((j % n) + n) % n]; return [mix(at(i), at(i + 1), k), o(i) + (o(i + 1) - o(i)) * k]; } : (x, y, r, th) => { const a = th * 2 + r * 8 + P(x, y) * 7, k = sm(-0.6, 0.6, Math.sin(a)), v = Math.min(1, Math.max(0, k + wisp(a, r) * (0.5 + k * (1 - k) * 3))); return [mix(A, B, v), a0 + (a1 - a0) * v]; }); break; }
    case 'galaxy': { const N = noise(seed), P = coarse((x, y) => (N.soft(x * 1.6, y * 1.6 + 7) - 0.5) * 3), Q = coarse((x, y) => (N.soft(x * 1.6 + 19, y * 1.6 + 29) - 0.5) * 3); pixels((x, y, _r, th) => { const k = N(x * 2 + P(x, y), y * 2 + Q(x, y)), s = N(x * 40 + th, y * 40) > 0.8 ? 1 : 0; return [mix(mix(mix([14, 12, 34], A, sm(0.3, 0.55, k)), B, sm(0.5, 0.75, k)), [235, 232, 250], s), 1]; }); for (let i = 0; i < 260; i++) disc(g, R() * S, R() * S, S * 0.0006 + R() ** 4 * S * 0.003, 'rgba(240,238,255,.9)'); break; }
    case 'half': { const N = noise(seed); pixels((x, y, r) => { const k = seam(N, 0, r)(x, y); return [mix(A, B, k), a0 + (a1 - a0) * k]; }); break; }
    case 'tri': { const N = noise(seed); pixels((x, y, r) => { const k = seam(N, 1, r)(x + 0.335, y), q = seam(N, 2, r)(x - 0.335, y); return [mix(mix(A, B, k), D, q), (a0 + (a1 - a0) * k) * (1 - q) + a2 * q]; }); break; }
    // 里面一块、外面一圈：边是圆的，料往外挤，拉出长短不一的须
    case 'colorInColor': { const N = noise(seed); pixels((_x, _y, r, th) => { const c = Math.cos(th), s = Math.sin(th), e = 0.7 + (N.soft(c * 1.2 + 4, s * 1.2 + 4) - 0.5) * 0.24 + (N.soft(c * 3.4 + 20, s * 3.4 + 20) - 0.5) * 0.1, k = sm(e - 0.06, e + 0.06, r), v = Math.min(1, Math.max(0, k + (N(c * 13 + 40, s * 13 + r * 2 + 40) - 0.5) * k * (1 - k) * 2.6)); return [mix(A, B, v), a0 + (a1 - a0) * v]; }); break; }
    case 'splatter': {
      fill(c0, al(c0)); splash(C.slice(1), 520); break;
    }
    case 'picture': if (cover) g.drawImage(cover, 0, 0, S, S); else drawCover(g, S, a ?? { title: '', artist: '' }, true); break;
  }
  if (look.sheen) flow(g, S, seed, look.sheen); if (look.drops) splash(look.drops, 360); if (look.glitter) glitter(g, S, seed, look.glitter);
  return c;
  function splash(drops: string[], n: number) {
      for (let i = 0; i < n; i++) {
        const th = R() * 7, r0 = (0.2 + R() ** 0.6 * 0.8) * h, len = (0.01 + R() ** 3 * 0.24) * h, w = (0.0025 + R() ** 4 * 0.03) * h; g.save(); g.translate(h, h); g.rotate(th); g.fillStyle = drops[i % drops.length];
        g.beginPath(); g.moveTo(r0 - len, 0); g.quadraticCurveTo(r0, -w * 1.3, r0 + w, 0); g.quadraticCurveTo(r0, w * 1.3, r0 - len, 0); g.fill(); if (R() < 0.4) disc(g, r0 + w + R() * 0.03 * h, 0, w * 0.6, drops[i % drops.length]); g.restore();
      }
  }
}

/** 几张碟颜色不同：第二张从后面露出来 */
export function drawDiscPair(S: number, p: Pressing, a?: Album, cover?: HTMLImageElement): HTMLCanvasElement {
  const n = p.plates?.findIndex(d => inchOf(d) < inchOf(p) || !!d.shape) ?? -1, small = n >= 0, o = small ? p.looks?.[n] ?? (p.looks?.[0] ?? p.look) : p.looks?.find(l => l.colors.join() + l.style !== p.looks![0].colors.join() + p.looks![0].style); if (!o || p.shape) return drawDiscIcon(S, p, a, cover);
  // 附带一张小的：小的压在大的右下角
  if (small) { const [c, g] = canvas(S), s = Math.round(S * 0.88), q = Math.round(s * dimsOf(p.plates![n]).far / dimsOf(p).far), at = S - q / 2; g.drawImage(drawDiscIcon(s, p, a, cover), 0, 0); g.globalCompositeOperation = 'destination-out'; disc(g, at, at, q / 2 + S * 0.022, '#000'); g.globalCompositeOperation = 'source-over'; g.drawImage(drawDiscIcon(q, { ...p, ...p.plates![n], plates: undefined, looks: undefined, look: o }, a, cover), S - q, S - q); return c; }
  const [c, g] = canvas(S), s = Math.round(S * 0.8), d = S - s; g.drawImage(drawDiscIcon(s, { ...p, look: o }, a, cover), d, d); g.globalCompositeOperation = 'destination-out'; disc(g, s / 2, s / 2, s / 2 + S * 0.022, '#000'); g.globalCompositeOperation = 'source-over'; g.drawImage(drawDiscIcon(s, p, a, cover), 0, 0); return c;
}
/** 数据库里用的平面小图：唱片俯视 */
export function drawDiscIcon(S: number, p: Pressing, a?: Album, cover?: HTMLImageElement): HTMLCanvasElement {
  const D = dimsOf(p), [c, g] = canvas(S), h = S / 2, k = (h - 1) / D.far, o = p.shape && outline(p.shape), q = D.radius * k; g.beginPath(); if (o) { for (const e of o.rim) g.lineTo(h + Math.cos(e.a) * e.r * (h - 1), h - Math.sin(e.a) * e.r * (h - 1)); g.closePath(); } else g.arc(h, h, h - 1, 0, 7); g.clip(); g.drawImage(drawVinyl(S, p.look.style === 'sides' ? { ...p.look, style: 'half' } : p.look, p.id, a, cover), 0, 0);
  g.strokeStyle = lum(p.look.colors[0]) > 0.4 ? 'rgba(0,0,0,.13)' : 'rgba(255,255,255,.10)'; g.lineWidth = Math.max(0.6, S / 220); for (let r = 0.42; r < 0.96; r += 0.09) { g.beginPath(); g.arc(h, h, q * r, 0, 7); g.stroke(); } if (o) { g.beginPath(); g.arc(h, h, q, 0, 7); g.stroke(); }
  g.globalAlpha = 0.28; g.globalCompositeOperation = 'screen'; for (const t of [-0.9, 2.24]) { const q = g.createConicGradient(t - 0.3, h, h); q.addColorStop(0, 'transparent'); q.addColorStop(0.05, '#fff'); q.addColorStop(0.1, 'transparent'); g.fillStyle = q; g.fillRect(0, 0, S, S); } if (p.holo && p.holo.kind !== 'etched') { const w = p.holo.kind === 'hologram' ? Math.min(q, D.label * k + h * 0.13) : q, z = g.createConicGradient(0.4, h, h); for (let i = 0; i <= 18; i++) z.addColorStop(i / 18, `hsl(${i * 100 % 360} 90% 60% / ${i % 3 ? 0.95 : 0.1})`); g.globalAlpha = 0.75; g.fillStyle = z; g.beginPath(); g.arc(h, h, w, 0, 7); g.fill(); }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  if (p.look.style !== 'picture') { const f = paperOf(a, p); disc(g, h, h, D.label * k, f.bg); if (f.kind === 'mould') disc(g, h, h, D.label * k * 0.53, p.look.colors[0]); g.fillStyle = '#e6e8e1'; for (const l of gapsOf(p)) { g.beginPath(); for (const [x, y] of l) g.lineTo(h + x * 0.191 * k, h + y * 0.191 * k); g.fill(); } } disc(g, h, h, p.largeHole ? 0.2 * h : D.hole * 1.5 * k, '#e6e8e1'); return c;
}

/** 沿半径的一维法线 + 粗糙度（透明通道是声槽疏密；外缘略微隆起），竖向为半径（0 = 标芯边缘，1 = 外缘） */
export function grooveProfile(map: GrooveMap, seed: string): { normal: Uint8Array; rough: Uint8Array; n: number } {
  const n = 4096, normal = new Uint8Array(n * 4), rough = new Uint8Array(n * 4), { label, radius, locked } = map.dims, R = rng(seed), N = noise(seed);
  const last = Math.min(...map.bands.map(b => Math.min(b.r0, b.r1)));
  for (let i = 0; i < n; i++) {
    const r = label + (i + 0.5) / n * (radius - label), inBand = map.bands.some(b => r <= Math.max(b.r0, b.r1) && r >= Math.min(b.r0, b.r1)), wide = !inBand && !!map.bands.length && r > locked && r < map.dims.outer;
    // 响度起伏在实物上是肉眼可见的深浅环纹
    const loud = N(r * 34, 3), fine = Math.sin(i * 1.45) * (0.35 + loud * 0.5) + (R() - 0.5) * 0.3;
    const lip = (r - map.dims.outer) / (radius - map.dims.outer), ny = inBand ? fine * 0.55 : wide ? (Math.sin(i * 0.16) > 0.9 ? 0.5 : 0) : lip > 0 && lip < 0.45 ? -0.2 * Math.sin(lip / 0.45 * Math.PI) : 0;
    normal[i * 4] = 128; normal[i * 4 + 1] = 128 + ny * 127; normal[i * 4 + 2] = Math.sqrt(1 - ny * ny) * 127 + 128; normal[i * 4 + 3] = 255;
    /* 曲间只有一两毫米宽，太光滑了远看会碎成虚线 */ const gap = wide && r > last, ro = inBand ? 0.24 + loud * 0.26 : gap ? 0.18 : 0.1; rough[i * 4] = rough[i * 4 + 1] = rough[i * 4 + 2] = ro * 255; rough[i * 4 + 3] = (inBand ? 0.5 + loud * 0.5 : gap ? 0.36 : wide ? 0.15 : 0) * 255;
  }
  return { normal, rough, n };
}
