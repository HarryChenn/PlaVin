import { describe, expect, it } from 'vitest';
import type { Pressing } from '../src/catalog/types';
import { printOf, settingOf } from '../src/cd/face';
import { backOf } from '../src/cd/inlay';
const p = (id: string, year: string, cd: Pressing['cd'] = {} as Pressing['cd']) => ({ id, year, cd, sides: [] }) as unknown as Pressing, many = (year: string, cd?: Pressing['cd']) => Array.from({ length: 300 }, (_, i) => p('x' + i, year, cd));
describe('CD 盘面的版式', () => {
  it('八十年代只有银面单色字，新近的什么都有', () => { expect(new Set(many('1985').map(printOf))).toEqual(new Set(['silver'])); expect(new Set(many('2012').map(printOf)).size).toBe(5); expect(new Set(many('1985').map(x => settingOf(x)))).toEqual(new Set(['early', 'flank', 'centre'])); expect(new Set(many('2012').map(x => settingOf(x))).size).toBe(5); });
  it('字不压在两色的分界线上，也不在整面的图上压曲目表', () => { for (const x of [...many('1994'), ...many('2012')]) { const a = printOf(x), b = settingOf(x); if (a === 'halves') expect(['centre', 'bold', 'quiet']).toContain(b); if (a === 'art') expect(['bold', 'round', 'quiet']).toContain(b); if (a === 'band') expect(b).toBe('round'); } });
  it('同一版每次都一样；八公分的小碟写不下两边和绕圈的', () => { const x = p('same', '2012'); expect(settingOf(x)).toBe(settingOf(p('same', '2012'))); for (const y of many('1994', { small: true } as Pressing['cd'])) expect(['flank', 'round']).not.toContain(settingOf(y)); });
  it('封底：曲目不多的单张有四种排法，张数多、曲目多、分段的只排成一列', () => {
    const disc = (n: number, head?: string) => ({ name: '1', tracks: Array.from({ length: n }, (_, i) => ({ id: `${i}`, title: `${i}`, duration: 200, head })) }), of = (sides: object[]) => new Set(Array.from({ length: 200 }, (_, i) => backOf({ id: 'b' + i, sides } as unknown as Pressing)));
    expect(of([disc(10), disc(0)])).toEqual(new Set(['list', 'mid', 'side', 'run'])); for (const l of [[disc(20), disc(0)], [disc(8), disc(0), disc(8), disc(0)], [disc(8, 'Suite')]]) expect(of(l)).toEqual(new Set(['list']));
  });
});
