import * as THREE from 'three';
import { contactShadow } from './extras';
import { canvas } from './art';
import { canvasTex } from './record';
import { mesh, std, TURN } from './turntable';
import { model, surface } from './models';
import { BACK, bundle, plug as wire, WIRE } from './wires';
import { GEAR, looksOf } from './gear';
import type { RoomSpec } from './rooms';

export interface Meter { l: number; r: number; kick: number }
export interface Hifi { root: THREE.Group; /** 立着会挡视线的：两只音箱 */ tall: THREE.Object3D[]; /** 从左边音箱到右边音箱占多大一块，“音响”视角照着取景 */ span: THREE.Box3; ready: Promise<void>; /** 功放的音量旋钮（B&O 是一点会走的红灯） */ knob: THREE.Object3D; /** 旋钮在房间里的位置（会滑的算最小音量时）：平常的机位照着让一让，别把它切在画面外 */ dial: [number, number, number]; light(k: number): void; update(m: Meter, volume: number, dt: number): void }

/** 这个场景的功放和一对音箱，都是真实型号（`gear.ts`）。形体来自 `src/models/hf-场景.glb`（`tools/models/gear.py`）。换唱机不动它 */
export function buildHifi(room: RoomSpec): Hifi {
  const g = GEAR[room.id], root = new THREE.Group(), [LX, RX, SZ, SY] = g.pair, floor = SY < -1, /** 站在橡木桶上 */ cask = SY < 0 && !floor, place = (x: number, y: number, z: number) => { const o = new THREE.Group(); o.position.set(x, y, z); root.add(o); o.updateMatrixWorld(true); return o; }, shade = (o: THREE.Object3D, x: number, z: number, w: number, d: number) => { const m = contactShadow(w, d, 0.5); m.position.x = x; m.position.z = z; o.add(m); };
  const boxes = [place(LX, SY, SZ), place(RX, SY, SZ)], amp = place(g.at[0], 0, g.at[1]), cones = boxes.map(b => { const c = new THREE.Group(); b.add(c); return c; }); for (const b of boxes) shade(b, 0, 0, ...g.foot); for (const u of g.under) shade(amp, ...u);
  const [hw, hh, hd] = g.size, span = new THREE.Box3(new THREE.Vector3(LX - hw, SY, SZ - hd), new THREE.Vector3(RX + hw, SY + hh, SZ + hd));
  // 表头：刻度盘自己发光，指针按左右声道的响度走；前面盖一片玻璃
  const dials: { p: THREE.Group; v: number }[] = [], lit = (map: THREE.Texture, w: number, h: number, k: number, [x, y, z]: [number, number, number]) => { const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: k, roughness: 0.6 }), x, y, z); m.castShadow = false; amp.add(m); };
  const pane = (w: number, h: number, x: number, y: number, z: number) => { const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.07, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.03, depthWrite: false }), x, y, z); m.castShadow = m.receiveShadow = false; amp.add(m); };
  const faces = new Map<string, THREE.Texture>(); for (const { at, w, h, face } of g.meters ?? []) {
    if (!faces.has(face)) faces.set(face, meterFace(face, w / h)); lit(faces.get(face)!, w, h, face === 'mc' ? 1.05 : 0.62, at);
    const p = new THREE.Group(); p.position.set(at[0], at[1] - h * 0.42, at[2] + 0.012); const n = mesh(new THREE.BoxGeometry(h * 0.017, h * 0.72, 0.003), std('#101010', 0, 0.6), 0, h * 0.36, 0); n.castShadow = false; p.add(n); amp.add(p); dials.push({ p, v: 0 }); pane(w, h, at[0], at[1], at[2] + 0.045);
  }
  if (g.dial) { const { at, w, h } = g.dial; lit(tuner(w / h), w, h, 1, at); pane(w, h, at[0], at[1], at[2] + 0.04); }
  // 音量
  const knob = new THREE.Group(), home = g.knob[0], slide = g.slide ?? 0; knob.position.set(...g.knob); amp.add(knob); const grab = new THREE.Mesh(new THREE.BoxGeometry(...g.grab), new THREE.MeshBasicMaterial({ visible: false })); grab.position.z = slide ? 0 : g.grab[2] * 0.4; grab.userData.hit = 'vol'; knob.add(grab);

  // ---------- 接线：不在桌面上爬。桌上的音箱线直着往后，落进桌后的槽；落地的顺着墙上去，藏在柱子或柜子背后，再进台子底下；功放的线从它背后的穿线孔下去。唱机的线在 turntable.ts ----------
  const wires = new THREE.Group(), kit = WIRE(), { black, red, white } = kit, drop = (a: THREE.Vector3, d: THREE.Vector3, then: [number, number, number][], r: number, c: THREE.Material, cord?: THREE.Material) => wire(wires, kit, a, d, then, r, c, cord), [ty, tz, tg] = g.term;
  const down = new THREE.Vector3(0, -0.97, -0.25).normalize(); boxes.forEach((b, k) => { const s = k ? -1 : 1, z = SZ + tz; for (const i of tg ? [0, 1] : [0]) { const x = b.position.x + (i ? tg : -tg), y = SY + ty; if (cask) drop(new THREE.Vector3(x, y, z - 0.09), down, [[x, 0.1, z - 0.62], [x, -1.2, z - 1.05], [x + s * 0.2, -4, z - 1.7], [x + s * 1.2, -7.5, -2.9]], 0.024, i ? black : red); else if (!floor) drop(new THREE.Vector3(x, y, z - 0.09), down, [[x, 0.2, -3.1], [x, -0.3, -3.22], [x, -0.9, -3.26]], 0.024, i ? black : red); else if (ty < 1) drop(new THREE.Vector3(x + s * 0.32, SY + 0.07, z), BACK, [[x + s * 0.36, SY + 0.03, -2.85], [x + s * 0.3, SY + 0.55, -3.21], [x + s * 0.2, -3, -3.25], [x + s * 0.25, -1.5, -3.25], [x + s * 0.55, -0.85, -3.24], [x + s * 1.35, -0.58, -3.24], [x + s * 1.75, -0.2, -3.24]], 0.03, black, white); else drop(new THREE.Vector3(x, y, z - 0.09), down, [[x, SY + ty * 0.45, z - 0.3], [x + s * 0.12, SY + 0.12, -3.12], [x + s * 1.4, SY + 0.03, -3.2 + i * 0.07], [x + s * 2.7, SY + 0.4, -3.22 + i * 0.05], [x + s * 3, -2.6, -3.24 + i * 0.05]], 0.024, i ? black : red); } });
  {
    const { z, out, y, in: ix } = g.rear, back = g.at[1] + z, HX = g.at[0] + (out[0] + out[out.length - 1] + ix) / 3, HZ = Math.max(-2.74, back - 0.42); const ring = mesh(new THREE.TorusGeometry(0.3, 0.026, 12, 48), black, HX, 0.012, HZ), hole = mesh(new THREE.CircleGeometry(0.3, 40), std('#0a0a0a', 0, 1), HX, 0.006, HZ); ring.rotation.x = hole.rotation.x = -Math.PI / 2; hole.castShadow = false; wires.add(ring, hole);
    const plug = (x: number, y: number, r: number, c: THREE.Material, k: number) => drop(new THREE.Vector3(g.at[0] + x, y, back), BACK, [[HX + k * 0.6, 0.2, HZ + 0.02], [HX + k * 0.5, -0.1, HZ - 0.05]], r, c);
    out.forEach((x, i) => plug(x, y, 0.024, i % 2 ? red : black, -0.24 + i * 0.13)); if (y > 0.35) { plug(ix, y + 0.1, 0.022, white, 0.22); plug(ix, y - 0.1, 0.022, red, 0.3); } else plug(ix, y, 0.022, white, 0.22);
  }
  bundle(wires, root);

  const mats = surface(looksOf(g)); let turned: THREE.MeshPhysicalMaterial[] = [];
  const ready = model('hf-' + room.id).then(({ scene, ao }) => {
    for (const o of [...scene.children]) {
      const n = o.name.replace('~', ''); if (n === 'amp') { mats.dress(o, '', ao); amp.add(o); }
      else if (n === 'knob') { turned = turned.concat(mats.dress(o, 'vol', ao)); o.position.x -= home; o.position.y -= g.knob[1]; o.position.z -= g.knob[2]; o.traverse(x => { x.userData.hit = 'vol'; }); knob.add(o); }
      else { mats.dress(o, '', ao); boxes.forEach((b, i) => { const c = i ? o.clone() : o; (n === 'cone' ? cones[i] : b).add(c); }); }
    }
  });
  return {
    root, ready, knob, dial: [g.at[0] + g.knob[0], g.knob[1], g.at[1] + g.knob[2]], span, tall: boxes,
    light(k) { if (!slide) for (const m of turned) { m.emissive.set('#ffffff'); m.emissiveIntensity = k; } },
    update(m, volume, dt) {
      if (slide) { knob.position.x = home + volume * slide; grab.position.x = (0.5 - volume) * slide; } else knob.rotation.z = TURN / 2 - volume * TURN;
      dials.forEach((d, i) => { d.v += (Math.min(1.08, (i ? m.r : m.l) / 0.34) - d.v) * (1 - Math.exp(-dt / 0.13)); d.p.rotation.z = 0.82 - d.v * 1.64; });
      for (const c of cones) c.position.z = Math.max(-0.018, Math.min(0.018, m.kick * 0.04));
    },
  };
}
/** 表头的刻度盘。mc：蓝光底、黑字，按瓦数和分贝刻；lux：暖白底的 VU 表 */
function meterFace(kind: 'mc' | 'lux', ratio: number) {
  const H = 336, W = Math.round(H * ratio), [c, g] = canvas(W, H), mc = kind === 'mc', X = W / 2, Y = 309, R = mc ? 214 : 200, ink = mc ? '#03101f' : '#1d1a16', hot = mc ? ink : '#c23a22', at = (v: number) => -Math.PI / 2 - 0.82 + v * 1.64;
  g.fillStyle = mc ? '#0b63c9' : '#f4ecd2'; g.fillRect(0, 0, W, H); const q = g.createRadialGradient(X, H * (mc ? 0.62 : 1.13), 30, X, H * 0.6, W * 0.72); q.addColorStop(0, mc ? 'rgba(86,196,255,.95)' : 'rgba(255,232,176,.8)'); q.addColorStop(1, mc ? 'rgba(6,44,128,.75)' : 'rgba(150,110,60,.28)'); g.fillStyle = q; g.fillRect(0, 0, W, H); if (!mc) g.lineWidth = 5; else g.lineWidth = 4;
  g.strokeStyle = ink; g.beginPath(); g.arc(X, Y, R, at(0), at(mc ? 1 : 0.72)); g.stroke(); if (!mc) { g.strokeStyle = hot; g.lineWidth = 11; g.beginPath(); g.arc(X, Y, R, at(0.72), at(1)); g.stroke(); }
  g.textAlign = 'center'; const tick = (v: number, len: number, t: string, col: string, out = true, size = 24) => { const a = at(v), k = out ? 1 : -1; g.strokeStyle = g.fillStyle = col; g.lineWidth = 4; g.beginPath(); g.moveTo(X + Math.cos(a) * R, Y + Math.sin(a) * R); g.lineTo(X + Math.cos(a) * (R + len * k), Y + Math.sin(a) * (R + len * k)); g.stroke(); if (t) { g.font = `600 ${size}px "Geist Variable", sans-serif`; g.fillText(t, X + Math.cos(a) * (R + (len + 18) * k), Y + Math.sin(a) * (R + (len + 18) * k) + 8); } };
  if (mc) { // 外圈瓦数、里圈分贝：按电压走，满刻度 200 瓦
    for (const w of [0.02, 0.2, 2, 20, 200]) tick((Math.log10(w) + 1.7) / 4, 18, String(w), ink); for (const d of [-40, -30, -20, -10, 0]) tick((d + 40) / 40, 14, String(d), ink, false, 20); for (let i = 1; i < 20; i++) tick(i / 20, 9, '', ink);
    g.fillStyle = ink; g.font = '600 22px "Geist Variable", sans-serif'; g.fillText('WATTS', X, 34); g.fillText('DECIBELS', X, 208);
  } else { // VU 表按电压线性走，所以 dB 刻度越往左越挤
    for (const db of [-20, -10, -7, -5, -3, -1, 0, 1, 2, 3]) { const v = 10 ** (db / 20) * 0.72; if (v <= 1.03) tick(v, 16, [-1, 1, 2, -7].includes(db) ? '' : String(Math.abs(db)), db >= 0 ? hot : ink); }
    g.fillStyle = ink; g.font = '700 38px "Geist Variable", sans-serif'; g.fillText('VU', X, 216);
  }
  return canvasTex(c);
}
/** 收音头的调谐刻度：黑底、蓝光字，红指针停在一处。这里听唱片，不收台 */
function tuner(ratio: number) {
  const W = 1536, H = Math.round(W / ratio), [c, g] = canvas(W, H); g.fillStyle = '#05080c'; g.fillRect(0, 0, W, H); const blue = '#5cc3ff', x0 = 130, x1 = W - 60, row = (y: number, name: string, marks: [number, string][], fine: number) => {
    g.fillStyle = g.strokeStyle = blue; g.textAlign = 'left'; g.font = '600 26px "Geist Variable", sans-serif'; g.fillText(name, 36, y + 9); g.textAlign = 'center'; g.font = '600 28px "Geist Variable", sans-serif'; for (const [v, t] of marks) { const x = x0 + (x1 - x0) * v; g.fillText(t, x, y + 10); }
    g.lineWidth = 2.5; for (let i = 0; i <= fine; i++) { const x = x0 + (x1 - x0) * i / fine; g.beginPath(); g.moveTo(x, y + (name === 'FM' ? 24 : -40)); g.lineTo(x, y + (name === 'FM' ? 24 : -40) + (i % 5 ? 9 : 17)); g.stroke(); } };
  row(H * 0.3, 'FM', [88, 90, 92, 94, 96, 98, 100, 102, 104, 106, 108].map(f => [(f - 88) / 20 * 0.96 + 0.02, String(f)]), 50); row(H * 0.78, 'AM', [[0.02, '54'], [0.12, '60'], [0.27, '70'], [0.42, '80'], [0.62, '100'], [0.8, '130'], [0.97, '160']], 50);
  g.fillStyle = '#ff4a30'; g.fillRect(x0 + (x1 - x0) * 0.415, 12, 5, H - 24); return canvasTex(c);
}
