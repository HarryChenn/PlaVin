import { expect, test } from 'vitest';
import * as THREE from 'three';
import { dice } from '../src/scene/room';

// 一面大墙（两个三角）、一根细长条、一块本来就小的
const wall = () => { const g = new THREE.PlaneGeometry(2, 2); const m = new THREE.Mesh(g); m.scale.set(17, 13, 1); m.updateMatrixWorld(true); return m; };
const spots = (m: THREE.Mesh, g: THREE.BufferGeometry) => Array.from({ length: g.attributes.position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(g.attributes.position, i).applyMatrix4(m.matrixWorld));
const tris = (g: THREE.BufferGeometry) => Array.from({ length: g.index!.count / 3 }, (_, i) => [0, 1, 2].map(k => g.index!.getX(i * 3 + k)));

test('长边都切短了，面积、朝向、贴图位置不变', () => {
  const m = wall(), g = dice(m, 8), P = spots(m, g), T = tris(g); let area = 0;
  for (const [a, b, c] of T) { for (const [i, j] of [[a, b], [b, c], [c, a]]) expect(P[i].distanceTo(P[j])).toBeLessThanOrEqual(8); const n = P[b].clone().sub(P[a]).cross(P[c].clone().sub(P[a])); expect(n.z).toBeGreaterThan(0); area += n.length() / 2; }
  expect(area).toBeCloseTo(34 * 26, 3);
  P.forEach((p, i) => { expect(g.attributes.uv.getX(i)).toBeCloseTo((p.x / 17 + 1) / 2, 5); expect(g.attributes.uv.getY(i)).toBeCloseTo((p.y / 13 + 1) / 2, 5); });
});
test('相邻的三角形共用切出来的点，不裂开', () => {
  const m = wall(), g = dice(m, 8), P = spots(m, g), seen = new Map<string, number>(); for (const t of tris(g)) for (let k = 0; k < 3; k++) { const e = [t[k], t[(k + 1) % 3]].sort((a, b) => a - b).join(); seen.set(e, (seen.get(e) ?? 0) + 1); }
  for (const [e, n] of seen) { const [a, b] = e.split(',').map(i => P[+i]), rim = Math.abs(Math.abs(a.x + b.x) - 34) < 1e-3 || Math.abs(Math.abs(a.y + b.y) - 26) < 1e-3; expect(n).toBe(rim ? 1 : 2); }
});
test('细长条切得不碎；本来就小的原样不动', () => {
  const s = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 26)); s.updateMatrixWorld(true); expect(tris(dice(s, 8)).length).toBeLessThan(24);
  const b = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2)); expect(dice(b, 8)).toBe(b.geometry); b.geometry.computeBoundingSphere(); expect(dice(b, 8)).toBe(b.geometry);
  // 外框是模型自己的尺寸，放大了的也算得出该切
  const w = wall(); w.geometry.computeBoundingSphere(); expect(tris(dice(w, 8)).length).toBeGreaterThan(2);
});
