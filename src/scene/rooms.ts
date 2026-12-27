import { L } from '../i18n';
import type { Look } from './room';

/** 房间和桌面的几套布置。形体和光照在 `tools/models/room.py`（THEME=名字），这里是材质、桌上摆什么、镜头要绕开什么 */
type Box = [x0: number, y0: number, z0: number, x1: number, y1: number, z1: number];
export interface RoomSpec {
  id: string; name: string;
  /** 永远是晚上 */ night?: boolean; /** 灯比别的房间亮几倍：深色的墙和桌子吃光 */ gain?: number;
  /** 桌上的音响：外壳怎么做。功放每套都有（音量在它上面调），音箱可以不放 */ hifi: { shell: 'walnut' | 'white' | 'black'; speakers: boolean };
  /** 材质，写在基本那套（`room.ts` 的 LOOKS）上面 */ looks: Record<string, Partial<Look>>;
  /** 墙上搁唱片的木托、画框 */ ledge: Look; /** 还没有收藏时墙上挂的画 */ picture?: string;
  /** 纱帘、玻璃灯的颜色 */ curtain: string;
  /** 桌子占的那一块：太阳照不到它后面和底下 */ desk: Box;
  /** 柜里唱片露在外面的几格：[中心 x, 宽, 中心 y, z] */ shelf: [number, number, number, number][];
  /** 镜头要绕开的 */ tall: Box[]; /** 吊灯多大 */ lantern: number;
}
const PLANT: Box = [-14.8, -6.6, -1.8, -10, 5.4, 3.8], DESK: Box = [-8.3, -4.35, -3.1, 9, 0, 2.9], bay = (i: number) => -8.02 + 3.348 * (i + 0.5);
export const ROOMS: RoomSpec[] = [
  {
    id: 'oak', name: '原木', hifi: { shell: 'white', speakers: true }, ledge: { map: 'oak', color: '#ebe7e6', rough: 0.46, grain: 0.6 }, picture: 'art', curtain: '#ede6d6', desk: DESK, lantern: 2.3, tall: [PLANT, [-6.4, 0, -2.9, -3.8, 4.8, -1.6]], shelf: [0, 4].map(i => [bay(i), 3.1, -2.5, 2.62]),
    looks: { wall: { color: '#f0ede6', map: 'plaster' }, oak: { color: '#ebe7e6' }, inside: { color: '#cfc6bb' }, floor: { color: '#ece6df' }, cloth: { color: '#8f9a86' }, leaf: { color: '#547a47' } },
  },
  {
    id: 'walnut', name: '胡桃', gain: 1.6, hifi: { shell: 'walnut', speakers: true }, ledge: { map: 'walnut', color: '#d2cbc8', rough: 0.42, grain: 0.6 }, picture: 'halves', curtain: '#e9dcc2', desk: DESK, lantern: 1.6, tall: [PLANT, [-5.5, 0, -2.9, -4, 2.55, -1.4]], shelf: [1, 2, 3].map(i => [bay(i), 3.1, -2.5, 2.62]),
    looks: { wall: { color: '#5d6a5c', map: 'plaster' }, trim: { color: '#5d6a5c' }, ceil: { color: '#efece2' }, oak: { map: 'walnut', color: '#d2cbc8', rough: 0.42 }, inside: { map: 'walnut', color: '#8d817a' }, floor: { color: '#a8805f', rough: 0.46 }, cloth: { map: 'wool', color: '#8a4a28', rough: 0.52 }, linen: { color: '#d8c39a' }, wool: { color: '#dccbac' }, art: { map: 'halves' } },
  },
  {
    id: 'white', name: '纯白', hifi: { shell: 'white', speakers: false }, ledge: { color: '#c9c8c5', rough: 0.4 }, curtain: '#f2f1ed', desk: [-8.3, -6.6, -3.1, 9, 0, 2.9], lantern: 2.3, tall: [], shelf: [[-6.35, 3.2, -3.1, 2.62]],
    looks: { wall: { color: '#c6c5c2', map: 'plaster' }, trim: { color: '#d0cfcc' }, ceil: { color: '#ecebe8' }, oak: { map: undefined, color: '#c9c8c5', rough: 0.36, grain: 0 }, inside: { map: undefined, color: '#c4c3c0', rough: 0.5 }, floor: { map: 'concrete', color: '#c3c1bd', rough: 0.55, grain: 0 }, cloth: { color: '#e4e2dc' }, linen: { color: '#8f9192' }, wool: { color: '#f0efeb' }, clay: { color: '#c9c7c2' } },
  },
  {
    id: 'night', name: '深夜', night: true, gain: 4, hifi: { shell: 'black', speakers: true }, ledge: { map: 'oak', color: '#6b584c', rough: 0.5 }, curtain: '#4a3a31', desk: [-8.3, -6.6, -3.1, 9, 0, 2.9], lantern: 1.9, tall: [], shelf: [0, 1, 2, 3, 4].map(i => [bay(i), 3.1, -2.6, 2.62]),
    looks: { wall: { color: '#3d3733', map: 'plaster' }, slat: { map: 'oak', color: '#6b584c', rough: 0.6 }, trim: { color: '#2d2a28' }, ceil: { color: '#3b3734' }, oak: { color: '#55483f', rough: 0.4, grain: 0.35 }, inside: { color: '#463b34' }, floor: { color: '#4a3626', rough: 0.42 }, cloth: { map: 'wool', color: '#74381f', rough: 0.5 }, linen: { color: '#a08a6c' }, wool: { color: '#5c3f33' }, white: { color: '#c9c2b6' }, clay: { color: '#5a4a3e' }, art: { map: 'halves' } },
  },
];
const KEY = 'vinyl-room';
export const savedRoom = () => { let id: string | null = null; try { id = localStorage.getItem(KEY); } catch { /* 禁用存储 */ } return ROOMS.find(t => t.id === id) ?? ROOMS[0]; };
export const saveRoom = (id: string) => { try { localStorage.setItem(KEY, id); } catch { /* 禁用存储 */ } };
/** 读屏软件念的那一句 */
export const roomSays = (r: RoomSpec) => ({ oak: L('浅色橡木柜，白色的音箱和功放，一瓶枝叶', 'Pale oak, white speakers and amplifier, a vase of leaves'), walnut: L('胡桃木柜、深绿墙，整套音响和一盏球灯', 'Walnut and deep green, a full hi-fi and a globe lamp'), white: L('一张白桌子，只有唱机和一台功放', 'A white table with just the turntable and an amplifier'), night: L('黑木格栅墙，桌后一道暖光，一直是晚上', 'Black slats and a warm glow behind the desk. Always night') })[r.id]!;
