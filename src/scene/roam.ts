import * as THREE from 'three';

/** 自由视角的机位。t 是看着的地方，p 是人想站的地方 */
type V = THREE.Vector3;
/** 横屏上要看全唱机至少得这么远；竖屏按画面宽窄放大 */
export const FAR = 6.4;

/** 不出房间。被墙挡住时贴着墙往上抬，从上面看下来，而不是一头凑到唱机跟前 */
export function walled(t: V, p: V, room: THREE.Box3, least = FAR): V {
  const d = p.clone().sub(t); let k = 1; for (const a of ['x', 'z'] as const) { if (d[a] > 0) k = Math.min(k, (room.max[a] - t[a]) / d[a]); else if (d[a] < 0) k = Math.min(k, (room.min[a] - t[a]) / d[a]); }
  const D = d.length(), h = Math.hypot(d.x, d.z) * Math.max(0, k), far = Math.max(D * Math.max(0, k), Math.min(D, least)), up = k < 1 ? Math.max(d.y * k, Math.sqrt(Math.max(0, far * far - h * h))) : d.y;
  return new THREE.Vector3(t.x + d.x * k, Math.min(room.max.y, Math.max(room.min.y, t.y + up)), t.z + d.z * k);
}

/** 从 p 看 t，视线要越过这些东西（音箱、封套、座钟），机位至少得多高；没有挡着就是原来的高度 */
export function over(t: V, p: V, boxes: THREE.Box3[], room = 0.25): number {
  let y = p.y; const dx = p.x - t.x, dz = p.z - t.z;
  for (const b of boxes) {
    // 俯视图上，视线从 u0 进、从 u1 出（t 是 0，p 是 1）
    let u0 = 0, u1 = 1; for (const [o, d, lo, hi] of [[t.x, dx, b.min.x - room, b.max.x + room], [t.z, dz, b.min.z - room, b.max.z + room]]) {
      if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) u1 = -1; continue; } const a = (lo - o) / d, c = (hi - o) / d; u0 = Math.max(u0, Math.min(a, c)); u1 = Math.min(u1, Math.max(a, c)); }
    if (u0 >= u1 || u0 < 0.05) continue;
    y = Math.max(y, t.y + (b.max.y + 0.15 - t.y) / u0);
  }
  return y;
}

/** 视线穿过这个球（吊灯）时，停在它前面 */
export function before(t: V, p: V, ball: THREE.Sphere): V {
  const n = p.clone().sub(t), L = n.length(), c = ball.center.clone().sub(t); n.divideScalar(L || 1); const s = c.dot(n), m2 = c.lengthSq() - s * s, r2 = ball.radius ** 2;
  if (s <= 0 || m2 >= r2) return p; const near = s - Math.sqrt(r2 - m2) - 0.8; return L > near ? t.clone().addScaledVector(n, near) : p;
}
