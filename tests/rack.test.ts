import * as THREE from 'three';
import { expect, test } from 'vitest';
import { fit, restock } from '../src/cd/rack';
test('光照坐标：从一批顶点推出位置和光照图的关系，歪着排、转着排的都对', () => {
  const f = (a: number, b: number) => [0.2 + 0.03 * a - 0.01 * b, 0.7 + 0.004 * a + 0.05 * b], F = fit([[0, 0], [3, 0], [3, 2], [0, 2], [1, 1]].map(([a, b]) => [a, b, ...f(a, b)]))!, p = F(2.2, 0.7), q = f(2.2, 0.7);
  expect(p[0]).toBeCloseTo(q[0], 9); expect(p[1]).toBeCloseTo(q[1], 9); expect(fit([[0, 0, 0, 0], [1, 1, 0, 0]])).toBeUndefined(); expect(fit([0, 1, 2, 3].map(a => [a, 1, 0, 0]))).toBeUndefined();
});
test('一格黑胶换成 CD：站在原来的地方，不伸出柜子，光照坐标不出原来那一块', () => {
  // 一格 3.2 宽、3.14 高的书脊，外面是柜子的五块板
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], face = (q: number[][], n: number[]) => { const k = pos.length / 3; for (const [x, y, z] of q) { pos.push(x, y, z); nor.push(...n); uv.push(0.1 + x * 0.05, 0.9 - y * 0.05); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  for (let i = 0; i < 40; i++) { const x = i * 0.08, X = x + 0.076; face([[x, 0, 0], [X, 0, 0], [X, 3.14, 0], [x, 3.14, 0]], [0, 0, 1]); face([[x, 3.14, 0], [X, 3.14, 0], [X, 3.14, -3.1], [x, 3.14, -3.1]], [0, 1, 0]); }
  const geo = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['uv1', uv, 2]] as const) geo.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); geo.setIndex(idx);
  const mat = (name: string) => Object.assign(new THREE.MeshBasicMaterial(), { name }), lps = new THREE.Mesh(geo, mat('spine-n')), root = new THREE.Group(), shell = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.8, 3.6).translate(1.6, 1.9, -1.2), mat('inside-n')); root.add(lps, shell); restock(root, '#c8b18f');
  const g = lps.geometry; expect(g).not.toBe(geo); g.computeBoundingBox(); const b = g.boundingBox!; expect(b.min.x).toBeGreaterThan(-0.11); expect(b.max.x).toBeLessThan(3.31); expect(b.min.y).toBeGreaterThan(-0.01); expect(b.max.y).toBeLessThan(3.81); expect(b.max.z).toBeLessThan(0.05); expect(g.index!.count / 6).toBeGreaterThan(80);
  const u = g.attributes.uv1; for (let i = 0; i < u.count; i++) { expect(u.getX(i)).toBeGreaterThan(0.1); expect(u.getX(i)).toBeLessThan(0.27); expect(u.getY(i)).toBeGreaterThan(0.72); expect(u.getY(i)).toBeLessThan(0.91); }
});
