import { beforeEach, expect, test, vi } from 'vitest';
import { backFrom, type Listed } from '../src/catalog/back';
import { facesOf, pickFace, shotKey } from '../src/catalog/faces';
import type { Pressing } from '../src/catalog/types';
const kept = new Map<string, string>(); beforeEach(() => { kept.clear(); vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) }); });
const r = (id: string, no: string, x: Partial<Listed> & { on?: string } = {}): Listed => ({ id, title: 'T', country: 'GB', date: '1977', 'label-info': [{ 'catalog-number': no }], media: [{ format: '12" Vinyl' }], 'cover-art-archive': { front: true, back: true }, ...x, relations: x.on ? [{ url: { resource: 'https://www.discogs.com/release/' + x.on } }] : [] });
const p = (x: Partial<Pressing> = {}) => ({ id: '100', catno: 'K 56 344', country: 'UK', year: '1977', ...x }) as Pressing;
test('封底：版本号对上最准，其次条码、唱片编号；编号写法不同也认得', () => {
  expect(backFrom([r('a', 'K56344'), r('b', 'WB 1', { on: '100' })], p())).toEqual({ id: 'b', sure: true }); expect(backFrom([r('a', 'K56344')], p())).toEqual({ id: 'a', sure: true });
  expect(backFrom([r('a', 'X 1'), r('c', 'X 2', { barcode: '0081227979386' })], p({ barcode: '081227979386', catno: '' }))?.id).toBe('c'); expect(backFrom([r('a', 'BS 3010'), r('b', 'WB 56344')], p({ catno: 'WB 56 344, BS 1' }))?.id).toBe('b');
});
test('编号相同的挑同一个国家、年份近的；没有封底、撤下的、CD 都不算', () => {
  expect(backFrom([r('de', 'K56344', { country: 'DE' }), r('gb', 'K56344', { date: '1983' }), r('gb77', 'K56344')], p())?.id).toBe('gb77'); expect(backFrom([r('eu', 'K56344', { country: 'XE', date: '2011' }), r('us', 'K56344', { country: 'US', date: '2011' })], p({ country: 'Europe', year: '2011' }))?.id).toBe('eu');
  expect(backFrom([r('de', 'K56344', { country: 'DE', date: '1983' })], p())).toEqual({ id: 'de', sure: false });
  expect(backFrom([r('a', 'K56344', { 'cover-art-archive': { front: true, back: false } }), r('b', 'K56344', { 'cover-art-archive': { front: true, back: true, darkened: true } }), r('c', 'K56344', { media: [{ format: 'CD' }] }), r('d', 'BS 3010')], p())).toBeUndefined(); expect(backFrom([r('a', 'none')], p({ catno: 'none' }))).toBeUndefined();
});
test('Discogs 的照片认不准时用它；自己挑的、说了不要照片的听自己的', () => {
  const known = 'https://coverartarchive.org/release/0a1b2c3d-0000-4000-8000-000000000001/back-500', shots = [0, 1].map(i => ({ u: `https://i.discogs.com/s/w:600/R1-${i}.jpeg`, t: '', w: 600, h: i ? 300 : 600 })), x = p({ shots, notes: 'LP', size: 12, look: { style: 'black', colors: [], opacity: 1, text: '' }, sides: [], knownBack: known } as Partial<Pressing>);
  expect(facesOf(x).backUrl).toBe(known); pickFace('100', 'rear', '-'); expect(facesOf(x).backUrl).toBeUndefined(); pickFace('100', 'rear', shotKey(shots[1].u)); expect(facesOf(x).backUrl).toBe(shots[1].u); pickFace('100', 'rear', shotKey(known)); expect(facesOf(x).backUrl).toBe(known);
});
