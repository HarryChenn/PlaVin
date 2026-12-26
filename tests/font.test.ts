import { expect, it } from 'vitest';
// @ts-expect-error 测试跑在 Node 里，项目没装它的类型
import { readFileSync } from 'node:fs';
const src = import.meta.glob(['../src/ui/*.tsx', '../src/scene/*.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
it('界面用到的中文字几乎都在小字体里；漏多了就重跑 tools/font.py', () => {
  const sheet = (readFileSync('src/ui/sc.css', 'utf8') as string).split('\n').filter(l => l.includes('./sc-')).join(''), have = new Set([...sheet.matchAll(/U\+([0-9a-f]+)(?:-([0-9a-f]+))?/g)].flatMap(m => { const a = parseInt(m[1], 16), b = parseInt(m[2] ?? m[1], 16); return Array.from({ length: b - a + 1 }, (_, i) => a + i); }));
  const text = Object.values(src).map(s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '')).join(''), lost = [...new Set(text.match(/[\u3400-\u9fff]/g))].filter(c => !have.has(c.codePointAt(0)!));
  expect(have.size).toBeGreaterThan(600); expect(lost.length, '漏了：' + lost.join('')).toBeLessThan(8);
});
