import { outline } from '../catalog/shape';
import type { DiscSize, Shape, Side } from '../catalog/types';

/** 单位 dm（1 = 10 cm），对应 RIAA/IEC 尺寸 */
export interface DiscDims { radius: number; outer: number; inner: number; locked: number; label: number; hole: number }
export const DIMS: Record<DiscSize, DiscDims> = {
  12: { radius: 1.508, outer: 1.463, inner: 0.603, locked: 0.553, label: 0.5, hole: 0.0362 },
  10: { radius: 1.25, outer: 1.206, inner: 0.603, locked: 0.553, label: 0.5, hole: 0.0362 },
  7: { radius: 0.873, outer: 0.842, inner: 0.54, locked: 0.495, label: 0.44, hole: 0.0362 },
};

type Disc = { size: DiscSize; shape?: Shape; inch?: string };
/** 几寸。比 12 寸大的转录片放不上家用唱机，按 12 寸画 */
export const inchOf = (p: Disc) => p.inch ? Math.min(12, parseFloat(p.inch.replace('½', '.5'))) : p.size;
/** 7、10、12 寸以外的照实际直径；8 寸以上标芯和大盘一样大，再小的按比例缩 */
function base(p: Disc): DiscDims {
  const n = inchOf(p), D = DIMS[p.size]; if (!p.inch || n === 12) return D;
  const radius = n * 0.127, B = DIMS[n < 8 ? 7 : 10], k = n < 7 ? radius / DIMS[7].radius : 1; return { radius, outer: radius - 0.044 * Math.min(1, k + 0.2), inner: B.inner * k, locked: B.locked * k, label: B.label * k, hole: B.hole };
}
/** 异形的胶边不算，刻槽的圆至少要这么大才放得下标芯和声槽，所以“7 寸心形”本身有 10 寸宽 */
const NEED: Record<DiscSize, number> = { 7: 0.8, 10: 0.9, 12: 0.95 };
/** far：主轴到最远处的边。圆形唱片就是半径；异形的 radius 是能刻槽的圆 */
export interface FullDims extends DiscDims { far: number }
export function dimsOf(p: Disc): FullDims {
  const D = base(p); if (!p.shape) return { ...D, far: D.radius };
  const { inner } = outline(p.shape), far = Math.min(DIMS[12].radius, Math.max(D.radius, NEED[p.size] * D.radius / DIMS[p.size].radius / inner)), radius = far * inner - 0.016; return { ...D, radius, outer: radius - 0.04, far };
}

/** 沟槽一面能装满的参考时长（秒） */
const FULL: Record<DiscSize, number> = { 12: 22 * 60, 10: 14 * 60, 7: 4.5 * 60 };
/** 比同类的圆盘多装或少装多少：和能刻槽的宽度成比例 */
export const share = (p: Disc) => { const d = dimsOf(p), D = DIMS[p.size]; return (d.outer - d.inner) / (D.outer - D.inner); };
const GAP = 0.012;

export interface Band { track: number; r0: number; r1: number; play: number }
/** end：最里面那圈音乐的半径；way：唱针往哪边走，-1 往里，1 往外（从里往外刻的），这时 r0 比 r1 小 */
export interface GrooveMap { dims: DiscDims; bands: Band[]; end: number; way: 1 | -1; /** CD：两首之间隔多宽，几乎没有。没写就是唱片的 */ gap?: number }
export type NeedleZone = 'off' | 'leadIn' | 'track' | 'gap' | 'runOut' | 'locked' | 'label';
export interface NeedleSpot { zone: NeedleZone; track: number; time: number }

export function buildGroove(side: Side, size: DiscSize, shape?: Shape, inch?: string): GrooveMap {
  const p = { size, shape, inch }, dims = dimsOf(p), full = FULL[size] * share(p);
  const total = side.tracks.reduce((s, t) => s + t.duration, 0);
  // 短的一面不会切到最里圈，这是实物上能看见的差别
  const fill = Math.min(1, Math.max(0.42, total / full));
  const usable = (dims.outer - dims.inner) * fill - GAP * Math.max(0, side.tracks.length - 1);
  const bands: Band[] = [];
  // 从里往外刻的：音乐占的还是外面那一圈（声音好），第一首在最里面
  const way = side.out && side.tracks.length ? 1 : -1, end = side.tracks.length ? dims.outer - usable - GAP * (side.tracks.length - 1) : dims.outer;
  let r = way > 0 ? end : dims.outer;
  side.tracks.forEach((t, i) => {
    const w = total > 0 ? (usable * t.duration) / total : usable / side.tracks.length;
    bands.push({ track: i, r0: r, r1: r + way * w, play: t.audioDuration ?? t.duration });
    r += way * (w + GAP);
  });
  // 收尾那条边直接取整，免得差一丝落进不存在的空槽
  const last = bands.at(-1); if (last && way > 0) last.r1 = dims.outer; return { dims, bands, end: last && way < 0 ? last.r1 : end, way };
}

/** 往外走的那种，锁槽在最外沿 */
const rim = (g: GrooveMap) => (g.dims.outer + g.dims.radius) / 2;
/** 唱针还没到、或正在放的第一首；都过了是 -1 */
export const aheadOf = (g: GrooveMap, r: number) => g.bands.findIndex(b => (b.r1 - r) * g.way > 0);
/** 正好在第 i 首放完的地方 */
export const pastOf = (g: GrooveMap, i: number) => g.bands[i].r1 + g.way * 1e-6;
/** 要放第 i 首，唱针往哪儿落：第一首落在引入槽里，后面的落在两首之间的空槽 */
export const dropFor = (g: GrooveMap, i: number) => i ? g.bands[i].r0 - g.way * Math.min(0.005, (g.gap ?? 1) * 0.4) : (g.way > 0 ? g.end : g.dims.outer) - g.way * 0.012;

export function spotAt(g: GrooveMap, r: number): NeedleSpot {
  const none = { track: -1, time: 0 };
  if (r > g.dims.radius) return { zone: 'off', ...none };
  if (g.way > 0) { if (r >= rim(g)) return { zone: 'locked', ...none }; if (r >= g.dims.outer) return { zone: 'runOut', ...none }; if (r < g.end) return { zone: r > g.dims.label ? 'leadIn' : 'label', ...none }; }
  else if (r > g.dims.outer) return { zone: 'leadIn', ...none };
  for (const b of g.bands) {
    if (g.way > 0 ? r >= b.r0 && r < b.r1 : r <= b.r0 && r > b.r1) return { zone: 'track', track: b.track, time: ((b.r0 - r) / (b.r0 - b.r1)) * b.play };
  }
  if (r > g.end || g.way > 0) return { zone: 'gap', ...none };
  if (r > g.dims.locked) return { zone: 'runOut', ...none };
  return r > g.dims.label ? { zone: 'locked', ...none } : { zone: 'label', ...none };
}

export function radiusFor(g: GrooveMap, track: number, time: number): number {
  const b = g.bands[track];
  return b.r0 - Math.min(1, Math.max(0, time / b.play)) * (b.r0 - b.r1);
}

/**
 * 唱针随播放走 dt 秒（多数往里，从里往外刻的往外），返回新半径。
 * 非音乐区的螺距更大，所以走得快。
 */
export function advance(g: GrooveMap, r: number, dt: number): number {
  let left = dt, cur = r;
  for (let guard = 0; left > 1e-9 && guard < 64; guard++) {
    const s = spotAt(g, cur);
    let speed: number, stop: number;
    if (s.zone === 'track') { const b = g.bands[s.track]; speed = Math.abs(b.r0 - b.r1) / b.play; stop = b.r1; }
    else if (s.zone === 'leadIn') { speed = g.way > 0 ? Math.max(0.022, (g.end - cur) / 3) : 0.022; stop = g.way > 0 ? g.end : g.dims.outer; }
    else if (s.zone === 'gap') { speed = GAP / 2; stop = g.bands.find(b => (b.r0 - cur) * g.way > 0)!.r0; }
    else if (s.zone === 'runOut') { if (g.way > 0) { speed = 0.01; stop = rim(g); } else { speed = Math.max(0.05, (g.end - g.dims.locked) / 9); stop = g.dims.locked; } }
    else return cur;
    const need = (stop - cur) * g.way / speed;
    if (need > left) return cur + g.way * speed * left;
    left -= need;
    cur = stop;
    // 落在边界上时推进一点点，避免浮点误差卡住
    if (spotAt(g, cur).zone === s.zone && spotAt(g, cur).track === s.track) cur += g.way * 1e-7;
  }
  return cur;
}

export const fmt = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
