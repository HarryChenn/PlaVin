import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Album } from '../src/catalog/types';
// 热门专辑的封面：编号早就配好，前后脚要的合成一个请求向 Apple 取
const album = (id: string, source: Album['source'] = 'discogs') => ({ id, source, title: id, artist: 'x', year: '', genre: '', coverUrl: `https://caa/${id}`, pressings: [] }) as Album;
let asked: string[] = [], answer: (u: string) => Response | Promise<Response>;
const art = (...ids: number[]) => new Response(JSON.stringify({ results: ids.map(i => ({ collectionId: i, artworkUrl100: `https://a/${i}/100x100bb.jpg` })) }));
beforeEach(() => { vi.resetModules(); asked = []; vi.stubGlobal('fetch', async (u: string | URL) => { const s = String(u); if (s.includes('apple.json')) return new Response(JSON.stringify({ us: [1, 101, 2, 102, 3, 103], jp: [4, 104] })); asked.push(s); return answer(s); }); });
afterEach(() => vi.unstubAllGlobals());
const load = async () => { const m = await import('../src/catalog/quick'); await m.loadIds(); return m; };

test('一屏封面合成一个请求，每个地区一次；原来的地址留作备用', async () => {
  answer = u => u.includes('country=jp') ? art(104) : art(101, 102); const { quickCover, pending } = await load(), l = ['1', '2', '4', '9'].map(i => album(i)); await Promise.all(l.map(quickCover));
  expect(asked.length).toBe(2); expect(asked[0]).toContain('id=101,102&country=us'); expect(l.map(a => a.coverUrl)).toEqual(['https://a/101/600x600bb.jpg', 'https://a/102/600x600bb.jpg', 'https://a/104/600x600bb.jpg', 'https://caa/9']); expect(l[0].spareUrl).toBe('https://caa/1');
  // 同一张专辑的另一份（专辑页、唱机上）不用再问
  const again = album('1'); expect(pending(again)).toBe(false); expect(again.coverUrl).toBe('https://a/101/600x600bb.jpg'); expect(pending(album('1', 'picks'))).toBe(false); expect(asked.length).toBe(2);
});
test('店里下架的照旧用原来的，以后不再等', async () => {
  answer = () => art(101); const { quickCover, pending } = await load(), a = album('3'); await Promise.all([quickCover(album('1')), quickCover(a)]); expect(a.coverUrl).toBe('https://caa/3'); expect(pending(a)).toBe(false);
});
test('排着队的时候前一批说它下架了：这张直接算完，后面的照取', async () => {
  let reply: (r: Response) => void = () => {}; answer = u => u.includes('=103&') ? new Promise<Response>(ok => { reply = ok; }) : art(101); const { quickCover } = await load(), one = quickCover(album('3')); await vi.waitFor(() => expect(asked.length).toBe(1));
  const b = album('3'), c = album('1'), rest = Promise.all([quickCover(b), quickCover(c)]); reply(art()); await one; await rest; expect([b.coverUrl, c.coverUrl, asked.length]).toEqual(['https://caa/3', 'https://a/101/600x600bb.jpg', 2]);
});
test('被拒时照旧用原来的，歇一阵再问', async () => {
  answer = () => new Response('', { status: 403 }); const { quickCover, pending } = await load(), a = album('1'); await quickCover(a); expect(a.coverUrl).toBe('https://caa/1'); expect(pending(a)).toBe(false); await quickCover(album('2')); expect(asked.length).toBe(1);
  const now = performance.now(); vi.spyOn(performance, 'now').mockReturnValue(now + 61000); expect(pending(a)).toBe(true); vi.restoreAllMocks();
});
