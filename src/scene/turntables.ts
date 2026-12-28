import type { Rpm } from '../catalog/types';
import { L } from '../i18n';
/** 手能碰的一处：中心 x、z，宽、深 */
export type Spot = [x: number, z: number, w: number, d: number];
/** 机型只是数据。都是真实型号，留声机以外各跟一套场景走（`rooms.ts` 里的 deck）；放不了的转速由留声机接手。主轴位置对所有机型一致 */
export interface TurntableSpec {
  id: string; /** 牌子和型号 */ name: string;
  /** 盘面、台面离桌面多高，和 `tools/models/turntables.py` 里的 dims 对得上 */ top: number; deck: number; /** 机身右沿的 x，竖屏上照它取景 */ right: number;
  /** pivot：绕支点转；linear：横着平移，始终和纹路平行 */ arm: 'pivot' | 'linear'; /** 支点的 x、z，离主轴都是 2.15 */ pivot?: [number, number];
  /** 开关：按键、船形开关、转的旋钮（转到几就是几转）、扳杆 */ start: 'push' | 'rock' | 'turn' | 'lever'; /** 扳杆从关到开转多少（弧度），缺省是留声机刹车那一点点 */ throw?: number;
  at: { start: Spot; rpm?: Spot[]; /** 抬臂杆，和它的转轴离桌面多高 */ cue?: Spot; cueY?: number; /** 单独的停止键 */ off?: Spot; /** 选转速的旋柄在哪、每档转多少 */ dial?: [x: number, z: number, step: number]; /** 电源钮 */ power?: Spot };
  /** 背面插座 [y, z] */ back?: [number, number]; /** 侧边有频闪点 */ strobe?: boolean; /** 台面上没有转速键（挪皮带，或者就是同一个开关管着）：换上唱片时就调好 */ belt?: 'pulley' | 'switch';
  speeds: Rpm[]; /** 放完自己收回去、停机 */ autoReturn: boolean; /** 按一下就自己起臂、落针 */ autoPlay: boolean;
  /** 加速、减速（转/分/秒） */ up: number; down: number;
}
export const rpmText = (r: number) => ({ 33: '33⅓', 16: '16⅔', 8: '8⅓' } as Record<number, string>)[r] ?? String(r);
/** 写在句子里的叫法 */
export const deckName = (t: TurntableSpec) => t.id === 'horn' ? L('Victor V 留声机', 'Victor V gramophone') : t.name;
export const TURNTABLES: TurntableSpec[] = [
  { id: 'slim', name: 'Rega Planar 3', top: 0.86, deck: 0.56, right: 2.73, arm: 'pivot', pivot: [1.75, -1.25], start: 'rock', belt: 'pulley', at: { start: [-1.5, 1.72, 0.5, 0.4], cue: [2.1, -1.14, 0.3, 0.6], cueY: 0.871 }, back: [0.46, -1.732], speeds: [33, 45], autoReturn: false, autoPlay: false, up: 13, down: 4 },
  { id: 'idler', name: 'Thorens TD 124 II', top: 1.36, deck: 1.1, right: 2.8, arm: 'pivot', pivot: [1.87, -1.061], start: 'turn', at: { start: [-1.19, 1.27, 0.38, 0.42], rpm: [[-1.46, 1.34, 0.18, 0.5], [-0.89, 1.47, 0.2, 0.34]], cue: [2.22, -0.8, 0.3, 0.7], cueY: 1.23 }, back: [0.55, -1.992], speeds: [33, 45, 78], autoReturn: false, autoPlay: false, up: 26, down: 16 },
  { id: 'radial', name: 'B&O Beogram 4000', top: 0.865, deck: 0.8, right: 3.1, arm: 'linear', start: 'push', at: { start: [2.913, 1.42, 0.235, 0.46], off: [2.913, 0.94, 0.235, 0.46], rpm: [[1.748, 1.42, 0.235, 0.46], [1.748, 0.94, 0.235, 0.46]], cue: [2.33, 1.182, 0.93, 0.93] }, back: [0.43, -1.94], speeds: [33, 45], autoReturn: true, autoPlay: true, up: 20, down: 12 },
  { id: 'direct', name: 'Technics SL-1210MK2', top: 1.24, deck: 1.06, right: 2.77, arm: 'pivot', pivot: [1.985, -0.826], start: 'push', at: { start: [-1.435, 1.505, 0.46, 0.4], rpm: [[-1.045, 1.642, 0.24, 0.16], [-0.8, 1.642, 0.24, 0.16]], cue: [2.36, -0.1, 0.32, 0.4], cueY: 1.09, power: [-1.505, 1.05, 0.34, 0.34] }, back: [0.55, -1.732], strobe: true, speeds: [33, 45], autoReturn: false, autoPlay: false, up: 62, down: 40 },
  { id: 'garrard', name: 'Garrard 301', top: 1.42, deck: 1.1, right: 2.78, arm: 'pivot', pivot: [2, -0.789], start: 'lever', throw: 1.19, at: { start: [-1.16, 1.7, 0.56, 0.56], dial: [1.16, 1.7, 0.908], rpm: [[0.92, 1.7, 0.24, 0.56], [1.16, 1.68, 0.24, 0.52], [1.4, 1.7, 0.24, 0.56]], cue: [2.42, -0.52, 0.3, 0.7], cueY: 1.08 }, back: [0.56, -1.932], speeds: [33, 45, 78], autoReturn: false, autoPlay: false, up: 24, down: 14 },
  { id: 'sondek', name: 'Linn Sondek LP12', top: 1.27, deck: 0.99, right: 2.73, arm: 'pivot', pivot: [1.95, -0.905], start: 'push', belt: 'switch', at: { start: [-1.3, 1.37, 0.4, 0.36], cue: [2.25, -0.775, 0.3, 0.6], cueY: 1.271 }, back: [0.51, -1.792], speeds: [33, 45], autoReturn: false, autoPlay: false, up: 12, down: 5 },
  { id: 'evo', name: 'Pro-Ject Debut EVO 2', top: 0.93, deck: 0.62, right: 2.49, arm: 'pivot', pivot: [1.78, -1.206], start: 'rock', belt: 'switch', at: { start: [-1.4, 1.52, 0.5, 0.4], cue: [2.08, -1.096, 0.3, 0.56], cueY: 0.941 }, back: [0.445, -1.612], speeds: [33, 45], autoReturn: false, autoPlay: false, up: 14, down: 5 },
  { id: 'horn', name: 'Victor V', top: 1.72, deck: 1.55, right: 2.3, arm: 'pivot', pivot: [0.3, -2.129], start: 'lever', at: { start: [-0.72, 1.52, 0.8, 0.56] }, speeds: [78], autoReturn: false, autoPlay: false, up: 45, down: 30 },
];
export const turntable = (id: string) => TURNTABLES.find(t => t.id === id)!;
const LOUD = 'vinyl-volume';
/** 音量记在这台设备上。拧到几乎没声的不记，免得下次打开以为坏了 */
export const savedVolume = () => { let v = NaN; try { v = parseFloat(localStorage.getItem(LOUD) ?? ''); } catch { /* 禁用存储 */ } return v >= 0.05 && v <= 1 ? v : 0.8; };
export const saveVolume = (v: number) => { if (v >= 0.05) try { localStorage.setItem(LOUD, v.toFixed(2)); } catch { /* 禁用存储 */ } };
