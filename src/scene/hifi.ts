import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { contactShadow } from './extras';
import { canvas } from './art';
import { canvasTex } from './record';
import { mesh, std, TURN } from './turntable';
import { model, surface, tile, type Look } from './models';
import type { TurntableSpec } from './turntables';
import type { RoomSpec } from './rooms';

export interface Meter { l: number; r: number; kick: number }
export interface Hifi { root: THREE.Group; /** 立着会挡视线的：两只音箱 */ tall: THREE.Object3D[]; ready: Promise<void>; /** 功放的音量旋钮；只有一对有源音箱时没有 */ knob?: THREE.Object3D; light(k: number): void; update(m: Meter, volume: number, dt: number): void }

/** 三种外壳：胡桃木、白漆、黑。跟着房间走，不跟唱机 */
function looks(shell: 'walnut' | 'white' | 'black'): Record<string, Look> {
  const wood = shell === 'walnut', white = shell === 'white', black = shell === 'black';
  return {
    shell: wood ? { map: tile('walnut'), color: '#d8d0cc', roughness: 0.45, clearcoat: 0.3, clearcoatRoughness: 0.3 } : white ? { color: '#cbcac5', roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.1 } : { color: '#2b2b2d', roughness: 0.5 }, baffle: { color: white ? '#c3c2bd' : '#17181a', roughness: 0.55 },
    rim: { color: white ? '#d5d7d7' : '#8d9192', metalness: 1, roughness: 0.34, brush: true }, rubber: { color: '#151516', roughness: 0.62 }, dark: { color: '#141516', roughness: 0.6 }, black: { color: '#17181a', metalness: 0.35, roughness: 0.36 }, paper: { color: '#2c2d2f', roughness: 0.85 }, cap: { color: '#232426', roughness: 0.5 }, guide: { color: white ? '#dcdbd7' : '#1f2022', roughness: 0.42 },
    dome: { color: '#34373a', roughness: 0.38, metalness: 0.5 }, steel: { color: '#e4e6e6', metalness: 1, roughness: 0.12 }, brass: { color: '#c9a052', metalness: 1, roughness: 0.24 }, ink: { color: black ? '#d6cfbf' : '#26241f', roughness: 0.6 }, inkb: { color: white ? '#3a3a38' : '#a9a69c', roughness: 0.6 }, inkl: { color: '#e4ded0', roughness: 0.6 }, red: { color: '#b5322a', roughness: 0.4 }, white: { color: '#efefeb', roughness: 0.3 },
    face: black ? { color: '#26272a', metalness: 0.8, roughness: 0.42, brush: true } : white ? { color: '#cbcac5', roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.1 } : { color: '#d3cfc4', metalness: 0.85, roughness: 0.36, brush: true }, knob: { color: black ? '#3a3b3e' : '#dcd9d0', metalness: 1, roughness: 0.28, brush: true }, led: { color: '#300', emissive: '#ff7a3a', emissiveIntensity: 2.4 },
  };
}

/** 功放和一对书架箱。形体来自 `src/models/hifi.glb`（`tools/models/hifi.py`）。手提箱自带喇叭，留声机靠号角发声，不配这一套 */
export function buildHifi(spec: TurntableSpec, room: RoomSpec): Hifi | null {
  if (!room.hifi || spec.body === 'case' || spec.body === 'horn') return null; const { shell, amp: full } = room.hifi;
  const root = new THREE.Group(), MY = 0.52, place = (x: number, z: number, turn: number, w: number, d: number) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = turn; root.add(g); g.add(contactShadow(w, d, 0.5)); g.updateMatrixWorld(true); return g; };
  // 都摆正：音箱在桌子两头、离唱机一样远；功放往里收一点，默认机位里旋钮不会躲到左下角的播放键后面
  const boxes = [place(-7.1, -1.85, 0, 2.7, 2.9), place(7.8, -1.85, 0, 2.7, 2.9)], amp = place(-3.95, -0.35, 0, 3.8, 3.1), cones = boxes.map(b => { const c = new THREE.Group(); b.add(c); return c; });
  // 表头：暖光刻度盘和指针，按左右声道的响度走；前面盖一片玻璃
  const vu = dialFace(), dials: { p: THREE.Group; v: number }[] = [], mw = 0.68, mh = 0.43, F = 1.0935;
  for (const x of [-1.025, -0.315]) {
    const m = mesh(new THREE.PlaneGeometry(mw, mh), new THREE.MeshStandardMaterial({ map: vu, emissiveMap: vu, emissive: '#ffffff', emissiveIntensity: 0.62, roughness: 0.6 }), x, MY, F); m.castShadow = false; amp.add(m);
    const p = new THREE.Group(); p.position.set(x, MY - mh * 0.42, F + 0.012); const n = mesh(new THREE.BoxGeometry(0.007, mh * 0.72, 0.003), std('#1a1a1a', 0, 0.6), 0, mh * 0.36, 0); n.castShadow = false; p.add(n); amp.add(p); dials.push({ p, v: 0 });
  }
  const pane = mesh(new THREE.PlaneGeometry(1.45, 0.46), new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.07, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.03, depthWrite: false }), -0.67, MY, 1.131); pane.castShadow = pane.receiveShadow = false; amp.add(pane);
  // 音量旋钮
  const knob = new THREE.Group(); knob.position.set(0.92, MY, 1.115); amp.add(knob); const grab = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.5), new THREE.MeshBasicMaterial({ visible: false })); grab.position.z = 0.2; grab.userData.hit = 'vol'; knob.add(grab);

  // ---------- 接线：不在桌面上爬。唱机和音箱的线直着往后，落进桌后的槽；功放的线从它背后的穿线孔下去 ----------
  const wires = new THREE.Group(), black = std('#1d1d1e', 0, 0.55), gold = std('#c9a052', 1, 0.25), red = std('#8e2a24', 0, 0.5), white = std('#d9d8d3', 0, 0.45), back = new THREE.Vector3(0, 0, -1);
  /** 一头插着、一头落下去看不见的线。a 是插口，d 是插头朝哪边，then 是后面经过的点 */
  const drop = (a: THREE.Vector3, d: THREE.Vector3, then: [number, number, number][], r: number, c: THREE.Material) => {
    const tip = 0.2, g = new THREE.Group(); g.position.copy(a); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); g.add(mesh(new THREE.LatheGeometry([[0, 0], [r * 1.9, 0], [r * 2, 0.01], [r * 2, 0.1], [r * 1.5, 0.12], [r * 1.35, tip]].map(q => new THREE.Vector2(...(q as [number, number]))), 20), black), mesh(new THREE.CylinderGeometry(r * 2.06, r * 2.06, 0.018, 20), c, 0, 0.075), mesh(new THREE.CylinderGeometry(r * 1.6, r * 1.6, 0.03, 20), gold, 0, -0.01)); wires.add(g);
    wires.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a.clone().addScaledVector(d, 0.12), a.clone().addScaledVector(d, tip + 0.06), ...then.map(q => new THREE.Vector3(...q))], false, 'centripetal'), 60, r, 10), black));
  };
  const [jy, jz] = { direct: [0.43, -1.767], walnut: [0.7, -1.812], glass: [1.005, -1.812], auto: [0.46, -1.772] }[spec.id] ?? [0.5, -1.8];
  for (const i of [0, 1]) { const x = 1.67 + i * 0.17; drop(new THREE.Vector3(x, jy, jz - 0.075), back, [[x - i * 0.08, jy * 0.3 + 0.05, -2.5], [x - i * 0.1, 0.03, -2.84], [x - i * 0.1, 0.02, -3.04], [x - i * 0.1, -0.12, -3.2], [x - i * 0.1, -0.9, -3.26]], 0.022, i ? red : white); }
  const down = new THREE.Vector3(0, -0.97, -0.25).normalize(); for (const b of boxes) for (const i of [0, 1]) { const x = b.position.x + (i ? 0.14 : -0.14); drop(new THREE.Vector3(x, 0.7, b.position.z - 1.04), down, [[x, 0.2, -3.1], [x, -0.3, -3.22], [x, -0.9, -3.26]], 0.024, i ? black : red); }
  if (full) {
    const HX = -3.5, HZ = -1.98; const ring = mesh(new THREE.TorusGeometry(0.3, 0.026, 12, 48), black, HX, 0.012, HZ), hole = mesh(new THREE.CircleGeometry(0.3, 40), std('#0a0a0a', 0, 1), HX, 0.006, HZ); ring.rotation.x = hole.rotation.x = -Math.PI / 2; hole.castShadow = false; wires.add(ring, hole);
    const plug = (x: number, y: number, r: number, c: THREE.Material, k: number) => drop(new THREE.Vector3(amp.position.x + x, y, amp.position.z - 1.185), back, [[HX + k * 0.6, 0.2, HZ + 0.02], [HX + k * 0.5, -0.1, HZ - 0.05]], r, c);
    [-0.92, -0.72, -0.42, -0.22].forEach((x, i) => plug(x, 0.5, 0.024, i % 2 ? red : black, -0.24 + i * 0.13)); plug(0.12, 0.62, 0.022, white, 0.22); plug(0.12, 0.4, 0.022, red, 0.3);
  } else amp.removeFromParent();

  // 几十个小零件按材质并成几个，少画很多次
  const heap = new Map<THREE.Material, THREE.BufferGeometry[]>(); wires.updateMatrixWorld(true); wires.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { const k = m.material as THREE.Material; heap.set(k, [...heap.get(k) ?? [], m.geometry.applyMatrix4(m.matrixWorld)]); } });
  for (const [m, g] of heap) root.add(mesh(mergeGeometries(g), m));

  const mats = surface(looks(shell)); let metal: THREE.MeshPhysicalMaterial[] = [];
  const ready = model('hifi').then(({ scene, ao }) => {
    for (const o of [...scene.children]) {
      const n = o.name.replace('~', ''); if (!full && (n === 'amp' || n === 'knob')) continue; if (n === 'amp') { mats.dress(o, '', ao); amp.add(o); }
      else if (n === 'knob') { metal = metal.concat(mats.dress(o, 'vol', ao)); o.position.sub(knob.position); o.traverse(x => { x.userData.hit = 'vol'; }); knob.add(o); }
      else { mats.dress(o, '', ao); boxes.forEach((b, i) => { const c = i ? o.clone() : o; (n === 'cone' ? cones[i] : b).add(c); }); }
    }
  });
  return {
    root, ready, knob: full ? knob : undefined, tall: boxes,
    light(k) { for (const m of metal) { m.emissive.set('#ffffff'); m.emissiveIntensity = k; } },
    update(m, volume, dt) {
      knob.rotation.z = TURN / 2 - volume * TURN;
      dials.forEach((d, i) => { d.v += (Math.min(1.08, (i ? m.r : m.l) / 0.34) - d.v) * (1 - Math.exp(-dt / 0.13)); d.p.rotation.z = 0.82 - d.v * 1.64; });
      for (const c of cones) c.position.z = Math.max(-0.018, Math.min(0.018, m.kick * 0.04));
    },
  };
}
function dialFace() {
  const [c, g] = canvas(528, 336); g.fillStyle = '#f3dfae'; g.fillRect(0, 0, 528, 336); const q = g.createRadialGradient(264, 380, 60, 264, 300, 380); q.addColorStop(0, 'rgba(255,214,130,.9)'); q.addColorStop(1, 'rgba(120,70,20,.35)'); g.fillStyle = q; g.fillRect(0, 0, 528, 336);
  const X = 264, Y = 309, R = 222, at = (v: number) => -Math.PI / 2 - 0.82 + v * 1.64; g.lineWidth = 5; g.strokeStyle = '#1d1a16'; g.beginPath(); g.arc(X, Y, R, at(0), at(0.72)); g.stroke(); g.strokeStyle = '#c23a22'; g.lineWidth = 11; g.beginPath(); g.arc(X, Y, R, at(0.72), at(1)); g.stroke();
  g.textAlign = 'center'; g.font = '600 26px "Geist Variable", sans-serif';
  // VU 表按电压线性走，所以 dB 刻度越往左越挤
  for (const db of [-20, -10, -7, -5, -3, -1, 0, 1, 2, 3]) { const v = 10 ** (db / 20) * 0.72, a = at(v), red = db >= 0; if (v > 1.03) continue; g.strokeStyle = g.fillStyle = red ? '#c23a22' : '#1d1a16'; g.lineWidth = 4; g.beginPath(); g.moveTo(X + Math.cos(a) * R, Y + Math.sin(a) * R); g.lineTo(X + Math.cos(a) * (R + 16), Y + Math.sin(a) * (R + 16)); g.stroke(); if (![-1, 1, 2].includes(db)) g.fillText(String(Math.abs(db)), X + Math.cos(a) * (R + 34), Y + Math.sin(a) * (R + 34) + 8); }
  g.fillStyle = '#1d1a16'; g.font = '700 40px "Geist Variable", sans-serif'; g.fillText('VU', X, 210); return canvasTex(c);
}
