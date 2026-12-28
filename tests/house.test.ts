import { describe, expect, it } from 'vitest';
import type { Pressing } from '../src/catalog/types';
import { bagged, bagSize } from '../src/scene/house';
import { dimsOf } from '../src/audio/groove';

const p = (x: Partial<Pressing>): Pressing => ({ id: '1', label: 'Stax', catno: '', country: 'US', year: '1965', size: 7, rpm: 45, packaging: 'single', inner: 'white', weight: 40, look: { style: 'black', colors: [], opacity: 1, text: '' }, sides: [{ name: 'A', tracks: [] }, { name: 'B', tracks: [] }], notes: '7", 45 RPM, Single', ...x } as Pressing), a = { source: 'discogs' as const };
describe('厂牌纸袋', () => {
  it('没有封面图的老单曲：英语国家的装厂牌纸袋，欧洲大陆和日本的不猜', () => {
    expect(bagged(a, p({}), false)).toBe('likely'); expect(bagged(a, p({ country: 'UK', year: '1972' }), false)).toBe('likely');
    for (const x of [{ country: 'France' }, { country: 'Japan' }, { country: '' }, { year: '1984' }, { year: '' }, { size: 12 as const }, { notes: '7", 45 RPM, EP' }, { notes: '7", 45 RPM, Album' }]) expect(bagged(a, p(x), false), JSON.stringify(x)).toBe('');
  });
  it('资料写明是厂牌纸袋、开窗的，哪年哪国都算；写明有图片封套的不算', () => {
    for (const notes of ['12", 33 ⅓ RPM, Company Sleeve', '12", Single, Die-Cut Sleeve', '7", Generic Company Sleeve', '12", Diecut', '7", Generic Sleeve']) expect(bagged(a, p({ year: '1990', country: 'Germany', size: 12, notes }), false), notes).toBe('said');
    for (const notes of ['7", Single, Picture Sleeve', '7", Single, Poster Sleeve', '7", Laminated Sleeve', '7", Single, Fold-Out Sleeve']) expect(bagged(a, p({ notes }), false), notes).toBe('');
  });
  it('有封面图就用图；套装、折门、异形不装纸袋；78 转单张都是纸袋', () => {
    expect(bagged(a, p({}), true)).toBe(''); expect(bagged(a, p({ coverUrl: 'x' }), false)).toBe(''); expect(bagged({ source: 'archive' }, p({ rpm: 78, packaging: 'paper' }), false)).toBe('');
    for (const x of [{ packaging: 'gatefold' as const }, { packaging: 'box' as const }, { shape: 'heart' as Pressing['shape'] }]) expect(bagged(a, p(x), false)).toBe('');
    expect(bagged(a, p({ rpm: 78, size: 10, packaging: 'paper' }), true)).toBe('said');
  });
  it('圆窗比标芯大一圈，袋子比唱片宽', () => { const x = p({}), { w, r } = bagSize(x); expect(r).toBeGreaterThan(dimsOf(x).label); expect(r).toBeLessThan(dimsOf(x).label + 0.1); expect(w).toBeGreaterThan(dimsOf(x).far * 2); });
});
