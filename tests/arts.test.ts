import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Album } from '../src/catalog/types';
// 问到过的封面地址记在这台设备上，下次打开不再问 Apple
const url = (n: number | string) => `https://is1-ssl.mzstatic.com/image/${n}/600x600bb.jpg`; let box: Record<string, string>, asked: string[];
const album = (id: string, artist = 'Someone') => ({ id, source: 'discogs', title: `T${id}`, artist, year: '', genre: '摇滚', coverUrl: `https://caa/${id}`, pressings: [] }) as Album;
beforeEach(() => { vi.useFakeTimers({ now: new Date('2026-12-28') }); vi.resetModules(); box = {}; asked = []; vi.stubGlobal('localStorage', { getItem: (k: string) => box[k] ?? null, setItem: (k: string, v: string) => { box[k] = v; }, removeItem: (k: string) => { delete box[k]; } });
  vi.stubGlobal('fetch', async (u: string | URL) => { const s = String(u); if (s.includes('apple.json')) return new Response(JSON.stringify({ us: [1, 101] })); asked.push(s); return new Response(JSON.stringify({ results: s.includes('search') ? [{ wrapperType: 'collection', collectionId: 7, collectionName: 'T5', artistName: 'Someone', artworkUrl100: url(7).replace('600x600', '100x100') }] : [{ collectionId: 101, artworkUrl100: url(101).replace('600x600', '100x100') }] })); }); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
/** 重新打开网页 */
const visit = async () => { vi.resetModules(); asked = []; return { arts: await import('../src/catalog/arts'), quick: await import('../src/catalog/quick'), index: await import('../src/catalog') }; };
test('按编号取的、按艺人找来的，第二次打开都直接有，一个请求也不发', async () => {
  let v = await visit(); await v.quick.loadIds(); const a = album('1'), b = album('5'), p = v.quick.quickCover(a); await vi.advanceTimersByTimeAsync(50); await p; await v.index.spareCovers([b]); expect([a.coverUrl, b.spareUrl]).toEqual([url(101), url(7)]); expect(asked.length).toBeGreaterThan(1); await vi.advanceTimersByTimeAsync(1500);
  v = await visit(); const c = album('1'), d = album('5'); expect(v.quick.pending(c)).toBe(false); expect(c.coverUrl).toBe(url(101)); expect(c.spareUrl).toBe('https://caa/1'); expect(await v.index.spareCovers([d])).toBe(true); expect(d.spareUrl).toBe(url(7)); expect(asked).toEqual([]);
});
test('满一个月、地址打不开了、存坏了，都重新问；别处来的地址不记；断网不算打不开', async () => {
  let { arts } = await visit(); arts.keepArt('s1', url(1)); arts.keepArt('s2', url(2)); arts.keepArt('s3', 'https://i.discogs.com/x.jpg'); await vi.advanceTimersByTimeAsync(1500); ({ arts } = await visit()); expect(['s1', 's2', 's3'].map(arts.artOf)).toEqual([url(1), url(2), undefined]);
  vi.stubGlobal('navigator', { onLine: false }); arts.dropArt(url(1)); expect(arts.artOf('s1')).toBe(url(1)); vi.stubGlobal('navigator', { onLine: true }); arts.dropArt(url(1)); expect(arts.artOf('s1')).toBeUndefined(); await vi.advanceTimersByTimeAsync(1500); ({ arts } = await visit()); expect(arts.artOf('s1')).toBeUndefined();
  vi.setSystemTime(new Date('2027-01-29')); ({ arts } = await visit()); expect(arts.artOf('s2')).toBeUndefined(); box['vinyl-art-1'] = '{'; ({ arts } = await visit()); expect(arts.artOf('s2')).toBeUndefined();
});
test('最多记两千张，先忘最早的', async () => {
  let { arts } = await visit(); for (let i = 0; i < 2100; i++) arts.keepArt(`s${i}`, url(i)); await vi.advanceTimersByTimeAsync(1500); ({ arts } = await visit()); expect(arts.artOf('s50')).toBeUndefined(); expect(arts.artOf('s2099')).toBe(url(2099)); expect(box['vinyl-art-1'].length).toBeLessThan(4e5);
});
