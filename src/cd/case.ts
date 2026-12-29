import * as THREE from 'three';
import type { Album, Pressing } from '../catalog/types';
import { printed, printedBy } from '../catalog/named';
import { obiOf } from '../catalog/remarks';
import { rng } from '../rng';
import { brief, canvas, drawCover, drawGate, fit, FONT, inkOn, linesOf, lum, paletteOf, trim, type Ctx } from '../scene/art';
import { obiCanvas } from '../scene/extras';
import { model } from '../scene/models';
import { pierce, type Side } from '../scene/pane';
import { canvasTex } from '../scene/record';
import { clear } from './clear';
import { CD_T } from './disc';
import { drawTall, slender } from './strip';

/** 平常的塑料盒 142 × 125 × 10.4 毫米；碟心比盒子正中偏右 5.2 毫米。都是一半的长度 */
export const CASE = { w: 0.71, h: 0.625, d: 0.052, cx: 0.052 };
/** 纸套、折页纸盒：差不多就是碟那么大 */
const CARD = { w: 0.675, h: 0.63, d: 0.014 }, DIGI = { w: 0.7, h: 0.625, d: 0.036 };
/** 八厘米单曲的短冊：和碟一样宽、两倍高的一张对折纸壳，碟扣在上半截 */
const SNAP = { w: 0.425, h: 0.84, d: 0.028, cx: 0 };
export type Shell = 'hinge' | 'digi' | 'slip' | 'box';
/** 四种开法：掀盖的塑料盒、折开的纸盒、从右边抽出来的纸套、翻盖的套装盒（里面一张碟一个纸套） */
export const shellOf = (p: Pressing): Shell => { const c = p.cd?.case ?? 'jewel'; return c === 'digipak' || c === 'book' || c === 'snap' ? 'digi' : c === 'card' || c === 'mini' || c === 'paper' ? 'slip' : c === 'box' ? 'box' : 'hinge'; };
/** 套装盒的纸板厚、一个纸套连碟多厚；里面有几张 */
const WALL = 0.016, SLOT = 0.026, packed = (p: Pressing) => Math.max(1, Math.ceil(p.sides.length / 2));
/** 塑料盒有三种厚：平常的、单曲用的薄盒 5.8 毫米、三四张装的厚盒 24 毫米 */
const bulk = (p: Pressing) => p.cd?.case === 'fat' ? 0.12 : p.cd?.case === 'slim' ? 0.029 : CASE.d;
export const sizeOf = (p: Pressing) => ({ hinge: { ...CASE, d: bulk(p) }, digi: p.cd?.case === 'snap' ? SNAP : p.cd?.case === 'book' ? { w: 0.72, h: 0.64, d: 0.058, cx: 0.03 } : { ...DIGI, cx: 0.03 }, slip: { ...CARD, cx: 0 }, box: { w: 0.71, h: 0.69, d: Math.min(0.24, Math.max(0.08, packed(p) * SLOT / 2 + WALL + 0.006)), cx: 0.008 } })[shellOf(p)];

let kit: { scene: THREE.Group; ao: THREE.Texture | null } | undefined, coming: Promise<void> | undefined;
/** 塑料盒的模型先取来，之后造盒子就不用等 */
export const caseReady = () => coming ??= model('cd-case').then(k => { kit = k; if (k.ao) k.ao.userData.keep = true; }).catch(e => { coming = undefined; throw e; });

const TRAY = { black: { color: '#17181a', roughness: 0.42 }, grey: { color: '#4b4e52', roughness: 0.46 }, white: { color: '#e9e8e4', roughness: 0.4 } };

const spineInk = (hex: string) => lum(hex) < 0.5 ? '#f4f0e6' : '#161616';
/** 书脊：一行字，艺人、专辑名、编号 */
function drawSpine(a: Album, p: Pressing, W: number, H: number, bg: string): HTMLCanvasElement {
  const [c, g] = canvas(W, H); g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = spineInk(bg); g.textBaseline = 'middle'; const z = Math.min(H * 0.52, W * 0.045); g.font = `500 ${z * 0.8}px ${FONT}`; g.textAlign = 'right'; const no = trim(g, p.catno, W * 0.24); g.fillText(no, W * 0.97, H * 0.53); const room = W * 0.9 - g.measureText(no).width; g.textAlign = 'left';
  g.font = `600 ${z}px ${FONT}`; const who = trim(g, printedBy(a.artist), room * 0.5); g.fillText(who, W * 0.03, H * 0.53); const x = W * 0.03 + g.measureText(who).width + z; g.font = `800 ${z}px ${FONT}`; g.fillText(trim(g, printed(a.title), room - x + W * 0.03), x, H * 0.53); return c;
}
/** 条码：照编号固定地画，只是样子 */
function bars(g: Ctx, p: Pressing, x: number, y: number, w: number) { if (!p.barcode) return; const h = w * 0.5, R = rng(p.barcode); g.fillStyle = '#fff'; g.fillRect(x, y, w, h); g.fillStyle = '#111'; let q = x + w * 0.07; while (q < x + w * 0.92) { const k = 1.4 + R() * 3.6; g.fillRect(q, y + h * 0.1, k, h * 0.66); q += k + 1.4 + R() * 3.6; } g.font = `500 ${h * 0.14}px ${FONT}`; g.textAlign = 'center'; g.fillText(p.barcode, x + w / 2, y + h * 0.94); }
/** 封底：没有照片时照资料画。CD 的封底是一整列编了号的曲目，编号从头数到尾；多张的分开写 DISC 1、DISC 2。坐标 1380×1180 */
export function drawInlay(g: Ctx, W: number, H: number, a: Album, p: Pressing, cover?: CanvasImageSource) {
  const pal = paletteOf(a), R = rng(p.id + 'inlay'), art = !!cover && R() < 0.5, discs = p.sides.filter((_, i) => i % 2 === 0), many = discs.length > 1; g.save(); g.scale(W / 1380, H / 1180);
  const bg = pal[R() < 0.6 ? 0 : 1], ink = art ? '#f7f4ec' : inkOn(bg, pal); g.fillStyle = bg; g.fillRect(0, 0, 1380, 1180); if (art) { g.save(); g.filter = 'blur(26px)'; g.drawImage(cover!, -90, -190, 1560, 1560); g.restore(); g.fillStyle = 'rgba(12,12,14,.5)'; g.fillRect(0, 0, 1380, 1180); }
  g.fillStyle = ink; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(brief(g, printed(a.title), 1240, 62, 800), 70, 116); g.fillText(brief(g, printedBy(a.artist), 1240, 34, 500), 70, 166);
  const all = discs.map((s, i) => ({ i, l: linesOf(s.tracks) })), total = all.reduce((n, d) => n + d.l.length + (many ? 1.6 : 0), 0), cols = total > 44 ? 3 : total > 17 ? 2 : 1, per = Math.ceil(total / cols), lh = Math.min(46, 760 / Math.max(per, 8)), z = Math.min(27, lh * 0.7), cw = (1240 - 50 * (cols - 1)) / cols, x0 = cols === 1 && R() < 0.4 ? 250 : 70; let col = 0, y = 250;
  const step = (n = 1) => { y += lh * n; if (y > 250 + lh * per + 2 && col < cols - 1) { col++; y = 250; } };
  for (const { i, l } of all) { if (many) { g.font = `800 ${z * 0.86}px ${FONT}`; g.fillText(`DISC ${i + 1}`, x0 + col * (cw + 50), y); step(1.15); } let n = 0; for (const { head, t } of l) { const X = x0 + col * (cw + 50); if (head) { g.font = `700 ${z}px ${FONT}`; g.fillText(trim(g, head, cw), X, y); step(); continue; } n++; g.font = `500 ${z}px ${FONT}`; const time = t.duration && !t.assumed ? `${Math.floor(t.duration / 60)}:${String(Math.round(t.duration) % 60).padStart(2, '0')}` : '', w = Math.min(cw, 880); g.fillText(String(n), X, y); g.textAlign = 'right'; g.fillText(time, X + w, y); g.textAlign = 'left'; g.fillText(trim(g, printed(t.title, true), w - z * 2 - (time ? g.measureText(time).width + 20 : 0)), X + z * 1.7, y); step(); } }
  g.fillStyle = ink; const law = [p.label.split(', ').slice(0, 2).join(' / '), p.catno, p.year, p.country].filter(Boolean).join('   '); fit(g, law, p.barcode ? 960 : 1240, 21, 600); g.fillText(law, 70, 1116); bars(g, p, 1110, 1012, 210); g.restore();
}

/** 平放着做的零件立起来：封面朝 +z，上沿朝 +y */
const UP = new THREE.Matrix4().makeRotationX(Math.PI / 2);
const paper = (map: THREE.Texture, o: THREE.MeshPhysicalMaterialParameters = {}) => new THREE.MeshPhysicalMaterial({ map, roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.25, specularIntensity: 0.7, ...o });
const skinOf = () => pierce(new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.25, specularIntensity: 0.7 }), true);
/** 一片纸，正面朝 +z */
const leaf = (w: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, turn = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.y = turn; o.castShadow = o.receiveShadow = true; return o; };
/** 四边都有厚度的卡纸板，正反两面各是一张图 */
function board(w: number, h: number, t: number, front: THREE.Material, back: THREE.Material, edge: THREE.Material) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), [edge, edge, edge, edge, front, back]); o.castShadow = o.receiveShadow = true; return o; }

/**
 * 装 CD 的盒子，中心在原点，封面朝 +z。userData：
 * lid 是会转的那半（绕左边的书脊），tray 是碟托的材质（合着时往后让一让，免得小爪子的边从封面透出来），seat 是碟躺在里面时的位置，front、rear 是贴得上照片的两面，shell 是哪种开法
 */
/** 包着硬纸盒的那张纸在四边是什么颜色：封面最外一圈的平均 */
function rimOf(cover: CanvasImageSource): string | undefined {
  try { const n = 16, [, g] = canvas(n, n); g.drawImage(cover, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data, s = [0, 0, 0]; let c = 0; for (let i = 0; i < n * n; i++) { const x = i % n, y = i / n | 0; if (x && y && x < n - 1 && y < n - 1) continue; c++; for (let k = 0; k < 3; k++) s[k] += d[i * 4 + k]; } return '#' + s.map(v => Math.round(v / c).toString(16).padStart(2, '0')).join(''); } catch { return undefined; }
}
/** 短冊的正面，620×1226：照片窄长的整张贴；方的放在上半截，下面写名字；没有照片就画一张 */
export function snapFace(g: Ctx, a: Album, p: Pressing, cover?: CanvasImageSource) {
  const pal = paletteOf(a); g.fillStyle = pal[0]; g.fillRect(0, 0, 620, 1226); if (cover && drawTall(g, cover, 620, 1226)) return; if (!cover) drawCover(g, 620, a); g.fillStyle = inkOn(pal[0], pal); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  if (cover) { g.fillText(brief(g, printed(a.title), 540, 46, 800), 40, 720); g.fillText(brief(g, printedBy(a.artist), 540, 30, 500), 40, 768); } g.font = `500 20px ${FONT}`; g.fillText(p.catno, 40, 1180);
}
/** 套装盒里一张碟的纸套：没有照片，就用封面上的颜色，写上第几张、这张叫什么 */
function drawWallet(g: Ctx, S: number, a: Album, p: Pressing, k: number) {
  const pal = paletteOf(a), bg = pal[(k + 1) % pal.length], ink = inkOn(bg, pal), name = p.sides[k * 2]?.name ?? '', own = /^\d*$/.test(name) ? '' : name; g.save(); g.scale(S / 1000, S / 1000); g.fillStyle = bg; g.fillRect(0, 0, 1000, 1000); g.fillStyle = ink; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  g.font = `800 250px ${FONT}`; g.fillText(String(k + 1), 62, 930); const x = 62 + g.measureText(String(k + 1)).width + 44; g.fillText(brief(g, printed(own || a.title), 930 - x, 40, 700), x, 880); g.globalAlpha = 0.7; g.fillText(brief(g, printedBy(a.artist), 930 - x, 28, 500), x, 928); g.restore();
}
export function buildCase(a: Album, p: Pressing, cover?: CanvasImageSource, back?: CanvasImageSource, tray?: HTMLImageElement): THREE.Group {
  const root = new THREE.Group(), shell = shellOf(p), S = sizeOf(p), pal = paletteOf(a), tex = (w: number, h: number, draw: (g: Ctx) => void) => { const [c, g] = canvas(w, h); draw(g); return canvasTex(c); }, front = tex(1200, 1200, g => cover ? g.drawImage(cover, 0, 0, 1200, 1200) : drawCover(g, 1200, a)), lid = new THREE.Group(), base = new THREE.Group(); root.add(base, lid);
  const inlay = (w: number, h: number) => tex(w, h, g => { if (!back) return drawInlay(g, w, h, a, p, cover); const i = back as HTMLImageElement, W = i.naturalWidth || i.width, H = i.naturalHeight || i.height, asp = w / h, spines = W / H > asp + 0.06, sw = spines ? H * asp : W; g.drawImage(back, (W - sw) / 2, 0, sw, H, 0, 0, w, h); });
  const spine = [...pal].sort((x, y) => Math.abs(lum(y) - 0.5) - Math.abs(lum(x) - 0.5))[0], side = (mesh: THREE.Mesh, w: number, h: number, more: Partial<Side> = {}): Side => ({ mesh, w, at: new THREE.Matrix4().makeScale(1, h / w, 1), skin: skinOf, ...more }); let seat = new THREE.Matrix4(), f: Side | undefined, r: Side;
  /** 日版的侧标：套在书脊那边，正面宽、背面窄；翻盖的一打开就先摘掉（stage 里管） */
  const belt = (h: number) => {
    if (!obiOf(p)) return; const ow = 0.34, map = canvasTex(obiCanvas(a, p, h / ow)), m = paper(map, { roughness: 0.65, clearcoat: 0 }), light = [...pal].sort((x, y) => lum(y) - lum(x))[0], blank = new THREE.MeshStandardMaterial({ color: light, roughness: 0.8 }), g = new THREE.Group(), D = S.d * 2 + 0.0044, e = new THREE.Mesh(new THREE.PlaneGeometry(h, D), paper(canvasTex(drawSpine(a, p, Math.round(h * 1000), Math.max(24, Math.round(D * 1000)), light)), { roughness: 0.65, clearcoat: 0 }));
    g.name = 'obi'; /* 书脊上也印名字和编号，字从上往下读 */ e.rotation.y = -Math.PI / 2; e.rotateZ(-Math.PI / 2); e.position.x = -S.w - 0.0022; g.add(leaf(ow, h, m, -S.w + ow / 2 - 0.002, 0, S.d + 0.0022), leaf(ow * 0.62, h, blank, -S.w + ow * 0.31, 0, -S.d - 0.0022, Math.PI), e); g.traverse(n => { n.renderOrder = 5; }); root.add(g); root.userData.obi = g;
  };
  const page = (left: boolean) => tex(1000, 1000, g => drawGate(g, 1000, a, p, left, cover));
  /** 歌词本：封面朝外，背面（打开时朝人的那面）是最后一页；夹在盖子里 */
  const bound = (x: number, z0: number, thick = 0.012) => { const W = 1.2, z1 = z0 + thick, cv = leaf(W, W, paper(front), x, 0, z1), bk = leaf(W, W, paper(page(true)), x, 0, z0, Math.PI), sheets = new THREE.MeshStandardMaterial({ color: '#e9e6de', roughness: 0.9 }); const book = new THREE.Group(); lid.add(book); book.add(cv, bk); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.PlaneGeometry(W, z1 - z0), sheets); e.rotation.x = -s * Math.PI / 2; e.position.set(x, s * W / 2, (z0 + z1) / 2); book.add(e); } const e = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, W), sheets); e.rotation.y = Math.PI / 2; e.position.set(x + W / 2, 0, (z0 + z1) / 2); book.add(e); /* 拿出来看的时候从这里起：书脊在左，封面朝外 */ root.userData.book = book; root.userData.spine = [x - W / 2, 0, z1]; return cv; };
  if (shell === 'hinge') {
    const rim = clear(0.3, { color: '#a3b0b5', roughness: 0.08 }), pane = clear(0.03), t = p.cd?.tray === 'clear' ? clear(0.14, { color: '#c3ced2', roughness: 0.1 }) : new THREE.MeshPhysicalMaterial({ ...TRAY[p.cd?.tray as 'black' | 'grey' | 'white'] ?? TRAY.black, aoMap: kit?.ao ?? null, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    // 平常的厚度以外：薄的整个压扁；厚的前后两片挪开，立边拉长，碟托上下各一层
    const thin = Math.min(1, S.d / CASE.d), more = Math.max(0, S.d - CASE.d), flat = new THREE.Matrix4().makeScale(1, 1, thin), slide = (z: number) => new THREE.Matrix4().makeTranslation(0, 0, z), v = new THREE.Vector3();
    const long = (g: THREE.BufferGeometry, m: THREE.Matrix4) => { const o = new THREE.BufferGeometry(), a = g.attributes.position, b = g.attributes.normal, P = new Float32Array(a.count * 3), N = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m); v.z += v.z > 0 ? more : -more; v.toArray(P, i * 3); v.fromBufferAttribute(b, i).transformDirection(m).toArray(N, i * 3); } o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3)); if (g.index) o.setIndex(g.index.clone()); return o; };
    root.userData.tray = t;
    for (const o of kit?.scene.children ?? []) { const m = o as THREE.Mesh, own = m.name.startsWith('lid') ? lid : base; m.traverse(n => { const q = n as THREE.Mesh; if (!q.isMesh) return; const name = (q.material as THREE.Material).name, mat = name === 'tray' ? t : name === 'clear' ? pane : rim, wide = more && name === 'clearrim'; q.updateWorldMatrix(true, false); const c = new THREE.Mesh(wide ? long(q.geometry, UP.clone().multiply(q.matrixWorld)) : q.geometry.clone(), mat); if (!wide) { c.applyMatrix4(q.matrixWorld); c.applyMatrix4(UP); c.applyMatrix4(flat); if (more) c.applyMatrix4(slide(own === lid || name === 'tray' ? more : -more)); } if (more && name === 'tray') { const low = c.clone(); low.geometry = c.geometry; low.position.z -= 2 * more; low.receiveShadow = true; base.add(low); } if (own === lid) c.position.x += S.w; c.castShadow = name === 'tray'; c.receiveShadow = true; c.renderOrder = name === 'tray' ? p.cd?.tray === 'clear' ? 2 : 0 : 4; own.add(c); }); }
    lid.position.x = -S.w;
    const x = S.w + 0.062, cv = bound(x, 0.0255 * thin + more, 0.012 * thin);
    // 封底纸：平的一片，两边折起来就是书脊；透明碟托底下看得见它的里面
    const iw = 1.386, ih = 1.18, zi = -S.d + 0.0125, out = leaf(iw, ih, paper(inlay(1380, 1180)), 0, 0, zi, Math.PI), into = leaf(iw, ih, paper(tex(1380, 1180, g => { if (tray) { const W = tray.naturalWidth, H = tray.naturalHeight, sw = Math.min(W, H * 1380 / 1180); return g.drawImage(tray, (W - sw) / 2, 0, sw, H, 0, 0, 1380, 1180); } g.fillStyle = pal[0]; g.fillRect(0, 0, 1380, 1180); if (cover) { g.save(); g.globalAlpha = 0.9; g.filter = 'blur(18px)'; g.drawImage(cover, -60, -160, 1500, 1500); g.restore(); } })), 0, 0, zi + 0.0012); base.add(out, into);
    const sd = 0.079 * thin + 2 * more, scan = back as HTMLImageElement | undefined, SW = scan?.naturalWidth ?? 0, SH = scan?.naturalHeight ?? 0, fold = (SW - SH * iw / ih) / 2;
    // 扫描的封底两边连着书脊：照着折过去就是真的
    if (scan && SW / SH > iw / ih + 0.06 && fold < SH * (0.12 + 2 * more)) for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(sd, ih), paper(tex(80, 1180, g => g.drawImage(scan, s > 0 ? 0 : SW - fold, 0, fold, SH, 0, 0, 80, 1180)))); o.rotation.y = s * Math.PI / 2; o.position.set(s * (S.w - 0.0128), 0, zi + sd / 2); base.add(o); }
    else for (const sm = paper(canvasTex(drawSpine(a, p, 1180, Math.round(sd * 1000), spine))), l = [-1, 1]; l.length;) { const s = l.pop()!; const o = new THREE.Mesh(new THREE.PlaneGeometry(ih, sd), sm); /* 字从上往下读，头朝着封面 */ o.rotation.set(0, s * Math.PI / 2, 0); o.rotateZ(-Math.PI / 2); if (s > 0) o.rotateZ(Math.PI); o.position.set(s * (S.w - 0.0128), 0, zi + sd / 2); base.add(o); }
    f = side(cv, 1.2, 1.2); r = side(out, iw, ih, { spine: iw / ih }); seat = new THREE.Matrix4().makeTranslation(S.cx, 0, -0.0085 * thin + more + CD_T / 2).multiply(UP);
    belt(1.25);
  } else if (shell === 'box') {
    // 翻盖的硬纸盒：盒底四面是墙，盖子的三面墙套在外面；里面一叠纸套，要放的那张在最上面
    const w = S.w * 2, h = S.h * 2, t = WALL, d = S.d, n = packed(p), hue = cover && rimOf(cover) || pal[0], shy = { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }, wrap = new THREE.MeshPhysicalMaterial({ ...shy, color: hue, roughness: 0.5, clearcoat: 0.2, clearcoatRoughness: 0.4 }), lining = new THREE.MeshStandardMaterial({ ...shy, color: '#e3dfd4', roughness: 0.92 }), inner = (face: number) => Array.from({ length: 6 }, (_, i) => i === face ? lining : wrap), wall = (to: THREE.Group, m: THREE.Material | THREE.Material[], x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => { const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); o.castShadow = o.receiveShadow = true; to.add(o); };
    const cv = board(w, h, t, paper(front), lining, wrap), hind = board(w, h, t, lining, paper(inlay(1420, 1380)), wrap); cv.position.set(S.w, 0, d - t / 2); lid.position.x = -S.w; lid.add(cv); hind.position.z = -d + t / 2; base.add(hind);
    for (const s of [-1, 1]) { const y = [s * S.h, s * (S.h - t)].sort((a, b) => a - b), e = s * (S.h - t - 0.002), i = [e, e - s * t].sort((a, b) => a - b); wall(lid, inner(s > 0 ? 3 : 2), t, w, y[0], y[1], -d + t, d - t); wall(base, lining, -S.w + t, S.w - t - 0.002, i[0], i[1], -d + t, d - t - 0.006); }
    wall(lid, inner(1), w - t, w, -S.h + t, S.h - t, -d + t, d - t); wall(base, lining, S.w - 2 * t - 0.002, S.w - t - 0.002, -S.h + 2 * t, S.h - 2 * t, -d + t, d - t - 0.006); wall(base, wrap, -S.w, -S.w + t, -S.h, S.h, -d + t, d - t);
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(h, 0.1), paper(canvasTex(drawSpine(a, p, 1380, 100, hue)))); sp.rotation.y = -Math.PI / 2; sp.rotateZ(-Math.PI / 2); sp.position.x = -S.w - 0.0006; base.add(sp);
    const W = 1.3, H = 1.29, slot = Math.min(SLOT, (2 * d - 2 * t - 0.01) / n), edge = new THREE.MeshStandardMaterial({ color: '#d8d3c6', roughness: 0.9 }); for (let i = 0; i < n - 1; i++) { const o = new THREE.Mesh(new THREE.BoxGeometry(W, H, slot * 0.86), edge); o.position.set(S.cx + (i * 7 % 5 - 2) * 0.0022, (i * 3 % 5 - 2) * 0.0025, -d + t + (i + 0.5) * slot); o.receiveShadow = true; base.add(o); }
    // 最上面那个：上口开着，正中挖一个半圆，露出碟边
    const wallet = new THREE.Group(), z = -d + t + (n - 0.5) * slot, cut = new THREE.Shape(); cut.moveTo(-W / 2, -H / 2); cut.lineTo(W / 2, -H / 2); cut.lineTo(W / 2, H / 2); cut.lineTo(0.17, H / 2); cut.absarc(0, H / 2, 0.17, 0, -Math.PI, true); cut.lineTo(-W / 2, H / 2); cut.closePath(); const g = new THREE.ShapeGeometry(cut, 28), uv = g.attributes.uv, pos = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / W + 0.5, pos.getY(i) / H + 0.5);
    const face = paper(tex(1000, 1000, g => drawWallet(g, 1000, a, p, 0)), { roughness: 0.55, clearcoat: 0.12 }), o1 = new THREE.Mesh(g, face), o2 = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#cfcabd', roughness: 0.95, side: THREE.BackSide })), o3 = board(W, H, 0.003, lining, edge, edge); o1.position.z = o2.position.z = 0.0105; o3.position.z = -0.0105; o1.castShadow = o1.receiveShadow = true; wallet.add(o1, o2, o3); for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.BoxGeometry(0.003, H, 0.021), edge); q.position.x = s * W / 2; wallet.add(q); } wallet.position.set(S.cx, 0, z); wallet.traverse(o => { o.userData.wallet = true; }); base.add(wallet);
    let was = 0; Object.assign(root.userData, { wallet, low: z, raise: d - z + 0.03, deal: (k: number) => { if (k === was) return; was = k; const old = face.map; face.map = tex(1000, 1000, g => drawWallet(g, 1000, a, p, k)); old?.dispose(); } }); bound(S.w, d - t - 0.0135);
    f = side(cv, w, h, { part: 4, at: new THREE.Matrix4().makeTranslation(0, 0, t / 2).multiply(new THREE.Matrix4().makeScale(1, h / w, 1)) }); r = side(hind, w, h, { part: 5, at: new THREE.Matrix4().makeRotationY(Math.PI).setPosition(0, 0, -t / 2).multiply(new THREE.Matrix4().makeScale(1, h / w, 1)) }); seat = new THREE.Matrix4().makeTranslation(S.cx, -0.02, z).multiply(UP); belt(h);
  } else if (p.cd?.case === 'snap') {
    const w = S.w * 2, h = S.h * 2, t = 0.006, tall = (draw: (g: Ctx) => void) => tex(620, 1226, g => { g.fillStyle = pal[0]; g.fillRect(0, 0, 620, 1226); g.save(); draw(g); g.restore(); }), edge = new THREE.MeshStandardMaterial({ color: '#e6e2d8', roughness: 0.9 });
    const face = tall(g => snapFace(g, a, p, cover));
    const list = tall(g => { drawGate(g, 620, a, p, false, cover); }), hind = tall(g => { if (back && slender(back)) return void drawTall(g, back, 620, 1226); g.translate(0, 696); drawInlay(g, 620, 530, a, p); }), inner = new THREE.MeshStandardMaterial({ color: '#f3f1ea', roughness: 0.9 }), cv = board(w, h, t, paper(face), paper(list), edge), rear = board(w, h, t, inner, paper(hind), edge); cv.position.set(S.w, 0, S.d - t / 2); lid.position.x = -S.w; lid.add(cv); rear.position.z = -S.d + t / 2; base.add(rear);
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(h, S.d * 2), paper(canvasTex(drawSpine(a, p, 1226, 40, pal[0])))); sp.rotation.y = -Math.PI / 2; sp.rotateZ(-Math.PI / 2); sp.position.x = -S.w - 0.0004; base.add(sp);
    // 塑料托：上半截一个圆坑，下半截一个空的方坑，中间一道能折的槽
    const X = S.w - 0.012, Y = S.h - 0.012, up = Y / 2 + 0.004, z0 = -S.d + t, plastic = new THREE.MeshPhysicalMaterial({ ...TRAY[p.cd.tray as 'black' | 'grey' | 'white'] ?? TRAY.white, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }), put = (g: THREE.BufferGeometry, z: number, y = 0) => { const o = new THREE.Mesh(g, plastic); o.position.set(0, y, z); o.castShadow = o.receiveShadow = true; base.add(o); return o; }, rounded = (o: THREE.Shape | THREE.Path, x: number, y: number, r: number, cy = 0) => { o.moveTo(-x + r, cy - y); o.lineTo(x - r, cy - y); o.absarc(x - r, cy - y + r, r, -Math.PI / 2, 0, false); o.lineTo(x, cy + y - r); o.absarc(x - r, cy + y - r, r, 0, Math.PI / 2, false); o.lineTo(-x + r, cy + y); o.absarc(-x + r, cy + y - r, r, Math.PI / 2, Math.PI, false); o.lineTo(-x, cy - y + r); o.absarc(-x + r, cy - y + r, r, Math.PI, Math.PI * 1.5, false); return o; };
    const half = (cut: (s: THREE.Shape) => void) => { const s = rounded(new THREE.Shape(), X, Y / 2 - 0.005, 0.02) as THREE.Shape; cut(s); return new THREE.ExtrudeGeometry(s, { depth: 0.024, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2, curveSegments: 48 }); };
    put(half(s => { const o = new THREE.Path(); o.absarc(0, 0, 0.398, 0, Math.PI * 2, false); s.holes.push(o); }), z0 + 0.003, up); put(half(s => { s.holes.push(rounded(new THREE.Path(), X - 0.06, Y / 2 - 0.065, 0.03) as THREE.Path); }), z0 + 0.003, -up); put(new THREE.BoxGeometry(X * 2, Y * 2, 0.008), z0 + 0.004);
    const post = (r: number, d: number) => { const g = new THREE.CylinderGeometry(r, r, d, 40); g.rotateX(Math.PI / 2); return g; }; put(post(0.16, 0.008), z0 + 0.012, up); for (let i = 0; i < 8; i++) { const g = new THREE.BoxGeometry(0.036, 0.022, 0.022); g.translate(0.053, 0, 0.011); g.rotateZ(i * Math.PI / 4); put(g, z0 + 0.012, up); }
    f = side(cv, w, h, { part: 4, spine: w / h, at: new THREE.Matrix4().makeTranslation(0, 0, t / 2).multiply(new THREE.Matrix4().makeScale(1, h / w, 1)) }); r = side(rear, w, h, { part: 5, spine: w / h, at: new THREE.Matrix4().makeRotationY(Math.PI).setPosition(0, 0, -t / 2).multiply(new THREE.Matrix4().makeScale(1, h / w, 1)) }); seat = new THREE.Matrix4().makeTranslation(0, up, z0 + 0.016 + CD_T / 2).multiply(UP);
  } else if (shell === 'digi') {
    const hard = p.cd?.case === 'book', w = S.w * 2, h = S.h * 2, t = hard ? 0.02 : 0.013, edge = new THREE.MeshStandardMaterial({ color: '#e6e2d8', roughness: 0.9 }), cv = board(w, h, t, paper(front), hard ? new THREE.MeshStandardMaterial({ color: spine, roughness: 0.85 }) : paper(page(true)), edge), hind = board(w, h, t, paper(page(false)), paper(inlay(1400, 1250)), edge); cv.position.set(S.w, 0, S.d - t / 2); lid.position.x = -S.w; lid.add(cv); hind.position.z = -S.d + t / 2; base.add(hind); /* 精装书：书页订在前面这半，能拿来翻 */ if (hard) bound(0.63, S.d - t - 0.0265, 0.026);
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(h, S.d * 2), paper(canvasTex(drawSpine(a, p, 1250, Math.round(S.d * 2000), spine)))); sp.rotation.y = -Math.PI / 2; sp.rotateZ(-Math.PI / 2); sp.position.x = -S.w - 0.0004; base.add(sp);
    // 贴在右页上的碟托
    const mat = p.cd?.tray === 'clear' ? clear(0.2, { color: '#c3ced2', roughness: 0.1 }) : new THREE.MeshPhysicalMaterial({ ...TRAY[p.cd?.tray as 'black' | 'grey' | 'white'] ?? TRAY.black, aoMap: kit?.ao ?? null, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    root.userData.tray = mat;
    kit?.scene.traverse(n => { const q = n as THREE.Mesh; if (!q.isMesh || (q.material as THREE.Material).name !== 'tray') return; const c = new THREE.Mesh(q.geometry.clone(), mat); q.updateWorldMatrix(true, false); c.applyMatrix4(q.matrixWorld); c.applyMatrix4(UP); c.scale.multiplyScalar(0.985); c.position.z += -S.d + t + 0.037; c.position.x += -0.022; c.castShadow = c.receiveShadow = true; c.renderOrder = p.cd?.tray === 'clear' ? 2 : 0; base.add(c); });
    f = side(cv, w, h, { part: 4, at: new THREE.Matrix4().makeTranslation(0, 0, t / 2).multiply(new THREE.Matrix4().makeScale(1, h / w, 1)) }); r = side(hind, w, h, { part: 5, at: new THREE.Matrix4().makeRotationY(Math.PI).setPosition(0, 0, -t / 2).multiply(new THREE.Matrix4().makeScale(1, h / w, 1)) }); seat = new THREE.Matrix4().makeTranslation(S.cx, 0, -S.d + t + 0.034).multiply(UP); belt(h);
  } else if (p.cd?.case === 'paper' && !p.coverUrl) {
    // 白纸袋：正面开一个圆窗，蒙着透明膜，碟面从里头透出来；没有书脊，什么也不印
    const w = S.w * 2, h = S.h * 2, white = new THREE.MeshStandardMaterial({ color: '#f5f3ed', roughness: 0.96, side: THREE.DoubleSide }), s = new THREE.Shape().moveTo(-S.w, -S.h).lineTo(S.w, -S.h).lineTo(S.w, S.h).lineTo(-S.w, S.h).closePath(); s.holes.push(new THREE.Path().absarc(0, 0, 0.43, 0, Math.PI * 2, true)); const cv = new THREE.Mesh(new THREE.ShapeGeometry(s, 72), white), film = leaf(0.9, 0.9, clear(0.05, { roughness: 0.12 }), 0, 0, S.d - 0.003), hind = leaf(w, h, white, 0, 0, -S.d, Math.PI);
    cv.position.z = S.d; cv.castShadow = cv.receiveShadow = true; film.castShadow = false; film.renderOrder = 4; base.add(cv, film, hind); /* 三边是折过来粘住的，右边开口 */ for (const [x, y, a, b] of [[0, S.h, w, 0], [0, -S.h, w, 0], [-S.w, 0, 0, h]]) { const o = new THREE.Mesh(new THREE.BoxGeometry(a || 0.0015, b || 0.0015, S.d * 2), white); o.position.set(x, y, 0); base.add(o); }
    r = side(hind, w, h, { part: 5, at: new THREE.Matrix4().makeRotationY(Math.PI).multiply(new THREE.Matrix4().makeScale(1, h / w, 1)) }); seat = new THREE.Matrix4().makeTranslation(0.02, 0, 0).multiply(UP);
  } else {
    // 纸套：两片卡纸，右边开口；书脊在左边
    const w = S.w * 2, h = S.h * 2, t = 0.006, edge = new THREE.MeshStandardMaterial({ color: '#e6e2d8', roughness: 0.9 }), inside = new THREE.MeshStandardMaterial({ color: '#d9d4c8', roughness: 0.95 }), cv = board(w, h, t, paper(front), inside, edge), hind = board(w, h, t, inside, paper(inlay(1350, 1260)), edge); cv.position.z = S.d - t / 2; hind.position.z = -S.d + t / 2; base.add(cv, hind);
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(h, S.d * 2), paper(canvasTex(drawSpine(a, p, 1260, 34, spine)))); sp.rotation.y = -Math.PI / 2; sp.rotateZ(-Math.PI / 2); sp.position.x = -S.w - 0.0004; base.add(sp); for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, S.d * 2), paper(front)), uv = o.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, s > 0 ? 0.997 : 0.003); o.rotation.x = -s * Math.PI / 2; o.position.y = s * h / 2; base.add(o); }
    f = side(cv, w, h, { part: 4, at: new THREE.Matrix4().makeTranslation(0, 0, t / 2).multiply(new THREE.Matrix4().makeScale(1, h / w, 1)) }); r = side(hind, w, h, { part: 5, at: new THREE.Matrix4().makeRotationY(Math.PI).setPosition(0, 0, -t / 2).multiply(new THREE.Matrix4().makeScale(1, h / w, 1)) }); seat = new THREE.Matrix4().makeTranslation(0.02, 0, 0).multiply(UP); belt(h);
  }
  root.userData = { ...root.userData, w: S.w * 2, h: S.h * 2, die: 0, flap: null, lid, base, seat, shell, depth: S.d * 2, front: f, rear: r }; return root;
}
