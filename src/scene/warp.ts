/** 照片上任意四个角围成的一块 → 摆正成一个正方形。拍斜了的封套也能拉正；只算位置，不读像素 */
/** 单位正方形到四个角（左上、右上、右下、左下，照片长宽各算 1）围成的那一块，3×3，按行 */
export function toQuad(q: number[]): number[] {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = q, dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3, k = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / k, h = (dx1 * sy - sx * dy1) / k;
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1];
}
/** 反过来：四个角围成的那一块到单位正方形 */
export function toSquare(q: number[]): number[] {
  const [a, b, c, d, e, f, g, h] = toQuad(q), m = [e - f * h, c * h - b, b * f - c * e, f * g - d, a - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d];
  return m.map(v => v / m[8]);
}
export const through = (m: number[], x: number, y: number): [number, number] => { const w = m[6] * x + m[7] * y + m[8]; return [(m[0] * x + m[1] * y + m[2]) / w, (m[3] * x + m[4] * y + m[5]) / w]; };
/** 折页的照片从中缝分成两半，0 是左边、1 是右边：斜着拍的，中缝也按透视算 */
export function halfOf(q: number[], k: number): number[] { const m = toQuad(q); return [[k / 2, 0], [k / 2 + 0.5, 0], [k / 2 + 0.5, 1], [k / 2, 1]].flatMap(([x, y]) => through(m, x, y)); }
/** 给铺满 n×n 的图用的 CSS 变形，原点在左上角 */
export function warpCss(q: number[], n: number): string { const m = toSquare(q), v = (x: number) => x.toPrecision(9); return `matrix3d(${v(m[0])},${v(m[3])},0,${v(m[6] / n)},${v(m[1])},${v(m[4])},0,${v(m[7] / n)},0,0,1,0,${v(m[2] * n)},${v(m[5] * n)},0,1)`; }
