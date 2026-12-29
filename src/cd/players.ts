import * as THREE from 'three';
import type { CdDeck } from './deck';
import { contactShadow } from '../scene/extras';
import { model, surface, tile, type Look } from '../scene/models';
import { MACHINES, machineOf } from './names';
import type { Spot } from './ritual';
import { drawScreen, type Panel, type Readout } from './screens';
import type { TurntableRig } from '../scene/turntable';
import type { TurntableSpec } from '../scene/turntables';
import { BACK, bundle, plug, WIRE } from '../scene/wires';
import { CD_T } from './disc';

/** 手能碰的一处：中心，和宽、高、深 */
type Zone = [x: number, y: number, z: number, w: number, h: number, d: number];
/** 机型只是数据。沿用唱机那份的字段（top、right 给镜头取景用），CD 机特有的在后面 */
export interface PlayerSpec extends TurntableSpec {
  /** 仓门：抽屉往前推出来；盖子绕后沿掀起来；两扇玻璃往两边滑开；没有门，碟露在外面 */ door: 'drawer' | 'lid' | 'glass' | 'none'; /** 推出来、滑开多远，或者掀起多少弧度 */ travel: number; /** 盖子的转轴 [y, z] */ hinge?: [number, number];
  /** 仓门关着时，碟的中心在哪里；碟仰起多少：0 平放，π/2 立着、盘面朝人 */ disc: [number, number, number]; lean?: number; /** 放的时候从外面看得见碟 */ bare?: boolean; /** 按键：编号 → 位置，朝哪边按下去；有的键走得长（拉绳） */ keys: Record<string, Zone>; push: [number, number, number]; long?: Record<string, number>;
  /** 按哪里开关仓门（除了 open 键）：仓门自己 */ mouth: Zone;
  /** 显示屏：中心、宽、高、往后仰多少，什么样子 */ screen?: { at: [number, number, number]; w: number; h: number; tilt: number; hue: string; kind: Panel; name?: string };
  /** 机身占的地方，算影子用 */ foot: [x: number, z: number, w: number, d: number]; /** 后面的插口在左右哪里 */ jack?: [number, number]; /** 镜头对着多高的地方、从多高多远看 */ eye?: { x?: number; y: number; up: number; back: number; /** 立着的机器有多高：再怎么让位也要整台看得见 */ tall?: number }; /** 盒子放在桌上哪儿 */ rest?: number; /** 小机器在竖屏上：盒子换个地方放（左右、前后、转多少），镜头走近，对着 mid、看得见 wide 宽 */ slim?: { rest: Spot; mid: number; wide: number; /** 至少看得见多高 */ tall: number };
  /** 正面一圈圈的喇叭孔：中心、一半多宽、圆角、中间让开多大的圆 */ grille?: { at: [number, number, number]; w: number; round: number; hole: number };
}
const base = { arm: 'linear' as const, start: 'push' as const, at: { start: [0, 0, 0, 0] as [number, number, number, number] }, speeds: [33, 45, 78] as TurntableSpec['speeds'], autoReturn: true, autoPlay: true, up: 0, down: 0, deck: 0 }, UP = Math.PI / 2;
const named = (id: string) => Object.values(MACHINES).find(m => m.id === id)!.name;
export const PLAYERS: PlayerSpec[] = [
  { ...base, id: 'apollo', name: named('apollo'), top: 0.8, right: 2.675, door: 'lid', travel: 1.06, hinge: [0.945, -0.9], disc: [0.5, 0.847, -0.02], mouth: [0.5, 0.98, -0.06, 1.72, 0.09, 1.74], push: [0, 0, -1], back: [0.5, -1.28], foot: [0.5, 0.1, 5.2, 3.5], eye: { y: 0.95, up: 2.35, back: 6.3 },
    keys: { play: [2.06, 0.65, 1.46, 0.17, 0.15, 0.1], stop: [2.06, 0.35, 1.46, 0.17, 0.15, 0.1], prev: [1.87, 0.5, 1.46, 0.17, 0.15, 0.1], next: [2.25, 0.5, 1.46, 0.17, 0.15, 0.1], power: [-1.18, 0.5, 1.46, 0.2, 0.2, 0.1] }, screen: { at: [0.5, 0.5, 1.4458], w: 1.2, h: 0.34, tilt: 0, hue: '#dfeeff', kind: 'text', name: 'REGA APOLLO' } },
  { ...base, id: 'cd100', name: named('cd100'), bare: true, top: 0.7, right: 2.1, door: 'lid', travel: 1.12, hinge: [0.743, -0.98], disc: [-0.14, 0.66, -0.06], mouth: [-0.14, 0.75, -0.02, 1.64, 0.07, 1.92], push: [0, -0.616, -0.788], back: [0.42, -1.38], jack: [0.9, 1.5], foot: [0.5, 0, 4, 3.5], eye: { y: 0.7, up: 2.4, back: 5.8 }, rest: 2.95,
    keys: { open: [-0.765, 0.426, 1.266, 0.4, 0.2, 0.1], stop: [0.95, 0.426, 1.266, 0.24, 0.2, 0.1], pause: [1.2, 0.426, 1.266, 0.24, 0.2, 0.1], prev: [1.45, 0.426, 1.266, 0.24, 0.2, 0.1], next: [1.7, 0.426, 1.266, 0.24, 0.2, 0.1], play: [1.93, 0.426, 1.266, 0.2, 0.2, 0.1] }, screen: { at: [1.42, 0.6185, 1.0655], w: 1.112, h: 0.088, tilt: 0.663, hue: '#ff4a36', kind: 'leds' } },
  { ...base, id: 'bs3000', name: named('bs3000'), bare: true, top: 2.2, right: 2.1, door: 'glass', travel: 1.25, disc: [0.5, 2.26, 0.23], lean: UP, mouth: [0.5, 1.86, 0.64, 1.6, 3.5, 0.06], push: [0, 0, -1], back: [0.6, -0.9], jack: [0.6, 1.2], foot: [0.5, -0.1, 3.6, 2.2], eye: { y: 1.86, up: 1.1, back: 6.7, tall: 3.75 }, rest: 3.05,
    keys: { prev: [-0.1, 0.5, 0.22, 0.32, 0.32, 0.08], play: [0.3, 0.5, 0.22, 0.32, 0.32, 0.08], stop: [0.7, 0.5, 0.22, 0.32, 0.32, 0.08], next: [1.1, 0.5, 0.22, 0.32, 0.32, 0.08] }, screen: { at: [0.5, 0.94, 0.2045], w: 1.5, h: 0.2, tilt: 0, hue: '#ff3b2e', kind: 'text', name: 'CD' } },
  { ...base, id: 'slp1200', name: named('slp1200'), bare: true, top: 0.95, right: 2.65, door: 'lid', travel: 0.95, hinge: [0.895, -0.414], disc: [-0.62, 0.662, 0.4805], lean: 0.157, mouth: [-0.62, 0.77, 0.465, 1.68, 0.07, 1.78], push: [0, -0.988, -0.156], back: [0.7, -2.08], jack: [1.4, 1.7], foot: [0.5, -0.15, 5.1, 4.6], eye: { y: 0.92, up: 2.75, back: 6.2 }, rest: 3.5,
    keys: { open: [-1.23, 0.62, 1.525, 0.44, 0.2, 0.1], stop: [0.64, 0.64, 1.389, 0.34, 0.26, 0.1], pause: [1.02, 0.64, 1.389, 0.34, 0.26, 0.1], play: [1.48, 0.64, 1.389, 0.5, 0.26, 0.1], prev: [0.6, 0.701, 1.003, 0.26, 0.2, 0.1], next: [0.9, 0.701, 1.003, 0.26, 0.2, 0.1], power: [2.22, 1.185, -0.774, 0.36, 0.24, 0.16] }, screen: { at: [0.1, 1.2565, -0.8777], w: 2.96, h: 0.53, tilt: 0.663, hue: '#7df0d2', kind: 'calendar' } },
  { ...base, id: 'cdp101', name: named('cdp101'), top: 0.78, right: 2.275, door: 'drawer', travel: 1.36, disc: [-0.375, 0.698, 0.76], mouth: [-0.375, 0.75, 1.53, 1.54, 0.34, 0.12], push: [0, 0, -1], back: [0.55, -1.75], foot: [0.5, -0.1, 4.6, 4.1],
    keys: { open: [0.635, 0.81, 1.5, 0.26, 0.24, 0.12], play: [1.065, 0.51, 1.5, 0.48, 0.24, 0.12], pause: [1.485, 0.51, 1.5, 0.32, 0.24, 0.12], stop: [1.825, 0.51, 1.5, 0.32, 0.24, 0.12], prev: [0.965, 0.295, 1.5, 0.3, 0.17, 0.12], next: [1.265, 0.295, 1.5, 0.3, 0.17, 0.12], power: [-1.005, 0.345, 1.52, 0.32, 0.22, 0.12] }, screen: { at: [1.495, 0.88, 1.4975], w: 1.27, h: 0.29, tilt: 0, hue: '#7df0d2', kind: 'digits' } },
  { ...base, id: 'muji', name: named('muji'), bare: true, top: 2.3, right: 1.36, door: 'none', travel: 0, disc: [0.5, 2.42, 0.427], lean: UP, mouth: [0.5, 2.42, 0.435, 0.2, 0.2, 0.02], push: [0, -1, 0], long: { play: 0.16 }, foot: [0.5, 0, 2.1, 1.7], eye: { y: 1.8, up: 1.0, back: 5.9, tall: 3.7 }, rest: 2.7, slim: { rest: [1.74, 1.0, -0.2], mid: 1.0, wide: 3.15, tall: 3.8 }, grille: { at: [0.5, 2.42, 0.4558], w: 0.876, round: 0.2, hole: 0.735 },
    keys: { play: [0.5, 0.84, 0.255, 0.26, 1.0, 0.26], prev: [0.8, 3.31, 0.255, 0.15, 0.09, 0.15], next: [0.96, 3.31, 0.255, 0.15, 0.09, 0.15] } },
  { ...base, id: 'd50', name: named('d50'), top: 0.35, right: 1.14, door: 'lid', travel: 1.12, hinge: [0.35, -0.07], disc: [0.5, 0.264, 0.6], mouth: [0.5, 0.36, 0.56, 1.27, 0.08, 1.24], push: [0, 0, -1], back: [0.16, -0.12], jack: [0.8, 0.8], foot: [0.5, 0.6, 1.7, 1.8], eye: { x: 1.14, y: 0.42, up: 1.75, back: 4.1 }, rest: 2.05, slim: { rest: [0.04, -0.95, 0.16], mid: 0.33, wide: 2.3, tall: 1.9 },
    keys: { prev: [0.58, 0.15, 1.265, 0.13, 0.15, 0.06], next: [0.725, 0.15, 1.265, 0.13, 0.15, 0.06], play: [0.87, 0.15, 1.265, 0.13, 0.15, 0.06], stop: [1.015, 0.15, 1.265, 0.13, 0.15, 0.06], open: [1.09, 0.36, 1.2, 0.16, 0.12, 0.16] }, screen: { at: [0.18125, 0.165, 1.262], w: 0.4675, h: 0.14, tilt: 0, hue: '#1d2320', kind: 'lcd' } },
];
export const playerOf = (deck: string) => PLAYERS.find(p => p.id === machineOf(deck).id)!;

export interface PlayerRig extends TurntableRig { /** 碟躺在仓里的位姿。door 是仓门开了几成 */ bed(door: number, angle: number): { p: THREE.Vector3; q: THREE.Quaternion }; show(r: Readout): void }

export function buildPlayer(spec: PlayerSpec): PlayerRig {
  const root = Object.assign(new THREE.Group(), { name: 'turntable' }), hits: THREE.Object3D[] = [], controls: Record<string, THREE.Object3D> = {}, parts: Record<string, THREE.Group> = {}, ghost = new THREE.MeshBasicMaterial({ visible: false }), part = (n: string) => { const g = new THREE.Group(); root.add(g); return parts[n] = g; };
  const zone = (id: string, to: THREE.Object3D, [x, y, z, w, h, d]: Zone, q?: THREE.Quaternion) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), ghost); m.position.set(x, y, z); if (q) m.quaternion.copy(q); m.userData.hit = id; to.add(m); hits.push(m); };
  part('static'); const gate = part(spec.door === 'drawer' ? 'drawer' : 'lid'), glassy = spec.door === 'glass', leaves = glassy ? [part('doorl'), part('doorr')] : []; if (spec.hinge) gate.position.set(0, ...spec.hinge); const [mx, my, mz, mw, mh, md] = spec.mouth, lie = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), spec.door === 'lid' ? spec.lean ?? 0 : 0), dirq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), new THREE.Vector3(...spec.push).normalize());
  if (glassy) leaves.forEach((g, i) => zone('door', g, [mx + (i - 0.5) * mw, my, mz, mw, mh, md])); else if (spec.door !== 'none') zone('door', gate, [mx, my - gate.position.y, mz - gate.position.z, mw, mh, md], lie); { const o = new THREE.Object3D(); o.position.set(mx, my - gate.position.y, mz - gate.position.z + (spec.door === 'lid' ? 0 : md / 2)); gate.add(o); controls.door = o; }
  for (const [n, q] of Object.entries(spec.keys)) { const g = part(n); zone(n, g, q, spec.long?.[n] || spec.door === 'none' ? undefined : dirq); const o = new THREE.Object3D(); if (spec.door === 'none') o.position.set(q[0], q[1] - q[4] * 0.36, q[2] + 0.04); else o.position.set(q[0], q[1], q[2] + q[5] / 2); g.add(o); controls[n] = o; }
  /* 上层代码里“唱针”“唱臂”指的地方：开关仓门那儿 */ controls.arm = controls.start = controls.play ?? controls.door; const stylus = new THREE.Object3D(); stylus.position.set(...spec.disc); root.add(stylus); const platter = new THREE.Group(); platter.position.set(...spec.disc); root.add(platter);
  { const [x, z, w, d] = spec.foot, m = contactShadow(w, d, 0.5); m.position.x = x; m.position.z = z; root.add(m); }
  if (spec.back) { const [y, z] = spec.back, [jp, jx] = spec.jack ?? [1.2, 1.9], w = new THREE.Group(), k = WIRE(), fall = (x: number): [number, number, number][] => [[x, y * 0.35, -2.36], [x, 0.03, -2.62], [x, 0.02, -3.04], [x, -0.12, -3.2], [x, -0.9, -3.26]]; if (jp !== jx) plug(w, k, new THREE.Vector3(jp, y, z - 0.03), BACK, fall(jp), 0.03, k.black); /* 随身的那台离墙远，线在桌上松松地弯过去，直着就像两根天线 */ const loose = (x: number, i: number): [number, number, number][] => [[x + 0.04, 0.03, -0.74], [x + 0.36 + 0.07 * i, 0.024, -1.22], [x + 0.6, 0.024, -1.78], [x + 0.5 - 0.1 * i, 0.022, -2.4], [x + 0.36 - 0.1 * i, 0.02, -3.04], [x + 0.35 - 0.1 * i, -0.12, -3.2], [x + 0.35 - 0.1 * i, -0.9, -3.26]]; for (const i of [0, 1]) { const x = jx + i * 0.19; plug(w, k, new THREE.Vector3(x, y, z - 0.075), BACK, jp === jx ? loose(x, i) : fall(x), 0.022, i ? k.red : k.white); } bundle(w, root); }
  if (spec.grille) root.add(grille(spec.grille));
  // 显示屏
  let glass: THREE.MeshBasicMaterial | undefined, pen: CanvasRenderingContext2D | undefined, tex: THREE.CanvasTexture | undefined, was = ''; const sc = spec.screen, SW = 1024, SH = sc ? Math.round(SW * sc.h / sc.w) : 0;
  if (sc) { const c = document.createElement('canvas'); c.width = SW; c.height = SH; pen = c.getContext('2d')!; tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; /* 会发光的叠加上去；液晶是黑字，盖上去 */ glass = new THREE.MeshBasicMaterial({ map: tex, transparent: true, ...sc.kind === 'lcd' ? {} : { blending: THREE.AdditiveBlending, toneMapped: false }, depthWrite: false }); const m = new THREE.Mesh(new THREE.PlaneGeometry(sc.w, sc.h), glass); m.position.set(...sc.at); m.rotation.x = -sc.tilt; m.renderOrder = 3; root.add(m); }

  const mats = surface(looks(spec)), glowing: Record<string, THREE.MeshPhysicalMaterial[]> = {}; let rev = 0;
  const ready = model(`cd-${spec.id}`).then(({ scene, ao }) => { for (const o of [...scene.children]) { const n = o.name.replace('~', ''), to = parts[n]; if (!to) continue; o.position.sub(to.position); to.add(o); const own = n === 'static' ? '' : /^(drawer|lid|door.)$/.test(n) ? 'door' : n, got = mats.dress(o, own, ao); o.traverse(q => { const m = q as THREE.Mesh; if (m.isMesh && (m.material as THREE.Material).transparent) m.renderOrder = 4; }); if (own) (glowing[own] ??= []).push(...got); } });
  void ready.then(() => { rev++; }, () => {}); const pressed: Record<string, number> = {}; let held = ''; const UPq = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), XX = new THREE.Vector3(1, 0, 0), push = new THREE.Vector3(...spec.push);
  return {
    root, ready, get parts() { return rev + gate.position.z * 4 + gate.rotation.x * 4 + (leaves[1]?.position.x ?? 0) * 4; }, platter, stylus, hits, controls, armPlaneY: spec.top,
    light(id, k) { for (const m of glowing[id] ?? []) if (!/^led/.test(m.name)) { m.emissive.set('#ffffff'); m.emissiveIntensity = k; } },
    press(id) { pressed[id] = 1; }, hold(id) { if (held) pressed[held] = 1; held = id; }, radiusFromPoint: () => 2.04,
    bed(door, angle) { const e = door * door * (3 - 2 * door), [x, y, z] = spec.disc; const a = spec.lean ?? 0; return { p: new THREE.Vector3(x, y + CD_T / 2 * Math.cos(a), z + CD_T / 2 * Math.sin(a) + (spec.door === 'drawer' ? e * spec.travel : 0)), q: new THREE.Quaternion().setFromAxisAngle(XX, a).multiply(UPq.setFromAxisAngle(Y, -angle)) }; },
    show(r) { if (!pen || !tex || !sc) return; const key = `${r.mode}|${r.track}|${r.of}|${Math.floor(r.sec)}|${r.mode === 'read' || r.mode === 'pause' ? Math.floor(r.beat * 3) % 6 : 0}`; if (key === was) return; was = key; drawScreen(pen, SW, SH, sc, r); tex.needsUpdate = true; },
    update(d, power, _ad, _ride = 0, dt = 0) {
      const c = d as CdDeck, e = c.door * c.door * (3 - 2 * c.door), dip = (id: string) => { const v = held === id ? 1 : pressed[id] ?? 0; if (v > 0) pressed[id] = Math.max(0, v - dt * 5); const t = Math.min(1, v * 1.6); return t * t * (3 - 2 * t); };
      if (spec.door === 'drawer') gate.position.z = e * spec.travel; else if (spec.door === 'lid') gate.rotation.x = -e * spec.travel; leaves.forEach((g, i) => { g.position.x = (i ? 1 : -1) * e * spec.travel; }); for (const n of Object.keys(spec.keys)) parts[n].position.copy(push).multiplyScalar((spec.long?.[n] ?? 0.022) * dip(n)); platter.rotation.y = -d.angle; if (glass) glass.opacity = power ? 1 : 0;
      mats.lamp('lampw', power ? 0.5 + 1.6 * e : 0); mats.lamp('ledplay', power && c.motor && !c.cueUp ? 3 : 0); mats.lamp('ledpause', power && c.motor && c.cueUp && c.toc <= 0 && c.overDisc ? 3 : 0);
    },
  };
}
/** 喇叭孔：圆心出发两百条线、一圈圈往外排，到圆角的边为止。四个角对称，只画右上那块，镜像着铺满 */
function grille({ at, w, round, hole }: NonNullable<PlayerSpec['grille']>): THREE.Mesh {
  const N = 1024, k = N / w, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d')!, edge = 0.034, q = w - round, dot = 0.0074 * k;
  for (let r = hole + 0.02; r < w * Math.SQRT2; r += 0.0255) for (let i = 0; i < 50; i++) { const a = (i + 0.5) * Math.PI / 100, x = r * Math.cos(a), y = r * Math.sin(a); if (Math.max(x, y) > w - edge || x > q && y > q && Math.hypot(x - q, y - q) > round - edge) continue; const X = x * k, Y = N - y * k, s = g.createRadialGradient(X, Y, 0, X, Y, dot); s.addColorStop(0, '#6a6a65'); s.addColorStop(0.7, '#83837d'); s.addColorStop(1, 'rgba(150,150,144,0)'); g.fillStyle = s; g.fillRect(X - dot, Y - dot, dot * 2, dot * 2); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping; map.repeat.set(1 / w, 1 / w); map.anisotropy = 8;
  const s = new THREE.Shape().moveTo(-q, -w).lineTo(q, -w).absarc(q, -q, round, -Math.PI / 2, 0).lineTo(w, q).absarc(q, q, round, 0, Math.PI / 2).lineTo(-q, w).absarc(-q, q, round, Math.PI / 2, Math.PI).lineTo(-w, -q).absarc(-q, -q, round, Math.PI, Math.PI * 1.5); s.holes.push(new THREE.Path().absarc(0, 0, hole, 0, Math.PI * 2, true));
  const m = new THREE.Mesh(new THREE.ShapeGeometry(s, 48), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.9, depthWrite: false })); m.position.set(...at); m.receiveShadow = true; m.renderOrder = 2; return m;
}
function looks({ id }: PlayerSpec): Record<string, Look> {
  const led = (c: string, on: string): Look => ({ color: c, emissive: on, emissiveIntensity: 0, roughness: 0.3 }), smoke = (o: number): Look => ({ color: '#14171a', roughness: 0.04, transparent: true, opacity: o, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.02 });
  return {
    body: { color: '#b9bbbb', metalness: 0.55, roughness: 0.42, clearcoat: 0.15, clearcoatRoughness: 0.4 }, alu: { color: '#cfd1d1', metalness: 1, roughness: 0.29, brush: true }, satin: { color: '#d9dada', metalness: 1, roughness: 0.24, brush: true }, steel: { color: '#e4e6e6', metalness: 1, roughness: 0.1 }, black: { color: '#1b1c1e', metalness: 0.1, roughness: 0.45 }, dark: { color: '#141516', roughness: 0.6 }, gloss: { color: '#0c0d0e', roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03 }, rubber: { color: '#171717', roughness: 0.88 },
    screen: { color: '#070b0b', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 }, ink: { color: '#17181a', roughness: 0.6 }, inkl: { color: '#e4ded0', roughness: 0.6 }, white: { color: '#efefeb', roughness: 0.3 }, red: { color: '#b5322a', roughness: 0.4 }, accent: { color: '#c9a13a', roughness: 0.3 }, ledplay: led('#173021', '#45ff8a'), ledpause: led('#3a2a10', '#ffb347'), lampw: led('#cfccc2', '#fff1d6'), lcd: { color: '#a3ad9d', roughness: 0.35 }, clear: smoke(0.38),
    ...({ apollo: { body: { color: '#c3c5c5', metalness: 0.9, roughness: 0.36, brush: true } }, cd100: { body: { color: '#aeaba3', metalness: 0.5, roughness: 0.42 }, clear: smoke(0.5) }, bs3000: { clear: { ...smoke(0.34), color: '#23272b' }, alu: { color: '#c9cbcc', metalness: 1, roughness: 0.4 } },
      slp1200: { body: { color: '#3d4045', metalness: 0.5, roughness: 0.48 }, dark: { color: '#4a4d52', metalness: 0.2, roughness: 0.5 }, clear: smoke(0.42) }, muji: { white: { color: '#efede7', roughness: 0.42 }, black: { color: '#232528', roughness: 0.42 }, dark: { color: '#121315', roughness: 0.6 }, accent: { color: '#b9c0c6', metalness: 0.4, roughness: 0.42 }, wood: { map: tile('oak'), color: '#e2c79f', roughness: 0.55 } }, d50: { accent: { color: '#dadcdc', metalness: 1, roughness: 0.25 }, white: { color: '#e9e9e6', roughness: 0.32 } } } as Record<string, Record<string, Look>>)[id],
  };
}
