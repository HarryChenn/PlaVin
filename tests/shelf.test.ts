import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sift } from '../src/catalog/seek';
import { addRecent, arrange, isSaved, onWall, readShelf, type ShelfItem, toggleSaved } from '../src/catalog/shelf';
import type { Album, Pressing } from '../src/catalog/types';

const al = (source: Album['source'], id: string, title = 'Rumours', artist = 'Fleetwood Mac') => ({ source, id, title, artist, year: '', genre: '', pressings: [] }) as Album, pr = (id: string) => ({ id, sides: [] }) as unknown as Pressing;
beforeEach(() => { const m = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }); });
const got = () => readShelf('recent').map(x => `${x.src}/${x.id}/${x.pid}`);

describe('最近播放', () => {
  it('同一张反复放只有一条，排到最前，停在最后放的那一版', () => {
    addRecent(al('discogs', '1'), pr('a')); addRecent(al('discogs', '2', 'Tusk'), pr('t')); addRecent(al('discogs', '1'), pr('a')); expect(got()).toEqual(['discogs/1/a', 'discogs/2/t']);
    addRecent(al('discogs', '1'), pr('b')); expect(got()).toEqual(['discogs/1/b', 'discogs/2/t']);
  });
  it('从精选进和从全部唱片进是同一张；同一来源里的同名专辑是两张', () => {
    addRecent(al('picks', '9'), pr('x')); addRecent(al('discogs', '1', 'rumours'), pr('a')); expect(got()).toEqual(['discogs/1/a']);
    addRecent(al('discogs', '5', 'Weezer', 'Weezer'), pr('blue')); addRecent(al('discogs', '6', 'Weezer', 'Weezer'), pr('green')); expect(got()).toEqual(['discogs/6/green', 'discogs/5/blue', 'discogs/1/a']);
  });
  it('从精选收藏的，搜出来的那一页上也是已收藏，不会收两份', () => {
    toggleSaved(al('picks', '4805'), pr('137')); expect(isSaved(al('discogs', '4805'), pr('137'))).toBe(true); expect(isSaved(al('discogs', '4805'), pr('138'))).toBe(false); expect(toggleSaved(al('discogs', '4805'), pr('137'))).toBe(false); expect(readShelf('saved')).toHaveLength(0);
  });
  it('以前存下的重复也合成一条；收藏可以留几个版本', () => {
    const o = (id: string, pid: string) => ({ src: 'discogs', id, pid, title: 'T' + id, artist: 'A', pressing: {}, at: 0 }); localStorage.setItem('vinyl-recent', JSON.stringify([o('1', 'b'), o('2', 'c'), o('1', 'a')])); expect(got()).toEqual(['discogs/1/b', 'discogs/2/c']);
    toggleSaved(al('discogs', '1'), pr('a')); toggleSaved(al('discogs', '1'), pr('b')); expect(readShelf('saved')).toHaveLength(2); expect(isSaved(al('discogs', '1'), pr('a'))).toBe(true);
  });
});
describe('在收藏里找', () => {
  const o = (title: string, artist: string, pressing: object) => ({ src: 'discogs', id: title, pid: title, title, artist, pressing, at: 0 }) as unknown as ShelfItem;
  const l = [o('Abbey Road', 'The Beatles', { label: 'Apple Records', catno: 'PCS 7088', year: '1969', country: 'UK' }), o('A Night At The Opera', 'Queen', { label: 'EMI', catno: 'EMTC 103', year: '1975', country: 'Netherlands', look: { text: 'Red Translucent' } }), o('Old', 'Nobody', {})], got = (q: string) => sift(l, q).map(x => x.title).join();
  it('艺人、编号、年份、国家、颜色、中文叫法都行', () => { expect([got('beatles 1969'), got('披头士'), got('PCS7088'), got('emtc 103'), got('netherlands'), got('queen red'), got('xyz')]).toEqual(['Abbey Road', 'Abbey Road', 'Abbey Road', 'A Night At The Opera', 'A Night At The Opera', 'A Night At The Opera', '']); expect(sift(l, ' ')).toBe(l); });
  it('墙上挂十张：新收的都在，其余每天换一批，同一天不变', () => {
    const m = Array.from({ length: 300 }, (_, i) => ({ ...o('T' + i, 'A', {}), id: String(7000 + i) })), at = (d: number, l = m) => onWall(l, d).map(x => x.title); expect(onWall(m.slice(0, 10), 1)).toEqual(m.slice(0, 10)); expect(at(9)).toEqual(at(9)); expect(new Set(at(9)).size).toBe(10); for (const t of ['T0', 'T1', 'T2', 'T3', 'T4']) expect(at(9)).toContain(t);
    const many = new Set<string>(); for (let d = 20000; d < 20100; d++) for (const t of at(d).slice(3, 6)) many.add(t); expect(many.size).toBeGreaterThan(150); expect(at(9, [{ ...o('New', 'A', {}), id: '1' }, ...m]).slice(3, 6)).toEqual(at(9).slice(3, 6)); expect(onWall([m[0], { ...m[0], pid: 'x' }], 1)).toHaveLength(1);
  });
  it('按艺人（不看 The，同一位按年份）、按年份（没写年份的在最后）', () => {
    const m = [o('Old', 'Nobody', {}), o('Help!', 'The Beatles', { year: '1965' }), ...l.slice(0, 2), o('范特西', '周杰伦', { year: '2001-09' }), o('淡淡幽情', '邓丽君', { year: '1983' })], by = (k: 'new' | 'artist' | 'year', lang: string) => arrange(m, k, s => s, lang).map(x => x.title).join('|');
    expect(by('new', 'zh')).toBe('Old|Help!|Abbey Road|A Night At The Opera|范特西|淡淡幽情'); expect(by('artist', 'zh')).toContain('Help!|Abbey Road|Old|A Night At The Opera'); expect(by('artist', 'zh')).toContain('淡淡幽情|范特西'); expect(by('year', 'en')).toBe('Help!|Abbey Road|A Night At The Opera|淡淡幽情|范特西|Old');
  });
});
