import { describe, expect, it } from 'vitest';
import { discOf, fitSides, fromRow } from '../src/catalog/discogs';
import { ritualPose } from '../src/scene/ritual';

const row = (f: string, country = 'US') => fromRow(['1', '1979', country, 'Columbia', 'X', f]);
describe('一套里几张碟大小、转速不一样', () => {
  it('封套按最大的，每张碟是自己的大小和转速', () => {
    const p = row('2||LP;1||7",33 ⅓ RPM,EP'); expect([p.size, p.rpm, p.plates!.map(x => [x.size, x.rpm])]).toEqual([12, 33, [[12, 33], [12, 33], [7, 33]]]);
    const q = row('1||LP,Album;1||7",45 RPM'); expect(discOf(q, 0)).toMatchObject({ size: 12, rpm: 33, weight: 140 }); expect(discOf(q, 0).largeHole).toBeUndefined(); expect(discOf(q, 1)).toMatchObject({ size: 7, rpm: 45, weight: 40, largeHole: true }); expect(discOf(row('1||LP;1||7",45 RPM', 'UK'), 1).largeHole).toBeUndefined();
    expect(row('1||LP;1||12",45 RPM').plates!.map(x => x.rpm)).toEqual([33, 45]); expect(row('!4||12",78 RPM;!1||10",78 RPM')).toMatchObject({ size: 12, rpm: 78, packaging: 'paper' }); expect(discOf(row('!4||12",78 RPM;!1||10",78 RPM'), 4)).toMatchObject({ size: 10, rpm: 78 });
  });
  it('都一样的不另写；单张照旧', () => { expect(row('2||LP').plates).toBeUndefined(); expect(row('1||LP;1||LP').plates).toBeUndefined(); const p = row('1||7",45 RPM'); expect([p.size, p.plates, discOf(p, 0) === p]).toEqual([7, undefined, true]); expect(row('1||LP,10"').size).toBe(10); });
  it('只有这一张没写颜色的，是黑胶', () => { expect(row('1|Red|LP;1||7",45 RPM').looks!.map(l => l.style)).toEqual(['solid', 'black']); expect(row('1|Gatefold|LP;1||7",45 RPM').looks).toBeUndefined(); });
  it('没登记时长的，按那张碟装得下多少估', () => { const p = row('1||LP;1||7",45 RPM'), t = (n: number) => ({ name: 'x', tracks: Array.from({ length: n }, (_, i) => ({ id: `${i}`, title: '', duration: 210, assumed: true })) }), s = fitSides([t(4), t(4), t(4), t(1)], p).map(x => x.tracks[0].duration); expect(s).toEqual([210, 210, 83, 210]); });
  it('小一号的内袋挨着封套底边和开口；抽出来以后回到手中间', () => {
    const at = (T: number, r?: number) => ritualPose({ T, r, flip: 0, gate: 0, yaw: 0, pitch: 0, platter: 0, R: 1.508, seat: 1.3, aspect: 1.6 }), k = 1.508 - 0.873, a = at(0), b = at(0, 0.873);
    expect(b.sleeve.p.distanceTo(a.sleeve.p)).toBeCloseTo(0); expect(b.inner.p.x - a.inner.p.x).toBeCloseTo(k, 1); expect(a.inner.p.y - b.inner.p.y).toBeCloseTo(k, 1); expect(at(1, 0.873).inner.p.distanceTo(at(1).inner.p)).toBeCloseTo(0); expect(at(2, 0.873).inner.p.y).toBeLessThan(at(2).inner.p.y); expect(at(3, 0.873).disc.p.distanceTo(at(3).disc.p)).toBeCloseTo(0);
  });
});
