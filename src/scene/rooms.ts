import { machineOf } from '../cd/names';
import { L } from '../i18n';
import { CD } from '../medium';
import { GEAR } from './gear';
import { turntable } from './turntables';
import type { Look } from './room';

/** 几套场景，唱机是场景自带的。形体和光照在 `tools/models/room.py`（THEME=名字），这里是材质、桌上摆什么、镜头要绕开什么 */
type Box = [x0: number, y0: number, z0: number, x1: number, y1: number, z1: number];
export interface RoomSpec {
  id: string; name: string; /** 这套桌面上摆的唱机 */ deck: string;
  /** 永远是晚上 */ night?: boolean; /** 窗上糊着纸：光是匀的，没有一格格的太阳 */ sheer?: boolean; /** 灯比别的房间亮几倍：深色的墙和桌子吃光 */ gain?: number; /** 白天的天光亮几倍 */ bright?: number;
  /** 后墙上开的窗外面是什么：图的名字、离墙多远、图上一格几个像素 */ view?: [pic: 'sea' | 'garden', far: number, k: number];
  /** 材质，写在基本那套（`room.ts` 的 LOOKS）上面 */ looks: Record<string, Partial<Look>>;
  /** 墙上搁唱片的木托、画框 */ ledge: Look; /** 还没有收藏时墙上挂的画 */ picture?: string;
  /** 纱帘、玻璃灯的颜色 */ curtain: string;
  /** 桌子占的那一块：太阳照不到它后面和底下 */ desk: Box;
  /** 柜里唱片露在外面的几格：[中心 x, 宽, 中心 y, z] */ shelf: [number, number, number, number][];
  /** 镜头要绕开的 */ tall: Box[]; /** 吊灯多大 */ lantern: number;
}
const PLANT: Box = [-14.8, -6.6, -1.8, -10, 5.4, 3.8], PLANT_R: Box = [13.2, -6.6, -1.8, 18, 5.4, 3.8], DESK: Box = [-8.3, -4.35, -3.1, 9, 0, 2.9], /** 台面右边的一瓶酒、一只杯 */ WINE: Box = [7.1, 0, -2.3, 8.2, 3.1, -1.2], CUP: Box = [4.9, 0, 1, 6, 2.4, 1.95], bay = (i: number) => -8.02 + 3.348 * (i + 0.5);
export const ROOMS: RoomSpec[] = [
  {
    id: 'oak', name: '客厅', deck: 'slim', ledge: { map: 'oak', color: '#ebe7e6', rough: 0.46, grain: 0.6 }, picture: 'art', curtain: '#ede6d6', desk: DESK, lantern: 2.3, tall: [PLANT, [-6.4, 0, -2.9, -3.8, 4.8, -1.6]], shelf: [0, 4].map(i => [bay(i), 3.1, -2.5, 2.62]),
    looks: { wall: { color: '#f0ede6', map: 'plaster' }, oak: { color: '#ebe7e6' }, inside: { color: '#cfc6bb' }, floor: { color: '#ece6df' }, cloth: { color: '#8f9a86' }, leaf: { color: '#547a47' } },
  },
  {
    id: 'walnut', name: '书房', deck: 'idler', gain: 1.6, ledge: { map: 'walnut', color: '#d2cbc8', rough: 0.42, grain: 0.6 }, picture: 'halves', curtain: '#e9dcc2', desk: DESK, lantern: 1.6, tall: [PLANT_R, [-5.5, 0, -2.9, -4, 2.55, -1.4]], shelf: [1, 2, 3].map(i => [bay(i), 3.1, -2.5, 2.62]),
    looks: { wall: { color: '#5d6a5c', map: 'plaster' }, trim: { color: '#5d6a5c' }, ceil: { color: '#efece2' }, oak: { map: 'walnut', color: '#d2cbc8', rough: 0.42 }, inside: { map: 'walnut', color: '#8d817a' }, floor: { color: '#a8805f', rough: 0.46 }, cloth: { map: 'wool', color: '#8a4a28', rough: 0.52 }, linen: { color: '#d8c39a' }, wool: { color: '#dccbac' }, art: { map: 'halves' } },
  },
  {
    id: 'white', name: '画廊', deck: 'radial', ledge: { color: '#c9c8c5', rough: 0.4 }, curtain: '#f2f1ed', desk: [-9.4, -0.42, -3.1, 10.4, 0, 2.9], lantern: 2.3, tall: [[13.4, -6.6, -1.2, 17.2, 2.8, 2.2]], shelf: [[-6.84, 3.4, -3.05, 2.8]],
    looks: { wall: { color: '#c6c5c2', map: 'plaster' }, trim: { color: '#d0cfcc' }, ceil: { color: '#ecebe8' }, oak: { map: undefined, color: '#c9c8c5', rough: 0.36, grain: 0 }, inside: { map: undefined, color: '#c4c3c0', rough: 0.5 }, floor: { map: 'concrete', color: '#c3c1bd', rough: 0.55, grain: 0 }, cloth: { color: '#e4e2dc' }, linen: { color: '#8f9192' }, wool: { color: '#f0efeb' }, clay: { color: '#c9c7c2' } },
  },
  {
    id: 'night', name: '酒吧', deck: 'direct', night: true, gain: 4, ledge: { map: 'oak', color: '#6b584c', rough: 0.5 }, curtain: '#4a3a31', desk: [-11.6, -10.4, -3.1, 12.4, 0, 2.9], lantern: 1.9, tall: [[-16.5, 0, -3.4, -10.4, 12.6, -1.9], [11.1, 0, -3.4, 18.5, 12.6, -1.9], WINE, CUP], shelf: [0, 1, 2, 3, 4].map(i => [bay(i), 3.1, -2.5, 2.7]),
    looks: { wall: { color: '#3d3733', map: 'plaster' }, slat: { map: 'oak', color: '#6b584c', rough: 0.6 }, trim: { color: '#2d2a28' }, ceil: { color: '#3b3734' }, oak: { color: '#55483f', rough: 0.4, grain: 0.35 }, inside: { color: '#463b34' }, floor: { color: '#4a3626', rough: 0.42 }, cloth: { map: 'wool', color: '#74381f', rough: 0.5 }, linen: { color: '#a08a6c' }, wool: { color: '#5c3f33' }, white: { color: '#c9c2b6' }, clay: { color: '#5a4a3e' }, art: { map: 'halves' }, bottle: { thru: 0.75 } },
  },
  {
    id: 'brick', name: '酒窖', deck: 'garrard', gain: 1.5, bright: 1.3, ledge: { color: '#232427', rough: 0.45 }, curtain: '#e9dcc2', desk: [-8.3, -10.1, -3.1, 9, 0, 2.9], lantern: 2.2, tall: [WINE, CUP, [-8.2, 0, -2.4, -7.2, 2.3, -1.4]], shelf: [[0.35, 3.7, -8.4, 2.6], [0.4, 3.7, -4.7, 2.5]],
    looks: { wall: { color: '#e0d9d2', map: 'brick', rough: 0.9 }, trim: { color: '#2b2a28' }, ceil: { color: '#d8d3c9' }, oak: { map: 'walnut', color: '#f0d3b4', rough: 0.5 }, floor: { map: 'concrete', color: '#96938d', rough: 0.5, grain: 0 }, cloth: { map: 'wool', color: '#a05a2c', rough: 0.5 }, linen: { color: '#59636c' }, wool: { color: '#cdbfaa' }, white: { color: '#e2dbcc' }, clay: { color: '#ffffff', rough: 0.9 } },
  },
  {
    id: 'tatami', name: '和室', deck: 'sondek', sheer: true, bright: 1.2, ledge: { map: 'oak', color: '#efd6b4', rough: 0.5, grain: 0.5 }, picture: 'enso', curtain: '#f1ead9', view: ['garden', 30, 17], desk: [-8.3, -4, -3.1, 9, 0, 2.9], lantern: 2.5, tall: [[10.8, -4, -3.4, 19, 14, 0.5]], shelf: [0, 4].map(i => [bay(i), 3.1, -2.1, 2.62]),
    looks: { wall: { color: '#ddd2ba', map: 'plaster' }, trim: { color: '#7a5a3e', rough: 0.55 }, ceil: { color: '#e9dfca' }, oak: { color: '#f3d9b5', rough: 0.52, grain: 0.5 }, inside: { color: '#d6b78f' }, floor: { map: 'tatami', color: '#eeeade', rough: 0.8, grain: 0.2 }, cloth: { color: '#3f5a7d' }, linen: { color: '#46503f' }, leaf: { color: '#b4532f' }, art: { map: 'enso' } },
  },
  {
    id: 'pastel', name: '海边', deck: 'evo', ledge: { color: '#efe7da', rough: 0.45 }, curtain: '#f6ece0', view: ['sea', 2000, 0.4], desk: [-17, -6.6, -3.1, 19, 0, 2.9], lantern: 1.9, tall: [[15.4, 0, -2.2, 18, 5, 0.6], [-6.4, 0, -2.9, -4.3, 4.4, -1.6], CUP], shelf: [-3.57, 0.35, 4.27].map(x => [x, 2.9, -4.1, 2.4]),
    looks: { wall: { color: '#e3cfc5', map: 'plaster' }, band: { color: '#c2907e' }, trim: { color: '#f1e9de' }, ceil: { color: '#f4ede3' }, oak: { map: undefined, color: '#93ab97', rough: 0.42, grain: 0 }, floor: { map: 'terrazzo', color: '#f1ece4', rough: 0.34, grain: 0 }, cloth: { color: '#dba63f' }, linen: { color: '#ecd3c6' }, wool: { color: '#e4e8e6' }, art: { map: 'halves' }, leaf: { color: '#5b8455' }, white: { color: '#d8cfc3' }, clay: { color: '#ffffff', rough: 0.7 }, inside: { map: undefined, color: '#d3c6b8', rough: 0.9 } },
  },
];
const KEY = 'vinyl-room';
export const savedRoom = () => { let id: string | null = null; try { id = localStorage.getItem(KEY); } catch { /* 禁用存储 */ } return ROOMS.find(t => t.id === id) ?? ROOMS[0]; };
export const saveRoom = (id: string) => { try { localStorage.setItem(KEY, id); } catch { /* 禁用存储 */ } };
/** 选场景时图底下的小字：这套里摆的唱机（CD 机） */
export const roomSays = (r: RoomSpec) => { if (!CD) return turntable(r.deck).name; const m = machineOf(r.deck); return L(m.zh ?? m.name, m.name); };
/** 再下面两行：功放、音箱 */
export const roomSound = (r: RoomSpec) => { const g = GEAR[r.id]; return [g.amp, g.speaker]; };
