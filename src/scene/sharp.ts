/** 画多细：平时按屏幕的像素来。普通屏幕（不是高分屏）上机器有余力，就多画一半再缩回来，唱臂、转速点的边才干净；一变慢马上退回去，这次打开网页不再试。
 *  连续掉帧时依次：先退回去、关景深，再降分辨率 */
const TOP = 6e6;  // 最多画这么多像素：1080p 能到 1.5 倍，再大的窗口少一点
let nope = false;  // 试过，画不动
export class Sharp {
  quality = 1; fine = false; private slow = 0; private good = 0; private base = 16;
  constructor(private hope = !nope) {}
  /** 画布一个 CSS 像素画几个点 */
  ratio(dpr: number, w: number, h: number) { const d = Math.min(dpr, 2); return d * this.quality * (this.fine ? Sharp.more(d, w, h) : 1); }
  private static more(d: number, w: number, h: number) { return d >= 1.75 ? 1 : Math.max(1, Math.min(1.5, 2 / d, Math.sqrt(TOP / (w * h)) / d)); }
  /** 每画一帧报一次用了几毫秒；要做什么由它说 */
  feed(ms: number, dpr: number, w: number, h: number, lens: boolean): 'lens' | 'size' | undefined {
    const late = this.fine ? this.base * 1.25 + 3 : 30; this.slow = this.slow * 0.96 + (ms > late ? 0.04 : 0);
    if (this.fine) { if (this.slow <= 0.5) return; this.fine = this.hope = false; nope = true; this.slow = 0; return 'size'; }
    if (this.slow > 0.75) { if (lens) { this.slow = 0; this.hope = false; return 'lens'; } if (this.quality > 0.4) { this.slow = 0; this.hope = false; this.quality *= 0.75; return 'size'; } return; }
    if (!this.hope || Sharp.more(Math.min(dpr, 2), w, h) < 1.15) return;
    if (ms > 21) this.good = Math.max(0, this.good - 8); else { this.good++; this.base += (ms - this.base) * 0.05; }
    if (this.good >= 150) { this.good = 0; this.slow = 0; this.fine = true; return 'size'; }
    return;
  }
}
