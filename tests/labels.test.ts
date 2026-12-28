import { expect, test } from 'vitest';
// @ts-expect-error 工具脚本没有类型
import { weigh } from '../tools/pack-labels.mjs';
test('厂牌名单：只沾一点边的往后放，首版就是这家出的不动', () => {
  expect(weigh(14, 1 / 84, 1 / 30)).toBe(2); // Depeche Mode 有一个版本挂着 Motown
  expect(weigh(13, 11 / 72, 0)).toBe(9); // Al Green 后来由 Motown 再版
  expect(weigh(13, 5 / 120, 1)).toBe(13); // Blue Note 首版，后来各家再版
  expect(weigh(14, 1 / 179, 1 / 83)).toBeLessThan(weigh(6, 2 / 5, 1)); // 飞碟：代理的麦当娜排在王傑后面
  expect(weigh(14, 46 / 156, 0)).toBe(14); expect(weigh(2, 0.01, 0)).toBe(0);
});
