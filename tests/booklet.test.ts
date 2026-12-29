import { describe, expect, it } from 'vitest';
import { bend, lay, PAGE } from '../src/cd/booklet';
describe('歌词本', () => {
  it('单页接着排，对开占左右两页；左右对不上的前面补一张白的', () => {
    const w = (img: string, wide = true) => ({ img, wide });
    expect(lay([w('a'), w('b')])).toEqual([{ img: 'a', half: -1 }, { img: 'a', half: 1 }, { img: 'b', half: -1 }, { img: 'b', half: 1 }]);
    expect(lay([w('x', false), w('a')])).toEqual([{ img: 'x', half: 0 }, { half: 0 }, { img: 'a', half: -1 }, { img: 'a', half: 1 }]);
    expect(lay([w('x', false), w('y', false)])).toEqual([{ img: 'x', half: 0 }, { img: 'y', half: 0 }]);
  });
  it('纸翻到哪儿都不变长，两头是平的', () => {
    for (const t of [0, 0.2, 0.5, 0.8, 1]) { const { x, z } = bend(t); let n = 0; for (let i = 1; i < x.length; i++) n += Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]); expect(n).toBeCloseTo(PAGE, 5); expect(Math.min(...z)).toBeGreaterThan(-1e-6); }
    expect(bend(0).x.at(-1)).toBeCloseTo(PAGE); expect(bend(1).x.at(-1)).toBeCloseTo(-PAGE); expect(bend(0).z.at(-1)).toBeCloseTo(0); expect(bend(1).z.at(-1)).toBeCloseTo(0);
  });
});
