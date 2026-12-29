import * as THREE from 'three';
import { daylight, hourNow, type Light } from './day';
import type { Stain } from './stain';
import { WHITE } from './grade';
import { laid, model, picture, tile } from './models';
import scales from '../models/rooms.json';
import type { RoomSpec } from './rooms';
import { CD } from '../medium';

/**
 * 听音室。模型和光照都是提前用 Blender 做好、烤好的（`tools/models/room.py`）：
 * 窗光、吊灯、落地灯各一张光照图，这里只按钟点调三者的亮度和颜色再加起来，手机也跑得动。
 */
/** 镜头能待的范围：墙内、桌面以上 */
export const INSIDE = new THREE.Box3(new THREE.Vector3(-15.6, 0.3, -3.05), new THREE.Vector3(18.3, 18.6, 30.4));
/** 镜头要绕开的：窗边的绿植、桌上高的摆设、吊灯 */
export const shy = (r: RoomSpec) => ({ boxes: r.tall.map(b => new THREE.Box3(new THREE.Vector3(...b.slice(0, 3) as [number, number, number]), new THREE.Vector3(...b.slice(3) as [number, number, number]))), lantern: new THREE.Sphere(new THREE.Vector3(4.4, 14.4, 6.8), r.lantern) });
/** 能点的东西：吊灯、落地灯是灯，柜子里的唱片是去选片。只有形状，看不见 */
export function roomSpots(r: RoomSpec): THREE.Object3D[] {
  const g = new THREE.MeshBasicMaterial({ visible: false }), add = (id: string, geo: THREE.BufferGeometry, x: number, y: number, z: number) => { const m = new THREE.Mesh(geo, g); m.position.set(x, y, z); m.userData.hit = id; m.updateMatrixWorld(); return m; };
  return [add('lamp', new THREE.SphereGeometry(r.lantern, 16, 12), 4.4, 14.4, 6.8), add('lamp', new THREE.CylinderGeometry(1.8, 2, 3.4, 16), 14.6, 6.7, 22.6), ...r.id === 'walnut' ? [add('lamp', new THREE.SphereGeometry(0.8, 16, 12), -4.75, 1.8, -2.15)] : [], ...r.shelf.map(([x, w, y, z]) => add('shelf', new THREE.PlaneGeometry(w, 3.3), x, y, z))];
}
const v3 = () => ({ value: new THREE.Vector3() });
/** 整面墙、从地板到天花板的一整条，顶端可能就在镜头那个平面上：投影出去远得没边，中间的深度和颜色就算不准，会透过桌子显出来，或者黑掉一块。长过 max 的边对半切，短的不动；一条边怎么切只看它自己多长，两边的三角形对得上，不会裂开 */
export function dice(m: THREE.Mesh, max: number): THREE.BufferGeometry {
  const g = m.geometry, at = Object.entries(g.attributes), pos = g.attributes.position, ix = g.index, n = ix ? ix.count : pos.count, P: THREE.Vector3[] = [], tris: number[] = []; m.updateWorldMatrix(true, false); /* 模型文件写着外框多大：整件都没 max 长的不用一条条边量 */ const ball = g.boundingSphere; if (ball && ball.radius * 2 * m.matrixWorld.getMaxScaleOnAxis() <= max) return g;
  for (let i = 0; i < pos.count; i++) P.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld));
  const id = (j: number) => ix ? ix.getX(j) : j, gap = (a: number, b: number) => P[a].distanceTo(P[b]); let long = false; for (let i = 0; i < n && !long; i += 3) long = Math.max(gap(id(i), id(i + 1)), gap(id(i + 1), id(i + 2)), gap(id(i + 2), id(i))) > max; if (!long) return g;
  const out = at.map(([, a]) => { const v: number[] = []; for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) v.push(a.getComponent(i, k)); return v; }), mids = new Map<string, number>();
  const mid = (a: number, b: number) => { const key = a < b ? `${a} ${b}` : `${b} ${a}`; let h = mids.get(key); if (h === undefined) { h = P.length; mids.set(key, h); P.push(P[a].clone().lerp(P[b], 0.5)); at.forEach(([, t], i) => { for (let k = 0, z = t.itemSize; k < z; k++) out[i].push((out[i][a * z + k] + out[i][b * z + k]) / 2); }); } return h; };
  const cut = (a: number, b: number, c: number): void => { const ab = gap(a, b), bc = gap(b, c), ca = gap(c, a), far = Math.max(ab, bc, ca); if (far <= max) { tris.push(a, b, c); return; } if (far > ab) return far === bc ? cut(b, c, a) : cut(c, a, b); const h = mid(a, b); cut(a, h, c); cut(h, b, c); };
  for (let i = 0; i < n; i += 3) cut(id(i), id(i + 1), id(i + 2));
  const d = new THREE.BufferGeometry(); at.forEach(([k, a], i) => d.setAttribute(k, new THREE.Float32BufferAttribute(out[i], a.itemSize))); d.setIndex(tris); g.dispose(); return d;
}
export type Look = { map?: string; color?: string; rough?: number; metal?: number; /** 木纹、织物深的地方更粗糙 */ grain?: number; bump?: number; double?: boolean; /** 小东西：在光照图上只占一点点，读模糊的那几级会混进隔壁的颜色 */ small?: boolean; /** 透明玻璃：本身几乎看不见，只有反光 */ clear?: number; /** 灯从背后照过来时透出多少颜色 */ thru?: number };
const LOOKS: Record<string, Look> = {
  wall: { color: '#eae6dd', rough: 0.95 }, slat: { map: 'oak', rough: 0.6 }, trim: { color: '#f3f1eb', rough: 0.42 }, ceil: { color: '#f4f2ed', rough: 1 }, floor: { map: 'floor', rough: 0.5, grain: 0.7 }, oak: { map: 'oak', rough: 0.46, grain: 0.6 }, inside: { map: 'oak', color: '#cdbfae', rough: 0.7 }, dark: { color: '#1b1c1e', rough: 0.42 }, spine: { map: 'spines', rough: 0.6 },
  wool: { map: 'rug', color: '#f4eee0', rough: 1, double: true }, cloth: { map: 'cloth', color: '#8f9a86', rough: 1 }, linen: { map: 'cloth', color: '#d9cdb6', rough: 1 }, leaf: { map: 'leaf', color: '#547a47', rough: 0.34, double: true, small: true }, clay: { color: '#b9a48c', rough: 0.85, small: true }, soil: { color: '#2b241d', rough: 1 }, art: { map: 'art', rough: 0.75 }, /* 刷成另一种颜色的那半截墙 */ band: { map: 'plaster', rough: 0.95 }, brass: { color: '#c09a5a', metal: 1, rough: 0.28 }, white: { color: '#efece5', rough: 0.45, small: true },
  bottle: { color: '#ffffff', rough: 0.07, small: true }, wine: { color: '#ffffff', rough: 0.05, small: true }, glass: { color: '#ffffff', rough: 0.03, small: true, clear: 0.1 }, iron: { color: '#6d6a66', metal: 0.75, rough: 0.5, small: true }, tile: { color: '#ffffff', rough: 0.16, small: true },
};

export interface Room { root: THREE.Group; /** 桌子后面那面墙上一点在光照图里的位置 */ wallUv(x: number, y: number): [number, number]; /** 挂上墙的东西用的材质：光读墙上那一处 */ skin(k: Look, map?: THREE.Texture): THREE.Material; /** 给反射环境用的一份：同样的形体，最省的材质，窗按真实亮度 */ mirror: THREE.Group; /** 墙上这一处的光是什么颜色（最亮的一路算 1），给贴不进 3D 的封面调色用 */ tone(x: number, y: number): [number, number, number]; light(l: Light, on: number, bulb?: number): void; dispose(): void; /** 窗和灯比白墙亮多少倍：给眼睛看时压低，给反射用时放开 */ expose(k: number): void }

/** 这间房用到哪些平铺贴图 */
export const roomTiles = (r: RoomSpec) => { const all = { ...LOOKS, ...Object.fromEntries(Object.entries(r.looks).map(([k, v]) => [k, { ...LOOKS[k], ...v }])) }, has = (k: string) => k === 'leaf' ? !['white', 'night', 'brick'].includes(r.id) : k === 'slat' ? r.id === 'night' : true; return [...new Set(['cloth', 'outside', r.view?.[0] ?? '', ...Object.keys(all).filter(has).map(k => all[k].map ?? '')])].filter(n => n && !(CD && n === 'spines')); };
/** CD 这边柜子里那块隔板的颜色，跟着柜子 */
const BOARDS: Record<string, string> = { oak: '#c8b18f', walnut: '#5a3a26', white: '#e8e7e3', night: '#2c2521', brick: '#1d1e20', tatami: '#caa777', pastel: '#a9c3ab' };
export async function loadRoom(stain: Stain, spec: RoomSpec): Promise<Room> {
  const scale = (scales as Record<string, { day: number; lamp: number; floor: number }>)[spec.id], files: Record<string, THREE.Texture> = {}; for (const n of roomTiles(spec)) files[n] = tile(n);
  const bake = async (n: string, later = false) => { const t = await picture(`room-${spec.id}-${n}`, false, later); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }, none = Object.assign(new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1), { needsUpdate: true });
  // 白天不开灯，灯光那两张开场后再取
  const night = spec.night || daylight(hourNow()).lamp > 0, lit = (later: boolean) => Promise.all([bake('lamp', later), bake('floor', later)]);
  const [{ scene }, day, lamps] = await Promise.all([model('room-' + spec.id, false), bake('day'), night ? lit(false) : [none, none]]); if (CD) { const { restock, spines } = await import('../cd/rack'); files.spines = spines(); restock(scene, BOARDS[spec.id] ?? '#2b2622'); }
  const u = { bakeDay: { value: day }, bakeLamp: { value: lamps[0] as THREE.Texture }, bakeFloor: { value: lamps[1] as THREE.Texture }, dayC: v3(), lampC: v3(), floorC: v3(), sun: { value: 0 }, dusk: { value: 0 }, win: v3(), ambient: v3(), glowA: v3(), glowB: v3(), boost: { value: 1 }, veil: { value: new THREE.Color(spec.curtain) }, deskLo: { value: new THREE.Vector3(...spec.desk.slice(0, 3) as [number, number, number]) }, deskHi: { value: new THREE.Vector3(...spec.desk.slice(3) as [number, number, number]) } };
  const BAKED = `uniform sampler2D bakeDay, bakeLamp, bakeFloor; uniform vec3 dayC, lampC, floorC; varying vec2 vBake;
    // 压缩过的光照图在平滑的墙上有一格格的色阶：平的地方读模糊几级的，有明暗边界的地方读原图
    vec3 tap(sampler2D t) { vec3 a = textureLod(t, vBake, 0.).rgb, b = textureLod(t, vBake, 3.6).rgb, d = abs(a - b); return mix(b, a, smoothstep(.007, .018, max(d.r, max(d.g, d.b)))); }
    vec3 baked() { vec3 a = tap(bakeDay), b = tap(bakeLamp), c = tap(bakeFloor); return a * a * dayC + b * b * lampC + c * c * floorC; }`;
  const VERT = `attribute vec2 uv1; varying vec2 vBake;`;
  // 普通材质：漫反射全用烤好的光，主光只管影子和日光；高光仍取自反射环境，暗角里的高光压掉
  const make = (name: string, k: Look, near: boolean, map?: THREE.Texture) => {
    const m = new THREE.MeshStandardMaterial({ color: k.color ?? '#ffffff', ...(map ? { map } : k.map ? { map: files[k.map] } : {}), roughness: k.rough ?? 0.8, metalness: k.metal ?? 0, vertexColors: true, dithering: true, side: k.double ? THREE.DoubleSide : THREE.FrontSide, ...(k.clear ? { transparent: true, depthWrite: false } : {}) }); m.name = name; m.userData.stain = true;
    // 柜子的隔板和里面唱片的侧面正好和视线平行时，深度算不准，会从桌面里透出一条线：越斜的面越往后推
    if (near && name || !CD && name.startsWith('spine')) { m.polygonOffset = true; m.polygonOffsetFactor = 2; m.polygonOffsetUnits = 1; }
    // 墙的上沿和窗台面齐平，不让一步会互相抢像素，窗台上多出一排小点
    if (name === 'wall') { m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = 1; }
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u); stain.room(s, near); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT).replace('#include <uv_vertex>', '#include <uv_vertex>\nvBake = uv1;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + (k.small ? BAKED.replace('vBake, 3.6', 'vBake, .8') : BAKED)).replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nvec3 bk = baked(); irradiance = bk * PI; radiance *= smoothstep(0., .22, dot(bk, vec3(.33)));').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' + (k.grain ? `\nroughnessFactor = clamp(roughnessFactor + (.42 - dot(sampledDiffuseColor.rgb, vec3(.33))) * ${k.grain.toFixed(2)}, .2, 1.);` : ''));
    };
    const thru = near ? 0 : k.thru ?? 0, more = m.onBeforeCompile; if (k.clear || thru) m.onBeforeCompile = (s, r) => {
      more.call(m, s, r); // 玻璃：反光有多亮就有多不透明；酒瓶：灯带在背后，瓶身中间透得最多
      if (k.clear) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `vec3 shine = totalSpecular; float edge = ${k.clear.toFixed(3)} + .5 * pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.5), veiled = clamp(max(shine.r, max(shine.g, shine.b)) + edge, 0., 1.); outgoingLight = (shine + totalDiffuse * edge * .55) / veiled; diffuseColor.a = veiled;\n#include <opaque_fragment>`);
      if (thru) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 glowB;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\nfloat thick = pow(abs(dot(normal, normalize(vViewPosition))), 1.9); totalEmissiveRadiance += diffuseColor.rgb * mix(diffuseColor.rgb, vec3(1.), .25) * glowB * ${thru.toFixed(2)} * thick;`).replace('#include <opaque_fragment>', 'outgoingLight -= totalDiffuse * (.92 - .5 * thick);\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => `room${near}${k.grain ?? ''}${k.small ?? ''}${k.clear ?? ''}/${thru}`; return m;
  };
  const flat = (frag: string, side: THREE.Side = THREE.FrontSide) => new THREE.ShaderMaterial({ uniforms: u, side, vertexShader: 'varying vec3 vP, vN; varying vec2 vUv2; void main() { vP = position; vN = normal; vUv2 = uv; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 win, ambient, glowA, glowB; uniform float boost; varying vec3 vP, vN; varying vec2 vUv2; uniform vec3 veil; ${frag} gl_FragColor = vec4(c, 1.); #include <tonemapping_fragment>\n#include <colorspace_fragment>\n }`.replace('; #include', ';\n#include') });
  // 纱帘：背后有窗的地方透光，窗框是淡淡的影子；褶子朝哪边决定透多少
  const curtain = flat(`void main() { vec3 n = normalize(vN); float fold = .4 + .6 * abs(n.x), in1 = smoothstep(-3.4, .4, vP.y) * smoothstep(16.2, 15.2, vP.y) * smoothstep(1.4, 3., vP.z) * smoothstep(18.2, 16.8, vP.z);
    float bar = 1. - .34 * (smoothstep(.55, .15, abs(vP.z - 9.8)) + smoothstep(.45, .1, abs(vP.y - 4.2)) + smoothstep(.45, .1, abs(vP.y - 9.9))); vec3 c = veil * (win * boost * fold * (.13 + .87 * in1 * bar) * .5 + ambient * vec3(1.12, 1.02, .9) * (.75 + .35 * n.x) * fold);`, THREE.DoubleSide);
  // 纸灯笼、灯罩：关着是纸，开着从里面亮
  const paper = flat(`void main() { vec3 n = normalize(vN); float rib = .9 + .1 * sin(vP.y * 32.), f = pow(max(0., abs(dot(n, normalize(cameraPosition - vP)))), .6); vec3 c = vec3(.95, .92, .86) * (ambient * (.75 + .25 * n.x) + glowA * boost * (.55 + .5 * f)) * rib;`), shade = flat(`uniform sampler2D weave; void main() { float y = (vP.y - 5.2) / 3., t = .42 + .72 * texture2D(weave, vUv2 * vec2(8. / 3., 2.3)).r; vec3 n = normalize(vN); vec3 c = vec3(.92, .87, .76) * t * (ambient * (.80 - .24 * n.x - .10 * n.z) * (.92 + .08 * y) + glowB * boost * (.35 + .9 * exp(-pow((y - .45) * 2., 2.))));`); shade.uniforms = { ...u, weave: { value: files.cloth } };
  // 乳白玻璃灯：吊着的跟吊灯一组，放在桌上的跟落地灯一组
  const globe = flat(`void main() { vec3 n = normalize(vN); float f = pow(max(0., abs(dot(n, normalize(cameraPosition - vP)))), .5); vec3 c = vec3(.95, .93, .88) * (ambient * (.8 + .2 * n.y) + (vP.y > 8. ? glowA : glowB) * boost * (.55 + .6 * f));`, THREE.DoubleSide);
  // 窗外的楼在 20 米开外：顺着视线再往外走 20 米取图，换个角度看，窗框和对面的楼会错开。图上 2 像素一格，第 330 行是窗里 5 格高的地方；下面三分之一是夜里亮着的窗
  const outside = flat(`uniform sampler2D pic; uniform float dusk; void main() { vec3 d = vP - cameraPosition, p = cameraPosition + d * (1. + 200. / max(.5, -d.x)); float row = clamp(340. - p.y * 2., 2., 506.), x = -p.z / 512.;
    vec3 c = texture2D(pic, vec2(x, row / 768.)).rgb * win * boost * 1.1 + texture2D(pic, vec2(x, (513. + row * .5) / 768.)).r * vec3(1., .62, .27) * dusk * .8;`); outside.uniforms = { ...u, pic: { value: files.outside } };
  // 灯带：藏着的，只看得见一条亮边
  const led = flat('void main() { vec3 c = vec3(1., .80, .56) * (ambient * .35 + glowB * boost * 1.1);');
  // 烛火：根部发蓝，往上由白到橙
  const flame = flat('void main() { float h = clamp((vP.y - 1.76) / .46, 0., 1.), f = pow(abs(dot(normalize(vN), normalize(cameraPosition - vP))), .8); vec3 c = mix(mix(vec3(1., .42, .10), vec3(1., .86, .56), f), vec3(.35, .45, .9), smoothstep(.22, 0., h) * .5) * (ambient.r * 1.3 + glowB.r * boost * .8 + .15);');
  // 后墙上开的窗：院子就在墙外几步，海在很远的地方。取图的办法同上，看出去那条线和眼睛一样高
  const [pic, far, pk] = spec.view ?? ['', 0, 0], view = flat(`uniform sampler2D pic; uniform float dusk; void main() { vec3 d = vP - cameraPosition, p = cameraPosition + d * (1. + ${far.toFixed(1)} / max(.5, -d.z)); float dn = (5. - p.y) * ${pk.toFixed(2)}, row = dn > 0. ? 330. + 176. * (1. - exp(-dn / 176.)) : max(330. + dn, 2.), x = p.x * ${pk.toFixed(2)} / 1024. + .37;
    vec3 c = texture2D(pic, vec2(x, row / 768.)).rgb * win * boost * .92 + texture2D(pic, vec2(x, (513. + row * .5) / 768.)).r * vec3(1., .72, .42) * dusk * .7;`, THREE.DoubleSide); view.uniforms = { ...u, pic: { value: files[pic] ?? null } };
  const mats: Record<string, THREE.Material> = { curtain, paper, shade, outside, globe, led, view, flame }, root = scene, mirror = new THREE.Group(), cheap: Record<string, THREE.Material> = {};
  const soft = (name: string, k: Look) => new THREE.ShaderMaterial({ uniforms: { ...u, map: { value: k.map ? files[k.map] : null }, tint: { value: new THREE.Color(k.color ?? '#ffffff') } }, side: k.double ? THREE.DoubleSide : THREE.FrontSide, vertexColors: true, defines: k.map ? { USE_PIC: 1 } : {},
    vertexShader: `${VERT} varying vec2 vU; varying vec3 vC; void main() { vBake = uv1; vU = uv; vC = color.rgb; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: `${BAKED} uniform sampler2D map; uniform vec3 tint; varying vec2 vU; varying vec3 vC; void main() { vec3 a = tint * vC;\n#ifdef USE_PIC\na *= texture2D(map, vU).rgb;\n#endif\ngl_FragColor = vec4(a * baked(), 1.); }`, name });
  // 墙是一整块平面：由三个角推出任何一点在光照图上的位置
  let wallUv: Room['wallUv'] = () => [0, 0];
  root.traverse(o => {
    const m = o as THREE.Mesh; if (!m.isMesh || (m.material as THREE.Material).name !== 'wall-n') return; m.updateWorldMatrix(true, false); const p = m.geometry.attributes.position, t = m.geometry.attributes.uv1, at = [...Array(p.count).keys()].map(i => ({ v: new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld), u: t.getX(i), w: t.getY(i) })), a = at[0], b = at.reduce((q, x) => Math.abs(x.v.x - a.v.x) - Math.abs(x.v.y - a.v.y) > Math.abs(q.v.x - a.v.x) - Math.abs(q.v.y - a.v.y) ? x : q), c = at.reduce((q, x) => Math.abs(x.v.y - a.v.y) - Math.abs(x.v.x - a.v.x) > Math.abs(q.v.y - a.v.y) - Math.abs(q.v.x - a.v.x) ? x : q);
    wallUv = (x, y) => { const i = (x - a.v.x) / (b.v.x - a.v.x), j = (y - a.v.y) / (c.v.y - a.v.y); return [a.u + (b.u - a.u) * i + (c.u - a.u) * j, a.w + (b.w - a.w) * i + (c.w - a.w) * j]; };
  });
  root.traverse(o => {
    const m = o as THREE.Mesh; if (!m.isMesh) return; const id = (m.material as THREE.Material).name, near = id.endsWith('-n'), base = id.replace(/-n$/, ''), k = LOOKS[base] && { ...LOOKS[base], ...spec.looks[base] }; if (!k && !mats[id]) throw new Error('没有这种材质：' + id); m.geometry = dice(m, 8);
    const n = new THREE.Mesh(m.geometry, k ? cheap[base] ??= soft(base, k) : mats[id]); m.updateWorldMatrix(true, false); n.matrixAutoUpdate = false; n.matrix.copy(m.matrixWorld); mirror.add(n);
    m.material = mats[id] ??= make(id, k, near); m.receiveShadow = !!k; m.castShadow = near && base !== 'glass' && base !== 'wall' && base !== 'band' && base !== 'slat' && base !== 'spine'; m.matrixAutoUpdate = false; m.updateMatrix(); m.userData.room = true;
  });
  let gone = false; if (!night) void laid().then(() => lit(true)).then(([a, b]) => { if (gone) { a.dispose(); b.dispose(); return; } u.bakeLamp.value = a; u.bakeFloor.value = b; none.dispose(); }, () => {});
  const set = (t: { value: THREE.Vector3 }, c: THREE.Color, k: number) => t.value.set(c.r, c.g, c.b).multiplyScalar(k), warm = new THREE.Color('#ffddb6'), warmer = new THREE.Color('#ffcd98'), tmp = new THREE.Color(), gain = spec.gain ?? 1;
  // 光照图上那一小块的平均，用到时读一次
  const dabs = new Map<string, number[]>(), dab = (t: THREE.Texture, [x, y]: [number, number]) => {
    const im = t.image as HTMLImageElement | { width: number }, k = `${t.uuid} ${x.toFixed(2)} ${y.toFixed(2)}`; let v = dabs.get(k); if (v) return v; if (im.width < 9) return [0, 0, 0];
    const c = document.createElement('canvas'), g = (c.width = c.height = 1, c.getContext('2d')!), w = im.width, h = (im as HTMLImageElement).height, r = w / 64; g.imageSmoothingQuality = 'high'; g.drawImage(im as HTMLImageElement, x * w - r, (t.flipY ? 1 - y : y) * h - r, r * 2, r * 2, 0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; dabs.set(k, v = [d[0] / 255, d[1] / 255, d[2] / 255]); return v;
  };
  return { root, mirror, wallUv, tone(x, y) { const at = wallUv(x, y), l = ([[day, u.dayC], [u.bakeLamp.value, u.lampC], [u.bakeFloor.value, u.floorC]] as const).map(([t, c]) => [dab(t, at), c.value.toArray()]), v = [0, 1, 2].map(i => l.reduce((n, [d, c]) => n + d[i] ** 2 * c[i], 0) * WHITE[i]), top = Math.max(...v, 1e-6); return v.map(n => (n / top) ** (1 / 2.2)) as [number, number, number]; }, skin: (k, map) => make('', k, true, map), dispose() { for (const t of [day, none, u.bakeLamp.value, u.bakeFloor.value]) t.dispose(); gone = true; root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); for (const m of Object.values(cheap)) m.dispose(); root.removeFromParent(); mirror.removeFromParent(); }, expose(k) { u.boost.value = k; }, light(l, on, bulb = 0) {
    // 关灯：夜里只灭灯，留着窗外的月光；白天等于拉上窗帘
    const out = on + (1 - on) * l.lamp, day = l.winI / 9 * out, lamp = Math.max(l.lamp, bulb * 0.75) * Math.max(0, (on - 0.035) / 0.965), moon = 1 + l.lamp * 0.6; tmp.copy(l.win).lerp(new THREE.Color('#ffffff'), 0.4);
    set(u.dayC, tmp, scale.day * day * 1.04 * moon * (spec.bright ?? 1)); set(u.lampC, warm, scale.lamp * lamp * 0.78 * gain); set(u.floorC, warmer, scale.floor * lamp * 1.25 * gain); u.sun.value = spec.sheer ? 0 : (1 - l.lamp) * on; u.dusk.value = l.lamp;
    set(u.win, l.win, day * 1.5); set(u.ambient, tmp, day * 0.85); u.ambient.value.addScaledVector(new THREE.Vector3(warm.r, warm.g, warm.b), lamp * 0.28); set(u.glowA, warm, lamp * 2.2); set(u.glowB, warmer, lamp * 1.9);
  } };
}
