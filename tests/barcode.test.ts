import { afterEach, expect, it, vi } from 'vitest';
import { barcodeOf } from '../src/catalog/barcode';
import { listed } from '../src/catalog/musicbrainz';
afterEach(() => { vi.unstubAllGlobals(); });
it('认得出打的是条码', () => {
  expect(barcodeOf('8 88837 16861 8')).toEqual({ code: '888837168618', ok: true }); expect(barcodeOf('5099902987613')).toEqual({ code: '5099902987613', ok: true });
  expect(barcodeOf('0 9362-49793-4 0')).toEqual({ code: '093624979340', ok: true }); expect(barcodeOf('888837168617')?.ok).toBe(false);
  // 最后一位没印的补上；前面多登记一个 0 的是同一个
  expect(barcodeOf('88883716861')).toEqual({ code: '888837168618', ok: true }); expect(barcodeOf('05099902987613')?.code).toBe('5099902987613');
  for (const s of ['1984', 'SHVL 804', '7464-36939', '1999 2000', 'Nujabes', '20012002200320']) expect(barcodeOf(s)).toBeUndefined();
});
it('按条码问 MusicBrainz：有黑胶就不要 CD，同一张专辑的编号并在一起', async () => {
  const r = (id: string, g: string, format: string, no: string) => ({ id, title: g, 'artist-credit': [{ name: 'Someone' }], 'release-group': { id: g, title: g }, 'label-info': [{ 'catalog-number': no }], media: [{ format }] }); let asked = '';
  vi.stubGlobal('fetch', vi.fn(async (u: string) => { asked = new URL(u).searchParams.get('query')!; return new Response(JSON.stringify({ releases: [r('1', 'A', '12" Vinyl', 'X 1'), r('2', 'A', 'Vinyl', 'X 2'), r('3', 'B', 'CD', 'C 1'), r('4', 'A', 'Vinyl', '[none]')] })); }));
  expect((await listed('888837168618')).map(x => [x.a.title, x.nos, x.vinyl])).toEqual([['A', ['X 1', 'X 2'], true]]); expect(asked).toBe('barcode:("888837168618" OR "0888837168618")');
});
