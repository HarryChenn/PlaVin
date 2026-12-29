import type { CdSpec } from '../catalog/types';
import { drawTall } from './strip';
/** 页面上的平面小图：一张 CD 的读取面，银底上几道彩色 */
export function drawCdIcon(S: number, cd?: CdSpec): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!, h = S / 2, disc = (r: number, f: string | CanvasGradient) => { g.beginPath(); g.arc(h, h, r * h, 0, 7); g.fillStyle = f; g.fill(); }, gold = !!cd?.gold;
  disc(0.995, gold ? '#d9b56a' : '#cfd3d7'); g.save(); g.beginPath(); g.arc(h, h, h * 0.97, 0, 7); g.clip();
  // 对着光的两道最亮，旁边各散开一圈颜色
  const k = g.createConicGradient(-0.95, h, h), B = gold ? '#c79a45' : '#aab0b6', HI = gold ? '#fff3cf' : '#ffffff';
  for (const o of [0, 0.5]) for (const [t, f] of [[0, HI], [0.03, HI], [0.07, gold ? '#f0cf7a' : '#cfe8f4'], [0.1, gold ? '#e9b95e' : '#b9c4f0'], [0.13, gold ? '#dca94f' : '#e3bfe6'], [0.165, gold ? '#d6a14a' : '#f3d3c0'], [0.2, B], [0.27, gold ? '#b98b38' : '#9ba2a9'], [0.33, B], [0.37, gold ? '#dba851' : '#d9e8c2'], [0.41, gold ? '#e6b75c' : '#b5e2cf'], [0.45, gold ? '#f0cf7a' : '#c4d9f2'], [0.4999, HI]] as const) k.addColorStop(o + t, f);
  g.fillStyle = k; g.fillRect(0, 0, S, S); const v = g.createRadialGradient(h, h, h * 0.3, h, h, h); v.addColorStop(0, 'rgba(255,255,255,.18)'); v.addColorStop(0.6, 'rgba(255,255,255,0)'); v.addColorStop(1, 'rgba(0,0,0,.1)'); g.fillStyle = v; g.fillRect(0, 0, S, S); g.restore();
  // 中间：镜面一圈、透明的一圈、孔
  disc(0.385, gold ? '#c9a256' : '#b9bec4'); g.globalCompositeOperation = 'destination-out'; disc(0.355, '#000'); g.globalCompositeOperation = 'source-over'; disc(0.355, 'rgba(226,231,235,.72)'); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = Math.max(0.6, S / 160); for (const r of [0.27, 0.175]) { g.beginPath(); g.arc(h, h, r * h, 0, 7); g.stroke(); }
  g.globalCompositeOperation = 'destination-out'; disc(0.125, '#000'); g.globalCompositeOperation = 'source-over'; return c;
}

/** 版本格子上的小图：这一版的盒子，右边露出半张碟。W×H 是画布像素，face 是专辑封面，没到就先空着 */
export function drawCaseIcon(W: number, H: number, cd?: CdSpec, face?: CanvasImageSource, obi = false): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!, k = H / 60, kind = cd?.case ?? 'jewel', plastic = /^(jewel|slim|fat)$/.test(kind), long = kind === 'snap', small = !!cd?.small && !long, h = (small ? 38 : long ? 56 : 52) * k, w = plastic ? h * 1.136 : long ? h * 0.506 : h, r = long ? w * 0.47 : h * (small ? 0.47 : 0.475), /* 连着露出来的碟一起居中 */ x = (W - w - (kind === 'paper' ? 0 : r * 0.8)) / 2, y = (H - h) / 2 - 1 * k;
  const shade = (on: boolean) => { g.shadowColor = on ? 'rgba(20,22,26,.3)' : 'transparent'; g.shadowBlur = on ? 5 * k : 0; g.shadowOffsetY = on ? 2 * k : 0; }, rect = (X: number, Y: number, a: number, b: number, f: string | CanvasGradient, r = 0) => { g.fillStyle = f; g.beginPath(); g.roundRect(X, Y, a, b, r); g.fill(); }, art = (X: number, Y: number, s: number) => { rect(X, Y, s, s, '#dcdfe2'); if (face) g.drawImage(face, X, Y, s, s); };
  const cx = x + w - r * 0.28, cy = y + (long ? w : h) / 2; if (kind !== 'paper') { shade(true); g.drawImage(drawCdIcon(Math.round(r * 2), cd), cx - r + r * 0.08, cy - r, r * 2, r * 2); shade(false); }
  if (plastic) {
    // 透明盒子：左边一条是合页，歌词本在右边；几张装的盒子更厚，合页宽一倍
    const hinge = h * (kind === 'fat' ? 0.17 : kind === 'slim' ? 0.05 : 0.1); shade(true); rect(x, y, w, h, '#eceef0', 1.2 * k); shade(false); rect(x + 1.2 * k, y + 1.2 * k, hinge, h - 2.4 * k, cd?.tray === 'white' ? '#d5d8db' : cd?.tray === 'clear' ? '#b9c0c5' : '#33373b'); const s = Math.min(h - 2.4 * k, w - hinge - 3.4 * k); art(x + w - 1.2 * k - s, y + (h - s) / 2, s);
    const v = g.createLinearGradient(x, y, x + w * 0.8, y + h); v.addColorStop(0, 'rgba(255,255,255,.34)'); v.addColorStop(0.42, 'rgba(255,255,255,.1)'); v.addColorStop(0.425, 'rgba(255,255,255,0)'); rect(x, y, w, h, v, 1.2 * k); g.strokeStyle = 'rgba(60,66,72,.4)'; g.lineWidth = 0.7 * k; g.beginPath(); g.roundRect(x, y, w, h, 1.2 * k); g.stroke();
  } else if (kind === 'box') {
    const d = 7 * k; shade(true); g.fillStyle = '#b9b3a6'; g.beginPath(); g.moveTo(x, y + d * 0.55); g.lineTo(x + d, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h - d * 0.55); g.lineTo(x + w - d, y + h); g.lineTo(x, y + h); g.fill(); shade(false); g.fillStyle = '#8f897c'; g.beginPath(); g.moveTo(x + w - d, y + d * 0.55); g.lineTo(x + w, y); g.lineTo(x + w, y + h - d * 0.55); g.lineTo(x + w - d, y + h); g.fill(); g.drawImage(front(face, 200), x, y + d * 0.55, w - d, h - d * 0.55);
  } else {
    shade(true); rect(x, y, w, h, '#f1eee6', kind === 'digipak' ? 0.8 * k : 0); shade(false);
    if (long && face) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); drawTall(g, face, w, h); g.restore(); } else if (long) art(x, y, w); else art(x, y, h);
    if (kind === 'paper') { g.save(); g.fillStyle = '#f4f2ec'; g.fillRect(x, y, w, h); g.beginPath(); g.arc(x + w / 2, cy, h * 0.36, 0, 7); g.clip(); const q = h * 0.95; g.drawImage(drawCdIcon(Math.round(q), cd), x + (w - q) / 2, cy - q / 2, q, q); g.restore(); }
    else { const s = g.createLinearGradient(x, 0, x + (kind === 'book' ? 6 : 3.4) * k, 0); s.addColorStop(0, 'rgba(0,0,0,.34)'); s.addColorStop(0.55, 'rgba(255,255,255,.28)'); s.addColorStop(1, 'rgba(0,0,0,0)'); if (kind === 'digipak' || kind === 'book') rect(x, y, (kind === 'book' ? 6 : 3.4) * k, h, s); }
    if (kind === 'book') for (let i = 0; i < 3; i++) rect(x + w - (0.7 + i * 0.9) * k, y + 1 * k, 0.4 * k, h - 2 * k, 'rgba(40,36,28,.35)');
    g.strokeStyle = 'rgba(30,30,30,.16)'; g.lineWidth = 0.6 * k; g.strokeRect(x, y, w, h);
  }
  if (obi && kind !== 'paper') { const o = h * 0.24; rect(x, y, o, h, '#f3ede0'); rect(x + o * 0.2, y + h * 0.12, o * 0.6, h * 0.34, '#b7352b'); rect(x + o * 0.36, y + h * 0.54, o * 0.28, h * 0.34, 'rgba(40,40,40,.55)'); }
  return c;
}
function front(face: CanvasImageSource | undefined, n: number) { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d')!; g.fillStyle = '#dcdfe2'; g.fillRect(0, 0, n, n); if (face) g.drawImage(face, 0, 0, n, n); return c; }
