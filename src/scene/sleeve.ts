import { printed, printedBy } from '../catalog/named';
import * as THREE from 'three';
import { obiOf } from '../catalog/remarks';
import type { Album, Pressing } from '../catalog/types';
import { dimsOf } from '../audio/groove';
import { canvasTex, thickOf } from './record';
import { obiCanvas, paperMaps } from './extras';
import { fold, lay, type Lift, lip, panel, rimOf } from './card';
import { rng } from '../rng';
import { bagsOf, LEAF } from './ritual';
import { buildBox, sticker } from './box';
import { pierce, type Side } from './pane';
import { bagSize, drawHouse } from './house';
import { canvas, drawBack, drawCover, drawGate, FONT, lum, paletteOf, trim } from './art';

const paper = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.62, ...o }), ease = THREE.MathUtils.smoothstep;
let fine: THREE.Texture | null = null;
/** 卡纸表面的细纤维，全站共用一张 */
function fibre() {
  if (fine) return fine; const [c, g] = canvas(512), R = rng('fibre'); g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) { const x = R() * 512, y = R() * 512, a = R() * 7, l = 2 + R() * 7; g.strokeStyle = R() < 0.5 ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.12)'; g.lineWidth = 0.8 + R(); for (const [u, v] of [[0, 0], [x > 500 ? -512 : 0, y > 500 ? -512 : 0]]) { g.beginPath(); g.moveTo(x + u, y + v); g.lineTo(x + u + Math.cos(a) * l, y + v + Math.sin(a) * l); g.stroke(); } }
  fine = new THREE.CanvasTexture(c); fine.wrapS = fine.wrapT = THREE.RepeatWrapping; fine.repeat.set(5, 5); fine.anisotropy = 8; fine.userData.keep = true; return fine;
}

/** 侧标的宽度 */
const OBI = 0.46;
/** 封套：右侧开口，正面朝 +z，中心在原点。前后两片卡纸，上下和书脊是包过去的折边 */
export function buildSleeve(a: Album, p: Pressing, cover?: CanvasImageSource, back?: CanvasImageSource, /** 厂牌自己的开窗纸袋 */ house = false) {
  if (p.packaging === 'box') return buildBox(a, p, fibre(), cover, back);
  const raw = house || p.packaging === 'paper', root = new THREE.Group(), w = raw ? bagSize(p).w : dimsOf(p).far * 2 + 0.13, h = w / 2, T = raw ? 0.006 : 0.01, /** 碟越多越厚 */ gap = Math.max(0.021, thickOf(p) + 0.009) + LEAF / 2 * (bagsOf(p.sides.length) - 1), die = raw && (house || a.plain) ? bagSize(p).r : 0;
  const obi = !raw && obiOf(p), tex = (draw: (g: CanvasRenderingContext2D) => void) => { const [c, g] = canvas(1400); draw(g); return canvasTex(c); };
  const front = tex(g => house ? (drawHouse(g, 1400, a, p, die / w), /* 贴真纸袋的照片时，折边露出来的是素纸 */ p.bagUrl && (g.strokeStyle = '#cdc3ae', g.lineWidth = 26, g.strokeRect(0, 0, 1400, 1400))) : cover ? g.drawImage(cover, 0, 0, 1400, 1400) : drawCover(g, 1400, a, false, obi ? OBI / w * 1000 : 0));
  const rear = house ? front : tex(g => back ? g.drawImage(back, 0, 0, 1400, 1400) : drawBack(g, 1400, a, p, cover, obi ? OBI * 0.7 / w * 1000 : 0));
  const skin = (map: THREE.Texture) => raw ? paper({ map, roughness: 0.88, bumpMap: fibre(), bumpScale: 2 }) : new THREE.MeshPhysicalMaterial({ map, roughness: 0.55, bumpMap: fibre(), bumpScale: 0.7, clearcoat: 0.35, clearcoatRoughness: 0.32, specularIntensity: 0.7 });
  const bare = paper({ color: raw ? '#b99b6b' : '#dcd6c8', roughness: 0.95, bumpMap: fibre(), bumpScale: 2 }), rim = rimOf(w, [0.012, 0.012, 0.008, 0.008]);
  // 里面有东西，中间微微鼓起；上下和书脊被折边拉住；书脊旁有一道压痕
  const swell: Lift = (x, y) => 0.013 * ease(h - Math.abs(y), 0, 0.5) * (0.3 + 0.7 * ease(x + h, 0.03, 0.7)) * (1 - 0.35 * ease(x, h * 0.4, h)), belly: Lift = (x, y) => swell(x, y) - (raw ? 0 : 0.0045 * ease(h - Math.abs(y), h * 0.036, h * 0.075) * Math.exp(-(((x + h - h * 0.034) / 0.009) ** 2)));
  const level: Lift = (x, y) => 0.004 * Math.sin((x / w + 0.5) * Math.PI) * Math.sin((y / w + 0.5) * Math.PI);
  /** 一片卡纸，外面朝 +z */
  const board = (outside: THREE.Texture, z: Lift, hole = 0, inside?: THREE.Texture) => {
    const g = new THREE.Group(), m = skin(outside), put = (geo: THREE.BufferGeometry, mat: THREE.Material) => { const o = new THREE.Mesh(geo, mat); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    g.userData.face = put(panel(rim, w, z, { hole }), m); g.userData.inner = put(panel(rim, w, z, { hole, back: true, inset: T }), inside ? skin(inside) : bare); put(lip(rim, w, z, T), m); return g;
  };
  const face: Lift = (x, y) => gap + T / 2 + belly(x, y), tail: Lift = (x, y) => gap + T / 2 + belly(-x, y);
  const depth = gap * 2 + T, spineOn = (hex: string) => { const H = Math.round(40 * depth / 0.052), [c, g] = canvas(1400, H); g.fillStyle = hex; g.fillRect(0, 0, 1400, H); g.fillStyle = lum(hex) < 0.5 ? '#f3efe4' : '#171717'; g.font = `700 ${Math.round(24 * Math.min(1.5, depth / 0.052))}px ${FONT}`; const room = 1220 - g.measureText(p.catno).width, who = trim(g, printedBy(a.artist), room * Math.max(0.45, 1 - g.measureText(`   ${printed(a.title)}`).width / room)) + '   '; g.fillText(who + trim(g, printed(a.title), room - g.measureText(who).width), 60, H / 2 + 9); g.textAlign = 'right'; g.fillText(p.catno, 1340, H / 2 + 9); return canvasTex(c); }, spineTex = spineOn(paletteOf(a)[0]);
  const seam = (side: 'left' | 'top' | 'bottom', mat: THREE.Material) => {
    const geo = fold(w, side, (x, y) => -tail(-x, y), face, side === 'left' ? T * 1.5 : T * 1.1, side === 'left' ? -T * 0.8 : 0.002), uv = geo.attributes.uv; if (side !== 'left') for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), side === 'top' ? 0.9975 : 0.0025); else for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
    const o = new THREE.Mesh(geo, mat); o.castShadow = o.receiveShadow = true; root.add(o);
  };
  const wrap = skin(front); seam('left', raw ? wrap : skin(spineTex)); seam('top', wrap); seam('bottom', wrap);
  let flap: THREE.Group | null = null, lead: THREE.Group, /** 折门打开以后，右边那一面 */ page: THREE.Group | undefined; const hind = board(rear, tail, die); hind.rotation.y = Math.PI; root.add(hind);
  if (p.packaging === 'gatefold') {
    const words = tex(g => drawGate(g, 1400, a, p, true, cover)), notes = tex(g => drawGate(g, 1400, a, p, false));
    page = board(notes, (x, y) => gap + T / 2 + swell(x, y)); root.add(page); flap = new THREE.Group(); const b = board(front, level, 0, words); lead = b; b.position.x = h; flap.add(b); flap.position.set(-h, 0, gap + T * 1.5 + 0.02); root.add(flap);
  } else { lead = board(front, face, die); root.add(lead); }
  const lid: THREE.Object3D = flap ? flap.children[0] : root, over: Lift = flap ? level : (x, y) => gap + T / 2 + swell(x, y);
  if (!raw && p.look.style !== 'black') {
    // 封面上的胶色贴纸；比 7 寸小的封套，贴纸跟着小
    const q = Math.min(1, w / 1.87), at = h - 0.36 * q;
    lid.add(new THREE.Mesh(lay(new THREE.CircleGeometry(0.25 * q * q, 40), over, at, -at, 0.0022), paper({ map: sticker(p), roughness: 0.3 })));
  }
  if (obi) {
    // 侧标：一条纸绕过书脊
    const ow = OBI, ground = [...paletteOf(a)].sort((x, y) => lum(y) - lum(x))[0], blank = paper({ color: ground, roughness: 0.75, bumpMap: fibre() }), L = w - 0.004, strip = (z: Lift, x: number, k: number, m: THREE.Material) => new THREE.Mesh(lay(new THREE.PlaneGeometry(ow * k, L, 24, 24), z, x, 0, 0.0035), m);
    const f = strip(over, -h + ow / 2 - 0.004, 1, paper({ map: canvasTex(obiCanvas(a, p, L / ow)), roughness: 0.7 })), b = strip((x, y) => gap + T / 2 + swell(-x, y), h - ow * 0.35 + 0.004, 0.7, blank), round = fold(L, 'left', (x, y) => -tail(-x, y) - 0.0035, (x, y) => face(x, y) + 0.0035 + (flap ? 0.02 + T : 0), T * 1.5 + 0.004), /* 书脊那一段也印着名字和编号 */ e = new THREE.Mesh(round, paper({ map: spineOn(ground), roughness: 0.7 })), uv = round.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
    e.position.x = -h + L / 2; b.rotation.y = Math.PI; for (const o of [f, b, e]) o.castShadow = o.receiveShadow = true; lid.add(f); root.add(b, e);
  }
  // 正面、背面各是哪一片：贴不进来的封面从这里挖空露出来
  const bareSkin = () => raw ? pierce(paper({ roughness: 0.88, bumpMap: fibre(), bumpScale: 2 })) : pierce(new THREE.MeshPhysicalMaterial({ roughness: 0.55, bumpMap: fibre(), bumpScale: 0.7, clearcoat: 0.35, clearcoatRoughness: 0.32, specularIntensity: 0.7 }), true), side = (g: THREE.Group, z: number): Side => ({ mesh: g.userData.face as THREE.Mesh, w, at: new THREE.Matrix4().makeTranslation(0, 0, z), skin: bareSkin, /* 比真开的孔小一点，边上露出来的是唱片，不是照片里的 */ gap: die ? (die - 0.025) / w : undefined });
  root.userData = { w, die, flap, depth: depth + (flap ? 0.07 : 0.04), front: side(lead, flap ? 0.004 : gap + T / 2 + 0.011), rear: side(hind, gap + T / 2 + 0.011), /* 折页内侧：左边是封面的背面，右边是装唱片那一半的正面 */ gate0: page && { ...side(lead, 0), mesh: lead.userData.inner as THREE.Mesh, at: new THREE.Matrix4().makeRotationY(Math.PI).setPosition(0, 0, -T) }, gate1: page && side(page, gap + T / 2 + 0.011) }; return root;
}

/** 纸边这种极窄的面，正好和视线平行时深度算不准，会隔着封面透出一条细线：越斜的面越往后推 */
const thin = <T extends THREE.Material>(m: T): T => { m.polygonOffset = true; m.polygonOffsetFactor = 2; m.polygonOffsetUnits = 1; return m; };
export function buildInner(p: Pressing, a: Album) {
  const root = new THREE.Group(), w = dimsOf(p).far * 2 + (p.packaging === 'paper' ? 0.02 : 0.06), hole = p.inner !== 'printed', lr = dimsOf(p).label;
  const color = { white: '#f3f1ec', kraft: '#c6a77a', black: '#1b1b1d', printed: '#ffffff' }[p.inner], h = w / 2;
  const pm = paperMaps(color, p.id, p.shape ? 0 : dimsOf(p).far / w); let map = pm.map;
  if (!hole) { map.dispose(); const [c, g] = canvas(1024); drawCover(g, 1024, a, true); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0, 0, 1024, 1024); g.fillStyle = '#1b1b1b'; g.font = `700 40px ${FONT}`; p.sides.flatMap(x => x.tracks).slice(0, 14).forEach((t, i) => g.fillText(t.title, 80, 130 + i * 62)); map = canvasTex(c); }
  // 薄纸贴着唱片：盘面处顶起来，边上塌下去，封底一侧两角剪圆
  const R = dimsOf(p).far, round = 0.075, rims = [rimOf(w, [0.012, 0.012, round, round]), rimOf(w, [round, round, 0.012, 0.012])], wave = (y: number, q: number) => 0.0016 * Math.sin(y * 5 + q) * Math.sin(y * 2.3 + q * 2), lid = thickOf(p) + 0.0022, skin = (q: number): Lift => (x, y) => lid + 0.003 * (1 - ease(Math.hypot(x, y), R, R + 0.06)) + wave(y, q) * ease(x, h * 0.5, h);
  const m = new THREE.MeshStandardMaterial({ map, bumpMap: pm.bump, bumpScale: 1.6, roughness: 0.86 }), dim = new THREE.MeshStandardMaterial({ map: pm.map, roughness: 0.92, color: '#e2ded6' }), edge = thin(m.clone());
  for (const [q, turn, rim] of [[0.4, 0, rims[0]], [2.1, Math.PI, rims[1]]] as const) { const z = skin(q), g = new THREE.Group(); for (const o of [new THREE.Mesh(panel(rim, w, z, { hole: hole ? lr * 0.98 : 0 }), m), new THREE.Mesh(panel(rim, w, z, { hole: hole ? lr * 0.98 : 0, back: true, inset: 0.0012 }), hole ? dim : m), new THREE.Mesh(lip(rim, w, z, 0.0012), edge)]) { o.castShadow = o.receiveShadow = true; g.add(o); } g.rotation.y = turn; root.add(g); }
  for (const side of ['left', 'top', 'bottom'] as const) { const o = new THREE.Mesh(fold(w, side, (x, y) => -skin(2.1)(-x, y), skin(0.4), 0.002, round), edge), uv = o.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, 0.01); root.add(o); }
  root.userData = { w }; return root;
}
