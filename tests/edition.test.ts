import { describe, expect, it } from 'vitest';
import { fromDump } from '../src/catalog/discogs';
import { discsIn } from '../src/catalog/edition';

const at = (s: string) => s.split(' '), run = (n: number) => Array.from({ length: n }, (_, i) => `${i + 1}`);
describe('把印了多少份填进“几张”的', () => {
  it('曲目只有一两张的量，按真正几张', () => {
    expect(discsIn(300, 'Grey Vinyl|12",Limited Edition', at('A B1 B2'))).toBe(1);
    expect(discsIn(100, '|LP,Album,Stereo', run(9))).toBe(1);
    expect(discsIn(100, '|12",45 RPM', ['Face A'])).toBe(1);
    expect(discsIn(200, '|LP,Album', at('A1 A2 B1 B2 C1 D1'))).toBe(2);
    expect(discsIn(25, '|LP,Album,Stereo', at('A1 A2 A3 B1 B2 B3'))).toBe(1);
    expect(discsIn(20, '|7",45 RPM,Limited Edition', at('1 2'))).toBe(1);
    expect(discsIn(15, '|LP,Test Pressing', at('A1 A2 B1 B2'))).toBe(1);
  });
  it('真有这么多张的不动', () => {
    expect(discsIn(10, '|7",45 RPM,Limited Edition', at('1A 1B 2A 2B 3A 3B'))).toBe(10); // 第几张、哪一面
    expect(discsIn(10, '|7",45 RPM', at('A B A B A B'))).toBe(10);
    expect(discsIn(100, '|7",Limited Edition', Array.from({ length: 200 }, (_, i) => `${i + 1}`))).toBe(100);
    expect(discsIn(40, '|LP,Mono', at('1 2').map(x => `Vol. ${x}`))).toBe(40);
    expect(discsIn(10, 'Box Set|LP,Stereo', at('1 2'))).toBe(10);
    expect(discsIn(12, '|LP,Compilation', at('A1 A2 B1 B2'))).toBe(12);
    expect(discsIn(19, '|LP,Stereo', at('A1 B1 C1 D1'))).toBe(19); // 说不准
    expect(discsIn(20, '|LP', [])).toBe(20);
    expect(discsIn(2, '|LP', at('A B'))).toBe(2);
  });
  it('整份数据里的一版：不再是三百张一盒', () => {
    const p = fromDump(['1', '2024', 'UK', 'X', 'SPIN 3', '300|Grey Vinyl|12",Limited Edition', '0', ''], [['A', 'One', '', ''], ['B1', 'Two', '', ''], ['B2', 'Three', '', '']]);
    expect(p.packaging).toBe('single'); expect(p.notes).not.toMatch(/300/); expect(p.sides.map(s => s.tracks.length)).toEqual([1, 2]);
  });
});
