// @ts-nocheck 直接读目录文件，不进类型检查
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { toEntry } from '../src/catalog/all';
import { singers } from '../src/catalog/artists';
import { emblem, emblemOf } from '../src/catalog/emblem';
import { find } from '../src/catalog/all';

const read = (dir, n) => JSON.parse(readFileSync(`public/${dir}/${n}.json`, 'utf8')).map(toEntry), all = ['top', 'rest', 'more'].flatMap(n => read('catalog', n));
const face = q => { const x = singers(q, find(all, q))[0]; return x && emblem(x.raw, all)?.id; };
describe('歌手的圆像', () => {
  it('不管搜什么，同一位歌手都是同一张：他收藏的人最多的那张', () => {
    for (const l of [['radiohead', 'radiohead kid a', 'radiohead 2016'], ['miles davis', 'miles davis 1959', 'bitches brew'], ['周杰伦', '周杰伦 范特西', '周杰倫 范特西'], ['the beatles', 'beatles', 'abbey road'], ['prince', 'prince 1999', 'prince sign']]) {
      const got = l.map(face); expect(got[0], l[0]).toBeTruthy(); expect(new Set(got).size, `${l}：${got}`).toBe(1);
    }
    expect(all.find(e => e.a.id === face('radiohead')).a.title).toBe(all.find(e => e.a.artist === 'Radiohead').a.title);
  });
  it('和别人合写的不算；目录里没有他的，第一次用哪张以后就用哪张', () => {
    const al = (artist, title) => ({ id: title, source: 'discogs', title, artist, year: '', genre: '', pressings: [] }), l = [al('Foo Bar / Other', 'A'), al('Foo Bar', 'B')].map(a => ({ a, bits: 0, key: '' }));
    expect(emblem('Foo Bar', l).id).toBe('B'); expect(emblem('Nobody Here', l)).toBeUndefined();
    expect(emblemOf('Nobody Here', l, al('Nobody Here', 'C')).id).toBe('C'); expect(emblemOf('Nobody Here', l, al('Nobody Here', 'D')).id).toBe('C'); expect(emblemOf('The Nobody Here', l, undefined)?.id).toBeUndefined();
  });
});
