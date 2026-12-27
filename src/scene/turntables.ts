import type { Rpm } from '../catalog/types';
import { L, tr } from '../i18n';
/** 手能碰的一处：中心 x、z，宽、深 */
export type Spot = [x: number, z: number, w: number, d: number];
/** 机型只是数据。前四台各配一套桌面（`rooms.ts` 里的 deck），比例和布局照真实唱机的几种经典做法来，牌子是虚构的；留声机只放 78 转。主轴位置对所有机型一致 */
export interface TurntableSpec {
  id: string; name: string;
  /** 盘面、台面离桌面多高，和 `tools/models/turntables.py` 里的 dims 对得上 */ top: number; deck: number; /** 机身右沿的 x，竖屏上照它取景 */ right: number;
  /** pivot：绕支点转；linear：横着平移，始终和纹路平行 */ arm: 'pivot' | 'linear';
  /** 开关：按键、船形开关、转的旋钮（转到几就是几转）、扳杆 */ start: 'push' | 'rock' | 'turn' | 'lever';
  at: { start: Spot; rpm?: [Spot, Spot]; /** 抬臂杆 */ cue?: Spot; /** 电源钮 */ power?: Spot };
  /** 背面插座 [y, z] */ back?: [number, number]; /** 侧边有频闪点 */ strobe?: boolean;
  speeds: Rpm[]; /** 放完自己收回去、停机 */ autoReturn: boolean; /** 按一下就自己起臂、落针 */ autoPlay: boolean;
  /** 加速、减速（转/分/秒） */ up: number; down: number;
}
export const rpmText = (r: number) => r === 33 ? '33⅓' : String(r);
/** 写在句子里的叫法 */
export const deckName = (t: TurntableSpec) => t.id === 'horn' ? L('留声机', 'gramophone') : L(`${t.name}唱机`, `${tr(t.name).toLowerCase()} turntable`);
export const TURNTABLES: TurntableSpec[] = [
  { id: 'slim', name: '玻璃盘', top: 0.86, deck: 0.56, right: 2.73, arm: 'pivot', start: 'rock', at: { start: [-1.42, 1.5, 0.34, 0.44], rpm: [[-1.04, 1.58, 0.27, 0.42], [-0.77, 1.58, 0.27, 0.42]], cue: [2.24, -1, 0.3, 0.7] }, back: [0.45, -1.812], speeds: [33, 45], autoReturn: false, autoPlay: false, up: 13, down: 4 },
  { id: 'idler', name: '木座', top: 1.36, deck: 1.1, right: 2.92, arm: 'pivot', start: 'turn', at: { start: [-1.36, 1.37, 0.4, 0.46], rpm: [[-1.68, 1.37, 0.26, 0.5], [-1.04, 1.37, 0.26, 0.5]], cue: [2.36, -0.86, 0.3, 0.7] }, back: [0.57, -1.962], speeds: [33, 45], autoReturn: false, autoPlay: false, up: 26, down: 16 },
  { id: 'radial', name: '直线臂', top: 0.92, deck: 0.8, right: 2.98, arm: 'linear', start: 'push', at: { start: [2.6, 1.37, 0.58, 0.66], rpm: [[2.46, 0.44, 0.29, 0.38], [2.74, 0.44, 0.29, 0.38]], cue: [2.6, 0.83, 0.58, 0.42] }, back: [0.43, -1.932], speeds: [33, 45], autoReturn: true, autoPlay: true, up: 20, down: 12 },
  { id: 'direct', name: '直驱', top: 1.24, deck: 1.06, right: 2.77, arm: 'pivot', start: 'push', at: { start: [-1.42, 1.48, 0.5, 0.42], rpm: [[-1, 1.56, 0.28, 0.4], [-0.72, 1.56, 0.28, 0.4]], cue: [2.32, -1, 0.3, 0.7], power: [-1.55, 0.98, 0.34, 0.34] }, back: [0.38, -1.727], strobe: true, speeds: [33, 45], autoReturn: false, autoPlay: false, up: 62, down: 40 },
  { id: 'horn', name: '留声机', top: 1.3, deck: 1.14, right: 2.95, arm: 'pivot', start: 'lever', at: { start: [1.42, 1.42, 0.7, 0.62] }, speeds: [78], autoReturn: false, autoPlay: false, up: 45, down: 30 },
];
export const turntable = (id: string) => TURNTABLES.find(t => t.id === id)!;
const LOUD = 'vinyl-volume';
/** 音量记在这台设备上。拧到几乎没声的不记，免得下次打开以为坏了 */
export const savedVolume = () => { let v = NaN; try { v = parseFloat(localStorage.getItem(LOUD) ?? ''); } catch { /* 禁用存储 */ } return v >= 0.05 && v <= 1 ? v : 0.8; };
export const saveVolume = (v: number) => { if (v >= 0.05) try { localStorage.setItem(LOUD, v.toFixed(2)); } catch { /* 禁用存储 */ } };
