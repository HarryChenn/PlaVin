import { describe, expect, it } from 'vitest';
import { alone, mates, others, singers } from '../src/catalog/artists';
import type { Album } from '../src/catalog/types';

let id = 0; const al = (artist: string, title = 'T' + id) => ({ id: String(++id), source: 'discogs', title, artist, year: '', genre: '', pressings: [] }) as Album, raws = (q: string, l: Album[]) => singers(q, l).map(x => x.raw);
describe('搜索里的歌手', () => {
  it('名字对上的排第一，合写的署名不另算一位', () => {
    const l = [al('Nujabes / Fat Jon', 'Departure'), al('Nujabes'), al('Nujabes, L-Universe'), al('Nujabes Feat. Shing02')];
    expect(raws('nujabes', l)).toEqual(['Nujabes']); expect(singers('nujabes', l)[0].n).toBe(4);
  });
  it('The 可以不打，只打一部分名字也列出来', () => {
    expect(raws('beatles', [al('The Beatles')])).toEqual(['The Beatles']);
    expect(raws('prince', [al('Prince'), al('Prince And The Revolution'), al('Prince Buster')])).toEqual(['Prince', 'Prince Buster']);
    expect(raws('davis', [al('Miles Davis'), al('Spencer Davis Group'), al('Davisson')])).toEqual(['Miles Davis', 'Spencer Davis Group']);
  });
  it('只打了名，先出最有名的那位；带乐队的不另算', () => {
    expect(raws('miles', [al('Miles Davis'), al('The New Miles Davis Quintet'), al('Miles'), al('Miles Davis All Stars')])).toEqual(['Miles Davis', 'Miles']);
  });
  it('译名、原名、繁简都认', () => {
    const l = [al('具島直子 = Naoko Gushima')]; expect(raws('naoko gushima', l)).toEqual([l[0].artist]); expect(raws('具岛直子', l)).toEqual([l[0].artist]);
  });
  it('打的是专辑名，给唱这张的人；不相干的不给', () => {
    expect(raws('modal soul', [al('Nujabes', 'Modal Soul'), al('Various', 'Modal Soul Classics')])).toEqual(['Nujabes']);
    expect(raws('greatest hits', [al('Queen', 'Greatest Hits Live'), al('ABBA', 'The Greatest Hits')])).toEqual([]);
    expect(raws('blues', [al('Various', 'Blues')])).toEqual([]);
  });
  it('一个人的和合作的分得开，合作过谁也认得出', () => {
    const l = [al('Nujabes'), al('Nujabes / Fat Jon'), al('Nujabes, Shing02'), al('Nujabes Feat. Shing02'), al('Uyama Hiroto & Nujabes')];
    expect(l.map(a => alone(a, 'Nujabes'))).toEqual([true, false, false, false, false]); expect(mates('Nujabes', l).map(x => x.raw)[0]).toBe('Shing02'); expect(mates('Nujabes', l).map(x => x.raw)).toContain('Fat Jon');
    expect(others('Nujabes', [al('DJ Shadow'), al('Nujabes'), al('DJ Shadow'), al('Various'), al('Gang Starr')]).map(x => x.raw)).toEqual(['DJ Shadow', 'Gang Starr']);
  });
});
