import * as THREE from 'three';
import { ARM_LEN, armAngle, strobeAngle, type Deck } from '../audio/deck';
import { HALF } from './record';
import { contactShadow } from './extras';
import { model, surface, tile, type Look } from './models';
import type { Spot, TurntableSpec } from './turntables';
import { BACK, bundle, plug, WIRE } from './wires';

/** 毛毡：纤维只有几毫米长，比别的贴图铺得密 */
const nap = () => { const t = tile('felt'); t.repeat.set(3, 3); return t; };
/** 锤纹漆的鼓包 */
const hammer = () => { const t = tile('hammer', false); t.repeat.set(3.6, 3.6); return t; };
/** 唱头偏多少；直线唱臂：滑车那条线离主轴多远 */
const BETA = 0.37, RAIL = -1.5;
const ARM_Y = 0.2;
/** 音量旋钮从头到尾转多少 */
export const TURN = Math.PI * 1.5;

export interface TurntableRig { root: THREE.Group; /** 模型装好了 */ ready: Promise<void>; /** 会投影的零件此刻摆成什么样，变了就要重画影子 */ parts: number; platter: THREE.Group; stylus: THREE.Object3D; hits: THREE.Object3D[]; controls: Record<string, THREE.Object3D>; light(id: string, k: number): void; /** 键按一下就弹回；hold 是手指还压着哪个键 */ press(id: string): void; hold(id: string): void; /** ride：针尖处盘面的起伏高度，唱臂跟着走 */ update(d: Deck, power: boolean, adaptor: boolean, ride?: number, dt?: number): void; radiusFromPoint(p: THREE.Vector3): number; armPlaneY: number }

export const std = (color: string, metalness = 0, roughness = 0.5, extra: THREE.MeshPhysicalMaterialParameters = {}) => new THREE.MeshPhysicalMaterial({ color, metalness, roughness, ...extra });
export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; }
export const cyl = (r0: number, r1: number, h: number, s = 48) => new THREE.CylinderGeometry(r0, r1, h, s);

/** 唱机：骨架、手能碰的范围和动作在这里；形体来自 `src/models/tt-*.glb`（`tools/models/turntables.py`），按部件名字挂上来 */
export function buildTurntable(spec: TurntableSpec): TurntableRig {
  const root = Object.assign(new THREE.Group(), { name: 'turntable' }), hits: THREE.Object3D[] = [], { top: Y0, deck: DECK, at, start: kind } = spec, linear = spec.arm === 'linear', [PX, PZ] = spec.pivot ?? [0, 0], BASE = Math.atan2(-PZ, -PX), parts: Record<string, THREE.Group> = {}, ghost = new THREE.MeshBasicMaterial({ visible: false });
  const part = (n: string, parent: THREE.Object3D = root, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return parts[n] = g; };
  /** 手能碰到的范围，比看见的大一圈 */
  const zone = (id: string, to: THREE.Object3D, geo: THREE.BufferGeometry, x: number, y: number, z: number) => { const m = new THREE.Mesh(geo, ghost); m.position.set(x, y, z); m.userData.hit = id; to.add(m); hits.push(m); return m; };
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d), controls: Record<string, THREE.Object3D> = {};
  /** 台面上的一个操作件：原点放在它自己的中心，好转、好按 */
  const key = (n: string, [x, z, w, d]: Spot, h = 0.24, up = 0.05) => { const g = part(n, root, x, DECK, z); zone(n, g, box(w, h, d), 0, up, 0); const o = new THREE.Object3D(); o.position.y = up; g.add(o); controls[n] = o; return g; };

  part('static'); const platter = part('platter'), adaptor = part('adaptor', platter); zone('platter', platter, cyl(1.57, 1.6, 0.15, 48), 0, Y0 - 0.08, 0);
  /* 藏在底座下面的开关，从台面一直够到它 */ const start = kind === 'rock' ? key('start', at.start, 0.62, -0.26) : key('start', at.start), keys = (at.rpm ?? []).map((q, i) => key(`rpm${spec.speeds[i]}`, q)), cue = at.cue ? part('cue', root, at.cue[0], linear ? DECK : at.cueY ?? DECK + 0.1, at.cue[1]) : undefined;
  if (cue) { zone('cue', cue, linear ? box(at.cue![2] * 0.28, 0.24, at.cue![3] * 0.2) : box(at.cue![2], 0.3, at.cue![3]), 0, 0, linear ? 0 : at.cue![3] / 2 - 0.11); const o = new THREE.Object3D(); o.position.set(0, 0.03, linear ? 0 : at.cue![3] - 0.28); cue.add(o); controls.cue = o; }
  // 四向板：上抬、下落、往里、往外；停止键和开始键是同一条板的两头
  if (cue && linear) { const [, , w, d] = at.cue!; for (const [n, x, z, a, b] of [['cueup', 0, -0.3, 1, 0.4], ['cuedown', 0, 0.3, 1, 0.4], ['cuein', -0.32, 0, 0.36, 0.2], ['cueout', 0.32, 0, 0.36, 0.2]] as const) { zone(n, cue, box(w * a, 0.24, d * b), x * w, 0.05, z * d); const o = new THREE.Object3D(); o.position.set(x * w, 0.03, z * d); cue.add(o); controls[n] = o; } }
  if (at.off) key('off', at.off);
  if (at.dial) part('dial', root, at.dial[0], DECK, at.dial[1]);
  const tower = at.power ? key('power', at.power, 0.28, 0.12) : undefined;
  // 留声机：侧面的摇柄也能开
  const crank = spec.id === 'horn' ? part('crank', root, 0, 0.86, 0.2) : undefined; if (crank) zone('start', crank, box(0.7, 0.95, 0.34), 2.2, -0.3, 0);

  // 唱臂：swing 绕立柱转（或顺着导轨走），arm 还会抬
  const armTop = Y0 + HALF + ARM_Y, swing = linear ? part('yoke', root, 2, armTop, RAIL) : part('yoke', root, PX, armTop, PZ), arm = part('arm', swing), nx = ARM_LEN - 0.52 * Math.cos(BETA), nz = -0.52 * Math.sin(BETA);
  const head = new THREE.Group(); if (linear) { head.position.set(0, 0, -RAIL - 0.52); head.rotation.y = -Math.PI / 2; } else { head.position.set(nx, 0, nz); head.rotation.y = -BETA; } arm.add(head); controls.arm = head; const stylus = new THREE.Object3D(); stylus.position.set(0.52, -ARM_Y, 0); head.add(stylus);
  zone('arm', head, box(0.95, 0.42, 0.55), 0.3, 0, 0); if (linear) zone('arm', arm, box(0.2, 0.2, 1.1), 0, 0, 0.6); else zone('arm', arm, box(nx - 0.2, 0.2, 0.2), nx / 2 + 0.1, 0, nz / 3);

  // 唱盘侧边的频闪点阵
  let blur: THREE.MeshStandardMaterial | null = null, still: THREE.Texture | null = null, stillMat: THREE.MeshBasicMaterial | null = null; const LAMP = Math.atan2(-1.5, 1.02), SPAN = 1.15;
  if (spec.strobe) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 64; const g = c.getContext('2d')!; g.fillStyle = '#5b5e5f'; g.fillRect(0, 0, 2048, 64); g.fillStyle = '#f2f4f4';
  for (const [n, y, s] of [[186, 10, 4], [180, 26, 7], [174, 41, 4], [170, 54, 4]]) for (let i = 0; i < n; i++) g.fillRect(i / n * 2048, y - s / 2, 6, s);
  const dots = new THREE.CanvasTexture(c); dots.colorSpace = THREE.SRGBColorSpace; dots.anisotropy = 16;
  // 转起来以后点阵糊成灰带，只有频闪灯照到的一段还看得清
  const k = document.createElement('canvas'); k.width = 4; k.height = 64; const q = k.getContext('2d')!; q.fillStyle = '#5b5e5f'; q.fillRect(0, 0, 4, 64); q.fillStyle = '#9a9d9d'; for (const [y, h] of [[10, 4], [26, 7], [41, 4], [54, 4]]) q.fillRect(0, y - h / 2, 4, h);
  const bt = new THREE.CanvasTexture(k); bt.colorSpace = THREE.SRGBColorSpace; blur = new THREE.MeshStandardMaterial({ map: bt, metalness: 0.55, roughness: 0.35, transparent: true, opacity: 0 }); root.add(new THREE.Mesh(new THREE.CylinderGeometry(1.601, 1.666, 0.13, 128, 1, true), blur).translateY(Y0 - 0.095));
  const f = document.createElement('canvas'); f.width = 128; f.height = 4; const fg = f.getContext('2d')!, gr = fg.createLinearGradient(0, 0, 128, 0); gr.addColorStop(0, '#000'); gr.addColorStop(0.5, '#fff'); gr.addColorStop(1, '#000'); fg.fillStyle = gr; fg.fillRect(0, 0, 128, 4);
  still = new THREE.CanvasTexture(c); still.colorSpace = THREE.SRGBColorSpace; still.anisotropy = 16; still.wrapS = THREE.RepeatWrapping; still.repeat.x = SPAN / Math.PI / 2; stillMat = new THREE.MeshBasicMaterial({ map: still, alphaMap: new THREE.CanvasTexture(f), color: '#ffb49a', transparent: true, opacity: 0, depthWrite: false });
  const lit = new THREE.Mesh(new THREE.CylinderGeometry(1.6025, 1.6675, 0.13, 48, 1, true, LAMP - SPAN / 2, SPAN), stillMat); lit.position.y = Y0 - 0.095; lit.renderOrder = 2; root.add(lit);
  platter.add(mesh(new THREE.CylinderGeometry(1.6, 1.665, 0.13, 160, 1, true), new THREE.MeshStandardMaterial({ map: dots, metalness: 0.55, roughness: 0.35 }), 0, Y0 - 0.095, 0));
  }
  const glow = new THREE.PointLight('#ff5a30', 0, 1.4, 2); glow.position.set(-1.36, DECK + 0.14, 0.86); root.add(glow);
  root.add((() => { const m = contactShadow(5.9, 4.9, 0.5); m.position.x = 0.5; return m; })());
  // 背后的电源线和一对信号线，直着往后落进桌后的槽；留声机靠发条，没有
  if (spec.back) {
    const [y, z] = spec.back, w = new THREE.Group(), k = WIRE(), fall = (x: number, x1: number): [number, number, number][] => [[(x + x1) / 2, y * 0.35, -2.36], [x1, 0.03, -2.62], [x1, 0.02, -3.04], [x1, -0.12, -3.2], [x1, -0.9, -3.26]];
    plug(w, k, new THREE.Vector3(1.27, y, z - 0.03), BACK, fall(1.27, 1.27), 0.03, k.black); for (const i of [0, 1]) { const x = 1.67 + i * 0.17; plug(w, k, new THREE.Vector3(x, y, z - 0.075), BACK, fall(x, x - i * 0.1), 0.022, i ? k.red : k.white); } bundle(w, root);
  }

  const mats = surface(looks(spec)), glowing: Record<string, THREE.MeshPhysicalMaterial[]> = {}, live = /^(start|rpm\d+|dial|cue|vol|arm|yoke)$/;
  const ready = model(`tt-${spec.id}`).then(({ scene, ao }) => {
    for (const o of [...scene.children]) {
      const name = o.name.replace('~', ''), to = parts[name]; if (!to) continue; const id = name === 'yoke' ? 'arm' : name === 'dial' ? 'rpm33' : name; o.userData.name = name;
      // 模型按唱机整体的坐标做；自己会转的部件，原点在转轴上
      if (to !== swing && to !== arm) o.position.sub(to.position); to.add(o);
      const own = live.test(name) ? id : ''; const got = mats.dress(o, own, ao); if (own) (glowing[own] ??= []).push(...got);
    }
  });
  void ready.then(() => { rev++; }, () => {});
  const pressed: Record<string, number> = {}; let rev = 0, held = '', turn = 0, step = 0, spin = 0, knob = 0, wind = 0, was = false;
  return {
    root, ready, get parts() { return (rev + (cue ? cue.rotation.x + cue.position.y * 8 : 0) + start.position.y * 8 + start.rotation.y + start.rotation.x + (tower?.rotation.y ?? 0) + (parts.dial?.rotation.y ?? 0) + (crank?.rotation.x ?? 0)) || 0; }, platter, stylus, hits, controls, armPlaneY: armTop,
    light(id, k) { for (const m of glowing[linear ? id.startsWith('cue') ? 'cue' : id === 'off' ? 'start' : id === 'rpm45' ? 'rpm33' : id : at.dial && id.startsWith('rpm') ? 'rpm33' : id] ?? []) if (!/^lamp/.test(m.name)) { m.emissive.set('#ffffff'); m.emissiveIntensity = k; } },
    press(id) { pressed[id] = 1; }, hold(id) { if (held) pressed[held] = 1; held = id; },
    radiusFromPoint(p) { if (linear) return Math.min(2.04, Math.max(0.52, p.x)); const a = Math.atan2(p.z - PZ, p.x - PX); let t = BASE - a; if (t < -Math.PI) t += Math.PI * 2; const th = Math.min(armAngle(2.04), Math.max(armAngle(0.52), t)); return Math.sqrt(2.15 ** 2 + ARM_LEN ** 2 - 2 * 2.15 * ARM_LEN * Math.cos(th)); },
    update(d, power, ad, ride = 0, dt = 0) {
      platter.rotation.y = -d.angle; if (linear) { swing.position.x = d.armR; arm.rotation.x = -(d.lift * 0.06 - ride / RAIL); } else { swing.rotation.y = -(BASE - armAngle(d.armR)); arm.rotation.z = d.lift * 0.042 + ride / ARM_LEN; }
      if (blur && still && stillMat) { const k = Math.min(1, Math.max(0, (d.rpm - 6) / 16)), a = strobeAngle(d.angle, d.rpm, d.time, d.speed); blur.opacity = k; stillMat.opacity = power ? k * 0.95 : 0; still.offset.x = (((LAMP - SPAN / 2 + a) / Math.PI / 2) % 1 + 1) % 1; }
      // 键按下去马上到底，松开弹回来；选中的转速键停在低一点的位置
      const dip = (id: string) => { const v = held === id ? 1 : pressed[id] ?? 0; if (v > 0) pressed[id] = Math.max(0, v - dt * 5); const t = Math.min(1, v * 1.6); return t * t * (3 - 2 * t); };
      const glide = (k: number) => dt ? 1 - Math.exp(-dt * k) : 1; spin += ((d.motor ? 1 : 0) - spin) * glide(14);
      const tip = (g: THREE.Group, front: string, back: string) => { const t = 0.024 * (dip(front) - dip(back)); g.rotation.x = t; g.position.y = DECK - 0.24 * t; };
      if (linear) tip(start, 'start', 'off'); else if (kind === 'push') start.position.y = DECK - 0.02 * dip('start') - (d.motor ? 0.006 : 0); else if (kind === 'rock') start.rotation.x = 0.13 * (2 * spin - 1); else if (kind === 'lever') start.rotation.y = (spec.throw ?? 0.32) * (spin - 1) * (spec.throw ? -1 : 1);
      else { /* 从 OFF 往左是 33、往右是 45 */ const to = d.motor ? d.speed === 78 ? 3 : d.speed === 45 ? 1 : -1 : 0; knob += (to - knob) * glide(12); start.rotation.y = knob * Math.PI / 6; }
      if (linear) tip(keys[0], 'rpm33', 'rpm45'); else keys.forEach((g, i) => { const r = spec.speeds[i]; g.position.y = DECK - 0.012 * dip(`rpm${r}`) - (kind !== 'turn' && d.speed === r ? 0.009 : 0); });
      if (cue && linear) { cue.position.y = DECK - 0.008 * dip('cue'); cue.rotation.x = 0.014 * (dip('cuedown') - dip('cueup')); cue.rotation.z = 0.014 * (dip('cuein') - dip('cueout')); } else if (cue) cue.rotation.x += ((d.cueUp ? -0.35 : 0.12) - cue.rotation.x) * glide(16);
      if (at.dial) { step += (spec.speeds.indexOf(d.speed) - step) * glide(12); parts.dial.rotation.y = -at.dial[2] * step; }
      adaptor.visible = ad; if (tower) { turn += ((power ? 0 : 0.7) - turn) * glide(14); tower.rotation.y = turn; }
      // 留声机：开的时候摇柄转两圈上弦
      if (d.motor && !was) wind = Math.PI * 4; was = d.motor; if (crank && wind > 0) { const q = Math.min(wind, dt * 9); wind -= q; crank.rotation.x -= q; }
      for (const r of [33, 45] as const) mats.lamp(`lamp${r}`, power && (linear ? d.motor : true) && d.speed === r ? 3 : 0); mats.lamp('lampP', power && (spec.strobe || d.motor) ? 3 : 0); mats.lamp('lampT', power ? 2.2 : 0); glow.intensity = power && spec.strobe ? 0.55 : 0;
    },
  };
}

function looks({ id, top }: TurntableSpec): Record<string, Look> {
  const wire = (c: string): Look => ({ color: c, roughness: 0.5 }), lamp = (c: string, on: string): Look => ({ color: c, emissive: on, emissiveIntensity: 0, roughness: 0.3 }), horn = id === 'horn', night = id === 'direct', led = night ? '#ff4326' : '#ffb24a';
  return {
    // 白漆底座；直驱那台是喷砂的深灰铝壳
    body: night ? { color: '#4d5663', metalness: 0.3, roughness: 0.46 } : id === 'evo' ? /* 哑光金黄 */ { color: '#bd8820', roughness: 0.5, clearcoat: 0.12, clearcoatRoughness: 0.5 } : { color: '#d6d5d0', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 }, enamel: id === 'garrard' ? { color: '#8f9794', metalness: 0.45, roughness: 0.36, clearcoat: 0.4, clearcoatRoughness: 0.2, bumpMap: hammer(), bumpScale: 0.7 } : { color: '#cbccc6', roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.16 },
    ...id === 'garrard' && { slate: { map: tile('concrete'), color: '#43423f', roughness: 0.7 } }, carbon: { color: '#26282b', metalness: 0.35, roughness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.14 },
    alu: { color: '#cdd0d0', metalness: 1, roughness: 0.27, brush: true }, satin: { color: night ? '#a9abad' : '#c6c9c9', metalness: 1, roughness: 0.31, brush: true }, steel: { color: '#e4e6e6', metalness: 1, roughness: 0.1 }, gun: { color: '#8b8d90', metalness: 1, roughness: 0.2 }, brass: { color: horn ? '#bd985a' : '#c9a052', metalness: 1, roughness: horn ? 0.22 : 0.24 }, gold: { color: '#dcb866', metalness: 1, roughness: 0.22 },
    black: { color: '#1b1c1e', metalness: 0.2, roughness: 0.42 }, dark: { color: '#1c1d1f', roughness: 0.5 }, rubber: { color: '#171717', roughness: 0.88 }, wood: { map: tile(horn ? 'tiger' : 'walnut'), color: horn ? '#c3a48c' : id === 'radial' ? new THREE.Color(1.75, 1.45, 1.05) : '#ffffff', roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.28 },
    seam: { color: '#2a1509', roughness: 0.5 }, felt: { color: horn ? '#2c6a55' : '#4a4b4c', roughness: 1, map: nap() }, glass: { color: '#cfe8df', roughness: 0.04, transparent: true, opacity: 0.38, clearcoat: 1, clearcoatRoughness: 0.02, slab: [top - 0.14, 0.12] }, leather: { color: '#4a2c1c', roughness: 0.7 },
    red: { color: '#b5322a', roughness: 0.4 }, gloss: { color: '#0c0d0e', roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03 }, lime: { color: '#b7c13c', roughness: 0.12, clearcoat: 1 }, white: { color: '#efefeb', roughness: 0.3 }, accent: { color: night ? '#d6452b' : '#c9a13a', roughness: 0.3, clearcoat: 0.6 }, ink: { color: id === 'slim' ? '#4a4a48' : '#17181a', roughness: 0.6 }, inkl: { color: '#e4ded0', roughness: 0.6 },
    lamp33: lamp('#3a1410', led), lamp45: lamp('#3a1410', led), lampP: lamp('#4a1510', night ? '#ff4a26' : '#ff8a3a'), lampT: lamp('#5a554a', '#ffe2b0'), w1: wire('#d23b2f'), w2: wire('#f1f1ee'), w3: wire('#2f8f4e'), w4: wire('#3a68b8'),
  };
}
