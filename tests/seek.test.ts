import { expect, test, vi } from 'vitest';
import type { Entry } from '../src/catalog/all';
import type { Song } from '../src/catalog/deep';
const e = (artist: string, title: string) => ({ a: { id: artist + title, source: 'discogs', artist, title, year: '', genre: '', pressings: [] }, key: '', bits: 0 }) as unknown as Entry;
const tunes: Song[] = []; vi.mock('../src/catalog/deep', async load => ({ ...await load<object>(), findSongs: async () => tunes, deepBy: async (who: string) => who === '周杰伦' ? [e('周杰倫', '范特西')] : [] }));
vi.mock('../src/catalog/near', async load => ({ ...await load<object>(), sounded: async () => '' })); vi.mock('../src/catalog/films', () => ({ filmHits: async () => [] }));
test('专辑没有、歌手认得出时列他的唱片；歌名对上了就不说没找到', async () => {
  const { mend } = await import('../src/catalog/seek'), all = [e('周杰倫', '范特西')], deeper = async (t: string) => t === '周杰伦' ? all : [];
  expect(await mend('周杰伦 不存在的', [], [], deeper)).toMatchObject({ to: '周杰伦', whose: true });
  tunes.push({ title: '晴天', artist: '周杰倫', a: all[0].a }); expect(await mend('晴天 周杰伦', [], [], deeper)).toBeUndefined();
});
