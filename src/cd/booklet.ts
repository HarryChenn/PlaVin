import * as THREE from 'three';
import { canvas, type Ctx } from '../scene/art';
import { canvasTex } from '../scene/record';

/** 歌词本一页的边长（1 = 10 厘米） */
export const PAGE = 1.2;
/** 一页怎么画：画在 s×s 上 */
export type Paint = (g: Ctx, s: number) => void;
const SEG = 16, THIN = 0.0016, SIZE = 1024;
/** 翻到 t（0 在右边，1 在左边）时纸从书脊往外弯成什么样：每一小段的角度，外沿落在后面一点 */
export function bend(t: number): { x: number[]; z: number[]; a: number[] } {
  const lag = Math.sin(t * Math.PI) * 0.9, x = [0], z = [0], a: number[] = []; for (let i = 0; i <= SEG; i++) { const u = i / SEG, f = Math.PI * t + lag * (0.42 - u); a.push(Math.min(Math.PI, Math.max(0, f))); if (i) { x.push(x[i - 1] + Math.cos((a[i] + a[i - 1]) / 2) * PAGE / SEG); z.push(z[i - 1] + Math.sin((a[i] + a[i - 1]) / 2) * PAGE / SEG); } }
  return { x, z, a };
}
/** 扫描图排成一页一页：宽的是对开，占左右两页。左页的号是单数（封面是第 0 页），对开前面差一页就补一张白的 */
export function lay<T>(l: { img: T; wide: boolean }[]): { img?: T; half: -1 | 0 | 1 }[] {
  const o: { img?: T; half: -1 | 0 | 1 }[] = []; for (const { img, wide } of l) { if (!wide) { o.push({ img, half: 0 }); continue; } /* o 从第 1 页起 */ if (o.length % 2) o.push({ half: 0 }); o.push({ img, half: -1 }, { img, half: 1 }); } return o;
}

/**
 * 一本歌词本。原点在书脊，合着时在右边，封面朝 +z。at 是翻过去了几张（可以带小数），形状只看 at。
 * 一张纸两面：第 k 张的正面是第 2k 页，背面是第 2k+1 页
 */
export class Booklet {
  root = new THREE.Group(); at = 0; goal = 0;
  private sheets: { g: THREE.Group; geo: [THREE.BufferGeometry, THREE.BufferGeometry]; mat: [THREE.MeshPhysicalMaterial, THREE.MeshPhysicalMaterial]; done: boolean }[] = []; private pages: Paint[] = []; private last = '';
  constructor(pages: Paint[]) { this.root.name = 'book'; this.fill(pages); }
  /** 一共几张纸 */
  get count() { return this.pages.length / 2; }
  /** 换成这些页；页数凑成双 */
  fill(pages: Paint[]) { const l = [...pages]; if (l.length % 2) l.splice(l.length - 1, 0, g => { g.fillStyle = '#f3f1ea'; g.fillRect(0, 0, SIZE, SIZE); }); for (const s of this.sheets.splice(0)) this.drop(s); this.pages = l; this.last = ''; this.goal = Math.min(this.goal, this.count); this.at = Math.min(this.at, this.count); for (let k = 0; k < this.count; k++) this.sheets.push(this.sheet()); this.pose(); }
  private sheet() {
    const g = new THREE.Group(), one = (back: boolean) => { const n = (SEG + 1) * 2, geo = new THREE.BufferGeometry(), uv = new Float32Array(n * 2), col = new Float32Array(n * 3), idx: number[] = []; for (let i = 0; i <= SEG; i++) for (const j of [0, 1]) { const k = i * 2 + j, u = i / SEG; uv[k * 2] = back ? 1 - u : u; uv[k * 2 + 1] = j; /* 靠书脊的地方暗下去 */ col.fill(1 - 0.34 * Math.exp(-u * 17), k * 3, k * 3 + 3); } for (let i = 0; i < SEG; i++) { const a = i * 2; if (back) idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); else idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx); const m = new THREE.MeshPhysicalMaterial({ roughness: 0.5, clearcoat: 0.22, clearcoatRoughness: 0.3, specularIntensity: 0.6, vertexColors: true }), o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.userData.hit = 'book'; g.add(o); return [geo, m] as const; };
    const [a, m] = one(false), [b, n] = one(true); this.root.add(g); return { g, geo: [a, b] as [THREE.BufferGeometry, THREE.BufferGeometry], mat: [m, n] as [THREE.MeshPhysicalMaterial, THREE.MeshPhysicalMaterial], done: false };
  }
  private bare(s: typeof this.sheets[number]) { for (const m of s.mat) { m.map?.dispose(); m.map = null; } s.done = false; }
  private drop(s: typeof this.sheets[number]) { this.bare(s); for (const g of s.geo) g.dispose(); for (const m of s.mat) m.dispose(); s.g.removeFromParent(); }
  /** 照 at 摆好每一张；只有翻开处前后几张贴着图，离得远的放掉 */
  pose() {
    const at = this.at, key = at.toFixed(4); if (key === this.last) return; this.last = key;
    this.sheets.forEach((s, k) => {
      const t = Math.min(1, Math.max(0, at - k)), /* 头一张和最后一张一直在：整本转过来时看得见封面、封底 */ near = k >= at - 2.001 && k <= at + 1.001 || !k || k === this.count - 1; s.g.visible = near; if (!near) { if (s.done && (k < at - 4 || k > at + 3)) this.bare(s); return; }
      if (!s.done) { s.done = true; for (const i of [0, 1]) { const [c, g] = canvas(SIZE); this.pages[k * 2 + i](g, SIZE); const m = s.mat[i]; m.map = canvasTex(c); m.needsUpdate = true; } }
      const { x, z, a } = bend(t); s.g.position.z = -THIN * Math.max(0, k - at, at - 1 - k); s.geo.forEach((geo, i) => { const p = geo.attributes.position as THREE.BufferAttribute, n = geo.attributes.normal as THREE.BufferAttribute, w = i ? -1 : 1; for (let j = 0; j <= SEG; j++) for (const h of [0, 1]) { const q = j * 2 + h, off = w * THIN * 0.15; /* 正面朝外一点点，反面朝里 */ p.setXYZ(q, x[j] - Math.sin(a[j]) * off, (h - 0.5) * PAGE, z[j] + Math.cos(a[j]) * off); n.setXYZ(q, -Math.sin(a[j]) * w, 0, Math.cos(a[j]) * w); } p.needsUpdate = n.needsUpdate = true; geo.boundingSphere = null; });
    });
  }
  dispose() { for (const s of this.sheets.splice(0)) this.drop(s); this.root.removeFromParent(); }
}
