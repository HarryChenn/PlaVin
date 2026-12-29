import { describe, expect, it } from 'vitest';
import { cdFromDump, discsOf, sec, specOf } from '../src/cd/parse';
const at = (...l: string[]) => l.map(x => { const [a, t = 'x', d = '3:00'] = x.split('|'); return [a, t, d, '']; }), counts = (l: string[][], n = 1) => discsOf(l, n).filter((_, i) => i % 2 === 0).map(s => s.tracks.length);
describe('CD 的规格', () => {
  it('盒子', () => {
    expect(specOf('1||Album').cd).toEqual({ kind: 'cd', case: 'jewel' }); expect(specOf('1||Album').assumed).toEqual(['包装']);
    expect(specOf('1|Digipak|Album').cd.case).toBe('digipak'); expect(specOf('1|Gatefold Cardboard Sleeve|Album').cd).toMatchObject({ case: 'card', fold: true });
    expect(specOf('1|Mini-LP Sleeve, SHM-CD|Album,Reissue').cd).toMatchObject({ case: 'mini', tech: ['SHM-CD'] }); expect(specOf('1||Mini,Single').cd).toMatchObject({ case: 'snap', small: true });
    expect(specOf('1||Maxi-Single').cd.case).toBe('slim'); expect(specOf('3||Compilation').cd.case).toBe('fat'); expect(specOf('6||Compilation;+1|Box Set||').cd.case).toBe('box');
    expect(specOf('1||Album', 'standard jewel case,clear tray,16-page booklet')).toMatchObject({ cd: { case: 'jewel', tray: 'clear', pages: 16 }, assumed: [] });
  });
  it('SACD、附带的碟', () => { expect(specOf('$1||Hybrid,Album').cd.kind).toBe('hybrid'); expect(specOf('$1||Album').cd.kind).toBe('sacd'); expect(specOf('1||Album;+1|DVD||NTSC').cd.extra).toEqual(['DVD']); expect(specOf('1|2CD|Album').discs).toBe(2); });
});
describe('CD 的曲目', () => {
  it('一张', () => { expect(counts(at('1', '2', '3'))).toEqual([3]); expect(counts(at('1-1', '1-2'))).toEqual([2]); });
  it('几张', () => { expect(counts(at('1-1', '1-2', '2-1'), 2)).toEqual([2, 1]); expect(counts(at('CD1-1', 'CD2-1', 'CD2-2'), 2)).toEqual([1, 2]); expect(counts(at('1', '2', '1', '2', '3'), 2)).toEqual([2, 3]); expect(counts(at('1.01', '1.02', '2.01'), 2)).toEqual([2, 1]); });
  it('接着往下数的按时长分', () => expect(counts(at('1', '2', '3', '4'), 2)).toEqual([2, 2]));
  it('几段的曲子', () => {
    expect(counts([['', 'Symphony', '', ''], ['>1', 'I', '5:00', ''], ['>2', 'II', '6:00', ''], ['3', 'Encore', '2:00', '']])).toEqual([3]); expect(discsOf([['', 'Symphony', '', ''], ['>1', 'I', '5:00', '']])[0].tracks[0].head).toBe('Symphony');
    expect(discsOf([['1', 'Medley', '', ''], ['>', 'A', '2:00', ''], ['>', 'B', '3:00', '']])[0].tracks).toMatchObject([{ title: 'Medley', duration: 300 }]);
  });
  it('小标题管着下面几首；录像、DVD 上的不算', () => { expect(discsOf(at('|Live|', '1', '2'))[0].tracks[1].head).toBe('Live'); expect(counts(at('1', '2', 'Video 1', 'DVD-1'))).toEqual([2]); });
  it('时长', () => { expect(sec('3:45')).toBe(225); expect(sec('1:02:03')).toBe(3723); expect(sec('')).toBe(0); expect(sec('abc')).toBe(0); });
});
it('日本版有侧标', () => { const p = (land: string) => cdFromDump(['1', '1990', land, 'EMI', 'TOCP-1', '1||Album', '0', ''], at('1')); expect(p('Japan').obi).toBe(true); expect(p('UK').obi).toBe(false); expect(p('UK').notes).toBe('Album'); });
