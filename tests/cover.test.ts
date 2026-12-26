import { expect, test } from 'vitest';
import { wrap } from '../src/scene/art';

// 假的画布：汉字、假名一个字宽 1，其余宽 0.55，按 100px 量
const g = { font: '', measureText: (t: string) => ({ width: [...t].reduce((s, c) => s + (/[\u3000-\u9fff]/.test(c) ? 100 : 55), 0) }) } as unknown as CanvasRenderingContext2D;
const flat = (s: string) => s.replace(/\s+/g, '');

test('自动画的封面：短名字一行，长名字折行，一个字也不丢', () => {
  expect(wrap(g, 'Spacy', 876)).toEqual({ lines: ['Spacy'], size: 112 });
  for (const t of ['Live At The Greek - Excess All Areas', 'Not Enough / No Control On The Funky Bass / Groove In A Box', '愛を描いて = Let\'s Kiss The Sun / 潮騒', 'Supercalifragilisticexpialidocious']) {
    const r = wrap(g, t, 876); expect(flat(r.lines.join(''))).toBe(flat(t)); expect(r.lines.length).toBeLessThanOrEqual(3); expect(r.lines.slice(1).some(l => /^[-/=ー、。]/.test(l))).toBe(false);
    for (const l of r.lines) expect(g.measureText(l).width * r.size / 100).toBeLessThanOrEqual(877);
  }
  expect(wrap(g, 'Live At The Greek - Excess All Areas', 876).size).toBeGreaterThan(70);
});
