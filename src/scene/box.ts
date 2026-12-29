import { printed, printedBy } from '../catalog/named';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { obiOf } from '../catalog/remarks';
import type { Album, Pressing } from '../catalog/types';
import { dimsOf } from '../audio/groove';
import { canvasTex, thickOf } from './record';
import { obiCanvas } from './extras';
import { canvas, drawBack, drawCover, FONT, lum, paletteOf, trim } from './art';
import { bagsOf, LEAF } from './ritual';
import { pierce, type Side } from './pane';

/** 盒子纸板多厚；侧标多宽 */
const T = 0.022, OBI = 0.46;
/** 外形每边比最大那张碟多出多少 */
export const boxWide = (p: Pressing) => dimsOf(p).far * 2 + 0.17;
/** 盒子有多厚：装几张碟就多厚 */
export const boxDeep = (p: Pressing) => 0.04 + thickOf(p) + LEAF * bagsOf(p.sides.length, true) + T * 2;

/** 硬纸板的函套：四面和书脊都是平的，右边敞开，中心在原点，正面朝 +z */
export function buildBox(a: Album, p: Pressing, fibre: THREE.Texture, cover?: CanvasImageSource, back?: CanvasImageSource) {
  const root = new THREE.Group(), w = boxWide(p), h = w / 2, D = boxDeep(p), obi = obiOf(p), hue = paletteOf(a)[0], ink = lum(hue) < 0.5 ? '#f3efe4' : '#171717';
  const tex = (W: number, H: number, draw: (g: CanvasRenderingContext2D) => void) => { const [c, g] = canvas(W, H); draw(g); return canvasTex(c); };
  const skin = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial({ roughness: 0.6, bumpMap: fibre, bumpScale: 0.6, clearcoat: 0.25, clearcoatRoughness: 0.4, specularIntensity: 0.7, ...o });
  const front = tex(1400, 1400, g => cover ? g.drawImage(cover, 0, 0, 1400, 1400) : drawCover(g, 1400, a, false, obi ? OBI / w * 1000 : 0)), rear = tex(1400, 1400, g => back ? g.drawImage(back, 0, 0, 1400, 1400) : drawBack(g, 1400, a, p, cover, obi ? OBI * 0.7 / w * 1000 : 0));
  // 书脊上的字从上往下念；盒子越厚字越大
  const W = Math.round(1400 * D / w), spineOn = (hue: string, ink: string) => tex(W, 1400, g => {
    g.fillStyle = hue; g.fillRect(0, 0, W, 1400); g.translate(W / 2, 0); g.rotate(Math.PI / 2); g.fillStyle = ink; g.textBaseline = 'middle'; const s = Math.min(58, Math.max(26, W * 0.42));
    g.font = `500 ${s * 0.62}px ${FONT}`; const end = g.measureText(p.catno).width; g.textAlign = 'right'; g.fillText(p.catno, 1330, 0); g.textAlign = 'left'; const room = 1330 - 70 - end - 60; g.font = `500 ${s}px ${FONT}`; const who = trim(g, printedBy(a.artist), room * 0.5), x = 70 + g.measureText(who + '  ').width; g.fillText(who, 70, 0); g.font = `800 ${s}px ${FONT}`; g.fillText(trim(g, printed(a.title), room + 70 - x), x, 0);
  });
  const add = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[]) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; root.add(o); return o; };
  // 外壳六面里去掉右边那面
  const shell = new RoundedBoxGeometry(w, w, D, 3, 0.012), plain = skin({ color: hue }); shell.groups = shell.groups.filter(g => g.materialIndex !== 0); const face = skin({ map: front }), hind = skin({ map: rear }), six = add(shell, [plain, skin({ map: spineOn(hue, ink) }), plain, plain, face, hind]), side = (i: number): Side => ({ mesh: six, part: i, w, at: new THREE.Matrix4().makeRotationY(i > 4 ? Math.PI : 0).setPosition(0, 0, i > 4 ? -D / 2 : D / 2), skin: () => pierce(skin({}), true) });
  // 敞口那一圈纸板，和里面的四壁
  const frame = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector2(x * (D / 2 - 0.004), y * (h - 0.004)))); frame.holes.push(new THREE.Path([[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([x, y]) => new THREE.Vector2(x * (D / 2 - T), y * (h - T)))));
  const rim = add(new THREE.ShapeGeometry(frame), plain); rim.rotation.y = Math.PI / 2; rim.position.x = h - 0.001;
  const hollow = new THREE.BoxGeometry(w - T, w - T * 2, D - T * 2); hollow.groups = hollow.groups.filter(g => g.materialIndex !== 0); const lining = new THREE.MeshStandardMaterial({ color: '#d9d3c6', roughness: 0.95, side: THREE.BackSide }); add(hollow, Array<THREE.Material>(6).fill(lining)).position.x = T / 2;
  if (p.look.style !== 'black') {
    const q = Math.min(1, w / 1.87), at = h - 0.36 * q, o = add(new THREE.CircleGeometry(0.25 * q * q, 40), new THREE.MeshStandardMaterial({ map: sticker(p), roughness: 0.3 })); o.position.set(at, -at, D / 2 + 0.002); o.castShadow = false;
  }
  if (obi) {
    // 侧标：正面一条、书脊一条、背面窄一条
    const L = w + 0.004, ground = [...paletteOf(a)].sort((x, y) => lum(y) - lum(x))[0], blank = new THREE.MeshStandardMaterial({ color: ground, roughness: 0.75, bumpMap: fibre }), up = 0.003, strip = (W: number, m: THREE.Material, x: number, z: number, turn: number) => { const o = add(new THREE.PlaneGeometry(W, L), m); o.position.set(x, 0, z); o.rotation.y = turn; };
    strip(OBI, new THREE.MeshStandardMaterial({ map: canvasTex(obiCanvas(a, p, L / OBI)), roughness: 0.7 }), -h + OBI / 2 - up, D / 2 + up, 0); strip(D + up * 2, new THREE.MeshStandardMaterial({ map: spineOn(ground, lum(ground) < 0.5 ? '#f3efe4' : '#171717'), roughness: 0.7 }), -h - up, 0, -Math.PI / 2); strip(OBI * 0.7, blank, -h + OBI * 0.35 - up, -D / 2 - up, Math.PI);
  }
  root.userData = { w, flap: null, depth: D, front: side(4), rear: side(5) }; return root;
}

/** 封面上写着胶色的圆贴纸 */
export function sticker(p: Pressing) {
  const [c, g] = canvas(360); g.fillStyle = '#d6452b'; g.beginPath(); g.arc(180, 180, 176, 0, 7); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `800 40px ${FONT}`; const ws = (new Set(p.looks?.map(l => l.text)).size > 2 ? 'Colored vinyl' : p.look.text).split(/\s+/), ls: string[] = []; for (const x of ws) { const l = ls.length - 1; if (l >= 0 && (ls[l] + ' ' + x).length < 13) ls[l] += ' ' + x; else ls.push(x); }
  ls.slice(0, 4).forEach((l, i) => g.fillText(l, 180, 196 + (i - (Math.min(4, ls.length) - 1) / 2) * 46)); return canvasTex(c);
}
