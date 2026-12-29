type Ctx = CanvasRenderingContext2D;
const span = (i: CanvasImageSource) => { const o = i as HTMLImageElement; return [o.naturalWidth || o.width, o.naturalHeight || o.height]; };
/** n×n 的像素里，左右两边是不是同一种颜色的留白、中间一条才是封面。是就给出那一条的左右（0..1） */
export function bandOf(px: ArrayLike<number>, n: number): [number, number] | undefined {
  const blank = (x: number) => { for (let y = 0; y < n; y++) for (let k = 0; k < 3; k++) if (Math.abs(px[(y * n + x) * 4 + k] - px[k]) > 12) return false; return true; };
  let l = 0, r = n; while (l < n && blank(l)) l++; while (r > l && blank(r - 1)) r--; const w = (r - l) / n; return w > 0.4 && w < 0.62 && Math.abs(l - (n - r)) <= n / 16 ? [l / n, r / n] : undefined;
}
const seen = new WeakMap<object, [number, number] | null>();
/** Apple 把八厘米单曲的长条封面放在方图正中，两边留白：找出那一条。读不了像素的图不找 */
function stripOf(i: CanvasImageSource): [number, number] | undefined {
  const had = seen.get(i); if (had !== undefined) return had ?? undefined; let b: [number, number] | undefined; try { const n = 64, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })!; c.width = c.height = n; g.drawImage(i, 0, 0, n, n); b = bandOf(g.getImageData(0, 0, n, n).data, n); } catch { /* 跨站的图读不了 */ } seen.set(i, b ?? null); return b;
}
/** 这张图里有没有一整条窄长的封面 */
export const slender = (i: CanvasImageSource) => { const [W, H] = span(i); return W / H < 0.72 || !!stripOf(i); };
/** 短冊的封面画进 W×H：窄长的画满，方的画在上半截。画满了返回 true */
export function drawTall(g: Ctx, i: CanvasImageSource, W: number, H: number): boolean {
  const [w, h] = span(i), s = w / h < 0.72 ? [0, 1] : stripOf(i); if (!s) { g.drawImage(i, 0, 0, W, W); return false; }
  const x = s[0] * w, sw = (s[1] - s[0]) * w, k = Math.min(sw, h * W / H); g.drawImage(i, x + (sw - k) / 2, 0, k, h, 0, 0, W, H); return true;
}
