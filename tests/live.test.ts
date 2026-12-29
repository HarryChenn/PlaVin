import { describe, expect, it, vi } from 'vitest';
import { cdLine, cdPressing, cdRows, cdSides, isCd, isMbCd, mbFormats, mbRows } from '../src/cd/live';
import { listFrom, planFiles } from '../src/catalog/localAudio';
import { wanted } from '../src/catalog/bring';
import { cdFaces } from '../src/catalog/faces';
const base = { id: '1', year: '2001', country: 'Japan', label: 'X', catno: 'Y' }, track = (title: string, duration = 200) => ({ id: title, title, duration });
describe('不从自己资料来的 CD', () => {
  it('Discogs 接口的格式写成和整份数据一样', () => {
    expect(cdLine([{ name: 'CD', qty: '2', text: 'Digipak', descriptions: ['Album', 'Reissue'] }, { name: 'DVD', qty: '1', text: '', descriptions: ['DVD-Video'] }, { name: 'SACD', qty: '1' }])).toBe('2|Digipak|Album,Reissue;+1|DVD||DVD-Video;$1||');
    expect([isCd([{ name: 'CD' }]), isCd([{ name: 'CDr' }]), isCd([{ name: 'Vinyl' }]), isCd([{ name: 'Vinyl' }, { name: 'Hybrid' }]), isCd()]).toEqual([true, false, false, true, true]);
  });
  it('两张一套：曲目按张分，包装认得出', () => {
    const p = cdPressing(base, [{ name: 'CD', qty: '2', text: 'Digipak', descriptions: ['Album'] }], cdRows([['1-1', 'a'], ['1-2', 'b'], ['2-1', 'c']].map(([position, title]) => ({ position, title, type_: 'track', duration: '3:00', artists: [{ name: 'Z (2)' }] }))));
    expect(p.cd?.case).toBe('digipak'); expect(p.sides.map(s => s.tracks.map(t => t.title))).toEqual([['a', 'b'], [], ['c'], []]); expect(p.sides[0].tracks[0]).toMatchObject({ duration: 180, by: 'Z' });
    expect(cdPressing(base, [{ name: 'CD', qty: '1' }]).sides).toEqual([]);
  });
  it('MusicBrainz 的格式名：影碟和自己刻的不混进来', () => {
    expect(['CD', '8cm CD', 'Enhanced CD', 'SHM-CD', 'Hybrid SACD', 'HDCD', 'Hybrid SACD (CD layer)', 'DualDisc'].every(isMbCd)).toBe(true); expect(['VCD', 'SVCD', '12" Vinyl', 'Digital Media', 'Cassette', ''].some(isMbCd)).toBe(false);
    const p = cdPressing(base, mbFormats(['CD', 'CD', 'DVD'], 'Digipak'), mbRows([{ tracks: [{ title: 'a', number: '1', length: 61000 }] }, { tracks: [{ title: 'b', number: '1', length: null }] }]));
    expect(p.cd).toMatchObject({ kind: 'cd', case: 'digipak' }); expect(p.sides.map(s => s.tracks.map(t => t.duration))).toEqual([[61], [], [210], []]); expect(cdPressing(base, mbFormats(['Hybrid SACD'], 'Jewel Case')).cd).toMatchObject({ kind: 'hybrid', case: 'jewel' });
  });
  it('只有曲目的，八十分钟一张', () => {
    expect(cdSides(Array.from({ length: 12 }, (_, i) => track(`t${i}`))).map(s => [s.name, s.tracks.length])).toEqual([['1', 12], ['', 0]]); expect(cdSides(Array.from({ length: 30 }, (_, i) => track(`t${i}`))).map(s => s.tracks.length)).toEqual([15, 0, 15, 0]);
  });
  it('自己的音频：1-01、2-01 按张分，CD2 整张的放第二张', () => {
    expect(listFrom(['2-01 c.flac', '1-02 b.flac', '1-01 a.flac'], [1, 1, 1], 1, true).sides.map(s => s.tracks.map(t => t.title))).toEqual([['a', 'b'], [], ['c'], []]);
    expect(listFrom(['01 a.flac', '02 b.flac'], [200, 200], 1, true).sides.map(s => s.tracks.length)).toEqual([2, 0]);
  });
  it('Discogs 导出的收藏：CD 那边只收 CD', () => {
    const t = 'Catalog#,Artist,Title,Format,release_id\nA,B,C,"CD, Album",1\nA,B,C,"LP, Album",2\nA,B,C,"2xCD, Comp",3\nA,B,C,"CDr, Promo",4\nA,B,C,"SACD, Hybrid",5\n';
    expect(wanted(t, true)?.list.map(x => x.id)).toEqual(['1', '3', '5']); expect(wanted(t, false)?.list.map(x => x.id)).toEqual(['2']);
  });
  it('整张录成一个文件的也放得上', () => { expect(planFiles(['whole.flac'], [400], cdSides([track('a'), track('b')])).long.length + planFiles(['whole.flac'], [400], cdSides([track('a'), track('b')])).songs.length).toBeGreaterThan(0); });
  it('封底：按比例认得出的才用，封面库写明的优先', () => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} }); const shots = (...l: number[]) => l.map((h, i) => ({ u: `https://i.discogs.com/s/w:600/R1-${i}.jpeg`, t: '', w: 600, h })), p = (...l: number[]) => ({ ...cdPressing(base, [{ name: 'CD', qty: '1' }]), shots: shots(...l) }), u = (i: number) => shots(1, 1, 1, 1)[i].u;
    expect(cdFaces(p(600, 470, 600))).toEqual({ coverUrl: u(0), backUrl: u(1) }); expect(cdFaces(p(600, 530, 600)).backUrl).toBeUndefined(); expect(cdFaces(p(600, 600, 470)).backUrl).toBeUndefined(); expect(cdFaces(p(500, 470)).coverUrl).toBeUndefined();
    expect(cdFaces({ ...p(600, 470), knownBack: 'https://x/back.jpg' }).backUrl).toBe('https://x/back.jpg'); expect(cdFaces({ ...cdPressing(base, [{ name: 'CD', qty: '1', text: 'Digipak' }]), shots: shots(600, 470) }).backUrl).toBeUndefined(); vi.unstubAllGlobals();
  });
});
