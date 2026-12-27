import { describe, expect, it } from 'vitest';
import { tagOf } from '../src/catalog/tag';
import { colorsOf } from '../src/catalog/parseVinyl';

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
