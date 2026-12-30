import * as THREE from 'three';
import { homeOf, type ShelfItem } from '../catalog/shelf';
import { shellOf, sizeOf as caseOf, snapFace } from '../cd/case';
import { CD } from '../medium';
import type { Album } from '../catalog/types';
import { canvas, drawBag, drawCover, loadArtFont } from './art';
import { bagged, drawBagged } from './house';
import { drawLabel } from './label';
import { aloof, cover, first, opens, pic } from '../pics';
import { type Panes, pierce } from './pane';
import { tile } from './models';
import type { Room } from './room';
import type { RoomSpec } from './rooms';

/**
 * 唱机后面那面墙：收藏的唱片一张张立在细木托上，点哪张就换哪张。还没有收藏时，客厅和书房挂一幅画。
 * 光照直接读墙上那一处烤好的光，白天、夜里、关灯都跟着房间走。
 */
const FRONT = -3.4, FLOOR0 = 4.35, GAP = 0.36;
/** 竖屏里墙只看得见一窄条：封面挂得小一点，两张并排正好和唱机一样宽 */
const CX = 0.35, midOf = (tall: boolean) => tall ? 0.34 : CX;
/** 一格多宽多高。CD 就是塑料盒真实的大小，小得多，一排多放几张、多几排 */
const sizeOf = (tall: boolean, cd = CD) => cd ? 1.42 : tall ? 2.56 : 3.12, highOf = (tall: boolean, cd = CD) => cd ? 1.25 : sizeOf(tall, cd), stepOf = (tall: boolean, cd = CD) => highOf(tall, cd) + (cd ? 0.5 : tall ? 0.6 : 0.72);
const mostOf = (tall: boolean, cd = CD) => cd ? tall ? 12 : 18 : tall ? 6 : 10;
/** 一排几张、一共几排：竖着的屏幕两张一排往上摞；横着的一排最多五张 */
export function rows(n: number, tall: boolean, cd = CD): number[] {
  n = Math.min(n, mostOf(tall, cd)); if (!n) return []; if (cd) { const k = Math.ceil(n / (tall ? 3 : 6)), a = Math.ceil(n / k); return Array.from({ length: k }, (_, i) => Math.min(a, n - i * a)); } if (tall) return Array.from({ length: Math.ceil(n / 2) }, (_, i) => Math.min(2, n - i * 2)); if (n <= 5) return [n]; const a = Math.ceil(n / 2); return [a, n - a];
}
/** 每张在墙上的位置（中心），最近收藏的在最下面一排、从中间往两边排 */
export function spots(n: number, tall: boolean, cd = CD): [number, number][] {
  const W = sizeOf(tall, cd), H = highOf(tall, cd), STEP = stepOf(tall, cd); return rows(n, tall, cd).flatMap((c, r) => Array.from({ length: c }, (_, i) => i).sort((a, b) => Math.abs(a - (c - 1) / 2) - Math.abs(b - (c - 1) / 2) || a - b).map((i): [number, number] => [midOf(tall) + (i - (c - 1) / 2) * (W + GAP), FLOOR0 + r * STEP + H / 2]));
}

const keyOf = (x: Pick<ShelfItem, 'src' | 'id' | 'pid'>) => `${homeOf(x.src)}/${x.id}/${x.pid}`;
/** 这张用 Discogs 的封面，贴不进 3D；写明装厂牌纸袋的用真纸袋的照片，没有就照旧画纸袋 */
const inBag = (x: ShelfItem) => x.pressing.bare || bagged({ source: x.src }, x.pressing, false) === 'said', farOf = (x: ShelfItem) => inBag(x) ? x.pressing.bagUrl : [x.pressing.coverUrl, x.coverUrl].find(aloof);
/** 墙上的一格：封面正面的中心在哪里、朝哪边、多大 */
export interface Berth { p: THREE.Vector3; q: THREE.Quaternion; w: number }
type Paint = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number;

export class Wall {
  readonly root = new THREE.Group(); /** 一张张封面，拿走的那张看不见 */ hits: THREE.Mesh[] = [];
  private halos: THREE.Object3D[] = []; private berths: Berth[] = []; private gone = '';
  private room?: Room; private spec?: RoomSpec; private list: ShelfItem[] = []; private tall = false; private art = new Map<string, THREE.Texture>(); private halo?: THREE.Texture; private dead = false;
  /** seek：存下来的封面地址打不开时，再去找一张 */
  constructor(private seek: (x: ShelfItem) => Promise<string | undefined>, private done: () => void, private panes: Panes) {}
  /** 挂着的东西占多大：退后看整面墙时按它取景 */
  get size(): { x: number; w: number; top: number; /** 往下看到哪里：墙上什么都没有时，多看看柜子和地板 */ low: number } { const t = this.tall, r = rows(this.list.length, t), /* 竖屏往左让一点，露出功放的旋钮 */ x = t ? midOf(t) - 0.4 : CX, more = t ? 0.8 : 0; return r.length ? { x, w: Math.max(...r) * (sizeOf(t) + GAP) + more, top: FLOOR0 + (r.length - 1) * stepOf(t) + highOf(t), low: -1.1 } : { x, w: this.spec?.picture ? t ? 6 : 9.2 : 0, ...this.spec?.picture ? { top: 11.7, low: -1.1 } : { top: 7.4, low: -5.6 } }; }
  /** 这张在墙上的哪一格；没挂出来就没有 */
  berth(k: string): Berth | undefined { return this.berths[this.find(k)]; }
  private find(k: string) { const l = this.list, i = l.findIndex(x => keyOf(x) === k); return i >= 0 || !k ? i : l.findIndex(x => `${homeOf(x.src)}/${x.id}` === k.slice(0, k.lastIndexOf('/'))); }
  /** 拿走这张，那一格就空着；不给就是放回来了 */
  take(k: string) { if (k === this.gone) return; this.gone = k; this.show(); this.done(); }
  private show() { const i = this.gone ? this.find(this.gone) : -1; this.hits.forEach((o, j) => { o.visible = this.halos[j].visible = j !== i; }); }
  item(hit: string): ShelfItem | undefined { return this.list[+hit.slice(4)]; }
  /** 换了房间：同样的封面，换上新房间的光 */
  dress(room: Room, spec: RoomSpec) { this.room = room; this.spec = spec; this.lay(); }
  /** 收藏变了 */
  hang(l: ShelfItem[]) { const n = l.slice(0, mostOf(false)); if (n.length === this.list.length && n.every((x, i) => keyOf(x) === keyOf(this.list[i]))) return; this.list = n; this.lay(); }
  shape(tall: boolean) { if (tall !== this.tall) { this.tall = tall; this.lay(); } }

  /** 一张封面：先是素纸，图到了再显出来。网上的图打不开就用自动画的；老唱片是开孔的牛皮纸套 */
  private face(x: ShelfItem): THREE.Texture {
    const N = 512, [c, g] = canvas(N), t = new THREE.CanvasTexture(c); g.fillStyle = '#d3cec4'; g.fillRect(0, 0, N, N); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false;
    const show = async (s: CanvasImageSource) => { for (const k of [0.2, 0.3, 0.45, 0.65, 1]) { if (this.dead || !this.art.has(keyOf(x))) return; g.globalAlpha = k; g.drawImage(s, 0, 0, N, N); g.globalAlpha = 1; t.needsUpdate = true; this.done(); await new Promise(r => setTimeout(r, 50)); } };
    const snap = x.pressing.cd?.case === 'snap', long = (i?: HTMLImageElement) => { const [q, h] = canvas(N); h.scale(N / 620, N / 1226); snapFace(h, { ...x, source: x.src } as unknown as Album, x.pressing, i); return q; };
    const square = (i: HTMLImageElement) => { if (snap) return long(i); const [q, h] = canvas(N), k = Math.min(i.naturalWidth, i.naturalHeight); h.drawImage(i, (i.naturalWidth - k) / 2, (i.naturalHeight - k) / 2, k, k, 0, 0, N, N); return q; };
    void (async () => {
      const al = { ...x, source: x.src } as unknown as Album, bag = bagged(al, x.pressing, false), hang = async (due = false) => { await loadArtFont(x.title + x.artist + x.pressing.label); if (snap) return show(long()); const [q, h] = canvas(N), s = x.pressing.sides[0]; if (bag) drawBagged(h, N, al, x.pressing, s && drawLabel(al, x.pressing, s)); else drawCover(h, N, { ...x, due }); return show(q); }; /* 贴不进 3D 的图垫在画布后面，这里不用画 */ const far = farOf(x); if (far && await opens(far)) return; if (inBag(x)) return void hang();
      const urls = [...new Set([x.pressing.coverUrl, x.coverUrl, x.spareUrl])].filter(u => !!u), got = await cover(urls[0], async () => urls[1], aloof(urls[0]) ? 3500 : undefined); let i = got.now ?? (got.soon || !urls[2] ? undefined : await pic(urls[2]));
      if (x.src === 'archive') { const bag = (i?: HTMLImageElement) => { const [q, h] = canvas(N); drawBag(h, N, i); return show(q); }; await bag(i); i = await got.soon; if (i) await bag(i); return; } if (i) return show(square(i));
      await hang(true); i = await first([...got.soon ? [got.soon] : [], this.seek(x).then(pic, () => undefined)]); if (i) await show(square(i)); else if (!bag && !snap) await hang();
    })(); return t;
  }
  private lay() {
    const room = this.room, spec = this.spec; if (!room || !spec) return; const l = this.list.slice(0, mostOf(this.tall)), keys = new Set(this.list.map(keyOf));
    for (const [k, t] of this.art) if (!keys.has(k)) { this.art.delete(k); t.dispose(); }
    const faces = l.map(x => { const k = keyOf(x); let t = this.art.get(k); if (!t) { t = this.face(x); this.art.set(k, t); } return t; }); this.clear();
    /* 格栅墙凹下去的地方暗，封面在外面，要亮一些 */ const lift = spec.night ? 1.7 : 1, W = sizeOf(this.tall), STEP = stepOf(this.tall), MX = midOf(this.tall), z = FRONT + (spec.night ? 0.135 : 0.005), at = spots(l.length, this.tall);
    // 墙上那一处的光：直接用墙的光照坐标
    const lit = (geo: THREE.BufferGeometry, k: Paint) => { const p = geo.attributes.position, q = geo.attributes.normal, uv = new Float32Array(p.count * 2), col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), v = room.wallUv(x, y); uv.set(v, i * 2); col.fill(k(x, y, p.getZ(i), q.getX(i), q.getY(i), q.getZ(i)), i * 3, i * 3 + 3); } geo.setAttribute('uv1', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); return geo; };
    const put = (geo: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(geo, m); o.receiveShadow = true; o.matrixAutoUpdate = false; this.root.add(o); return o; };
    const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: THREE.Material, k: Paint) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 9 + 0.13, (p.getY(i) + p.getZ(i)) / 9 + y0 * 0.37); return put(lit(g, k), m); };
    if (!l.length) { this.panes.keep('wall/', new Set()); if (spec.picture) this.picture(room, spec, box, put, lit); return; }
    const oak = room.skin(spec.ledge);
    // 细木托：托面、前沿。上面亮，底下暗
    const D = CD ? 0.26 : 0.4; let r = 0; for (const c of rows(l.length, this.tall)) { const w = c * W + (c - 1) * GAP + 0.5, y = FLOOR0 + r++ * STEP; this.shade(MX, y - 0.42, w + 0.5, 1.15, z, 0.34); box(MX - w / 2, MX + w / 2, y - 0.09, y, z, z + D, oak, (_x, _y, _z, _nx, ny) => ny > 0.5 ? 1.08 : ny < -0.5 ? 0.4 : 0.92); box(MX - w / 2, MX + w / 2, y - 0.09, y + (CD ? 0.06 : 0.13), z + D, z + D + 0.05, oak, (_x, _y, _z, _nx, ny) => ny > 0.5 ? 1.15 : ny < -0.5 ? 0.42 : 1); }
    const held = new Set<string>(); this.hits = l.map((_, i) => {
      if (CD) return this.boxed(room, i, l[i], faces[i], at[i], z, lift, put, lit, held);
      const [x, y] = at[i], T = 0.05, g = new THREE.BoxGeometry(W, W, T), uv = g.attributes.uv, p = g.attributes.position; for (let j = 0; j < uv.count; j++) uv.setXY(j, 0.004 + 0.992 * (p.getX(j) / W + 0.5), 0.996 - 0.992 * (p.getY(j) / W + 0.5));
      // 微微往后靠：下边搁在托上，上边贴着墙
      const tilt = -Math.asin(0.24 / W); g.rotateX(tilt); g.translate(x, y, z + 0.03 + 0.14 + T / 2); this.halos.push(this.shade(x, y - 0.05, W + 0.62, W + 0.5, z + 0.002, 0.42)); const face = new THREE.Vector3(0, 0, T / 2).applyAxisAngle(new THREE.Vector3(1, 0, 0), tilt); this.berths.push({ p: face.add(new THREE.Vector3(x, y, z + 0.03 + 0.14 + T / 2)), q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), tilt), w: W });
      const o = put(lit(g, (_x, _y, _z, nx, ny, nz) => (nz > 0.5 ? 1 : ny > 0.5 ? 1.05 : nx > 0.5 ? 0.62 : 0.78) * lift * (_y < y - W / 2 + 0.2 ? 0.86 : 1)), room.skin({ rough: 0.5 }, faces[i])); o.userData.hit = 'wall' + i; const far = farOf(l[i]); if (far) { const k = 'wall/' + keyOf(l[i]); held.add(k); this.panes.set(k, { mesh: o, w: W, at: new THREE.Matrix4().makeRotationX(tilt).setPosition(x, y, z + 0.03 + 0.14 + T / 2).multiply(new THREE.Matrix4().makeTranslation(0, 0, T / 2)), url: far, level: 1, tone: () => room.tone(x, y), skin: () => pierce(room.skin({ rough: 0.5 })) }); } return o;
    }); this.panes.keep('wall/', held); this.show();
    this.done();
  }
  /** 一个 CD 盒子：塑料盒是一块带合页的盒身，前面嵌着封面；纸做的整面就是封面 */
  private boxed(room: Room, i: number, x: ShelfItem, art: THREE.Texture, [cx, y]: [number, number], z: number, lift: number, put: (g: THREE.BufferGeometry, m: THREE.Material) => THREE.Mesh, lit: (g: THREE.BufferGeometry, k: Paint) => THREE.BufferGeometry, held: Set<string>): THREE.Mesh {
    const c = caseOf(x.pressing), plastic = shellOf(x.pressing) === 'hinge', w = c.w * 2, h = c.h * 2, d = c.d * 2, tilt = -Math.asin(0.13 / h), low = y - highOf(this.tall) / 2, m = new THREE.Matrix4().makeRotationX(tilt).setPosition(cx, low + h / 2, z + 0.02 + 0.07 + d / 2), light: Paint = (_x, _y, _z, nx, ny, nz) => (nz > 0.5 ? 1 : ny > 0.5 ? 1.05 : nx > 0.5 ? 0.62 : 0.78) * lift * (_y < low + 0.1 ? 0.88 : 1);
    this.halos.push(this.shade(cx, low + h / 2 - 0.02, w + 0.34, h + 0.3, z + 0.002, 0.42)); this.berths.push({ p: new THREE.Vector3(0, 0, d / 2).applyMatrix4(m), q: new THREE.Quaternion().setFromRotationMatrix(m), w });
    const g = new THREE.BoxGeometry(w, h, d); if (plastic) { /* 正面用整张图，别的面只取边上那一条透明塑料 */ const uv = g.attributes.uv, n = g.attributes.normal; for (let j = 0; j < uv.count; j++) if (n.getZ(j) < 0.5) uv.setXY(j, 0.995, uv.getY(j)); } g.applyMatrix4(m);
    const o = put(lit(g, light), room.skin({ rough: plastic ? 0.12 : 0.55 }, plastic ? this.shell() : undefined)), W = plastic ? 1.2 : w, fx = plastic ? w / 2 - 0.018 - W / 2 : 0, q = new THREE.PlaneGeometry(W, plastic ? W : h), uv = q.attributes.uv, at = m.clone().multiply(new THREE.Matrix4().makeTranslation(fx, 0, d / 2 + 0.002)); for (let j = 0; j < uv.count; j++) uv.setY(j, 1 - uv.getY(j)); q.applyMatrix4(at);
    const f = new THREE.Mesh(lit(q, light), room.skin({ rough: plastic ? 0.14 : 0.5 }, art)); f.receiveShadow = true; f.matrixAutoUpdate = false; f.userData.hit = o.userData.hit = 'wall' + i; o.add(f);
    const far = farOf(x); if (far) { const k = 'wall/' + keyOf(x); held.add(k); const slim = x.pressing.cd?.case === 'snap'; this.panes.set(k, { mesh: f, w: W, at: slim ? at.clone().multiply(new THREE.Matrix4().makeScale(1, h / w, 1)) : at, ...slim && { spine: w / h }, url: far, level: 1, tone: () => room.tone(cx, y), skin: () => pierce(room.skin({ rough: 0.5 })) }); } return o;
  }
  /** 盒盖正面：左边一条带齿的合页，其余是透明塑料 */
  private shell() {
    if (this.plastic) return this.plastic; const [c, g] = canvas(568, 500), k = g.createLinearGradient(0, 0, 80, 0); g.fillStyle = '#dfe3e5'; g.fillRect(0, 0, 568, 500); k.addColorStop(0, '#c4c9cc'); k.addColorStop(0.12, '#eef1f2'); k.addColorStop(0.2, '#34373b'); k.addColorStop(0.75, '#4a4e53'); k.addColorStop(0.82, '#cfd4d7'); k.addColorStop(1, '#eceff0'); g.fillStyle = k; g.fillRect(0, 0, 80, 500);
    g.fillStyle = 'rgba(255,255,255,.2)'; for (let y = 10; y < 490; y += 9) g.fillRect(16, y, 44, 3); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 565, 497); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; g.strokeRect(0.5, 0.5, 567, 499); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return this.plastic = t;
  }
  private plastic?: THREE.Texture;
  private picture(room: Room, spec: RoomSpec, box: (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: THREE.Material, k: Paint) => THREE.Mesh, put: (g: THREE.BufferGeometry, m: THREE.Material) => THREE.Mesh, lit: (g: THREE.BufferGeometry, k: Paint) => THREE.BufferGeometry) {
    const w = 8.8, h = 6.19, y = 8.4, x = CX, b = 0.16, z = FRONT, m = room.skin(spec.ledge), side: Paint = (_x, _y, _z, nx, ny) => ny > 0.5 ? 1.05 : ny < -0.5 ? 0.5 : Math.abs(nx) > 0.5 ? 0.7 : 1; this.shade(x, y - 0.12, w + 1.1, h + 1.1, z + 0.005, 0.4);
    box(x - w / 2 - b, x - w / 2, y - h / 2 - b, y + h / 2 + b, z, z + 0.26, m, side); box(x + w / 2, x + w / 2 + b, y - h / 2 - b, y + h / 2 + b, z, z + 0.26, m, side); box(x - w / 2, x + w / 2, y + h / 2, y + h / 2 + b, z, z + 0.26, m, side); box(x - w / 2, x + w / 2, y - h / 2 - b, y - h / 2, z, z + 0.26, m, side);
    const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); g.translate(x, y, z + 0.1); put(lit(g, () => 1), room.skin({ rough: 0.75 }, tile(spec.picture!)));
  }
  /** 贴在墙上的一圈软影子 */
  private shade(x: number, y: number, w: number, h: number, z: number, k: number) {
    if (!this.halo) { const N = 128, [c, g] = canvas(N), im = g.createImageData(N, N), s = (v: number) => { const t = Math.min(1, Math.max(0, v / 30)); return t * t * (3 - 2 * t); }; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) im.data[(j * N + i) * 4 + 3] = 255 * s(Math.min(i, N - 1 - i)) * s(Math.min(j, N - 1 - j)); g.putImageData(im, 0, 0); this.halo = new THREE.CanvasTexture(c); }
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.halo, transparent: true, depthWrite: false, opacity: k, color: '#000' })); o.position.set(x, y, z); o.renderOrder = 1; this.root.add(o); return o;
  }
  /** 贴图留着，换房间、换排法时接着用 */
  private clear() { this.hits = []; this.halos = []; this.berths = []; for (const o of [...this.root.children] as THREE.Mesh[]) { for (const x of [o, ...o.children as THREE.Mesh[]]) { x.geometry.dispose(); (x.material as THREE.Material).dispose(); } this.root.remove(o); } }
  dispose() { this.dead = true; this.clear(); for (const t of this.art.values()) t.dispose(); this.halo?.dispose(); this.plastic?.dispose(); this.root.removeFromParent(); }
}
