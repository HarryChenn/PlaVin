import { expect, test } from 'vitest';
import { inkOn, ratio, rgb } from '../src/scene/art';

test('对比度照通行的算法', () => { expect(ratio('#000000', '#ffffff')).toBeCloseTo(21, 5); expect(ratio('#777777', '#ffffff')).toBeCloseTo(4.48, 1); });
test('字印在哪种底上都看得清', () => {
  const l = ['#000000', '#ffffff', '#f4efe2', '#808080', '#7a9bbf', '#c0392b', '#e8d21c', '#2b6e4a', '#5aa0e0', '#1b1c1e', '#b98c6a']; for (const bg of l) for (const a of l) for (const b of l) expect(ratio(inkOn(bg, [bg, a, b]), bg), `${bg} ${a} ${b}`).toBeGreaterThanOrEqual(4.4);
});
test('本来就看得清的用原来的颜色；不够的调深，还是那个蓝', () => {
  expect(inkOn('#f4efe2', ['#f4efe2', '#1d3f8f'])).toBe('#1d3f8f'); const [r, g, b] = rgb(inkOn('#f4efe2', ['#f4efe2', '#5aa0e0'])); expect(b).toBeGreaterThan(g); expect(g).toBeGreaterThan(r); expect(inkOn('#ffffff', ['#ffffff'])).toBe('#161616');
});
