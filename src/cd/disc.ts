import * as THREE from 'three';
import { clear } from './clear';
import { headR } from './deck';
import type { Album, Pressing, Side, Track } from '../catalog/types';
import { songOf, titleOf, artistOf } from '../catalog/named';
import { canvasTex } from '../scene/record';
import { FONT, canvas, type Ctx, drawCover, fit, lum, paletteOf, trim } from '../scene/art';
import { deep, hottest, vivid } from '../scene/paper';
import { rng } from '../rng';
import { pierce, type Side as Face } from '../scene/pane';

/** CD 的尺寸（1 = 10 厘米）。盘面从 0.23 起能印，数据从 0.25 到 0.58；0.17 处有一圈叠放用的凸棱 */
export const CD_R = 0.6, CD_SMALL = 0.4, HOLE = 0.075, CD_T = 0.012;
export const cdR = (p: Pick<Pressing, 'cd'>) => p.cd?.small ? CD_SMALL : CD_R;

/** 光盘的彩虹：螺旋的轨道一圈挨一圈，隔 1.6 微米，就是一片光栅。光和视线在半径方向上差多少，决定看见哪几种颜色 */
const GRATING = `
  vec3 cdHue(float w) { vec3 c = 1. - pow(abs((w - vec3(.62, .54, .455)) / vec3(.085, .07, .06)), vec3(2.)); return clamp(c, 0., 1.) + vec3(.22, 0., .3) * clamp(1. - pow(abs((w - .42) / .035), 2.), 0., 1.); }
  vec3 cdRay(vec3 L, vec3 V, vec3 N, vec3 T, float r) {
    vec3 R = normalize(cross(N, T)); float along = dot(L + V, T), across = abs(dot(L + V, R)) * 1.6; float line = exp(-along * along * 26.); vec3 c = vec3(0.);
    for (int n = 1; n < 4; n++) c += cdHue(across / float(n)) / (float(n) * .8 + .2); return c * line * max(dot(N, L), 0.);
  }`;
/** 数据面：一层镜面铝膜，隔着 1.2 毫米的透明塑料看 */
/** 数据写到离中心多远：按这张碟一共多长算，后面再加一分半的收尾；有一首没写时长就当写满了。再往外是光面，没有彩虹 */
export const dataEnd = (l: Track[]) => l.length && !l.some(t => t.assumed) ? headR(totalOf(l) + 90) : 0.58;
function dataSkin(gold: boolean, end: number) {
  const m = new THREE.MeshPhysicalMaterial({ color: gold ? '#e2b24f' : '#d4d6da', metalness: 1, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.03 });
  m.onBeforeCompile = s => {
    s.uniforms.cdEnd = { value: end }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 cdP, cdT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n cdP = position; cdT = normalize(normalMatrix * vec3(-position.z, 0., position.x));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 cdP, cdT; uniform float cdEnd;${GRATING}`)
      // 数据写到哪里，哪里的颜色就深一点：从里往外，写到头有一道看得见的分界
      .replace('#include <map_fragment>', `#include <map_fragment>\n float cdr = length(cdP.xz); diffuseColor.rgb *= 1. - .1 * smoothstep(.249, .251, cdr) * (1. - smoothstep(cdEnd - .001, cdEnd + .001, cdr));`)
      .replace('#include <opaque_fragment>', `
        { vec3 V = normalize(vViewPosition), N = normalize(vNormal), T = normalize(cdT), glow = vec3(0.);
        #if NUM_DIR_LIGHTS > 0
          for (int i = 0; i < NUM_DIR_LIGHTS; i++) glow += cdRay(directionalLights[i].direction, V, N, T, cdr) * directionalLights[i].color;
        #endif
        // 屋里还有窗、灯：三处不动的光，各拉出一道彩虹
        vec3 up = normalize((viewMatrix * vec4(-.55, .62, .56, 0.)).xyz), side = normalize((viewMatrix * vec4(.8, .45, .4, 0.)).xyz), top = normalize((viewMatrix * vec4(.1, .97, -.2, 0.)).xyz);
        glow += (cdRay(up, V, N, T, cdr) + .7 * cdRay(side, V, N, T, cdr) + .6 * cdRay(top, V, N, T, cdr)) * (.35 + .65 * length(irradiance)) * 1.2;
        outgoingLight += glow * .8 * smoothstep(.245, .255, cdr) * (1. - smoothstep(cdEnd - .001, cdEnd + .003, cdr)); }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'cd-data'; return m;
}
/** 盘面的银色：铝膜上盖一层清漆，正反两面的细纹都是一圈圈的，灯在上面拉成从圆心散开的亮带，碟一歪就跟着转，带一点点彩 */
function foilSkin(gold: boolean) {
  const m = new THREE.MeshPhysicalMaterial({ color: gold ? '#dcab48' : '#c9cbce', metalness: 1, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.12 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 cdT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n cdT = normalMatrix * vec3(-position.z, 0., position.x);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 cdT;${GRATING}
      vec3 cdFan(vec3 L, vec3 V, vec3 N, vec3 T) { float a = dot(normalize(L + V), T); return (vec3(exp(-a * a * 26.) + .2 * exp(-a * a * 4.)) + .16 * cdRay(L, V, N, T, 0.)) * smoothstep(-.1, .5, dot(N, L)); }`)
      .replace('#include <opaque_fragment>', `
        { vec3 V = normalize(vViewPosition), N = normalize(vNormal), T = normalize(cdT), glow = vec3(0.);
        #if NUM_DIR_LIGHTS > 0
          for (int i = 0; i < NUM_DIR_LIGHTS; i++) glow += cdFan(directionalLights[i].direction, V, N, T) * directionalLights[i].color * .1;
        #endif
        vec3 up = normalize((viewMatrix * vec4(-.55, .62, .56, 0.)).xyz), side = normalize((viewMatrix * vec4(.8, .45, .4, 0.)).xyz);
        glow += (cdFan(up, V, N, T) + .6 * cdFan(side, V, N, T)) * irradiance * .22;
        outgoingLight += glow * diffuseColor.rgb; }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'cd-foil'; return m;
}
/** 平的一圈，y 朝上；贴图坐标按整张碟的正方形铺 */
function ring(r0: number, r1: number, y: number, up: boolean, R: number, seg = 128) {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = []; for (let i = 0; i <= seg; i++) for (const r of [r0, r1]) { const a = i / seg * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; pos.push(x, y, z); nor.push(0, up ? 1 : -1, 0); uv.push(x / R / 2 + 0.5, 0.5 - z / R / 2); }
  for (let i = 0; i < seg; i++) { const a = i * 2; if (up) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

/** 哪一种印法。按年份：八十年代多是银面单色字，九十年代起整面印色，后来的常常整面是一张图 */
export type Print = 'silver' | 'solid' | 'halves' | 'art';
export function printOf(p: Pressing): Print {
  const y = +/^\d{4}/.exec(p.year)?.[0]! || 1995, R = rng(p.id + 'print')(); if (p.cd?.gold) return 'silver';
  return y < 1990 ? 'silver' : y < 2000 ? R < 0.45 ? 'silver' : R < 0.85 ? 'solid' : 'halves' : R < 0.25 ? 'silver' : R < 0.7 ? 'solid' : R < 0.85 ? 'halves' : 'art';
}
/** 沿着圆弧写一行小字 */
function arc(g: Ctx, text: string, r: number, mid: number, size: number) { g.save(); g.font = `500 ${size}px ${FONT}`; g.textAlign = 'center'; const w = g.measureText(text).width / r; let a = mid - w / 2; for (const c of text) { const k = g.measureText(c).width / r; g.save(); g.rotate(a + k / 2); g.fillText(c, 0, -r); g.restore(); a += k; } g.restore(); }
/** 盘面上印的。没有真照片时照资料画：专辑名、艺人、曲目、厂牌、编号，不仿哪一家的图案。透明的地方露出银面 */
export function drawDisc(a: Album, p: Pressing, k = 0, cover?: CanvasImageSource): HTMLCanvasElement {
  const S = 1024, [c, g] = canvas(S), h = S / 2, small = !!p.cd?.small, kind = cover || a.palette ? printOf(p) : 'silver', pal = paletteOf(a), ts = p.sides[k * 2]?.tracks ?? [], n = Math.ceil(p.sides.length / 2), inner = 0.23 / cdR(p) * h, edge = 0.978 * h;
  const hot = hottest(pal), field = vivid(hot) > 40 ? hot : pal[0], R = rng(p.id + 'ink'); let ink = '#1a1a1c';
  g.save(); g.translate(h, h); g.beginPath(); g.arc(0, 0, edge, 0, Math.PI * 2); g.arc(0, 0, inner, 0, Math.PI * 2, true); g.clip();
  if (kind === 'solid') { g.fillStyle = field; g.fillRect(-h, -h, S, S); ink = lum(field) > 0.5 ? '#161616' : '#f6f3ea'; }
  else if (kind === 'halves') { g.fillStyle = field; g.fillRect(-h, -h, S, S * 0.47); ink = '#17181a'; }
  else if (kind === 'art') { if (cover) g.drawImage(cover, -h, -h, S, S); else { g.translate(-h, -h); drawCover(g, S, a, true); g.translate(h, h); } g.fillStyle = 'rgba(0,0,0,.34)'; g.fillRect(-h, -h, S, S); ink = '#fbf8f0'; }
  else ink = R() < 0.55 ? '#1a1a1c' : deep(field, 0.2);
  g.restore(); g.save(); g.translate(h, h); g.fillStyle = kind === 'halves' && lum(field) < 0.5 ? '#f8f5ee' : ink; g.textBaseline = 'alphabetic'; g.textAlign = 'center';
  // 上半边：专辑名和艺人；中孔两边写张数和编号；下半边曲目
  const title = titleOf(a), who = artistOf(a.artist), top = small ? 0.62 : 0.66; fit(g, trim(g, title, 9e9), h * 1.12, h * 0.15, 700); let size = parseFloat(/([\d.]+)px/.exec(g.font)![1]); if (size < h * 0.07) { size = h * 0.07; g.font = `700 ${size}px ${FONT}`; } g.fillText(trim(g, title, h * 1.2), 0, -h * top + size * 0.2);
  g.font = `500 ${h * 0.066}px ${FONT}`; g.fillText(trim(g, who, h * 1.3), 0, -h * top + size * 0.2 + h * 0.1); g.fillStyle = ink; g.font = `600 ${h * 0.048}px ${FONT}`; g.textAlign = 'left'; g.fillText(trim(g, p.catno, h * 0.5), -h * 0.92, h * 0.02); g.textAlign = 'right'; g.fillText(n > 1 ? `DISC ${k + 1}` : trim(g, p.label.split(', ')[0], h * 0.48), h * 0.92, h * 0.02);
  g.textAlign = 'center'; const rows = ts.slice(0, small ? 5 : 14), two = rows.length > 7, line = h * (two ? 0.052 : 0.058), y0 = h * 0.5; g.font = `500 ${line * 0.8}px ${FONT}`; const half = two ? Math.ceil(rows.length / 2) : rows.length;
  rows.forEach((t, i) => { const col = two && i >= half ? 1 : 0, y = y0 + (i - col * half) * line, room = Math.sqrt(Math.max(0, (h * 0.95) ** 2 - (y + line * 0.3) ** 2)); const s = trim(g, `${i + 1}  ${songOf(t.title)}`, two ? room * 0.92 : room * 1.7); if (two) { g.textAlign = col ? 'left' : 'right'; g.fillText(s, col ? h * 0.03 : -h * 0.03, y); } else g.fillText(s, 0, y); });
  g.textAlign = 'center'; const law = [p.label.split(', ')[0], p.year.slice(0, 4), p.country ? `Made for ${p.country}` : ''].filter(Boolean).join('  ·  '); if (law) { g.globalAlpha = 0.75; g.rotate(Math.PI); arc(g, law, h * 0.905, 0, h * 0.036); }
  g.restore(); return c;
}
/** 实拍的盘面照片：找到碟在照片里的圆，裁成满满一张 */
export interface DiscKit { group: THREE.Group; top: THREE.Mesh }
/** 一张 CD，盘面朝 +y，圆心在原点 */
export function buildDisc(a: Album, p: Pressing, k: number, cover?: CanvasImageSource, photo?: HTMLCanvasElement): THREE.Group {
  const root = new THREE.Group(), R = cdR(p), H = CD_T / 2, gold = !!p.cd?.gold, put = (geo: THREE.BufferGeometry, m: THREE.Material, y = 0) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.castShadow = o.receiveShadow = true; root.add(o); return o; };
  /* 碟边侧对着镜头，深度算不准，会从纸套、封面上漏出一圈亮点：往后让一让 */ const hub = clear(0.24, { color: '#b9c5ca', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }), foil = foilSkin(gold);
  // 上面：铝膜（里圈一窄条能看见），再印一层
  put(ring(0.222, R - 0.012, H, true, R), foil); const print = photo ? canvasTex(photo) : canvasTex(drawDisc(a, p, k, cover)), ink = new THREE.MeshPhysicalMaterial({ map: print, transparent: true, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.18, specularIntensity: 0.7 }), top = put(ring(0.222, R - 0.012, H + 0.0006, true, R), ink); top.castShadow = false; top.renderOrder = 1;
  // 下面：数据面
  put(ring(0.222, R - 0.012, -H, false, R), dataSkin(gold, dataEnd(p.sides[k * 2]?.tracks ?? [])));
  // 透明塑料：中间一圈、外沿一圈，叠放用的凸棱
  for (const up of [true, false]) { put(ring(HOLE, 0.222, (up ? 1 : -1) * H, up, R), hub).castShadow = false; put(ring(R - 0.012, R, (up ? 1 : -1) * H, up, R), hub).castShadow = false; }
  put(new THREE.CylinderGeometry(R, R, CD_T, 128, 1, true), hub).castShadow = false; put(new THREE.CylinderGeometry(HOLE, HOLE, CD_T, 48, 1, true), hub).castShadow = false; const rib = put(new THREE.TorusGeometry(0.17, 0.003, 6, 72), hub, -H); rib.rotation.x = Math.PI / 2; rib.castShadow = false;
  const skin = () => pierce(new THREE.MeshPhysicalMaterial({ roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.18, specularIntensity: 0.7 }), true), tag: Face = { mesh: top, w: R * 2, at: new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, H + 0.001, 0), skin, gap: 0.222 / R / 2 };
  root.userData = { half: H, glows: [], rims: [], tags: [tag, undefined], r: R }; return root;
}
/** 盒子里歌词本、封底要用的：一共多长 */
export const totalOf = (l: Track[]) => l.reduce((n, t) => n + t.duration, 0), sidesOf = (p: Pressing): Side[] => p.sides.filter((_, i) => i % 2 === 0);
