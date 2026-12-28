import { describe, expect, it } from 'vitest';
import { hubOf, tagOf } from '../src/catalog/tag';
import { fromFormat } from '../src/catalog/discogs';
import { term } from '../src/catalog/terms';
import { setLang } from '../src/i18n';
import { gapsOf } from '../src/scene/hub';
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

describe('七寸的中孔', () => {
  const all = (l: string[]) => l.map(hubOf);
  it('写法很多，认得出是哪一种', () => {
    expect(new Set(all(['Tri-Centre', 'tricentre', 'Triangle Centre', 'Silver Triangle Center', 'tri - centre', '3-prong triangle centre']))).toEqual(new Set(['tri']));
    expect(new Set(all(['3-Prong Centre', 'Three Prong Push-Out Centre', '3 pin knock-out center', '3-P Centre', '3-pong center']))).toEqual(new Set(['three']));
    expect(new Set(all(['4 Prong Centre', '4-Pronged Center', 'Four Prong', 'Push-Out Centre', 'Knockout Centre', 'pushout', 'push centre', '4-spoke centre', 'removeable centre', 'press-out centre']))).toEqual(new Set(['four']));
    expect(new Set(all(['Large Centre Hole', 'Big Centerhole', 'jukebox centre', 'Wide Hole', 'dinked centre', 'without knock-out centre', 'centreless', 'large spindle hole']))).toEqual(new Set(['wide']));
    expect(new Set(all(['Solid Centre', 'solid black center', 'Small Center Hole', 'Paper Labels Solid Centre', 'small hole']))).toEqual(new Set(['solid']));
  });
  it('说的不是中孔的，不算', () => { expect(new Set(all(['Yellow Center Label', 'White Centre Labels', 'Large Centre Label', 'Pop-Out Cover', 'Gatefold', 'plastic tri-adapter']))).toEqual(new Set([undefined])); });
  const make = (f: string, country = 'UK') => fromFormat({ id: '1', title: '', year: '1972', country, label: 'x', catno: '' }, f);
  it('写明了的照写的，没写的按产地', () => {
    expect([make('7", 45 RPM, Single').largeHole, make('7", 45 RPM, Single', 'US').largeHole, make('Large Centre Hole, 7", 45 RPM').largeHole, make('Solid Center, 7", 45 RPM', 'US').largeHole]).toEqual([undefined, true, true, undefined]);
  });
  it('缝：三爪三条、四爪四条，只在七寸上；同一版每次一样', () => {
    expect([make('4 Prong Centre, 7", 45 RPM'), make('Tri-Centre, 7", 45 RPM'), make('Solid Centre, 7", 45 RPM'), make('4 Prong Centre, LP')].map(p => gapsOf(p).length)).toEqual([4, 3, 0, 0]);
    const p = make('3-Prong Centre, 7", 45 RPM'); expect(gapsOf(p)).toEqual(gapsOf(p)); expect(gapsOf(p).flat().every(([x, y]) => Math.hypot(x, y) < 1.0001)).toBe(true);
  });
  it('中文说法', () => { setLang('zh'); expect(['Tri Centre', '4-Prong Push-Out Centre', 'Push-Out Centre', '3 Prong Center', 'Solid Centre', 'Large Centre Hole', 'Silver Injection Labels', 'Injection Moulded Labels', 'Blue Injected Labels', 'Injection Moulded Silver Labels', 'Solid Gold'].map(term)).toEqual(['三角中孔', '四爪中孔', '可推出中孔', '三爪中孔', '小孔', '大孔', '银色注塑标芯', '注塑标芯', '蓝色注塑标芯', '银色注塑标芯', 'Solid Gold']); });
  it('注塑标芯', () => { expect([tagOf('Silver Injection Labels, 7"').mould, tagOf('Blue Injected Labels, 7"').mould, tagOf('PL - Plastic Products Pressing, 7"').mould, tagOf('Hard Plastic Type Material, LP').mould]).toEqual([true, true, undefined, undefined]); });
});
