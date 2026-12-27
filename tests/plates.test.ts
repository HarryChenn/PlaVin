import { describe, expect, it } from 'vitest';
import { buildGroove, dimsOf } from '../src/audio/groove';
import { discOf, fitSides, fromRow } from '../src/catalog/discogs';
import { bagsOf, matePeek, ritualPose } from '../src/scene/ritual';
import { hueText } from '../src/catalog/terms';
import { setLang } from '../src/i18n';

const row = (f: string, country = 'US') => fromRow(['1', '1979', country, 'Columbia', 'X', f]);
describe('一套里几张碟大小、转速不一样', () => {
  it('封套按最大的，每张碟是自己的大小和转速', () => {
    const p = row('2||LP;1||7",33 ⅓ RPM,EP'); expect([p.size, p.rpm, p.plates!.map(x => [x.size, x.rpm])]).toEqual([12, 33, [[12, 33], [12, 33], [7, 33]]]);
    const q = row('1||LP,Album;1||7",45 RPM'); expect(discOf(q, 0)).toMatchObject({ size: 12, rpm: 33, weight: 140 }); expect(discOf(q, 0).largeHole).toBeUndefined(); expect(discOf(q, 1)).toMatchObject({ size: 7, rpm: 45, weight: 40, largeHole: true }); expect(discOf(row('1||LP;1||7",45 RPM', 'UK'), 1).largeHole).toBeUndefined();
    expect(row('1||LP;1||12",45 RPM').plates!.map(x => x.rpm)).toEqual([33, 45]); expect(row('!4||12",78 RPM;!1||10",78 RPM')).toMatchObject({ size: 12, rpm: 78, packaging: 'paper' }); expect(discOf(row('!4||12",78 RPM;!1||10",78 RPM'), 4)).toMatchObject({ size: 10, rpm: 78 });
  });
  it('都一样的不另写；单张照旧', () => { expect(row('2||LP').plates).toBeUndefined(); expect(row('1||LP;1||LP').plates).toBeUndefined(); const p = row('1||7",45 RPM'); expect([p.size, p.plates, discOf(p, 0) === p]).toEqual([7, undefined, true]); expect(row('1||LP,10"').size).toBe(10); });
  it('3、5、8 寸照实际直径；标芯跟着缩，唱针有地方走', () => {
    for (const [f, n] of [['3",33 ⅓ RPM', 3], ['5½",45 RPM', 5.5], ['6",33 ⅓ RPM', 6], ['8",45 RPM', 8], ['9"', 9], ['11"', 11]] as const) {
      const p = row(`1||${f}`), d = dimsOf(p); expect(d.radius).toBeCloseTo(n * 0.127); expect([d.outer < d.radius, d.inner < d.outer - 0.08, d.locked < d.inner, d.label < d.locked, d.hole < d.label]).toEqual([true, true, true, true, true]); expect(p.largeHole).toBeUndefined();
      const g = buildGroove({ name: 'A', tracks: [{ id: 'a', title: '', duration: 200 }] }, p.size, undefined, p.inch); expect(g.dims.outer).toBe(d.outer); expect(g.end).toBeGreaterThanOrEqual(d.inner - 1e-9);
    }
    expect([row('1||3"').weight, row('1||8"').weight, row('1||7"').weight]).toEqual([7, 52, 40]); const p = row('1||16",33 ⅓ RPM,Transcription'); expect([p.inch, p.size, dimsOf(p).radius]).toEqual(['16', 12, dimsOf({ size: 12 }).radius]);
    expect(row('1|Terre Haute Pressing, Printer\'s Mark "4"|LP,Album').inch).toBeUndefined(); expect(row('1||6",45 RPM;1||7",45 RPM')).toMatchObject({ size: 7, largeHole: true }); expect(row('1||6",45 RPM;1||7",45 RPM').inch).toBeUndefined();
  });
  it('一面 33、一面 45 的：长的那面是 33；一样长按写的先后；一套几张也分得开', () => {
    const t = (...l: number[]) => l.map((d, i) => ({ name: String.fromCharCode(65 + i), tracks: d ? [{ id: `${i}`, title: '', duration: d }] : [] })), of = (f: string, ...l: number[]) => { const p = row(f); return fitSides(t(...l), p).map(s => s.rpm); };
    expect(of('1||12",33 ⅓ RPM,45 RPM', 382, 595)).toEqual([45, 33]); expect(of('1||12",33 ⅓ RPM,45 RPM', 595, 382)).toEqual([33, 45]); expect(of('1||7",45 RPM,33 ⅓ RPM', 200, 200)).toEqual([45, 33]); expect(of('1||7",33 ⅓ RPM,45 RPM', 200, 205)).toEqual([33, 45]);
    expect(of('2||12",33 ⅓ RPM,45 RPM', 600, 580, 300, 0)).toEqual([33, 33, 45, undefined]); expect(of('1||12",45 RPM', 382, 595)).toEqual([undefined, undefined]); expect(of('1||LP;1||12",33 ⅓ RPM,45 RPM', 900, 900, 300, 500)).toEqual([undefined, undefined, 45, 33]);
    expect(row('1||12",45 RPM,33 ⅓ RPM').mixed).toEqual([45, 33]); expect(row('1||LP,33 ⅓ RPM;1||12",45 RPM').mixed).toBeUndefined(); expect([row('1||10",16 ⅔ RPM,Mono').spin, row('1||10",16 ⅔ RPM,Mono').rpm, row('4||10",8 ⅓ RPM').spin]).toEqual([16, 33, 8]);
  });
  it('只有一张是异形的，只切那一张', () => { const p = row('1|Cloudy Blue Marble|LP;1|Yellow Star|7",33 ⅓ RPM,Shape'); expect([p.shape, discOf(p, 0).shape, discOf(p, 1).shape, discOf(p, 1).size, p.looks![1].colors[0]]).toEqual([undefined, undefined, 'star', 7, '#f0cf2d']); expect(row('1|Red Heart|7",Shape;1|Blue Heart|7",Shape').plates).toBeUndefined(); });
  it('只有这一张没写颜色的，是黑胶', () => { expect(row('1|Red|LP;1||7",45 RPM').looks!.map(l => l.style)).toEqual(['solid', 'black']); expect(row('1|Gatefold|LP;1||7",45 RPM').looks).toBeUndefined(); });
  it('没登记时长的，按那张碟装得下多少估', () => { const p = row('1||LP;1||7",45 RPM'), t = (n: number) => ({ name: 'x', tracks: Array.from({ length: n }, (_, i) => ({ id: `${i}`, title: '', duration: 210, assumed: true })) }), s = fitSides([t(4), t(4), t(4), t(1)], p).map(x => x.tracks[0].duration); expect(s).toEqual([210, 210, 83, 210]); });
  it('小一号的内袋挨着封套底边和开口；抽出来以后回到手中间', () => {
    const at = (T: number, r?: number) => ritualPose({ T, r, flip: 0, gate: 0, yaw: 0, pitch: 0, platter: 0, R: 1.508, seat: 1.3, aspect: 1.6 }), k = 1.508 - 0.873, a = at(0), b = at(0, 0.873);
    expect(b.sleeve.p.distanceTo(a.sleeve.p)).toBeCloseTo(0); expect(b.inner.p.x - a.inner.p.x).toBeCloseTo(k, 1); expect(a.inner.p.y - b.inner.p.y).toBeCloseTo(k, 1); expect(at(1, 0.873).inner.p.distanceTo(at(1).inner.p)).toBeCloseTo(0); expect(at(2, 0.873).inner.p.y).toBeLessThan(at(2).inner.p.y); expect(at(3, 0.873).disc.p.distanceTo(at(3).disc.p)).toBeCloseTo(0);
  });
});

describe('盒装', () => {
  const pack = (f: string) => { const p = row(f); return [p.packaging, !!p.assumed?.includes('包装')]; };
  it('写明的照写的；四张起没写的按盒装，并注明是估的', () => {
    expect(pack('3|Box Set|LP')).toEqual(['box', false]); expect(pack('1|Boxed, Gatefold|LP')).toEqual(['box', false]); expect(pack('2|Slipcase|LP')).toEqual(['box', false]); expect(pack('1|Juke Box|7"')).toEqual(['single', false]);
    expect(pack('3||LP')).toEqual(['single', false]); expect(pack('4||LP')).toEqual(['box', true]); expect(pack('4|Double Gatefold|LP')).toEqual(['gatefold', false]); expect(pack('1|Gatefold|LP;2|Gatefold|LP;1||12"')).toEqual(['box', true]); expect(pack('!4||10",78 RPM')).toEqual(['paper', false]);
  });
  it('盒子越装越厚；立到墙边时往前让，空内袋和它平行', () => {
    expect(bagsOf(20, true)).toBe(10); expect(bagsOf(20)).toBe(4); expect(bagsOf(80, true)).toBe(14);
    const at = (deep?: number) => ritualPose({ T: 2, flip: 0, gate: 0, yaw: 0, pitch: 0, platter: 0, R: 1.508, seat: 1.3, aspect: 1.6, deep }), a = at(), b = at(0.5);
    expect(b.sleeve.p.z - a.sleeve.p.z).toBeCloseTo(0.25); expect(b.sleeve.q.angleTo(b.inner.q)).toBeLessThan(1e-6); expect(b.sleeve.p.z - 0.25).toBeGreaterThan(b.inner.p.z);
    for (let i = 0; i < 12; i++) expect(matePeek(i, 5, 2, 1, 12)).toBeLessThan(1);
  });
});

describe('一套里几种胶色', () => {
  const texts = (f: string) => row(f).looks?.map(l => l.text);
  it('写明第几张是什么颜色的，各归各的', () => {
    expect(texts('2|Disc 1 White, Disc 2 Black|LP')).toEqual(['White', 'Black']); expect(texts('2|LP1: Red / LP2: Blue|LP')).toEqual(['Red', 'Blue']); expect(texts('2|Disc 1 Remastered, Disc 2 Live|LP')).toBeUndefined(); expect(texts('2|Disc 2 Red|LP')).toBeUndefined();
    expect(texts('1|Purple|LP;2|Disc 1 White, Disc 2 Black|LP;1|Red|LP')).toEqual(['Purple', 'White', 'Black', 'Red']);
  });
  it('四种起只数个数', () => { setLang('zh'); expect(hueText(row('1|Red|LP;1|Blue|LP;1|Green|LP;1|White|LP'))).toBe('4 种胶色'); expect(hueText(row('1|Red|LP;1|Blue|LP'))).not.toMatch(/种/); });
});
