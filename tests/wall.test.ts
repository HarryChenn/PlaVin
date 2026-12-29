import { describe, expect, it } from 'vitest';
import { rows, spots } from '../src/scene/wall';

describe('墙上的收藏怎么排', () => {
  it('横屏一排最多五张、两排十张；竖屏两张一排、三排', () => {
    expect([1, 3, 5, 6, 7, 10, 30].map(n => rows(n, false))).toEqual([[1], [3], [5], [3, 3], [4, 3], [5, 5], [5, 5]]);
    expect([0, 1, 3, 6, 30].map(n => rows(n, true))).toEqual([[], [1], [2, 1], [2, 2, 2], [2, 2, 2]]);
  });
  it('最近收藏的在最下面一排中间，互不压着，都在墙里、在靠墙的封套上面', () => {
    for (const tall of [false, true]) for (let n = 1; n < 12; n++) {
      const l = spots(n, tall), w = tall ? 2.56 : 3.12, low = Math.min(...l.map(p => p[1])), mid = l.reduce((s, p) => s + p[0], 0) / l.length; expect(l[0][1]).toBe(low); for (const p of l) if (p[1] === low) expect(Math.abs(p[0] - mid)).toBeGreaterThanOrEqual(Math.abs(l[0][0] - mid) - 1e-9);
      l.forEach((a, i) => { expect(a[1] - w / 2).toBeGreaterThan(3.2); expect(a[1] + w / 2).toBeLessThan(19); expect(Math.abs(a[0]) + w / 2).toBeLessThan(10); for (const b of l.slice(i + 1)) expect(Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]))).toBeGreaterThan(w); });
    }
  });
  it('CD 是塑料盒真实的大小：横屏一排六张、三排，竖屏一排三张、四排，也互不压着、都在墙里', () => {
    expect([1, 6, 7, 9, 13, 18, 30].map(n => rows(n, false, true))).toEqual([[1], [6], [4, 3], [5, 4], [5, 5, 3], [6, 6, 6], [6, 6, 6]]);
    expect([0, 2, 4, 7, 30].map(n => rows(n, true, true))).toEqual([[], [2], [2, 2], [3, 3, 1], [3, 3, 3, 3]]);
    for (const tall of [false, true]) for (let n = 1; n < 20; n++) { const l = spots(n, tall, true); l.forEach((a, i) => { expect(a[1] - 0.625).toBeGreaterThan(3.2); expect(a[1] + 0.625).toBeLessThan(12); expect(Math.abs(a[0]) + 0.71).toBeLessThan(tall ? 3.2 : 6); for (const b of l.slice(i + 1)) expect(Math.abs(a[0] - b[0]) > 1.42 || Math.abs(a[1] - b[1]) > 1.25).toBe(true); }); }
  });
});
