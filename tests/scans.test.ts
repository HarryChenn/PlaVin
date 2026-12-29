import { describe, expect, it } from 'vitest';
import { backFrom, type Listed } from '../src/catalog/back';
import { findDisc, sort } from '../src/cd/scans';

const shot = (types: string[], id: string, comment = '') => ({ types, comment, thumbnails: { 500: `http://coverartarchive.org/release/x/${id}-500.jpg`, 1200: `http://coverartarchive.org/release/x/${id}-1200.jpg` } }), at = (id: string) => `https://coverartarchive.org/release/x/${id}-1200.jpg`;
describe('CD 的扫描图', () => {
  it('封底、碟托、盘面、歌词本各归各的', () => {
    const s = sort([shot(['Front'], '1'), shot(['Booklet'], '2'), shot(['Booklet'], '3'), shot(['Back', 'Spine'], '4'), shot(['Medium'], '5'), shot(['Medium', 'Matrix/Runout'], '6'), shot(['Tray'], '7')], 1);
    expect(s).toEqual({ back: at('4'), tray: at('7'), discs: [at('5')], pages: [at('2'), at('3')] });
  });
  it('两张碟：说明里写了第几张的按它，没写的按先后', () => {
    expect(sort([shot(['Medium'], 'b', 'Disc 2'), shot(['Medium'], 'a', 'CD 1')], 2).discs).toEqual([at('a'), at('b')]);
    expect(sort([shot(['Medium'], 'a'), shot(['Medium'], 'b')], 2).discs).toEqual([at('a'), at('b')]);
    expect(sort([shot(['Medium'], 'both')], 2).discs).toEqual([]);
    expect(sort([shot(['Medium'], 'd', 'DVD'), shot(['Medium'], 'a')], 1).discs).toEqual([at('a')]);
  });
  it('正反面拍在一张里的不当封底；没有大图的用小一点的', () => {
    expect(sort([shot(['Front', 'Back'], '1')], 1).back).toBeUndefined();
    expect(sort([{ types: ['Back'], thumbnails: { large: 'http://coverartarchive.org/a-500.jpg' } }], 1).back).toBe('https://coverartarchive.org/a-500.jpg');
  });
  it('只认 CD 的版本，扫描图多的优先', () => {
    const rel = (id: string, format: string, count: number): Listed => ({ id, title: '', date: '1997', country: 'XE', media: [{ format }], 'label-info': [{ 'catalog-number': 'NODATA 02' }], 'cover-art-archive': { front: true, back: true, artwork: true, count } });
    const p = { id: '1', catno: 'NODATA 02', barcode: '', country: 'Europe', year: '1997' };
    expect(backFrom([rel('lp', '12" Vinyl', 12), rel('few', 'CD', 2), rel('many', 'CD', 17), rel('one', 'CD', 1)], p, true)?.id).toBe('many');
    expect(backFrom([rel('lp', '12" Vinyl', 12), rel('many', 'CD', 17)], p)?.id).toBe('lp');
  });
  const paint = (cx: number, cy: number, r: number, bg: number[], ink: number[], n = 240) => { const d = new Uint8ClampedArray(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d.set([...(Math.hypot(x - cx, y - cy) < r ? ink : bg), 255], (y * n + x) * 4); return d; };
  it('找得到碟的外沿', () => {
    const c = findDisc(paint(124, 116, 96, [250, 250, 248], [40, 60, 140]), 240); expect(c.x).toBeCloseTo(124, 0); expect(c.y).toBeCloseTo(116, 0); expect(Math.abs(c.r - 96)).toBeLessThan(1.5);
    const full = findDisc(paint(120, 120, 119, [0, 0, 0], [180, 180, 180]), 240); expect(Math.abs(full.r - 119)).toBeLessThan(1.5);
  });
  it('背景和碟一个颜色、或者根本没有圆，就当碟顶着四边', () => {
    expect(findDisc(paint(120, 120, 90, [200, 200, 200], [205, 205, 205]), 240).r).toBeCloseTo(118.8, 1); expect(findDisc(new Uint8ClampedArray(240 * 240 * 4), 240).r).toBeCloseTo(118.8, 1);
  });
});
