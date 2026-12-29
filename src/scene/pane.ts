import * as THREE from 'three';
import { quadOf, WHOLE } from '../catalog/faces';
import { halfOf, warpCss } from './warp';

/**
 * Discogs 的图不让跨站读像素，贴不进 3D。画面上该是封面的那一块挖空，图垫在画布后面，照同样的透视摆好，从洞里露出来。
 * 洞的不透明度是那一处的明暗：影子、灯光照样落在封面上。
 */
export interface Hole { /** 这一面的网格；位置、朝向、大小都照它 */ mesh: THREE.Mesh; /** 网格有好几种材质时，是第几种 */ part?: number; /** 边长，和这一面在网格自己坐标里的中心、前后 */ w: number; at?: THREE.Matrix4; url: string; /** 越大越靠前 */ level?: number; /** 圆的：标芯 */ round?: boolean; /** 正中开着圆孔，半径占边长几成：里面露出来的是后面的唱片 */ gap?: number; /** 不是正方形的面（CD 盒的封底）：整张照片铺满；照片宽过这个比例，说明两边带着折起来的书脊，裁掉 */ spine?: number; /** 折页的照片一张管两面：这一面是左半还是右半 */ half?: 0 | 1; /** 会挡在它前面的几面：在哪一面的背后，就垫到那一面底下 */ behind?: string[]; /** 挖空以后用的材质 */ skin: () => THREE.Material; /** 照在上面的光是什么颜色，最亮的一路是 1 */ tone?: () => [number, number, number] }
/** 封套的一面 */
export type Side = Omit<Hole, 'url'>;
interface Pane extends Hole { box: HTMLElement; wash: HTMLElement; img: HTMLImageElement; ok: boolean; /** 裁过的，封套的四个角在照片上的哪里 */ quad?: number[]; was: THREE.Material; own?: THREE.Material }
/** 图比洞大出这一圈，边上不露缝 */
const N = 600, OVER = 1.012;

/** 把材质改成洞：不画颜色，只留明暗。gloss：上面还有一层反光 */
export function pierce<T extends THREE.Material>(m: T, gloss = false): T {
  const was = m.onBeforeCompile, key = m.customProgramCacheKey(); m.blending = THREE.NoBlending;
  m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', `
    { vec3 lit = gl_FragColor.rgb, shine = vec3(0.);
    ${gloss ? `vec3 sp = totalSpecular;
    #ifdef USE_CLEARCOAT
      sp += (clearcoatSpecularDirect + clearcoatSpecularIndirect) * material.clearcoat;
    #endif
    shine = linearToOutputTexel(vec4(toneMapping(sp), 1.)).rgb * .5; lit = linearToOutputTexel(vec4(toneMapping(totalDiffuse), 1.)).rgb;` : ''}
    float k = max(lit.r, max(lit.g, lit.b)), g = dot(shine, vec3(.2126, .7152, .0722)); gl_FragColor = vec4(shine, 1. - clamp(k * (1. - g), 0., 1.)); }`); };
  m.customProgramCacheKey = () => key + 'hole' + gloss; return m;
}

const worn = (h: Hole) => (Array.isArray(h.mesh.material) ? h.mesh.material[h.part ?? 0] : h.mesh.material) as THREE.Material, wear = (h: Hole, m: THREE.Material) => { if (Array.isArray(h.mesh.material)) h.mesh.material = h.mesh.material.map((x, i) => i === (h.part ?? 0) ? m : x); else h.mesh.material = m; };

export class Panes {
  readonly el = document.createElement('div'); private all = new Map<string, Pane>(); private m = new THREE.Matrix4(); private v = new THREE.Matrix4();
  constructor(/** 图到了，这一面换了材质，要重画 */ private worn: (o: THREE.Object3D) => void) { this.el.className = 'under'; this.el.setAttribute('aria-hidden', 'true'); }
  /** 换上一张，不给就是拿掉。图没到之前照旧是原来的材质 */
  set(key: string, h?: Hole) {
    const old = this.all.get(key); if (old) { if (h && old.mesh === h.mesh && old.url === h.url) return; this.all.delete(key); if (old.own) { if (worn(old) === old.own) wear(old, old.was); old.own.dispose(); if (h) old.was.dispose(); } } if (!h) { old?.box.remove(); return; }
    // 图上面盖一层灯光的颜色，正片叠底
    const same = old?.url === h.url, make = <K extends 'div' | 'i' | 'img'>(k: K) => document.createElement(k), box = same ? old.box : make('div'), img = same ? old.img : make('img'), wash = same ? old.wash : make('i'), p: Pane = { ...h, box, img, wash, ok: false, was: worn(h) }; this.cut(p); if (old && !same) old.box.remove(); this.all.set(key, p); box.style.zIndex = String(h.level ?? 0); box.style.borderRadius = h.round ? '50%' : ''; box.style.maskImage = h.gap ? `radial-gradient(circle at center,#0000 ${h.gap * N / OVER}px,#000 ${h.gap * N / OVER + 1}px)` : '';
    const on = () => { if (this.all.get(key) !== p || p.ok) return; p.ok = true; if (p.spine) this.cut(p); p.own = p.skin(); wear(p, p.own); this.worn(p.mesh); }; img.onload = on; if (!same) { img.alt = ''; img.draggable = false; box.style.display = 'none'; img.src = h.url; box.append(img, wash); this.el.append(box); } else if (img.complete && img.naturalWidth) on();
  }
  /** 裁过的照片，只露出圈起来的那一块 */
  private cut(p: Pane) { const { naturalWidth: W, naturalHeight: H } = p.img, x = p.spine && W / H > p.spine + 0.06 ? (1 - p.spine * H / W) / 2 : 0, q = (p.round ? undefined : quadOf(p.url)) ?? (p.spine ? [x, 0, 1 - x, 0, 1 - x, 1, x, 1] : undefined); p.quad = p.half === undefined ? q : halfOf(q ?? WHOLE, p.half); const s = p.img.style; s.objectFit = p.quad ? 'fill' : ''; s.transformOrigin = '0 0'; s.transform = p.quad ? warpCss(p.quad, N) : ''; }
  /** 刚重新裁过 */
  recut() { for (const p of this.all.values()) this.cut(p); }
  /** 只留这些 */
  keep(prefix: string, keys: Set<string>) { for (const k of [...this.all.keys()]) if (k.startsWith(prefix) && !keys.has(k)) this.set(k); }
  has(key: string) { return !!this.all.get(key)?.ok; }
  private at(p: Pane, m = new THREE.Matrix4()) { m.copy(p.mesh.matrixWorld); return p.at ? m.multiply(p.at) : m; }
  private shown(p: Pane) { let y = p.ok; for (let o: THREE.Object3D | null = p.mesh; o && y; o = o.parent) y = o.visible; return y; }
  /** 垫第几层。会被挡的，看它在挡着的那一面的前面还是背后 */
  private level(p: Pane, cam: THREE.Camera) {
    if (!p.behind) return p.level ?? 0; const c = this.at(p).elements, top = p.level ?? 0;
    return p.behind.some(k => { const q = this.all.get(k); if (!q || !this.shown(q)) return false; const n = this.at(q).elements, side = (x: number, y: number, z: number) => (x - n[12]) * n[8] + (y - n[13]) * n[9] + (z - n[14]) * n[10]; return side(cam.position.x, cam.position.y, cam.position.z) > 0 && side(c[12], c[13], c[14]) < 0; }) ? 2 : top;
  }
  /** 每画一帧就跟着摆一次；blur：离镜头这么远的东西虚化多少像素 */
  follow(cam: THREE.PerspectiveCamera, w: number, h: number, blur: (far: number) => number) {
    if (!this.all.size) return; this.v.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    for (const p of this.all.values()) {
      if (!p.ok) continue; this.m.copy(p.mesh.matrixWorld); if (p.at) this.m.multiply(p.at); const n = this.m.elements;
      // 背对着镜头，或者不在场景里
      const back = (cam.position.x - n[12]) * n[8] + (cam.position.y - n[13]) * n[9] + (cam.position.z - n[14]) * n[10] <= 0; let seen = !back; for (let o: THREE.Object3D | null = p.mesh; o && seen; o = o.parent) seen = o.visible; p.box.style.display = seen ? '' : 'none'; if (!seen) continue;
      const e = this.m.premultiply(this.v).elements, s = p.w * OVER / N, o = p.w * OVER / 2, col = (i: number) => [e[i], e[i + 1], e[i + 3]], X = col(0), Y = col(4), O = col(12), at = (a: number[]) => [(a[0] + a[2]) * w / 2, (a[2] - a[1]) * h / 2, a[2]];
      const hue = p.tone ? `rgb(${p.tone().map(v => Math.round(v * 255)).join(',')})` : ''; if (hue !== p.wash.style.backgroundColor.replace(/ /g, '')) p.wash.style.backgroundColor = hue; if (p.behind) { const z = String(this.level(p, cam)); if (z !== p.box.style.zIndex) p.box.style.zIndex = z; }
      const x = at(X.map(v => v * s)), y = at(Y.map(v => -v * s)), t = at(O.map((v, i) => v - X[i] * o + Y[i] * o)), f = (v: number) => v.toPrecision(9);
      p.box.style.transform = `matrix3d(${f(x[0])},${f(x[1])},0,${f(x[2])},${f(y[0])},${f(y[1])},0,${f(y[2])},0,0,1,0,${f(t[0])},${f(t[1])},0,${f(t[2])})`; const soft = blur(t[2]); p.box.style.filter = soft > 0.5 ? `blur(${soft.toFixed(1)}px)` : '';
    }
  }
  /** 换视角的小图：先把这些图按大致的位置画在底下，3D 画面再盖上去 */
  sketch(g: CanvasRenderingContext2D, cam: THREE.PerspectiveCamera, w: number, h: number) {
    g.clearRect(0, 0, w, h); const at = new THREE.Vector3(), l = [...this.all.values()].filter(p => p.ok).map(p => [this.level(p, cam), p] as const).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    for (const p of l) {
      let seen = true; for (let o: THREE.Object3D | null = p.mesh; o && seen; o = o.parent) seen = o.visible; if (!seen) continue; this.m.copy(p.mesh.matrixWorld); if (p.at) this.m.multiply(p.at); const n = this.m.elements, r = p.w * OVER / 2;
      if ((cam.position.x - n[12]) * n[8] + (cam.position.y - n[13]) * n[9] + (cam.position.z - n[14]) * n[10] <= 0) continue; const [a, b, c] = [[-r, r], [r, r], [-r, -r]].map(([x, y]) => { at.set(x, y, 0).applyMatrix4(this.m).project(cam); return [(at.x + 1) / 2 * w, (1 - at.y) / 2 * h, at.z]; }); if ([a, b, c].some(v => v[2] > 1)) continue;
      const { naturalWidth: W, naturalHeight: H } = p.img, k = Math.min(W, H); g.save(); g.setTransform(b[0] - a[0], b[1] - a[1], c[0] - a[0], c[1] - a[1], a[0], a[1]); if (p.round) { g.beginPath(); g.arc(0.5, 0.5, 0.5, 0, 7); g.clip(); } else if (p.gap) { g.beginPath(); g.rect(0, 0, 1, 1); g.arc(0.5, 0.5, p.gap / OVER, 0, 7); g.clip('evenodd'); } const [x, y] = [0, 1].map(o => p.quad?.filter((_, i) => i % 2 === o)); if (x && y) g.drawImage(p.img, Math.min(...x) * W, Math.min(...y) * H, (Math.max(...x) - Math.min(...x)) * W, (Math.max(...y) - Math.min(...y)) * H, 0, 0, 1, 1); else g.drawImage(p.img, (W - k) / 2, (H - k) / 2, k, k, 0, 0, 1, 1); if (p.tone) { g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgb(${p.tone().map(v => Math.round(v * 255)).join(',')})`; g.fillRect(0, 0, 1, 1); } g.restore();
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
  dispose() { for (const k of [...this.all.keys()]) this.set(k); this.el.remove(); }
}
