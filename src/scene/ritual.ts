import * as THREE from 'three';
import { HALF } from './record';

/**
 * 仪式时间轴 T ∈ [0,3]，所有位姿都是 T 的纯函数，所以可以任意拖拽、倒放（= 收回包装）。
 * 0 拿着封套 → 1 内袋拿在手里、封套靠墙 → 2 唱片拿在手里、内袋靠墙 → 3 唱片放上唱盘
 * 前两步一样：前 PULL 这一段是往右抽，跟着手走；剩下的一段自己走完，把空的那个放到墙边，手里的回到中间。
 */
export interface Pose { p: THREE.Vector3; q: THREE.Quaternion }
export interface RitualInput { T: number; flip: number; gate: number; yaw: number; pitch: number; platter: number; /** 主轴到唱片最远处的边 */ R: number; /** 盘面离桌面多高 */ seat: number; aspect: number; /** 手拿着唱片偏离原位多少（世界单位），越接近唱盘越不起作用 */ shift?: [number, number]; /** 套装里这张内袋在封套里的前后位置 */ slot?: number; /** 这张碟的半径，比封套里最大的小时才给（LP 附带的 7 寸） */ r?: number; /** 盒装有多厚：立在墙边时往前让出地方，站得直一些 */ deep?: number; /** 竖屏：唱机旁边装不下，封套靠在唱机正后面的墙上，不切掉半张 */ behind?: boolean }
export interface RitualPose { sleeve: Pose; inner: Pose; disc: Pose; gate: number }

const X = new THREE.Vector3(1, 0, 0), Yv = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const clamp = (x: number) => Math.min(1, Math.max(0, x)), ease = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); }, seg = (x: number, a: number, b: number) => ease((x - a) / (b - a));
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), rot = (ax: THREE.Vector3, a: number) => new THREE.Quaternion().setFromAxisAngle(ax, a);
const blend = (a: Pose, b: Pose, k: number): Pose => ({ p: a.p.clone().lerp(b.p, k), q: a.q.clone().slerp(b.q, k) });
/** 放到墙边去。放在唱机后面的，先抬高、越过唱臂，过去了再落下 */
const park = (a: Pose, b: Pose, k: number, hop: number, over = false): Pose => { if (!over) { const r = blend(a, b, k); r.p.y += Math.sin(k * Math.PI) * hop; return r; } const r = blend(a, b, seg(k, 0.06, 0.82)), top = Math.max(a.p.y, b.p.y + 2.2); r.p.y = THREE.MathUtils.lerp(a.p.y + (top - a.p.y) * seg(k, 0, 0.36), b.p.y, seg(k, 0.62, 1)); return r; };

/** 一步里“抽”占的比例，和抽出的距离 */
export const PULL = 0.55, reach = (R: number) => R * 1.12;
/** ease 的反函数：想抽到几成，时间轴该在哪 */
export const unease = (y: number) => 0.5 - Math.sin(Math.asin(1 - 2 * clamp(y)) / 3);
export const HELD = V(0, 2.55, 2.6);
const TILT = -0.12;
export const WALL_Z = -3.4;
/** 封套、内袋靠墙时在哪里：平常在唱机右边；竖屏在唱机正后面，一起居中 */
export const homes = (behind?: boolean): [number, number] => behind ? [0.17, 0.87] : [4.35, 5.05];

export function ritualPose(i: RitualInput): RitualPose {
  const { T, R } = i, r = i.r ?? R, k = R - r, near = (1.508 - R) * 2.6, C = HELD.clone().add(V(0, 0, near)), off = reach(R);
  const a = seg(T, 0, PULL), b = seg(T, 1, 1 + PULL), c = seg(T, 1 + PULL, 2), away = seg(T, PULL, 1), d = clamp(T - 2);
  const face = rot(X, TILT), look = rot(Yv, i.yaw).multiply(rot(X, i.pitch));
  const g = (i.deep ?? 0) / 2, lean = g ? 0.08 : 0.17, stand = (x: number, z: number, h = R, d = 0): Pose => ({ p: V(x, h * 0.99 + 0.02 + d * lean, WALL_Z + 0.42 + z + d), q: rot(X, -lean) });

  // 转着看的时候往手边拿近一些，转到后面去的那条边才不会碰到唱机
  const sHeld: Pose = { p: C.clone().add(V(-off * a + R * 0.98 * i.gate * (1 - a), 0, Math.abs(Math.sin(i.yaw)) * R * 0.5)), q: face.clone().multiply(look) };
  const [hs, hi] = homes(i.behind), sleeve = park(sHeld, stand(hs, 0.12, R, g), away, 0.9, i.behind);

  // 内袋随封套一起转动，抽出后才独立
  const slide = V(2 * off * a + k * (1 - a), -k * (1 - a), i.slot ?? 0).applyQuaternion(sHeld.q), iHeld: Pose = { p: sHeld.p.clone().add(slide), q: sHeld.q.clone() };
  const iMid: Pose = { p: C.clone().add(V(-off * b, 0, 0)), q: face.clone() };
  const inHand = T <= PULL ? iHeld : blend(iHeld, iMid, away);
  const inner = park(inHand, stand(hi, -0.02, r), c, 0.4, i.behind);

  // 唱片
  const spin = Math.atan2(Math.sin(i.platter), Math.cos(i.platter));
  const down = ease(d), dq = rot(X, (Math.PI / 2 + TILT) * (1 - seg(d, 0.05, 0.72))).multiply(rot(Z, i.flip)).multiply(rot(Yv, -(Math.cos(i.flip) >= 0 ? 1 : -1) * spin * seg(d, 0.72, 1)));
  const inBag: Pose = { p: inHand.p.clone(), q: inHand.q.clone().multiply(rot(X, Math.PI / 2)).multiply(rot(Z, i.flip)) };
  const [sx, sy] = i.shift ?? [0, 0]; let disc: Pose;
  if (T <= 1) disc = inBag;
  else if (T < 2) disc = { p: C.clone().add(V(off * b * (1 - c) + sx * c, sy * c, 0)), q: rot(X, Math.PI / 2 + TILT).multiply(rot(Z, i.flip)) };
  else {
    const travel = seg(d, 0, 0.74), drop = seg(d, 0.7, 1), top = i.seat + 0.62;
    disc = { p: V(C.x * (1 - travel), C.y + (top - C.y) * travel + Math.sin(travel * Math.PI) * 0.35 - drop * (0.62 - HALF), C.z * (1 - travel)), q: dq };
    const free = (1 - travel) ** 1.5; disc.p.x += sx * free; disc.p.y += sy * free;
    // 翻面时抬高，边缘才不会碰到唱盘
    disc.p.y += Math.abs(Math.sin(i.flip)) * r * 1.02 * down;
  }
  return { sleeve, inner, disc, gate: i.gate };
}

/** 要看唱机时先把手里的放到一边：封套连着里面的靠墙；已经抽出来的装回内袋，靠在封套旁边。k 是放下了几成 */
export function putDown(i: RitualInput, q: RitualPose, k: number): RitualPose {
  if (k <= 0) return q; const end = ritualPose({ ...i, T: 3, gate: 0, yaw: 0, pitch: 0, shift: undefined }), e = ease(k), back = q.sleeve.q.clone().invert(), home = end.sleeve;
  const within: Pose = { p: q.inner.p.clone().sub(q.sleeve.p).applyQuaternion(back).applyQuaternion(home.q).add(home.p), q: home.q.clone().multiply(back).multiply(q.inner.q) }, inner = blend(within, end.inner, seg(i.T, 0.1, 0.9));
  const disc: Pose = { p: inner.p, q: inner.q.clone().multiply(rot(X, Math.PI / 2)).multiply(rot(Z, i.flip)) }, go = (a: Pose, b: Pose) => park(a, b, e, 0.9 * Math.min(1, a.p.distanceTo(b.p) / 4), i.behind);
  return { ...q, sleeve: go(q.sleeve, home), inner: go(q.inner, inner), disc: go(q.disc, disc) };
}

/** 套装里一张碟占多厚；封套里最多画四张内袋，盒子里十四张 */
export const LEAF = 0.038, MAX_BAGS = 4, MAX_BOX = 14;
export const bagsOf = (sides: number, box = false) => Math.min(box ? MAX_BOX : MAX_BAGS, Math.max(1, Math.ceil(sides / 2)));
/** 第 i 张内袋在封套里的前后位置，第一张在最前面 */
export const slotZ = (i: number, n: number) => ((n - 1) / 2 - i) * LEAF;
/** 没拿出来的内袋：跟着封套走。拿在手里时只露一点边，越靠后露得越多，才看得见；封套靠墙以后多滑出来一些，好点 */
export function matePeek(i: number, now: number, T: number, tuck: number, n = MAX_BAGS) {
  const few = Math.min(1, MAX_BAGS / n), held = Math.max(0.05, 0.18 + 0.05 * few * (i - now)) * tuck, wall = 0.24 + 0.17 * few * (i < now ? i : i - 1); return held + (wall - held) * seg(T, 0.35, 1);
}
/** 小一号的内袋（k 是差多少）落在封套底边，开口那边对齐 */
export const matePose = (sleeve: Pose, x: number, z: number, k = 0): Pose => ({ p: V(x + k, -k, z).applyQuaternion(sleeve.q).add(sleeve.p), q: sleeve.q });
