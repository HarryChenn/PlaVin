import { describe, expect, it } from 'vitest';
import { fromDump, respin } from '../src/catalog/discogs';
import { guessSpeed, likeOthers, unsaid } from '../src/catalog/speed';

/** each：每面几首 */
const make = (country: string, year: string, f: string, each = 1, notes = '', len = '') => fromDump(['1', year, country, 'X', '1', f, '0', notes], ['A', 'B'].flatMap(s => Array.from({ length: each }, (_, i) => [`${s}${i + 1}`, `${s}${i}`, len, ''])));
describe('没写转速的', () => {
  it('写明了的、写着 LP 的、老唱片不猜', () => {
    for (const f of ['1||12",45 RPM', '1||12",33 ⅓ RPM', '1||LP,Album', '!1||10",78 RPM', '1||12",16 ⅔ RPM', '1||12",33 ⅓ RPM,45 RPM', '1|45 rpm|12"']) { const p = make('UK', '1985', f); expect(unsaid(p), f).toBe(false); expect(p.assumed ?? [], f).not.toContain('转速'); }
    const p = make('UK', '1985', '1||12",Maxi-Single'); expect(p.assumed).toContain('转速');
  });
  it('按国家、年代、一面几首猜：英国的十二寸单曲多是 45，美国的多是 33', () => {
    expect(make('UK', '1986', '1||12",Single').rpm).toBe(45); expect(make('Germany', '1986', '1||12",Maxi-Single').rpm).toBe(45);
    expect(make('US', '1983', '1||12",Single', 2).rpm).toBe(33); expect(make('US', '1968', '1||7",Single').rpm).toBe(45); expect(make('USSR', '1978', '1||7",EP', 2).rpm).toBe(33);
    expect(guessSpeed({ country: '火星', year: '', notes: '7"', size: 7 }, [])).toBe(45);
  });
  it('备注说明两面各是几转的，不算猜的', () => { const p = make('Sweden', '1993', '1||12",EP', 2, 'Side A: 45 RPM. Side B: 33 RPM'); expect(p.mixed).toEqual([45, 33]); expect(p.assumed).not.toContain('转速'); });
  it('同一张专辑别的版本写了就照它，同一国的优先', () => {
    const us = make('US', '1984', '1||12",33 ⅓ RPM', 2), uk = make('UK', '1984', '1||12",45 RPM', 2), lp = make('UK', '1984', '1||LP,Album', 2), more = make('UK', '1984', '1||12",33 ⅓ RPM', 5), p = make('US', '1984', '1||12"', 2);
    expect(likeOthers(p, [p, us, uk, uk])).toBe(33); expect(likeOthers(make('Italy', '1984', '1||12"', 2), [us, uk, uk])).toBe(45); expect(likeOthers(p, [p, lp, more])).toBeUndefined(); expect(likeOthers(make('Italy', '1984', '1||12"', 2), [us, uk])).toBeUndefined();
  });
  it('七寸猜成 33 的，美国的也不是大孔', () => { const p = make('US', '1968', '1||7",Single'); expect(p.largeHole).toBe(true); expect(respin(p, 33).largeHole).toBeUndefined(); expect(respin(respin(p, 33), 45).largeHole).toBe(true); expect(respin(p, 33).assumed!.filter(x => x === '转速')).toHaveLength(1); });
});
