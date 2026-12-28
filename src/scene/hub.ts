import { tagOf } from '../catalog/tag';
import type { Pressing } from '../catalog/types';
import { rng } from '../rng';

/** 能推出来的中孔：围着大孔那一圈的缝。每条缝是一个多边形，1 = 大孔的半径；角度每一版不同，同一版两面对得上 */
export function gapsOf(p: Pressing): [number, number][][] {
  const hub = p.size === 7 && !p.inch && !p.largeHole && !p.shape ? tagOf(p.notes).hub : undefined; if (!hub || hub === 'solid' || hub === 'wide') return [];
  const n = hub === 'four' ? 4 : 3, turn = rng(p.id + 'hub')() * Math.PI * 2, one = Math.PI * 2 / n, at = (a: number, r: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];
  // 三角的：每条边外面空着一整块；三爪、四爪：细弧缝，爪子外头尖、里头宽
  const [out, inn, w] = hub === 'tri' ? [0.06, 0, 0] : n === 3 ? [0.05, 0.2, 0.12] : [0.05, 0.13, 0.075], N = 18;
  return Array.from({ length: n }, (_, i) => { const a = turn + i * one, arc = (d: number, r: number) => Array.from({ length: N + 1 }, (_, k) => at(a + d + (one - d * 2) * k / N, r)); return [...arc(out, 1), ...(w ? arc(inn, 1 - w).reverse() : [])]; });
}
/** 有没有爪子连着的中孔 */
export const pushed = (p: Pressing) => gapsOf(p).length > 0;
