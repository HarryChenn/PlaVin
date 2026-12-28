import { describe, expect, it } from 'vitest';
import { centreOf, holeOf } from '../src/catalog/hole';
import { fromFormat, respin } from '../src/catalog/discogs';
import { gapsOf } from '../src/scene/hub';

const make = (country: string, year: string, f = '7", 45 RPM, Single', label = 'x') => fromFormat({ id: '1', title: '', year, country, label, catno: '' }, f);
describe('没写中孔的七寸', () => {
  it('德国、法国、意大利、牙买加都是大孔，英国、澳大利亚不是', () => {
    for (const c of ['US', 'Canada', 'Germany', 'France', 'Italy', 'Jamaica', 'Spain', 'Belgium', 'Mexico', 'Peru', 'USA & Canada', 'German Democratic Republic (GDR)', 'Germany, Austria, & Switzerland']) expect([c, make(c, '1972').largeHole]).toEqual([c, true]);
    for (const c of ['UK', 'Australia', 'New Zealand', 'Ireland', 'India', 'South Africa', 'Singapore', '']) expect([c, make(c, '1972').largeHole]).toEqual([c, undefined]);
  });
  it('中途换过样式的按年份', () => {
    expect(['1964', '1978', '2005'].map(y => holeOf('Netherlands', y))).toEqual(['four', 'wide', 'solid']); expect(['1968', '1980'].map(y => holeOf('Czechoslovakia', y))).toEqual(['four', 'wide']);
    expect(['1986', '1996', '2016'].map(y => holeOf('Japan', y))).toEqual(['wide', 'solid', 'wide']); expect(['1973', '1976', '1984'].map(y => holeOf('Sweden', y))).toEqual(['four', 'wide', 'solid']); expect(holeOf('Germany', '2010')).toBe('solid');
    expect(['1970', '1978', '2015'].map(y => holeOf('Turkey', y))).toEqual(['four', 'wide', 'solid']); expect(['1965', '1975'].map(y => holeOf('Bulgaria', y))).toEqual(['solid', 'wide']); expect(['1967', '1978'].map(y => holeOf('Rhodesia', y))).toEqual(['tri', 'solid']); expect(['1984', '2022'].map(y => holeOf('USA & Europe', y))).toEqual(['wide', 'solid']); expect(['', '1970', '2012'].map(y => holeOf('Indonesia', y))).toEqual(['wide', 'wide', 'solid']);
  });
  it('港台、东南亚的小孔；中美洲、刚果、埃及一带大孔', () => {
    for (const c of ['Hong Kong', 'Malaysia', 'Singapore & Malaysia', 'Taiwan', 'China', 'Romania', 'USSR', 'Zambia', 'Argentina', 'Israel', 'Australasia', 'Worldwide', 'UK & US', 'Zimbabwe']) expect([c, holeOf(c, '1985')]).toEqual([c, 'solid']);
    for (const c of ['Zaire', 'Congo, Democratic Republic of the', 'El Salvador', 'Puerto Rico', 'Egypt', 'Bahamas, The', 'South Vietnam', 'USA & Canada']) expect([c, holeOf(c, '1972')]).toEqual([c, 'wide']); expect(['Ethiopia', 'Mauritius', 'Saudi Arabia', 'UK & Ireland'].map(c => holeOf(c, '1972'))).toEqual(['four', 'four', 'four', 'four']);
  });
  it('英国：早年 Decca 一系三角，随后四爪，七十年代末起实心', () => {
    expect([make('UK', '1956', undefined, 'Decca'), make('UK', '1956', undefined, 'Columbia'), make('UK', '1965', undefined, 'Decca'), make('UK', '1984')].map(p => [centreOf(p), gapsOf(p).length])).toEqual([['tri', 3], ['four', 4], ['four', 4], ['solid', 0]]);
  });
  it('写明了的照写的；33 转、十二寸、异形的不套', () => {
    expect([make('UK', '1965', 'Solid Centre, 7", 45 RPM'), make('Germany', '1965', '4-Prong Centre, 7", 45 RPM'), make('UK', '1984', 'Large Centre Hole, 7", 45 RPM'), make('Germany', '1965', '7", 33 ⅓ RPM, EP'), make('Germany', '1984', '12", 45 RPM'), make('Germany', '1984', '7", 45 RPM, Shape, Red Heart')].map(centreOf)).toEqual(['solid', 'four', 'wide', 'solid', 'solid', 'solid']);
    const p = make('Germany', '1968', '7", Single'); expect([respin(p, 45).largeHole, respin(p, 33).largeHole]).toEqual([true, undefined]);
  });
});
