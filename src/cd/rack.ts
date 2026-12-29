import * as THREE from 'three';
import { FONT } from '../scene/art';
import { rng } from '../rng';
/**
 * 柜子里原来摆的是黑胶，CD 这边换成 CD：一格放上下两排，中间加一块隔板。
 * 房间的光是连着黑胶一起烤好的，每一格的正面、上面各占光照图上一小块。这里从黑胶的顶点反推出位置和光照坐标的关系，CD 站在同一个地方，照着用同样的光
 */
const K = 64, W = 32, H = 384, /** 盒子的厚、高、深 */ T = 0.104, TALL = 1.25, DEEP = 1.42, /** 第二排从多高开始 */ UP = 1.56, BOARD = 0.07;
const A = 'Late North Blue Quiet Paper Glass Sunday Harbour Electric Slow Morning Hidden Silver Distant Golden Midnight Open Second'.split(' '), B = 'Rooms Tide Garden Signals Letters Station Weather Colours Stairs Avenue Theory Windows Motion Dreams Streets Orchard'.split(' ');
const WHO = 'The Arcades;Marlow & Sons;Ida Fenn;Oslo Trio;Pale Horizon;J. Winter;The Low Suns;Vera Lane;Kite Club;Nils Arno;Two Rivers;Anna Moore Quartet'.split(';');
const PAPER = ['#f4f3ef', '#ffffff', '#ece7da', '#17181a', '#1f2224', '#0f1113', '#22303f', '#7c2a22', '#b33a2c', '#d09a3f', '#55694f', '#8da08c', '#3f5d75', '#8196a8', '#cdbd9f', '#4b3a55', '#e4e6e8', '#2c5a58', '#c96f4a', '#e8d9b4'];
/** 盒脊，名字都是编的；最后一条是素的，给隔板用。画一次，换房间接着用 */
let made: THREE.CanvasTexture | undefined;
export function spines(): THREE.CanvasTexture {
  if (made) return made; const c = document.createElement('canvas'); c.width = K * W; c.height = H; const g = c.getContext('2d')!, R = rng('cd rack'), pick = <V>(l: V[]) => l[Math.floor(R() * l.length)];
  for (let i = 0; i < K - 1; i++) {
    const bg = pick(PAPER), n = parseInt(bg.slice(1), 16), dark = (n >> 16) * 0.3 + (n >> 8 & 255) * 0.59 + (n & 255) * 0.11 < 128, ink = pick(dark ? ['#f2efe6', '#e3b75f', '#d5dade'] : ['#17181a', '#94301f', '#23405c']), x = i * W;
    // 两边是透明塑料的棱，中间夹着印好的一条纸
    g.fillStyle = '#c4c9cc'; g.fillRect(x, 0, W, H); g.fillStyle = '#5c6165'; g.fillRect(x, 0, 1.5, H); g.fillRect(x + W - 1.5, 0, 1.5, H); g.fillStyle = bg; g.fillRect(x + 5, 6, W - 10, H - 12); if (R() < 0.22) { g.fillStyle = pick(PAPER); g.fillRect(x + 5, 6, W - 10, 30); }
    g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(x + 6.5, 6, 2, H - 12); g.save(); g.translate(x + W / 2, 0); g.rotate(Math.PI / 2); g.textBaseline = 'middle'; g.fillStyle = ink; const who = pick(WHO), what = `${pick(A)} ${pick(B)}`, big = R() < 0.4;
    g.font = `800 ${big ? 17 : 14}px ${FONT}`; const a = big ? who.toUpperCase() : who; g.fillText(a, 46, 1); const w = g.measureText(a).width; g.font = `500 ${big ? 13 : 14}px ${FONT}`; g.fillText(what, 46 + w + 12, 1); g.font = `600 9px ${FONT}`; g.textAlign = 'right'; g.fillText(`${pick(A).slice(0, 2).toUpperCase()} ${100 + Math.floor(R() * 9800)}-2`, H - 14, 1); g.restore();
  }
  g.fillStyle = '#ffffff'; g.fillRect((K - 1) * W, 0, W, H); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; return made = t;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/** 位置的两个坐标 → 光照图上的一点，由一批点最小二乘拟合出来 */
type Fit = (a: number, b: number) => [number, number];
export function fit(l: number[][]): Fit | undefined {
  if (l.length < 4) return; const n = l.length, m = [0, 1, 2, 3].map(k => l.reduce((s, p) => s + p[k], 0) / n); let aa = 0, ab = 0, bb = 0; const r = [0, 0, 0, 0];
  for (const p of l) { const a = p[0] - m[0], b = p[1] - m[1]; aa += a * a; ab += a * b; bb += b * b; for (const k of [0, 1]) { r[k * 2] += a * (p[2 + k] - m[2 + k]); r[k * 2 + 1] += b * (p[2 + k] - m[2 + k]); } }
  const d = aa * bb - ab * ab; if (d < 1e-9) return; const w = [0, 1].map(k => [(r[k * 2] * bb - r[k * 2 + 1] * ab) / d, (r[k * 2 + 1] * aa - r[k * 2] * ab) / d]); return (a, b) => [0, 1].map(k => m[2 + k] + w[k][0] * (a - m[0]) + w[k][1] * (b - m[1])) as [number, number];
}
interface Bay { a0: number; a1: number; y: number; /** 正面在哪个平面上 */ f: number; face: number[][]; top: number[][] }
/** 一片黑胶分成几格。flip：这一面墙的柜子朝着 -x，沿着 z 排；不然朝着 +z，沿着 x 排 */
function bays(m: THREE.Mesh): { flip: boolean; l: Bay[] } {
  const g = m.geometry, p = g.attributes.position, q = g.attributes.normal, t = g.attributes.uv1, ix = g.index!, v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld), quads: { kind: 'face' | 'top'; pts: number[][]; a: number; y: number; A: number }[] = [];
  const nx = [...Array(Math.min(400, p.count)).keys()].reduce((s, i) => { v.fromBufferAttribute(q, i).applyMatrix3(nm).normalize(); return s + Math.abs(v.x) - Math.abs(v.z); }, 0), flip = nx > 0;
  for (let i = 0; i + 5 < ix.count; i += 6) {
    const ids = [...new Set([0, 1, 2, 3, 4, 5].map(k => ix.getX(i + k)))]; v.fromBufferAttribute(q, ids[0]).applyMatrix3(nm).normalize(); const out = flip ? -v.x : v.z, kind = out > 0.8 ? 'face' : v.y > 0.97 ? 'top' : ''; if (!kind) continue; // 侧面贴着柜壁，没有光可借；剩下的是书脊两边的倒角
    const pts = ids.map(k => { v.fromBufferAttribute(p, k).applyMatrix4(m.matrixWorld); return [flip ? v.z : v.x, v.y, flip ? -v.x : v.z, t.getX(k), t.getY(k)]; }); quads.push({ kind, pts, a: Math.min(...pts.map(x => x[0])), A: Math.max(...pts.map(x => x[0])), y: Math.min(...pts.map(x => x[1])) });
  }
  // 先按高低分层，再按左右的空当分格
  const out: Bay[] = [], faces = quads.filter(x => x.kind === 'face').sort((x, y) => x.y - y.y), rows: (typeof faces)[] = []; for (const x of faces) { const r = rows.at(-1); if (r && x.y - r[0].y < 1) r.push(x); else rows.push([x]); }
  for (const r of rows) { r.sort((x, y) => x.a - y.a); let b: Bay | undefined; for (const x of r) { if (!b || x.a - b.a1 > 0.12) out.push(b = { a0: x.a, a1: x.A, y: r[0].y, f: -Infinity, face: [], top: [] }); b.a1 = Math.max(b.a1, x.A); for (const s of x.pts) { b.f = Math.max(b.f, s[2]); b.face.push([s[0], s[1], s[3], s[4]]); } } }
  for (const x of quads) if (x.kind === 'top') { const b = out.find(b => x.a >= b.a0 - 0.05 && x.A <= b.a1 + 0.05 && x.pts.some(s => s[1] > b.y - 0.1 && s[1] < b.y + 3.6)); if (b) for (const s of x.pts) b.top.push([s[0], s[2], s[3], s[4]]); }
  return { flip, l: out };
}
/** 柜子围出来的空当有多大：只挑格子附近的面，从格子中间朝六个方向各量一次。a 是左右，f 是前后 */
function hollows(root: THREE.Object3D, flip: boolean, l: Bay[]) {
  // 侧墙的大柜子每间房都一样，格子大小是定数（`tools/models/room.py` 的 cell），不用量
  if (flip) return l.map(b => { const half = b.a1 - b.a0 < 2.9; return { half, a0: b.a0 - 0.03, a1: half ? b.a1 - 0.1 : b.a0 + 3.35, y0: b.y, y1: b.y + (half ? 3.05 : 3.55), back: b.f - 3.2 }; });
  const near = new THREE.Box3(), at = (a: number, y: number, f: number) => new THREE.Vector3(a, y, f); for (const b of l) near.expandByPoint(at(b.a0 - 0.6, b.y - 0.5, b.f - 3.6)).expandByPoint(at(b.a1 + 0.8, b.y + 4, b.f + 0.5));
  const pos: number[] = [], v = [0, 1, 2].map(() => new THREE.Vector3()), box = new THREE.Box3();
  root.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh || (m.material as THREE.Material).name.startsWith('spine')) return; const p = m.geometry.attributes.position, ix = m.geometry.index!; for (let i = 0; i < ix.count; i += 3) { box.setFromPoints(v.map((q, k) => q.fromBufferAttribute(p, ix.getX(i + k)).applyMatrix4(m.matrixWorld))); if (box.intersectsBox(near)) for (const q of v) pos.push(q.x, q.y, q.z); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), wall = new THREE.Mesh(g, mat), ray = new THREE.Raycaster();
  const far = (a: number, y: number, f: number, da: number, dy: number, df: number, most: number) => { ray.set(at(a, y, f), at(da, dy, df)); return Math.min(most, ray.intersectObject(wall, false)[0]?.distance ?? most); };
  const out = l.map(b => { const a = (b.a0 + b.a1) / 2, y = b.y + 2.6; return { half: false, a0: a - Math.min(far(a, y, b.f + 0.08, -1, 0, 0, 9), far(a, y, b.f - 0.6, -1, 0, 0, 9)), a1: a + Math.min(far(a, y, b.f + 0.08, 1, 0, 0, 9), far(a, y, b.f - 0.6, 1, 0, 0, 9)), y0: y - far(a, y, b.f - 0.6, 0, -1, 0, 2.9), y1: y + far(a, y, b.f - 0.6, 0, 1, 0, 1.4), back: b.f - far(a, y, b.f, 0, 0, -1, 3.2) }; }); g.dispose(); mat.dispose(); return out;
}
/** 把房间里的黑胶都换掉。要在给房间配材质之前做；board 是隔板的颜色 */
export function restock(root: THREE.Object3D, board: string) {
  root.updateWorldMatrix(true, true); const R = rng('cd rows'), tint = new THREE.Color(board);
  root.traverse(o => {
    const m = o as THREE.Mesh; if (!m.isMesh || !(m.material as THREE.Material).name.startsWith('spine')) return; const { flip, l } = bays(m), pos: number[] = [], nor: number[] = [], uv: number[] = [], uv1: number[] = [], col: number[] = [], idx: number[] = [];
    const quad = (pts: number[][], n: number[], uvs: number[][], light: [number, number][], c: number[] | number[][]) => { const k = pos.length / 3; pts.forEach((s, i) => { pos.push(...flip ? [-s[2], s[1], s[0]] : [s[0], s[1], s[2]]); nor.push(...flip ? [-n[2], n[1], n[0]] : n); uv.push(...uvs[i]); uv1.push(...light[i]); col.push(...(Array.isArray(c[0]) ? c[i] : c) as number[]); }); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    const hollow = hollows(root, flip, l);
    for (const [n, b] of l.entries()) {
      const raw = fit(b.face); if (!raw) continue; /* 只在黑胶原来占着的范围里取光，出去就是光照图上别的东西了 */ const F: Fit = (a, y) => raw(clamp(a, b.a0 + 0.04, b.a1 - 0.04), clamp(y, b.y + 0.05, b.y + 3.08)), lid0 = fit(b.top), top: Fit | undefined = lid0 && ((a, f) => lid0(clamp(a, b.a0 + 0.04, b.a1 - 0.04), clamp(f, b.f - 2.9, b.f - 0.1))), { half, a0, a1, y0, y1, back } = hollow[n], wide = a1 - a0;
      const front = (x0: number, x1: number, y0: number, y1: number, z: number, u: number[][], c: number[] | number[][]) => { const s = [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]]; quad(s, [0, 0, 1], u, s.map(p => F(p[0], p[1])), c); };
      const lid = (x0: number, x1: number, y: number, z: number, deep: number, u: number[][], c: number[]) => { const s = [[x0, y, z], [x1, y, z], [x1, y, z - deep], [x0, y, z - deep]]; quad(s, [0, 1, 0], u, s.map(p => (top ?? F)(p[0], top ? p[2] : y)), c); };
      const plain = [0, 1, 2, 3].map(() => [(K - 0.5) / K, 0.5]);
      for (const row of [0, 1]) {
        const y = b.y + row * UP, full = row ? 0.7 + R() * 0.3 : 0.86 + R() * 0.14, stop = a0 + wide * (wide < 2.4 ? 1 : full) - 0.03; let x = a0 + 0.03;
        while (x + T <= stop) {
          const k = Math.floor(R() * (K - 1)), z = b.f - R() * 0.05, s = 0.86 + R() * 0.14, c = [s, s, s], /* 下排顶上压着隔板，暗一些 */ d = s * (row ? 0.8 : 0.42), h = row ? s : s * 0.8, u = [[(k + 0.02) / K, 1], [(k + 0.98) / K, 1], [(k + 0.98) / K, 0], [(k + 0.02) / K, 0]], X = x + T - 0.004;
          front(x, X, y, y + TALL, z, u, [c, c, [h, h, h], [h, h, h]]); lid(x, X, y + TALL, z, DEEP, [[(k + 0.02) / K, 0.004], [(k + 0.98) / K, 0.004], [(k + 0.98) / K, 0.01], [(k + 0.02) / K, 0.01]], [d, d, d]);
          // 一排最后那张露出侧面：透过盒子看得见里面的封底
          if (x + T * 2 > stop) { const q = [[X, y, z], [X, y, z - DEEP], [X, y + TALL, z - DEEP], [X, y + TALL, z]]; quad(q, [1, 0, 0], q.map(() => [(k + 0.5) / K, 0.93]), q.map(p => F(p[0], p[1])), [0.5, 0.2, 0.2, 0.5].map(v => [v, v, v])); }
          x += T;
        }
      }
      // 隔板，再加一层内衬：这里原来被黑胶挡着，光照图上是黑的，照着正面的光往里渐暗
      const y = b.y + UP - BOARD, E = flip ? 0.016 : 0.006, G = b.f + 0.03, c = (k: number) => [tint.r * k, tint.g * k, tint.b * k], back_ = Math.max(back + E, b.f - DEEP - 0.35); front(a0, a1, y, y + BOARD - 0.004, G, plain, c(1));
      const pane = (s: number[][], n: number[], k: number[]) => quad(s, n, plain, s.map(p => F(p[0], p[1])), k.map(c)); pane([[a0, y + BOARD - 0.004, G], [a1, y + BOARD - 0.004, G], [a1, y + BOARD - 0.004, back_], [a0, y + BOARD - 0.004, back_]], [0, 1, 0], [0.95, 0.95, 0.4, 0.4]); pane([[a0, y0 + E, b.f], [a1, y0 + E, b.f], [a1, y0 + E, back_], [a0, y0 + E, back_]], [0, 1, 0], [0.8, 0.8, 0.25, 0.25]);
      pane([[a0, y0, back_], [a1, y0, back_], [a1, y1, back_], [a0, y1, back_]], [0, 0, 1], [0.34, 0.34, 0.26, 0.26]); pane([[a0 + E, y0, back_], [a0 + E, y0, b.f], [a0 + E, y1, b.f], [a0 + E, y1, back_]].reverse(), [1, 0, 0], [0.34, 0.7, 0.6, 0.26]); pane([[a1 - E, y0, b.f], [a1 - E, y0, back_], [a1 - E, y1, back_], [a1 - E, y1, b.f]].reverse(), [-1, 0, 0], [0.7, 0.34, 0.26, 0.6]); pane([[a0, y1 - E, back_], [a1, y1 - E, back_], [a1, y1 - E, b.f], [a0, y1 - E, b.f]], [0, -1, 0], [0.2, 0.2, 0.5, 0.5]);
      // 旁边半格放着书：CD 装在一只小隔柜里，补上朝外的顶和右边
      if (half) { const w = a1 + BOARD, h = y1 + BOARD, z = G - 0.004; front(a1, w, y0, h, z, plain, c(1)); front(a0, a1, y1, h, z, plain, c(1)); pane([[a0, h, z], [w, h, z], [w, h, back_], [a0, h, back_]], [0, 1, 0], [0.8, 0.8, 0.3, 0.3]); pane([[w, y0, z], [w, y0, back_], [w, h, back_], [w, h, z]], [1, 0, 0], [0.6, 0.2, 0.25, 0.7]); }
    }
    const g = new THREE.BufferGeometry(), put = (n: string, a: number[], k: number) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); put('position', pos, 3); put('normal', nor, 3); put('uv', uv, 2); put('uv1', uv1, 2); put('color', col, 3); g.setIndex(idx); g.applyMatrix4(m.matrixWorld.clone().invert()); m.geometry.dispose(); m.geometry = g;
  });
}
