import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const url = (u: unknown) => decodeURIComponent(String(u)), json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status });
beforeEach(() => { vi.resetModules(); vi.useFakeTimers(); vi.stubGlobal('localStorage', { getItem: () => null, setItem() {}, removeItem() {} }); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
/** 时间走快一点，直到有结果 */
const run = async <T,>(p: Promise<T>) => { let done = false; const q = p.then(v => { done = true; return { v }; }, e => { done = true; return { e }; }); for (let i = 0; i < 400 && !done; i++) await vi.advanceTimersByTimeAsync(250); const r = await q as { v?: T; e?: Error }; if (r.e) throw r.e; return r.v as T; };
it('MusicBrainz 忙时浏览器只看到网络错误，也要再问；4xx 不再问', async () => {
  const { getJson } = await import('../src/catalog/musicbrainz'); let n = 0;
  vi.stubGlobal('fetch', vi.fn(async () => { n++; if (n < 3) throw new TypeError('Failed to fetch'); return n === 3 ? json({}, 502) : json({ ok: 1 }); })); expect(await run(getJson('https://musicbrainz.org/a'))).toEqual({ ok: 1 }); expect(n).toBe(4);
  n = 0; vi.stubGlobal('fetch', vi.fn(async () => { n++; return json({}, 404); })); await expect(run(getJson('https://musicbrainz.org/b'))).rejects.toThrow('404'); expect(n).toBe(1);
});
it('没问到曲目不说成“没有”，也不记下来', async () => {
  const { getPressing } = await import('../src/catalog'), { fromRow } = await import('../src/catalog/discogs'), album = () => ({ id: '9', mb: 'x', source: 'discogs' as const, title: 'T', artist: 'A', year: '2000', genre: '摇滚', pressings: [fromRow(['1', '2000', 'US', 'L', 'C', '1||LP'])] });
  let up = false; vi.stubGlobal('fetch', vi.fn(async (u: unknown) => { if (!up) throw new TypeError('Failed to fetch'); return url(u).includes('itunes') ? json({ results: [] }) : json({ releases: [], 'release-count': 0 }); }));
  const a = album(), p = await run(getPressing(a, '1')); expect(p.borrowed).toBe('missed'); expect(p.sides).toHaveLength(2); expect(a.pressings[0].sides).toHaveLength(0);
  up = true; const q = await run(getPressing(a, '1')); expect(q.borrowed).toBe('none'); expect(a.pressings[0]).toBe(q);
});
it('同一个人的几种拼法只问一遍；刚被说问得太勤，不马上再问', async () => {
  const { kin, spareCovers } = await import('../src/catalog'), al = (id: string, title: string, artist: string) => ({ id, source: 'discogs' as const, title, artist, year: '1982', genre: '流行', home: 'ja' as const, pressings: [] }), ask: string[] = [];
  expect(kin('Tats Yamashita', 'Tatsuro Yamashita')).toBe(true); expect(kin('Tatsuro Yamashita', 'Tats Yamashita')).toBe(true); for (const [a, b] of [['Michael Jackson', 'Mahalia Jackson'], ['T. Yamashita', 'Tatsuro Yamashita'], ['Tatsuro Yamashita', 'Tatsuro Yamashita'], ['Al Green', 'Alan Green']]) expect(kin(a, b)).toBe(false);
  let busy = true; vi.stubGlobal('fetch', vi.fn(async (u: unknown) => { ask.push(url(u)); return busy ? json({}, 403) : json({ results: url(u).includes('lookup') ? [] : ['Day One', 'Day Two', 'Day Three'].map((collectionName, i) => ({ wrapperType: 'collection', collectionId: i, collectionName, artistName: 'Tatsuro Yamashita', artistId: 7, artworkUrl100: `https://x/${i}/100x100bb.jpg` })) }); }));
  const l = [al('1', 'Day One', 'Tats Yamashita'), al('2', 'Day Two', 'Tatsu Yamashita'), al('3', 'Day Three', 'Tatsuro Yamashita')]; expect(await run(spareCovers([l[2]]))).toBe(false); expect(ask).toHaveLength(1);
  busy = false; ask.length = 0; await vi.advanceTimersByTimeAsync(1000); expect(await run(spareCovers(l))).toBe(true); expect(l.map(a => (a as { spareUrl?: string }).spareUrl)).toEqual([0, 1, 2].map(i => `https://x/${i}/600x600bb.jpg`)); expect(ask.every(u => u.includes('Tatsuro') || u.includes('lookup'))).toBe(true);
  // 后来排队问到的也用得上
  ask.length = 0; const late = al('4', 'Day One', 'Tats Yamashita'); await run(spareCovers([late])); expect((late as { spareUrl?: string }).spareUrl).toBe('https://x/0/600x600bb.jpg'); expect(ask).toHaveLength(0);
});
