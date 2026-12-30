import { describe, expect, it } from 'vitest';
import { radiusFor } from '../src/audio/groove';
import type { Side, Track } from '../src/catalog/types';
import { CdDeck, cdGroove, headR } from '../src/cd/deck';
import { dataEnd } from '../src/cd/disc';
import { groups, line } from '../src/cd/screens';
import { dial, nextOf, prevOf, shuffled } from '../src/cd/order';
const side = (...l: number[]): Side => ({ name: '1', tracks: l.map((duration, i) => ({ id: `${i}`, title: `${i}`, duration }) as Track) }), all = () => true;
describe('CD 机的重复和随机', () => {
  it('洗牌：一首不少，正在放的排最前', () => { const l = [0, 1, 2, 3, 4, 5]; for (let i = 0; i < 40; i++) { const r = shuffled(l, 3); expect(r[0]).toBe(3); expect([...r].sort()).toEqual(l); } expect([...shuffled(l)].sort()).toEqual(l); expect(shuffled([], 2)).toEqual([]); });
  it('下一首、上一首', () => {
    expect(nextOf([0, 1, 2], 1, all, '')).toBe(2); expect(nextOf([0, 1, 2], 2, all, '')).toBe(-1); expect(nextOf([0, 1, 2], 2, all, 'all')).toBe(0); expect(nextOf([2, 0, 1], 2, all, '')).toBe(0); expect(nextOf([0, 1, 2], 0, i => i !== 1, '')).toBe(2);
    expect(prevOf([0, 1, 2], 1, all, '')).toBe(0); expect(prevOf([0, 1, 2], 0, all, '')).toBe(0); expect(prevOf([0, 1, 2], 0, all, 'all')).toBe(2); expect(prevOf([2, 0, 1], 0, all, '')).toBe(2);
  });
  it('数字键：两位的曲号等第二下', () => {
    expect(dial('1', 14)).toBe(0); expect(dial('12', 14)).toBe(12); expect(dial('2', 14)).toBe(2); expect(dial('15', 14)).toBe(-1); expect(dial('9', 9)).toBe(9); expect(dial('1', 9)).toBe(1); expect(dial('10', 14)).toBe(10); expect(dial('0', 14)).toBe(0); expect(dial('05', 14)).toBe(5); expect(dial('00', 14)).toBe(-1); expect(dial('9', 4)).toBe(-1);
  });
});
describe('CD 机自己接着放', () => {
  const rig = (onward?: (i: number) => number | undefined, at = 0) => { const d = new CdDeck(); d.groove = cdGroove(side(20, 30, 40)); d.onward = onward; d.motor = true; d.cueUp = false; d.armR = radiusFor(d.groove, at, 0); return d; }, run = (d: CdDeck, sec: number) => { const l: number[] = []; for (let t = 0; t < sec; t += 0.05) { d.step(0.05); const i = d.spot.track; if (i >= 0 && !d.atRest && l.at(-1) !== i) l.push(i); } return l; };
  it('不管它就按顺序放完停下', () => { const d = rig(); expect(run(d, 100)).toEqual([0, 1, 2]); expect(d.ended).toBe(true); });
  it('重复一首、重复整张、换个次序', () => {
    const one = rig(() => 1, 1); run(one, 100); expect(one.spot.track).toBe(1); expect(one.ended).toBe(false);
    expect(run(rig(i => (i + 1) % 3), 110)).toEqual([0, 1, 2, 0]); expect(run(rig(i => [2, -1, 1][i]), 100)).toEqual([0, 2, 1]);
  });
  it('最后一首不是盘上最后一首，也算放完', () => { const d = rig(i => [2, -1, 1][i]); run(d, 100); expect(d.ended).toBe(true); expect(d.motor).toBe(false); });
  it('自己跳到别的曲子，不去问接着放哪首', () => { let n = 0; const d = rig(() => { n++; return undefined; }); run(d, 2); d.moveTo(radiusFor(d.groove!, 2, 0), true); run(d, 5); expect(d.spot.track).toBe(2); expect(n).toBe(0); });
  it('拧转盘：跨过曲子往前往后，到头就停', () => { const d = rig(); run(d, 3); d.seek(30); expect(d.spot.track).toBe(1); const t = d.elapsed; d.seek(-20); expect(d.elapsed).toBeCloseTo(t - 20, 1); d.seek(-999); expect(d.elapsed).toBeCloseTo(0, 1); d.seek(999); expect(d.spot.track).toBe(2); expect(d.elapsed).toBeLessThan(90); });
});
it('盘底写到哪里：越长越靠外，没写时长的当写满了', () => { expect(dataEnd(side(600).tracks)).toBeCloseTo(headR(690)); expect(dataEnd(side(1200, 1200).tracks)).toBeGreaterThan(dataEnd(side(1200).tracks)); expect(dataEnd(side(4700).tracks)).toBeCloseTo(0.58); expect(dataEnd([{ ...side(210).tracks[0], assumed: true }])).toBe(0.58); expect(dataEnd([])).toBe(0.58); });
it('显示屏：已放、剩余、整张', () => { const r = { track: 3, sec: 65, of: 14, beat: 0, mode: 'play' as const }; expect(line(r, 'CD')).toBe('CD 3  1:05'); expect(line({ ...r, left: true }, '')).toBe('TRACK 3  -1:05'); expect(groups(r)).toEqual(['03', '01', '05']); expect(line({ ...r, mode: 'total' }, '')).toBe('3 TRACKS  1:05'); });
