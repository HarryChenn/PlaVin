import * as THREE from 'three';
import type { CdDeck } from './deck';
import { contactShadow } from '../scene/extras';
import { model, surface, type Look } from '../scene/models';
import type { TurntableRig } from '../scene/turntable';
import type { TurntableSpec } from '../scene/turntables';
import { BACK, bundle, plug, WIRE } from '../scene/wires';
import { CD_T } from './disc';

/** 手能碰的一处：中心，和宽、高、深 */
type Zone = [x: number, y: number, z: number, w: number, h: number, d: number];
/** 机型只是数据。沿用唱机那份的字段（top、right 给镜头取景用），CD 机特有的在后面 */
export interface PlayerSpec extends TurntableSpec {
  /** 抽屉往前推出来，还是盖子绕后沿掀起来 */ door: 'drawer' | 'lid'; /** 推出来多远，或者掀起多少弧度；盖子的转轴 [y, z] */ travel: number; hinge?: [number, number];
  /** 仓门关着时，碟的中心在哪里 */ disc: [number, number, number]; /** 按键：编号 → 位置，朝哪边按下去 */ keys: Record<string, Zone>; push: [number, number, number];
  /** 按哪里开关仓门（除了 open 键）：仓门自己 */ mouth: Zone;
  /** 显示屏：中心、宽、高、朝哪边仰 */ screen?: { at: [number, number, number]; w: number; h: number; tilt: number; hue: string };
  /** 机身占的地方，算影子用 */ foot: [x: number, z: number, w: number, d: number];
}
const base = { arm: 'linear' as const, start: 'push' as const, at: { start: [0, 0, 0, 0] as [number, number, number, number] }, speeds: [33, 45, 78] as TurntableSpec['speeds'], autoReturn: true, autoPlay: true, up: 0, down: 0, deck: 0 };
export const PLAYERS: PlayerSpec[] = [
  { ...base, id: 'cdp101', name: 'Sony CDP-101', top: 0.78, right: 2.275, door: 'drawer', travel: 1.36, disc: [-0.375, 0.698, 0.76], mouth: [-0.375, 0.75, 1.53, 1.54, 0.34, 0.12], push: [0, 0, -1], back: [0.55, -1.75], foot: [0.5, -0.1, 4.6, 4.1],
    keys: { open: [0.635, 0.81, 1.5, 0.26, 0.24, 0.12], play: [1.065, 0.51, 1.5, 0.48, 0.24, 0.12], pause: [1.485, 0.51, 1.5, 0.32, 0.24, 0.12], stop: [1.825, 0.51, 1.5, 0.32, 0.24, 0.12], prev: [0.965, 0.295, 1.5, 0.3, 0.17, 0.12], next: [1.265, 0.295, 1.5, 0.3, 0.17, 0.12], power: [-1.005, 0.345, 1.52, 0.32, 0.22, 0.12] },
    screen: { at: [1.495, 0.88, 1.4975], w: 1.27, h: 0.29, tilt: 0, hue: '#7df0d2' } },
];
/** 场景 → CD 机。还没做的几台先用这一台 */
const OF: Record<string, string> = { garrard: 'cdp101' };
export const playerOf = (deck: string) => PLAYERS.find(p => p.id === (OF[deck] ?? 'cdp101'))!;

/** 七段数码管：每个数字亮哪几段（上、右上、右下、下、左下、左上、中） */
const SEG: Record<string, number> = { '0': 63, '1': 6, '2': 91, '3': 79, '4': 102, '5': 109, '6': 125, '7': 7, '8': 127, '9': 111, '-': 64, ' ': 0 };
function digit(g: CanvasRenderingContext2D, c: string, x: number, y: number, w: number, h: number, on: string, off: string) {
  const t = w * 0.17, m = h / 2, k = t * 0.18, hor = (cy: number) => [[k + t / 2, cy], [t + k, cy - t / 2], [w - t - k, cy - t / 2], [w - k - t / 2, cy], [w - t - k, cy + t / 2], [t + k, cy + t / 2]], ver = (cx: number, a: number, b: number) => [[cx, a + k + t / 2], [cx + t / 2, a + t + k], [cx + t / 2, b - t - k], [cx, b - k - t / 2], [cx - t / 2, b - t - k], [cx - t / 2, a + t + k]];
  g.save(); g.translate(x, y); g.transform(1, 0, -0.09, 1, 0.09 * h, 0); [hor(t / 2), ver(w - t / 2, t / 2, m), ver(w - t / 2, m, h - t / 2), hor(h - t / 2), ver(t / 2, m, h - t / 2), ver(t / 2, t / 2, m), hor(m)].forEach((p, i) => { g.fillStyle = (SEG[c] ?? 0) >> i & 1 ? on : off; g.beginPath(); p.forEach(([a, b], j) => j ? g.lineTo(a, b) : g.moveTo(a, b)); g.fill(); }); g.restore();
}
/** 显示屏此刻写什么 */
export interface Readout { track: number; sec: number; /** 读目录：横杠一格格走；没有碟；开着门 */ mode: 'off' | 'open' | 'empty' | 'read' | 'total' | 'play' | 'pause'; beat: number }

export interface PlayerRig extends TurntableRig { /** 碟躺在仓里的位姿。door 是仓门开了几成 */ bed(door: number, angle: number): { p: THREE.Vector3; q: THREE.Quaternion }; show(r: Readout): void }

export function buildPlayer(spec: PlayerSpec): PlayerRig {
  const root = Object.assign(new THREE.Group(), { name: 'turntable' }), hits: THREE.Object3D[] = [], controls: Record<string, THREE.Object3D> = {}, parts: Record<string, THREE.Group> = {}, ghost = new THREE.MeshBasicMaterial({ visible: false }), part = (n: string) => { const g = new THREE.Group(); root.add(g); return parts[n] = g; };
  const zone = (id: string, to: THREE.Object3D, [x, y, z, w, h, d]: Zone) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), ghost); m.position.set(x, y, z); m.userData.hit = id; to.add(m); hits.push(m); };
  part('static'); const gate = part(spec.door === 'drawer' ? 'drawer' : 'lid'); if (spec.hinge) gate.position.set(0, ...spec.hinge); const [mx, my, mz] = spec.mouth; zone('door', gate, [mx, my - gate.position.y, mz - gate.position.z, spec.mouth[3], spec.mouth[4], spec.mouth[5]]); { const o = new THREE.Object3D(); o.position.set(mx, my - gate.position.y, mz - gate.position.z + spec.mouth[5] / 2); gate.add(o); controls.door = o; }
  for (const [n, q] of Object.entries(spec.keys)) { const g = part(n); zone(n, g, q); const o = new THREE.Object3D(); o.position.set(q[0], q[1], q[2] + q[5] / 2); g.add(o); controls[n] = o; }
  /* 上层代码里“唱针”“唱臂”指的地方：开关仓门那儿 */ controls.arm = controls.start = controls.play ?? controls.door; const stylus = new THREE.Object3D(); stylus.position.set(...spec.disc); root.add(stylus); const platter = new THREE.Group(); platter.position.set(...spec.disc); root.add(platter);
  { const [x, z, w, d] = spec.foot, m = contactShadow(w, d, 0.5); m.position.x = x; m.position.z = z; root.add(m); }
  if (spec.back) { const [y, z] = spec.back, w = new THREE.Group(), k = WIRE(), fall = (x: number): [number, number, number][] => [[x, y * 0.35, -2.36], [x, 0.03, -2.62], [x, 0.02, -3.04], [x, -0.12, -3.2], [x, -0.9, -3.26]]; plug(w, k, new THREE.Vector3(1.2, y, z - 0.03), BACK, fall(1.2), 0.03, k.black); for (const i of [0, 1]) { const x = 1.9 + i * 0.19; plug(w, k, new THREE.Vector3(x, y, z - 0.075), BACK, fall(x), 0.022, i ? k.red : k.white); } bundle(w, root); }
  // 显示屏
  let glass: THREE.MeshBasicMaterial | undefined, pen: CanvasRenderingContext2D | undefined, tex: THREE.CanvasTexture | undefined, was = ''; const sc = spec.screen, SW = 1016, SH = sc ? Math.round(SW * sc.h / sc.w) : 0;
  if (sc) { const c = document.createElement('canvas'); c.width = SW; c.height = SH; pen = c.getContext('2d')!; tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; glass = new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }); const m = new THREE.Mesh(new THREE.PlaneGeometry(sc.w, sc.h), glass); m.position.set(...sc.at); m.rotation.x = -sc.tilt; m.renderOrder = 3; root.add(m); }

  const mats = surface(looks(spec)), glowing: Record<string, THREE.MeshPhysicalMaterial[]> = {}; let rev = 0;
  const ready = model(`cd-${spec.id}`).then(({ scene, ao }) => { for (const o of [...scene.children]) { const n = o.name.replace('~', ''), to = parts[n]; if (!to) continue; o.position.sub(to.position); to.add(o); const own = n === 'static' ? '' : n === 'drawer' || n === 'lid' ? 'door' : n, got = mats.dress(o, own, ao); if (own) (glowing[own] ??= []).push(...got); } });
  void ready.then(() => { rev++; }, () => {}); const pressed: Record<string, number> = {}; let held = ''; const UPq = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), push = new THREE.Vector3(...spec.push);
  return {
    root, ready, get parts() { return rev + gate.position.z * 4 + gate.rotation.x * 4; }, platter, stylus, hits, controls, armPlaneY: spec.top,
    light(id, k) { for (const m of glowing[id] ?? []) if (!/^led/.test(m.name)) { m.emissive.set('#ffffff'); m.emissiveIntensity = k; } },
    press(id) { pressed[id] = 1; }, hold(id) { if (held) pressed[held] = 1; held = id; }, radiusFromPoint: () => 2.04,
    bed(door, angle) { const e = door * door * (3 - 2 * door), [x, y, z] = spec.disc; return { p: new THREE.Vector3(x, y + CD_T / 2, z + (spec.door === 'drawer' ? e * spec.travel : 0)), q: UPq.setFromAxisAngle(Y, -angle).clone() }; },
    show(r) {
      if (!pen || !tex || !sc) return; const key = `${r.mode}|${r.track}|${Math.floor(r.sec)}|${r.mode === 'read' || r.mode === 'pause' ? Math.floor(r.beat * 3) % 6 : 0}`; if (key === was) return; was = key; const g = pen, on = sc.hue, off = 'rgba(125,240,210,.045)'; g.clearRect(0, 0, SW, SH); if (r.mode !== 'off') {
        const h = SH * 0.52, w = h * 0.55, y = SH * 0.34, gap = w * 1.28, m = Math.floor(r.sec / 60), s = Math.floor(r.sec) % 60, step = Math.floor(r.beat * 3) % 3, two = (n: number) => String(Math.min(99, n)).padStart(2, '0'), T = r.mode === 'read' ? '--' : r.mode === 'open' || r.mode === 'empty' ? '  ' : two(r.track), M = r.mode === 'read' ? '- '.slice(step & 1) + '' : r.mode === 'open' ? '  ' : r.mode === 'empty' ? '--' : two(m), C = r.mode === 'read' ? ' -'.slice(0, 2) : r.mode === 'open' ? '  ' : r.mode === 'empty' ? '--' : two(s);
        g.shadowColor = on; g.shadowBlur = 14; [T, M, C].forEach((t, i) => [...t.padEnd(2)].forEach((c, j) => digit(g, c, [0.08, 0.4, 0.67][i] * SW + j * gap, y, w, h, on, off))); g.fillStyle = on; g.font = `600 ${SH * 0.12}px Geist, sans-serif`; g.textBaseline = 'alphabetic'; const word = (t: string, x: number, lit: boolean) => { g.globalAlpha = lit ? 1 : 0.1; g.fillText(t, x * SW, SH * 0.23); g.globalAlpha = 1; }; const run = r.mode === 'play' || r.mode === 'pause' || r.mode === 'total'; word('TRACK', 0.08, run); word('MIN', 0.4, run); word('SEC', 0.67, run); word(r.mode === 'total' ? 'TOTAL' : '', 0.86, true); g.shadowBlur = 0;
      } tex.needsUpdate = true;
    },
    update(d, power, _ad, _ride = 0, dt = 0) {
      const c = d as CdDeck, e = c.door * c.door * (3 - 2 * c.door), dip = (id: string) => { const v = held === id ? 1 : pressed[id] ?? 0; if (v > 0) pressed[id] = Math.max(0, v - dt * 5); const t = Math.min(1, v * 1.6); return t * t * (3 - 2 * t); };
      if (spec.door === 'drawer') gate.position.z = e * spec.travel; else gate.rotation.x = -e * spec.travel; for (const n of Object.keys(spec.keys)) parts[n].position.copy(push).multiplyScalar(0.022 * dip(n)); platter.rotation.y = -d.angle; if (glass) glass.opacity = power ? 1 : 0;
      mats.lamp('ledplay', power && c.motor && !c.cueUp ? 3 : 0); mats.lamp('ledpause', power && c.motor && c.cueUp && c.toc <= 0 && c.overDisc ? 3 : 0);
    },
  };
}
function looks({ id }: PlayerSpec): Record<string, Look> {
  void id; const led = (c: string, on: string): Look => ({ color: c, emissive: on, emissiveIntensity: 0, roughness: 0.3 });
  return {
    body: { color: '#b9bbbb', metalness: 0.55, roughness: 0.42, clearcoat: 0.15, clearcoatRoughness: 0.4 }, alu: { color: '#cfd1d1', metalness: 1, roughness: 0.29, brush: true }, satin: { color: '#d9dada', metalness: 1, roughness: 0.24, brush: true }, steel: { color: '#e4e6e6', metalness: 1, roughness: 0.1 }, black: { color: '#1b1c1e', metalness: 0.1, roughness: 0.45 }, dark: { color: '#141516', roughness: 0.6 }, gloss: { color: '#0c0d0e', roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03 }, rubber: { color: '#171717', roughness: 0.88 },
    screen: { color: '#070b0b', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 }, ink: { color: '#17181a', roughness: 0.6 }, inkl: { color: '#e4ded0', roughness: 0.6 }, white: { color: '#efefeb', roughness: 0.3 }, red: { color: '#b5322a', roughness: 0.4 }, accent: { color: '#c9a13a', roughness: 0.3 }, ledplay: led('#173021', '#45ff8a'), ledpause: led('#3a2a10', '#ffb347'),
  };
}
