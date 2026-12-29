import type { CdSpec } from '../catalog/types';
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
