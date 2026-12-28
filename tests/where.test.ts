import { expect, test } from 'vitest';
import { GENRES } from '../src/catalog/all';
import { byYear, eraIn, fromHash, inDecade, kindIn, listAt, toHash, type Where } from '../src/ui/where';

const cut = (h: string) => h.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
test('在看什么写进地址，再读回来一样', () => {
  const l: [Omit<Where, 'kind'> & { kind?: string }, string][] = [
    [{ tab: 'old', q: '', dec: '', kind: '爵士' }, '#/in/old/jazz'], [{ tab: 'old', q: '', dec: '', kind: '喜剧' }, '#/in/old/comedy'],
    [{ tab: 'all', q: '', dec: '' }, '#/'], [{ tab: 'all', q: '', dec: '1980' }, '#/in/all/1980'], [{ tab: 'picks', q: '', dec: '' }, '#/in/picks'], [{ tab: 'old', q: '', dec: '' }, '#/in/old'],
    [{ tab: GENRES.indexOf('爵士'), q: '', dec: '1970' }, '#/in/jazz/1970'], [{ tab: GENRES.indexOf('日本流行'), q: '', dec: '' }, '#/in/japanese'], [{ tab: GENRES.indexOf('影视音乐'), q: '', dec: '' }, '#/in/screen'],
    [{ tab: 'all', q: 'AC/DC', dec: '' }, '#/find/AC%2FDC'], [{ tab: 'all', q: '100%', dec: '2020' }, '#/find/100%25/2020'], [{ tab: 'all', q: '周杰倫', dec: '' }, `#/find/${encodeURIComponent('周杰倫')}`]];
  for (const [x, h] of l) { const w = { kind: '', ...x }; expect(toHash(w)).toBe(h); expect(fromHash(cut(h))).toEqual(w); }
  expect(toHash({ tab: 'all', q: 'Nujabes ', dec: '2000', kind: '' })).toBe('#/find/Nujabes/2000');
});
test('认不出的地址当首页', () => { for (const h of ['', '#/in/what', '#/in', '#/find', '#/xyz/abc', '#/in/all/1234', '#/in/all/jazz']) expect(fromHash(cut(h))).toEqual({ tab: 'all', q: '', dec: '', kind: '' }); expect(fromHash(cut('#/in/old/1980'))).toEqual({ tab: 'old', q: '', dec: '', kind: '' }); });
test('按年代筛、按年份排：1950 连更早的也算，没写年份的放最后', () => {
  const l = ['1948', '1959', '1960', '', '1969', '1970'].map(year => ({ year })), of = (d: string) => l.filter(a => inDecade(a, d)).map(a => a.year);
  expect(of('1950')).toEqual(['1948', '1959']); expect(of('1960')).toEqual(['1960', '1969']); expect(of('2020')).toEqual([]);
  expect([...l].sort(byYear('new')).map(a => a.year)).toEqual(['1970', '1969', '1960', '1959', '1948', '']); expect([...l].sort(byYear('old')).map(a => a.year)).toEqual(['1948', '1959', '1960', '1969', '1970', '']);
});
test('搜的字里写着年代，厂牌页、风格页直接翻到那十年', () => {
  for (const [q, d] of [['blue note 1965', '1960'], ['city pop 80s', '1980'], ['滚石 90年代', '1990'], ['百代 1938', '1950'], ['blue note', ''], ['1984 1999', ''], ['1984', '']]) expect(eraIn(q), q).toBe(d);
  expect(listAt('label', 'AC/DC', '1960')).toBe('#/label/AC%2FDC/1960'); expect(listAt('style', 'City Pop')).toBe('#/style/City%20Pop');
});
test('打的是一整类唱片：中英文、繁体、带年代的都认；人名、专辑名里碰巧有这个字的不算', () => {
  for (const [q, g] of [['爵士', '爵士'], ['jazz 1959', '爵士'], ['摇滚 70年代', '摇滚'], ['搖滾樂', '摇滚'], ['Hip-Hop', '嘻哈'], ['hip hop 90s', '嘻哈'], ['古典', '古典'], ['民谣', '民谣与世界音乐'], ['ジャズ', '爵士'], ['日本 80s', '日本流行'], ['华语', '华语流行'], ['soul', '放克与灵魂']]) expect(GENRES[kindIn(q)!], q).toBe(g);
  for (const q of ['kid rock', '爵士乐团', 'acid jazz', '1984', '', 'japan', 'pop will eat itself']) expect(kindIn(q), q).toBeUndefined();
});
