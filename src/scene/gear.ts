import { tile, type Look } from './models';

/** 每个场景自带的功放和音箱，都照真实型号做。形体在 `tools/models/gear.py`（→ `src/models/hf-场景.glb`），这里是材质、摆在哪儿、线从哪儿走。
 *  尺寸照厂家资料；资料没写的细部照型号的样子做，没有对照实物照片 */
type V3 = [number, number, number];
type Paint = Omit<Look, 'map'> & { /** 平铺贴图的名字 */ map?: 'oak' | 'walnut' | 'cloth' };
export interface GearSpec {
  /** 场景面板里写的型号 */ amp: string; speaker: string;
  /** 功放摆在桌上哪儿 */ at: [x: number, z: number]; /** 音量旋钮在功放上的位置 */ knob: V3; /** 手能抓的那一块 */ grab: V3; /** 不是旋钮：一点红灯沿着刻度走这么远（B&O） */ slide?: number;
  /** 两只音箱的 x、共用的 z、底面多高：落地的站在地上 */ pair: [left: number, right: number, z: number, y: number]; /** 音箱多大：半宽、高、半深 */ size: V3;
  /** 接触影子：功放的 [中心 x, 中心 z, 宽, 深]，音箱的 [宽, 深] */ under: [number, number, number, number][]; foot: [number, number];
  /** 音箱背后接线柱的高度、背面的 z、两根离多远 */ term: V3;
  /** 功放背面：z、音箱线从哪几个 x 出来、多高，信号线插哪儿 */ rear: { z: number; out: number[]; y: number; in: number };
  /** 表头：每只的中心、大小，画哪一种 */ meters?: { at: V3; w: number; h: number; face: 'mc' | 'lux' }[]; /** 调谐刻度盘 */ dial?: { at: V3; w: number; h: number };
  looks: Record<string, Paint>;
}
const FLOOR = -6.6, metal = (color: string, roughness = 0.34, brush = true): Paint => ({ color, metalness: 1, roughness, brush }), flat = (color: string, roughness = 0.6): Paint => ({ color, roughness }), glow = (color: string, k: number): Paint => ({ color: '#200', emissive: color, emissiveIntensity: k });
/** 几套共用的 */
const BASE: Record<string, Paint> = { rubber: flat('#151516', 0.62), dark: flat('#141516'), black: { color: '#17181a', metalness: 0.35, roughness: 0.36 }, steel: metal('#e4e6e6', 0.14, false), brass: metal('#c9a052', 0.24, false), rim: metal('#8d9192'), guide: flat('#1f2022', 0.42), red: flat('#b5322a', 0.4), white: flat('#efefeb', 0.3), ink: flat('#26241f'), inkl: flat('#e4ded0'), inkb: flat('#c9c6bd'), dome: { color: '#34373a', roughness: 0.42, metalness: 0.2 }, led: glow('#ff3a2a', 2.6), cap: flat('#232426', 0.5), cone: flat('#2c2d2f', 0.8), frame: flat('#1a1b1d', 0.45) };
const wood = (map: 'oak' | 'walnut', color: string, roughness = 0.46): Paint => ({ map, color, roughness, clearcoat: 0.12, clearcoatRoughness: 0.4 });

export const GEAR: Record<string, GearSpec> = {
  oak: {
    amp: 'Rega Brio', speaker: 'DALI Oberon 1', at: [-3.55, -0.3], knob: [0.72, 0.45, 1.712], grab: [0.8, 0.7, 0.5], pair: [-7.1, 7.8, -1.75, 0], size: [0.81, 2.74, 1.19], under: [[0, -0.08, 3.1, 4.6]], foot: [2.6, 3.4], term: [0.75, -1.18, 0.12], rear: { z: -1.91, out: [-0.86, -0.7, -0.5, -0.34], y: 0.45, in: 0.12 },
    looks: { shell: { color: '#232426', metalness: 0.55, roughness: 0.5 }, face: { color: '#191a1c', roughness: 0.3, clearcoat: 0.3, clearcoatRoughness: 0.3 }, knob: metal('#3a3b3e', 0.3), wood: wood('oak', '#efe6dc'), baffle: flat('#dcdad5', 0.5), fibre: flat('#4c2f25', 0.85), rim: flat('#e8e6e1', 0.4), guide: flat('#d2d0cb', 0.45) },
  },
  walnut: {
    amp: 'Quad 33 + 303', speaker: 'Acoustic Research AR-3a', at: [-5.2, 0.1], knob: [0.17, 0.57, 0.896], grab: [0.7, 0.6, 0.45], pair: [-10.7, 11.4, -1.35, FLOOR], size: [1.78, 9.0, 1.46], under: [[0.95, 0.1, 3.5, 2.6], [-1.35, -0.7, 2.1, 4.2]], foot: [4.6, 4], term: [3.65, -1.47, 0.12], rear: { z: -2.35, out: [-1.7, -1.5, -1.2, -1.0], y: 0.5, in: 0.6 },
    looks: { shell: { color: '#5d584c', metalness: 0.4, roughness: 0.55 }, face: flat('#cdc7b6', 0.5), knob: flat('#3d3a34', 0.45), rim: metal('#b9b6ac', 0.3), amber: flat('#c96a22', 0.4), ivory: flat('#e3dccb', 0.45), wood: wood('walnut', '#d8cbc2', 0.5), linen: { map: 'cloth', color: '#cdbfa2', roughness: 1 }, inkl: flat('#efe8d8') },
  },
  white: {
    amp: 'B&O Beomaster 1900', speaker: 'B&O BeoLab 8000', at: [-5.3, 0.35], knob: [1.48, 0.597, 0.925], grab: [1.5, 0.3, 0.6], slide: 1.14, pair: [-10.6, 11.3, -1.5, FLOOR], size: [0.85, 13.2, 0.85], under: [[0, 0, 7.2, 3.6]], foot: [2.4, 2.4], term: [0.3, -0.5, 0], rear: { z: -1.27, out: [-1.0, -0.6], y: 0.28, in: 1.2 },
    looks: { shell: metal('#dcdedf', 0.3), shellp: metal('#d3d6d8', 0.2), face: metal('#d0d2d3', 0.36), screen: { color: '#0d0e10', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }, base: flat('#1b1c1e', 0.4), grille: flat('#1d1e20', 0.95), red: glow('#ff1606', 1.5), ink: flat('#3a3b3c') },
  },
  night: {
    amp: 'McIntosh MA6900', speaker: 'Yamaha NS-10M Studio', at: [-4.55, -0.05], knob: [1.78, 0.5, 1.745], grab: [0.8, 0.8, 0.6], pair: [-8.9, 9.4, -1.7, 0], size: [1.075, 3.84, 1], under: [[0, -0.3, 5.5, 5]], foot: [3.1, 3], term: [1.2, -1, 0.12], rear: { z: -2.23, out: [-1.7, -1.45, -1.1, -0.85], y: 0.8, in: 0.2 },
    meters: [-1.02, 1.02].map(x => ({ at: [x, 1.13, 1.697] as V3, w: 1.14, h: 0.66, face: 'mc' as const })),
    looks: { shell: { color: '#131416', metalness: 0.4, roughness: 0.4 }, screen: { color: '#050607', roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 }, logo: { color: '#0c1512', emissive: '#5fe0a4', emissiveIntensity: 0.9 }, rim: metal('#cfd2d4', 0.24), knob: flat('#18191b', 0.36), cone: flat('#ddd9cf', 0.75), cap: flat('#d6d2c7', 0.6), inkl: flat('#d8d3c6') },
  },
  brick: {
    amp: 'Marantz 2270', speaker: 'JBL L100 Classic', at: [-4.8, -0.4], knob: [0, 0.46, 1.548], grab: [0.75, 0.75, 0.55], pair: [-12.7, 13.4, 1.95, -0.86], size: [1.95, 6.4, 2.2], under: [[0, -0.2, 5.4, 4.6]], foot: [5, 5], term: [1.43, -1.87, 0.12], rear: { z: -1.98, out: [-1.7, -1.45, -1.1, -0.85], y: 0.7, in: 0.2 },
    dial: { at: [-0.385, 1.04, 1.48], w: 3.14, h: 0.41 },
    looks: { wood: wood('walnut', '#dccabd', 0.48), face: metal('#cfc09c', 0.34), knob: metal('#d9cdae', 0.24), foam: flat('#a8481a', 1), amber: flat('#d8501f', 0.4), inkw: flat('#f4f1ea', 0.4), ink: flat('#2b261e') },
  },
  tatami: {
    amp: 'Luxman SQ-N150', speaker: 'Rogers LS3/5A', at: [-4.05, -0.1], knob: [1.08, 0.6, 1.198], grab: [0.75, 0.75, 0.55], pair: [-7.1, 7.8, -1.6, 0], size: [0.95, 3.07, 0.8], under: [[0, 0, 3.9, 3.4]], foot: [2.8, 2.5], term: [0.8, -0.81, 0.1], rear: { z: -1.33, out: [-1.15, -0.95, -0.7, -0.5], y: 0.52, in: 0.15 },
    meters: [-0.26, 0.26].map(x => ({ at: [x, 0.6, 1.142] as V3, w: 0.5, h: 0.38, face: 'lux' as const })),
    looks: { shell: { color: '#b9bbbc', metalness: 0.75, roughness: 0.42 }, face: metal('#d3d5d5', 0.36), knob: metal('#dfe1e1', 0.24), plate: { color: '#3c3e41', metalness: 0.5, roughness: 0.5 }, lamp: glow('#ff7a2a', 3), clear: { color: '#ffffff', transparent: true, opacity: 0.16, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false }, getter: { color: '#b7babd', metalness: 1, roughness: 0.16, transparent: true, opacity: 0.85 }, ivory: flat('#e9e5da', 0.4), wood: wood('walnut', '#e3cdb6', 0.5), baffle: flat('#171718', 0.75), cone: flat('#1d1e20', 0.45), mesh: { color: '#232426', metalness: 0.4, roughness: 0.6 }, felt: flat('#141415', 1), rim: { color: '#2a2b2d', metalness: 0.4, roughness: 0.5 } },
  },
  pastel: {
    amp: 'Pro-Ject MaiA S3', speaker: 'KEF LS50 Meta', at: [-3.9, 0.35], knob: [0.74, 0.24, 0.818], grab: [0.6, 0.5, 0.45], pair: [-7.0, 7.7, -1.5, 0], size: [1, 3.04, 1.4], under: [[0, 0, 2.9, 2.5]], foot: [3, 3.8], term: [0.7, -1.39, 0.12], rear: { z: -0.86, out: [0.35, 0.5, 0.68, 0.83], y: 0.25, in: -0.4 },
    looks: { shell: { color: '#dedbd4', roughness: 0.42 }, face: metal('#d6d8d9', 0.34), knob: metal('#c9cbcc', 0.24), baffle: flat('#e2dfd8', 0.45), guide: flat('#d5d3cd', 0.4), cone: { color: '#c3c6c8', metalness: 0.85, roughness: 0.36 }, dome: { color: '#d9dbdc', metalness: 1, roughness: 0.24 }, led: glow('#5aa8ff', 2.4) },
  },
};
export const looksOf = (g: GearSpec) => Object.fromEntries(Object.entries({ ...BASE, ...g.looks }).map(([k, { map, ...l }]) => [k, map ? { ...l, map: tile(map) } : l])) as Record<string, Look>;
/** 用到哪些平铺的贴图：趁空闲先下载好 */
export const gearTiles = (g: GearSpec) => [...new Set(Object.values(g.looks).flatMap(l => l.map ?? []))];
