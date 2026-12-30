import * as THREE from 'three';
import { unease } from '../scene/ritual';
import type { Shell } from './case';

/**
 * 放 CD 的时间轴 T ∈ [0,3]，位姿都是 T 的纯函数。
 * 0 盒子合着拿在手里 → 1 打开（盖子连着歌词本翻到左边，碟在右边） → 2 碟拿在手里，盒子合上放到桌上，机器整台看得见 → 3 碟放进机器
 */
export interface Pose { p: THREE.Vector3; q: THREE.Quaternion }
export interface CdInput {
  T: number; flip: number; yaw: number; pitch: number; shell: Shell; /** 盒子一半的宽、高 */ w: number; h: number; /** 碟在盒子里的位置 */ seat: THREE.Matrix4; /** 碟的半径 */ r: number;
  /** 仓门开着时碟该放在哪里 */ bed: Pose; /** 碟在机器里仰起多少：0 平放，π/2 立着、盘面朝人 */ lean?: number; /** 盒子放在桌上哪儿：左右、前后、转多少 */ rest?: Spot; /** 碟从盒子里拿出来以后停在哪儿、往后仰多少：看得见整台机器，又不挡着它的碟位 */ hold?: { p: THREE.Vector3; tilt: number }; /** 手拿着碟偏离原位多少 */ shift: [number, number]; /** 套装盒里的纸套要抬多高才出得了盒子 */ raise?: number;
}
/** 盒子放在桌上哪儿：左右、前后、转多少 */
export type Spot = [x: number, z: number, turn: number];
export interface CdPose { box: Pose; disc: Pose; /** 盖子转了多少（弧度） */ lid: number; /** 套装盒里要放的那个纸套抬起来多少 */ wallet: number }

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), clamp = (x: number) => Math.min(1, Math.max(0, x)), ease = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); }, seg = (x: number, a: number, b: number) => ease((x - a) / (b - a));
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), rot = (ax: THREE.Vector3, a: number) => new THREE.Quaternion().setFromAxisAngle(ax, a), blend = (a: Pose, b: Pose, k: number): Pose => ({ p: a.p.clone().lerp(b.p, k), q: a.q.clone().slerp(b.q, k) });
/** 手里的东西在哪儿；盒子放在桌上哪儿（右边的小架子） */
export const HAND = V(0.35, 2.5, 3.1), REST = V(3.32, 0.1, 0.95), REST_TILT = 0.3, REST_TURN = -0.26;
/** 第二步里“拿出来”占的比例；碟要离开原位多远才算拿出来了 */
export const LIFT = 0.55, FREE = 0.55;
const TILT = -0.1;
/** 第三步里碟送到碟位跟前占的比例；离碟位多远处摆正 */
export const NEAR = 0.76, POISE = 0.42;
/** 盖子最多翻开这么多：差一点到平 */
export const WIDE = Math.PI * 0.965;
/** 盖子转角：盖子的外沿在画面上匀速地走，手拖着才跟得住 */
export const lidAt = (k: number) => Math.acos(1 - 2 * clamp(k)) * 0.965;
/** 碟从卡扣上拿起来几成 → 时间轴 */
export const lifted = (far: number) => 1 + Math.max(0.001, LIFT * unease(clamp(far / FREE)));

export const restPose = (h: number, [x, z, turn]: Spot = [REST.x, REST.z, REST_TURN]): Pose => ({ p: V(x, REST.y + h * Math.cos(REST_TILT), z), q: rot(Y, turn).multiply(rot(X, -REST_TILT)) });
export function cdPose(i: CdInput): CdPose {
  const { T } = i, slip = i.shell === 'slip', boxed = i.shell === 'box', a = clamp(T), out = seg(T, 1, 1 + LIFT), away = seg(T, 1 + LIFT, 2), d = clamp(T - 2), look = rot(Y, i.yaw * (1 - ease(a))).multiply(rot(X, i.pitch * (1 - ease(a)))), face = rot(X, TILT);
  // 打开以后左右两半正好居中
  const open = slip ? 0 : a, held: Pose = { p: HAND.clone().add(slip ? V(-i.r * 0.55 * a, 0, 0) : V(i.w * open, 0, Math.sin(open * Math.PI) * 0.12)), q: face.clone().multiply(look) }, rise = boxed ? seg(T, 0.5, 1) : 0, wallet = rise * (1 - seg(T, 1 + LIFT, 1.85)) * (i.raise ?? 0); held.p.y -= 0.24 * rise;
  const rest = restPose(i.h, i.rest), box = blend(held, rest, away); box.p.y += Math.sin(away * Math.PI) * 0.55; const lid = slip ? 0 : lidAt(open) * (1 - away);
  // 碟：在盒子里跟着盒子；拿起来先离开卡扣往前，再到手中间
  const m = new THREE.Matrix4().compose(held.p, held.q, V(1, 1, 1)).multiply(i.seat), inBox: Pose = { p: V(0, 0, 0), q: new THREE.Quaternion() }; m.decompose(inBox.p, inBox.q, V(0, 0, 0)); if (slip) inBox.p.add(V(i.r * 1.1 * a, 0, 0).applyQuaternion(held.q)); /* 套装盒：纸套抬出来，碟从上口露一截 */ if (boxed) inBox.p.add(V(0, i.r * 0.5 * rise, rise * (i.raise ?? 0)).applyQuaternion(held.q));
  const [sx, sy] = i.shift, up: Pose = { p: inBox.p.clone().add(boxed ? V(0, i.r * 1.4 * out, 0.3 * seg(out, 0.7, 1)).applyQuaternion(held.q) : V(slip ? i.r * 1.1 * out : 0, 0, 0.3 * out)), q: inBox.q }, tilt = i.hold?.tilt ?? TILT, hand: Pose = { p: i.hold?.p.clone() ?? HAND.clone().add(V(0, 0, 0.3)), q: rot(X, Math.PI / 2 + tilt).multiply(rot(Z, i.flip)) }, inHand = T <= 1 ? inBox : blend(up, hand, away);
  if (T > 1) { inHand.p.x += sx * (T < 2 ? 1 : 0); inHand.p.y += sy * (T < 2 ? 1 : 0); } if (T <= 2) return { box, disc: inHand, lid, wallet };
  // 放进机器：先送到碟位跟前（平放的在上方，立着的在正前面），摆正，再落下去、推上去。手指底下的偏移一直跟到碟位跟前
  const travel = seg(d, 0, NEAR), drop = seg(d, 0.72, 1), lean = i.lean ?? 0, over = i.bed.p.clone().add(V(0, Math.cos(lean), Math.sin(lean)).multiplyScalar(POISE)), p = hand.p.clone().lerp(over, travel).add(V(0, Math.sin(travel * Math.PI) * 0.16, 0)).lerp(i.bed.p, drop), q = rot(X, lean + (Math.PI / 2 + tilt - lean) * (1 - seg(d, 0.05, 0.74))).multiply(rot(Z, i.flip)).slerp(i.bed.q, seg(d, 0.8, 1)), free = 1 - drop;
  p.x += sx * free; p.y += sy * free; return { box, disc: { p, q }, lid, wallet };
}
/** 先看机器时，手里的先放下：碟装回盒子，盒子合上立在架子上。k 是放下了几成 */
export function setDown(i: CdInput, q: CdPose, k: number): CdPose {
  if (k <= 0) return q; const e = ease(k), box = restPose(i.h, i.rest), m = new THREE.Matrix4().compose(box.p, box.q, V(1, 1, 1)).multiply(i.seat), disc: Pose = { p: V(0, 0, 0), q: new THREE.Quaternion() }; m.decompose(disc.p, disc.q, V(0, 0, 0)); const go = (a: Pose, b: Pose) => { const r = blend(a, b, e); r.p.y += Math.sin(e * Math.PI) * 0.4 * Math.min(1, a.p.distanceTo(b.p) / 3); return r; };
  return { box: go(q.box, box), disc: go(q.disc, disc), lid: q.lid * (1 - e), wallet: q.wallet * (1 - e) };
}
