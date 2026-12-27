import { beforeEach, describe, expect, it, vi } from 'vitest';
const kept = new Map<string, string>();
beforeEach(() => { kept.clear(); vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) }); });
const load = () => import('../src/catalog/linked');
describe('自己贴的视频链接', () => {
  it('各种写法都认得出编号', async () => {
    const { videoIn } = await load(), id = 'dQw4w9WgXcQ';
    for (const s of [`https://www.youtube.com/watch?v=${id}`, `https://m.youtube.com/watch?list=PL1&v=${id}&t=30s`, `https://youtu.be/${id}?si=abc`, `youtu.be/${id}`, `https://music.youtube.com/watch?v=${id}&feature=share`, `https://www.youtube.com/shorts/${id}`, `https://www.youtube.com/embed/${id}`, `https://www.youtube.com/live/${id}?x=1`, `给你听这首《X》：https://youtu.be/${id}，好听`, `# comment\r\nhttps://www.youtube.com/watch?v=${id}\r\n`]) expect(videoIn(s), s).toBe(id);
    for (const s of ['', 'hello', id, 'https://example.com/watch?v=' + id, 'https://youtube.com.example.com/watch?v=' + id, 'https://www.youtube.com/@someone', 'https://www.youtube.com/playlist?list=PL123', 'https://www.youtube.com/watch?v=short', 'https://evil-youtube.com/watch?v=' + id]) expect(videoIn(s), s).toBeUndefined();
  });
  it('按专辑和曲名记着，标点大小写不同也算；自己贴的优先，拿掉以后用回原来的', async () => {
    const { linkOf, setLink, withLinks } = await load(), found = (t: string) => t === 'So What' ? { id: 'aaaaaaaaaaa', len: 540 } : undefined;
    expect(setLink('discogs/1', "Don't Stop", 'bbbbbbbbbbb')).toBe(true); setLink('discogs/1', 'So What', 'ccccccccccc');
    expect(linkOf('discogs/1', 'dont stop!')).toBe('bbbbbbbbbbb'); expect(linkOf('discogs/2', "Don't Stop")).toBeUndefined();
    const f = withLinks('discogs/1', found); expect(f('So What')).toEqual({ id: 'ccccccccccc', len: 0 }); expect(withLinks('discogs/2', found)('So What')).toEqual({ id: 'aaaaaaaaaaa', len: 540 });
    setLink('discogs/1', 'So What'); expect(withLinks('discogs/1', found)('So What')?.id).toBe('aaaaaaaaaaa'); setLink('discogs/1', "Don't Stop"); expect(kept.get('vinyl-links')).toBe('{}');
  });
  it('存不下、存坏了都不出错', async () => {
    const { linkOf, setLink } = await load(); kept.set('vinyl-links', '{bad'); expect(linkOf('a/1', 'x')).toBeUndefined();
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => { throw new Error('满了'); } }); expect(setLink('a/1', 'x', 'bbbbbbbbbbb')).toBe(false);
  });
});
