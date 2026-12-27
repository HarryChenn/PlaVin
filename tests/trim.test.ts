import { expect, test } from 'vitest';
import { brief, type Ctx, trim } from '../src/scene/art';
// 一个字算半个字号宽
const pen = () => ({ font: '40px x', measureText(this: { font: string }, t: string) { return { width: t.length * parseFloat(/([\d.]+)px/.exec(this.font)![1]) / 2 }; } }) as unknown as Ctx;
test('太长的署名只写前几位，不缩成看不清的小字', () => {
  const g = pen(), who = 'Beethoven, Furtwängler, Schwarzkopf, Höngen, Hopf, Otto Edelmann, Chor der Bayreuther Festspiele';
  expect(trim(g, who, 760)).toBe('Beethoven, Furtwängler, Schwarzkopf…'); expect(trim(g, 'Led Zeppelin', 700)).toBe('Led Zeppelin');
  expect(trim(g, 'Klavierkonzerte Nr. 4 G-dur Op. 58 & Nr. 5', 660)).toBe('Klavierkonzerte Nr. 4 G-dur…'); expect(trim(g, 'Klavierkonzerte Nr. 4 G-dur', 400)).toBe('Klavierkonzerte…'); expect(trim(g, '鄧麗君淡淡幽情演唱會實況錄音', 200)).toBe('鄧麗君淡淡幽情演唱…'.slice(0, 9) + '…');
  expect(brief(g, who, 800, 40)).toMatch(/^Beethoven, .*…$/); expect(parseFloat(/([\d.]+)px/.exec(g.font)![1])).toBeGreaterThan(28); expect(brief(g, 'The Beatles', 800, 40)).toBe('The Beatles');
});
