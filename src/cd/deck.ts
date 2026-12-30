import { Deck, REST_R } from '../audio/deck';
import { advance, type Band, type GrooveMap, radiusFor } from '../audio/groove';
import type { Side } from '../catalog/types';

/**
 * CD 的曲目排成一条“槽”，好让放音那一套（audio/engine.ts、小窗、曲目表）原样能用：从 OUT 走到 IN，两首之间几乎不隔。
 * 这里的半径只是进度条上的位置，和激光头真在哪儿没关系；真位置见 headR。
 */
const OUT = 1.5, IN = 0.52, GAP = 1e-4;
export function cdGroove(side: Side): GrooveMap {
  const l = side.tracks, total = l.reduce((n, t) => n + t.duration, 0), room = OUT - IN - GAP * Math.max(0, l.length - 1), bands: Band[] = []; let r = OUT;
  l.forEach((t, i) => { const w = total > 0 ? room * t.duration / total : room / l.length; bands.push({ track: i, r0: r, r1: r - w, play: t.audioDuration ?? t.duration }); r -= w + GAP; });
  return { dims: { radius: 1.6, outer: OUT, inner: IN, locked: IN - 0.004, label: 0.4, hole: 0.075 }, bands, end: bands.at(-1)?.r1 ?? OUT, way: -1, gap: GAP };
}
/** 激光头离中心多远（真实尺寸）：从里往外读，放到第几分钟就走到哪里。一张碟放满 74 分钟才走到最外沿 */
export const headR = (sec: number) => Math.sqrt(0.25 ** 2 + (0.58 ** 2 - 0.25 ** 2) * Math.min(1, Math.max(0, sec) / 4440));
/** 线速度不变，所以越往外转得越慢：里圈每分钟约五百转，外圈约二百 */
export const spinAt = (r: number) => 12.5 / (Math.PI * 2 * r) * 60;

/** CD 机。沿用唱机那套状态的名字：motor 是盘在转，cueUp 是暂停，唱臂归位是停止；动作快得多 */
export class CdDeck extends Deck {
  /** 出盘口开了几成，和它要去哪里 */
  door = 0; doorGoal = 0;
  /** 读目录还差几秒；0 是读好了 */
  toc = 0;
  /** 放到整张的第几秒 */
  get elapsed() { const g = this.groove, s = this.spot; if (!g) return 0; let n = 0; for (const b of g.bands) { if (b.track === s.track) return n + s.time; if (b.r1 < this.armR) return n; n += b.play; } return n; }
  /** 读目录时也在转：目录在最里圈 */ reading = false;
  private get aim() { return this.motor && !this.hand ? spinAt(headR(this.elapsed)) : this.reading ? spinAt(0.25) : 0; }
  get playing() { return this.rpm > 150 && this.motor; }
  touch() {} push() {}
  step(dt: number) {
    const d = this.aim - this.rpm, acc = (this.motor ? 620 : 900) * dt; this.rpm = Math.abs(d) <= acc ? this.aim : this.rpm + Math.sign(d) * acc; this.time += dt; this.angle = (this.angle + this.rpm / 60 * Math.PI * 2 * dt) % (Math.PI * 2);
    const was = this.lift >= 0.02, up = this.cueUp || this.held || !this.overDisc; this.lift = Math.min(1, Math.max(0, this.lift + (up ? dt / 0.06 : -dt / 0.1))); if (was && this.down) this.onDrop?.();
    if (this.job && this.lift > 0.95) { const e = this.job.r - this.armR, m = Math.max(0.5, Math.abs(e) * 6) * dt * (this.playing || this.job.r >= REST_R ? 1 : 0); if (Math.abs(e) <= m || this.job.r >= REST_R) { this.armR = this.job.r; const lower = this.job.lower; this.job = null; if (lower) this.cueUp = false; } else this.armR += Math.sign(e) * m; }
    if (this.down && this.groove && this.playing && !this.hold) { this.armR = advance(this.groove, this.armR, dt * this.pace); this.pass(); this.ended = this.spot.zone === 'locked'; if (this.ended) { this.armR = REST_R; this.cueUp = true; this.job = null; this.motor = false; } }
    /* 跳曲、暂停、手拧着的时候不算放完 */ if (!this.down || this.job) this.on = -1;
    if (this.homing && this.atRest) { this.homing = false; this.motor = false; }
  }
  /** 一首自己放完了，接着放第几首：undefined 是挨着的下一首，-1 是到此为止 */
  onward?: (i: number) => number | undefined; private on = -1;
  private pass() {
    const g = this.groove!, i = this.spot.track, was = this.on; this.on = i; if (was < 0 || i === was) return; const to = this.onward?.(was); if (to === undefined) return;
    this.armR = to < 0 ? g.dims.locked - 1e-4 : radiusFor(g, to, 0); this.on = to;
  }
  /** 拧转盘：在整张里往前、往后挪几秒 */
  seek(sec: number) {
    const g = this.groove; if (!g) return; let t = Math.max(0, Math.min(g.bands.reduce((n, b) => n + b.play, 0) - 1, this.elapsed + sec)); for (const b of g.bands) { if (t < b.play) { this.armR = radiusFor(g, b.track, t); return; } t -= b.play; }
  }
  private homing = false;
  goHome() { this.park(); this.homing = true; }
  moveTo(r: number, lower: boolean) { this.homing = false; super.moveTo(r, lower); }
}
