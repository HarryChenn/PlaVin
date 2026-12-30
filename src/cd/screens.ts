/** 几台 CD 机的显示屏：七段数字、一排曲目灯、一行字、带曲目表的荧光屏、液晶 */
export type Panel = 'digits' | 'leds' | 'text' | 'calendar' | 'lcd';
import type { Again } from './order';
/** 显示屏此刻写什么 */
export interface Readout { track: number; sec: number; /** 一共几首 */ of: number; /** 读目录：横杠一格格走；没有碟；开着门 */ mode: 'off' | 'open' | 'empty' | 'read' | 'total' | 'play' | 'pause'; beat: number; /** 写的是这首还剩多久 */ left?: boolean; again?: Again; mix?: boolean }
type G = CanvasRenderingContext2D;
/** 七段数码管：每个数字亮哪几段（上、右上、右下、下、左下、左上、中） */
const SEG: Record<string, number> = { '0': 63, '1': 6, '2': 91, '3': 79, '4': 102, '5': 109, '6': 125, '7': 7, '8': 127, '9': 111, '-': 64, ' ': 0 };
function digit(g: G, c: string, x: number, y: number, w: number, h: number, on: string, off: string) {
  const t = w * 0.17, m = h / 2, k = t * 0.18, hor = (cy: number) => [[k + t / 2, cy], [t + k, cy - t / 2], [w - t - k, cy - t / 2], [w - k - t / 2, cy], [w - t - k, cy + t / 2], [t + k, cy + t / 2]], ver = (cx: number, a: number, b: number) => [[cx, a + k + t / 2], [cx + t / 2, a + t + k], [cx + t / 2, b - t - k], [cx, b - k - t / 2], [cx - t / 2, b - t - k], [cx - t / 2, a + t + k]];
  g.save(); g.translate(x, y); g.transform(1, 0, -0.09, 1, 0.09 * h, 0); [hor(t / 2), ver(w - t / 2, t / 2, m), ver(w - t / 2, m, h - t / 2), hor(h - t / 2), ver(t / 2, m, h - t / 2), ver(t / 2, t / 2, m), hor(m)].forEach((p, i) => { g.fillStyle = (SEG[c] ?? 0) >> i & 1 ? on : off; g.beginPath(); p.forEach(([a, b], j) => j ? g.lineTo(a, b) : g.moveTo(a, b)); g.fill(); }); g.restore();
}
const two = (n: number) => String(Math.min(99, n)).padStart(2, '0'), clock = (s: number) => `${Math.floor(s / 60)}:${two(Math.floor(s) % 60)}`;
/** 曲号、分、秒三组数字各是什么 */
export function groups({ mode, track, sec, beat }: Readout): [string, string, string] {
  const step = Math.floor(beat * 3) & 1; if (mode === 'open' || mode === 'off') return ['  ', '  ', '  ']; if (mode === 'empty') return ['  ', '--', '--']; if (mode === 'read') return ['--', step ? ' -' : '- ', step ? ' -' : '- ']; return [two(track), two(Math.floor(sec / 60)), two(Math.floor(sec) % 60)];
}
/** 会写字的屏幕上那一行 */
export function line({ mode, track, sec, beat, left }: Readout, name: string): string {
  if (mode === 'off') return ''; if (mode === 'open') return 'OPEN'; if (mode === 'empty') return name === 'CD' ? 'NO DISC' : name; if (mode === 'read') return `READING${'.'.repeat(1 + Math.floor(beat * 3) % 3)}`; if (mode === 'total') return `${track} TRACKS  ${clock(sec)}`; return `${mode === 'pause' ? 'PAUSE' : name === 'CD' ? 'CD' : 'TRACK'} ${track}  ${left ? '-' : ''}${clock(sec)}`;
}
export function drawScreen(g: G, W: number, H: number, sc: { hue: string; kind: Panel; name?: string }, r: Readout) {
  const on = sc.hue, run = r.mode === 'play' || r.mode === 'pause' || r.mode === 'total', dim = (a: number) => on + Math.round(a * 255).toString(16).padStart(2, '0'); g.clearRect(0, 0, W, H); g.shadowBlur = 0; g.globalAlpha = 1; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; if (r.mode === 'off') return;
  /** 重复、随机开着时屏上的小字 */
  const loop = r.again ? r.again === 'one' ? 'REPEAT 1' : 'REPEAT' : '';
  const word = (t: string, x: number, y: number, size: number, lit = true, k = 0.1) => { g.globalAlpha = lit ? 1 : k; g.fillStyle = on; g.font = `600 ${size}px Geist, sans-serif`; g.fillText(t, x, y); g.globalAlpha = 1; };
  const digits = (x: number, y: number, h: number, xs: number[], t: string[], off: string) => t.forEach((v, i) => [...v].forEach((c, j) => digit(g, c, x + xs[i] + j * h * 0.7, y, h * 0.55, h, on, off)));
  if (sc.kind === 'digits') { g.shadowColor = on; g.shadowBlur = 14; digits(0, H * 0.34, H * 0.52, [0.08 * W, 0.4 * W, 0.67 * W], groups(r), dim(0.045)); word('TRACK', 0.08 * W, H * 0.23, H * 0.12, run); word('MIN', 0.4 * W, H * 0.23, H * 0.12, run); word('SEC', 0.67 * W, H * 0.23, H * 0.12, run); if (r.mode === 'total' || r.left) word(r.left ? 'REMAIN' : 'TOTAL', 0.86 * W, H * 0.23, H * 0.12); if (loop) word(loop, 0.855 * W, H * 0.84, H * 0.1); if (r.mix) word('RANDOM', 0.855 * W, H * 0.66, H * 0.1); }
  else if (sc.kind === 'leds') {
    // 一排十五个灯：读好了，有几首亮几个；放到第几首，只亮那一个。多过十五首的，尾巴上那个一直亮
    const n = 15, lit = (i: number) => r.mode === 'total' ? i < r.track : r.mode === 'play' ? i === Math.min(n, r.track) - 1 : r.mode === 'pause' ? i === Math.min(n, r.track) - 1 && Math.floor(r.beat * 3) % 2 === 0 : r.mode === 'read' ? i === Math.floor(r.beat * 3) % 6 : false, L = W * 1.112;
    for (let i = 0; i < n; i++) { const x = W / 2 + (0.92 + i / 14 - 1.42) / 1.112 * W; g.globalAlpha = lit(i) ? 1 : 0.09; g.shadowColor = on; g.shadowBlur = lit(i) ? 22 : 0; g.fillStyle = on; g.beginPath(); g.roundRect(x - L * 0.013, H * 0.3, L * 0.026, H * 0.4, 5); g.fill(); if (lit(i)) { g.fillStyle = 'rgba(255,214,190,.85)'; g.shadowBlur = 0; g.beginPath(); g.roundRect(x - L * 0.008, H * 0.4, L * 0.016, H * 0.2, 3); g.fill(); } } g.globalAlpha = 1;
  } else if (sc.kind === 'text') { const t = line(r, sc.name ?? ''); g.shadowColor = on; g.shadowBlur = 12; g.fillStyle = on; g.font = `500 ${H * (H / W > 0.2 ? 0.34 : 0.56)}px Geist, sans-serif`; g.letterSpacing = '3px'; g.textBaseline = 'middle'; const [a, b] = t.split('  '); if (b) { g.fillText(a, W * 0.07, H * 0.53); g.textAlign = 'right'; g.fillText(b, W * 0.93, H * 0.53); } else { g.textAlign = 'center'; g.fillText(a, W / 2, H * 0.53); } g.letterSpacing = '0px'; const t2 = [loop, r.mix && 'RANDOM'].filter(Boolean).join('  '); if (t2 && b) { /* 屏够高就写在底下，矮的夹在中间 */ const low = H / W > 0.2; g.textAlign = low ? 'left' : 'center'; g.font = `500 ${H * (low ? 0.13 : 0.24)}px Geist, sans-serif`; g.fillText(t2, low ? W * 0.073 : W / 2, H * (low ? 0.86 : 0.53)); } }
  else if (sc.kind === 'calendar') {
    // 左边大数字，右边 1 到 20 的曲目表：放过的熄掉，正在放的闪
    g.shadowColor = on; g.shadowBlur = 9; digits(0, H * 0.34, H * 0.44, [0.045 * W, 0.2 * W, 0.335 * W], groups(r), dim(0.05)); word('TRACK', 0.045 * W, H * 0.22, H * 0.1, run); word('MIN', 0.2 * W, H * 0.22, H * 0.1, run); word('SEC', 0.335 * W, H * 0.22, H * 0.1, run); word(r.mode === 'total' ? 'TOTAL TIME' : r.left ? 'REMAINING' : 'ELAPSED', 0.045 * W, H * 0.93, H * 0.08, run); word('▶', 0.2 * W, H * 0.93, H * 0.09, r.mode === 'play'); word('❚❚', 0.24 * W, H * 0.93, H * 0.08, r.mode === 'pause'); if (loop) word(loop, 0.335 * W, H * 0.93, H * 0.08); if (r.mix) word('RANDOM', 0.42 * W, H * 0.93, H * 0.08);
    for (let i = 0; i < 20; i++) { const x = W * (0.53 + (i % 10) * 0.0455), y = H * (0.42 + Math.floor(i / 10) * 0.32), has = run && i < r.of, now = r.mode !== 'total' && i === r.track - 1, lit = has && (r.mode === 'total' || i >= r.track - 1); g.globalAlpha = lit ? 1 : 0.07; g.fillStyle = on; g.textAlign = 'center'; g.font = `600 ${H * 0.13}px Geist, sans-serif`; g.fillText(String(i + 1), x, y); if (now) { g.strokeStyle = on; g.lineWidth = 2.5; g.strokeRect(x - W * 0.019, y - H * 0.15, W * 0.038, H * 0.2); } } g.globalAlpha = 1; g.textAlign = 'left';
  } else {
    const t = groups(r); digits(0, H * 0.3, H * 0.52, [0.08 * W, 0.42 * W, 0.7 * W], [t[0], t[1], t[2]], dim(0.05)); word('TRACK', 0.08 * W, H * 0.2, H * 0.15, true, 0.1); word('MIN', 0.42 * W, H * 0.2, H * 0.15, true); word('SEC', 0.7 * W, H * 0.2, H * 0.15, true); if (r.mode === 'play') word('▶', 0.33 * W, H * 0.62, H * 0.2); if (loop) word(loop, 0.08 * W, H * 0.96, H * 0.13); if (r.mix) word('RANDOM', 0.42 * W, H * 0.96, H * 0.13); if (r.left) word('REMAIN', 0.7 * W, H * 0.96, H * 0.13);
  }
}
