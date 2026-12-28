import { describe, expect, it } from 'vitest';
import { tagOf } from '../src/catalog/tag';
import { colorsOf } from '../src/catalog/parseVinyl';
import { leadRow } from '../src/catalog/index';

describe('资料写明的标芯', () => {
  const of = (s: string) => { const t = tagOf(s); return [t.kind, t.paper, t.second].filter(Boolean); }, hue = (s: string) => colorsOf(s)[0];
  it('写了颜色的照写的', () => {
    expect(of('LP, Album, Red Labels')).toEqual([hue('red')]); expect(of('2 × 180g, Dark Blue Labels, LP')).toEqual([hue('dark blue')]); expect(of('White / Red Labels, LP')).toEqual([hue('white'), hue('red')]);
    expect(of('Black Print On White Labels')).toEqual([hue('white')]); expect(of('Gold On Maroon Labels')).toEqual([hue('maroon')]); expect(of('Silver Injection Moulded Labels')).toEqual([hue('silver')]); expect(of('Yellow Labels w/ Red Print')).toEqual([hue('yellow')]);
  });
  it('说的不是标芯的纸，不算', () => {
    for (const s of ['Red Text Label', 'Black Label Sleeve', 'Paper Labels', 'Label Variation', 'Blue Sleeve', 'Red Vinyl', 'Red Print On Labels', 'Pink Rim Labels', '']) expect(of(s)).toEqual([]);
    expect(of('Green Vinyl / Red Labels')).toEqual([hue('red')]); expect(of('Red Color Disc With Yellow Label')).toEqual([hue('yellow')]);
  });
  it('白标和试压片', () => { expect(of('12", White Label')).toEqual(['white']); expect(of('Blank Labels, 12"')).toEqual(['white']); expect(of('LP, White Label, Test Pressing')).toEqual(['test']); expect(of('Pink Label, White Label, Promo')).toEqual([hue('pink')]); expect(of('White Labels, LP')).toEqual([hue('white')]); });
});

describe('先选哪一版', () => {
  const v = (id: string, y: string, c: string, f: string, l = 'Apple') => [id, y, c, l, '', f, '0', ''], star = (...r: string[][]) => leadRow(r)?.star;
  it('印错的换成同一年同一国的普通版，没有就还是它', () => {
    const odd = v('1', '1969', 'UK', '1||LP,Album,Misprint'); expect(star(odd, v('2', '1969', 'US', '1||LP'), v('3', '1969', 'UK', '1||LP,Album'))).toBe('3'); expect(star(odd, v('2', '1969', 'US', '1||LP'), v('4', '1987', 'UK', '1||LP'))).toBe('1');
  });
  it('试压片、宣传片、非官方的换成年份最近的正式版', () => {
    expect(star(v('1', '2007', 'US', '1||LP,Album,Test Pressing'), v('2', '2015', 'US', '1||LP'), v('3', '2008', 'US', '1||LP,Album'), v('4', '2007', 'US', '1||LP,Promo'))).toBe('3'); expect(star(v('1', '2013', 'Germany', '1|Clear|LP,Unofficial Release'), v('2', '2014', 'Europe', '1||LP,Unofficial Release'))).toBe('1');
  });
  it('平常的照资料标明的原版', () => { expect(star(v('9', '1973', 'UK', '1||LP,Album'), v('2', '1972', 'Japan', '1||LP'))).toBe('9'); expect(star(v('9', '', 'UK', '1||LP'))).toBeUndefined(); });
});
