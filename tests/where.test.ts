import { expect, test } from 'vitest';
import { GENRES } from '../src/catalog/all';
import { fromHash, toHash, type Where } from '../src/ui/where';

const cut = (h: string) => h.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
test('在看什么写进地址，再读回来一样', () => {
  const l: [Where, string][] = [
    [{ tab: 'all', q: '', dec: '' }, '#/'], [{ tab: 'all', q: '', dec: '1980' }, '#/in/all/1980'], [{ tab: 'picks', q: '', dec: '' }, '#/in/picks'], [{ tab: 'old', q: '', dec: '' }, '#/in/old'],
    [{ tab: GENRES.indexOf('爵士'), q: '', dec: '1970' }, '#/in/jazz/1970'], [{ tab: GENRES.indexOf('日本流行'), q: '', dec: '' }, '#/in/japanese'], [{ tab: GENRES.indexOf('影视音乐'), q: '', dec: '' }, '#/in/screen'],
    [{ tab: 'all', q: 'AC/DC', dec: '' }, '#/find/AC%2FDC'], [{ tab: 'all', q: '100%', dec: '2020' }, '#/find/100%25/2020'], [{ tab: 'all', q: '周杰倫', dec: '' }, `#/find/${encodeURIComponent('周杰倫')}`]];
  for (const [w, h] of l) { expect(toHash(w)).toBe(h); expect(fromHash(cut(h))).toEqual(w); }
  expect(toHash({ tab: 'all', q: 'Nujabes ', dec: '2000' }, 'Nujabes')).toBe('#/by/Nujabes/2000'); expect(toHash({ tab: 'all', q: 'Nujab', dec: '' }, 'Nujabes')).toBe('#/find/Nujab');
});
test('认不出的地址当首页', () => { for (const h of ['', '#/in/what', '#/in', '#/find', '#/xyz/abc', '#/in/all/1234']) expect(fromHash(cut(h))).toEqual({ tab: 'all', q: '', dec: '' }); });
