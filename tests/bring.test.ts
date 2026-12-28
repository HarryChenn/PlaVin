// @ts-nocheck 测试跑在 Node 里，项目没装它的类型
import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { linkOf, table, textOf, wanted } from '../src/catalog/bring';

describe('从 Discogs 带过来', () => {
  it('认得出链接是哪一版、哪张专辑', () => {
    expect(linkOf('https://www.discogs.com/release/369892-Queen-We-Are-The-Champions')).toEqual({ id: '369892', words: 'Queen We Are The Champions' });
    expect(linkOf('https://www.discogs.com/ja/release/15567709-Plastic-Bertrand-%C3%87a-Plane-Pour-Moi?ev=rr')).toEqual({ id: '15567709', words: 'Plastic Bertrand Ça Plane Pour Moi' });
    expect(linkOf('discogs.com/pt_BR/master/6649-Queen-We-Are-The-Champions')).toEqual({ id: '6649', words: 'Queen We Are The Champions', master: true });
    expect(linkOf('http://www.discogs.com/Queen-We-Are-The-Champions/release/369892')).toEqual({ id: '369892', words: 'Queen We Are The Champions' });
    expect(linkOf('https://www.discogs.com/sell/release/369892')).toEqual({ id: '369892', words: '' }); expect([linkOf('[r369892]')?.id, linkOf('[m6649]')?.master]).toEqual(['369892', true]);
  });
  it('平常的搜索不当成链接', () => { for (const s of ['m83', 'r2003', 'release 1984', 'discogs', 'https://www.discogs.com/artist/81013-Queen', 'master of puppets', 'K 56344']) expect([s, linkOf(s)]).toEqual([s, undefined]); });
  it('CSV：引号、引号里的换行和逗号、两种行尾', () => { expect(table('\uFEFFa,b\r\n"x, ""y""\nz",2\r\n\r\n,\n3,')).toEqual([['a', 'b'], ['x, "y"\nz', '2'], ['3', '']]); });
  it('导出的收藏：列按名字找，只留黑胶，重复的算一张', () => {
    const w = wanted('Artist,Title,release_id,Catalog#,Format,Date Added\nA,One,11,X 1,"LP, Album",2024-01-02 10:00:00\nA,One,11,X 1,"LP, Album",2024-01-02 10:00:00\nB,Two,12,none,"CD, Album",\nC,Three,13,,"2xLP, Comp",\nD,Four,14,,"7"", Single",\nE,Five,15,,"CD, Album + LP, Album",\nF,Six,16,,"CD, EP",\nG,Seven,17,,,\nH,Eight,18,,"Vinyl, Album",\n')!;
    expect([w.other, w.list.map(x => x.id)]).toEqual([2, ['11', '13', '14', '15', '17', '18']]); expect(w.list[0]).toEqual({ id: '11', no: 'X 1', artist: 'A', title: 'One', at: new Date(2024, 0, 2, 10).getTime() }); expect(wanted('a,b\n1,2')).toBeUndefined(); expect(wanted('')).toBeUndefined();
  });
  it('装在 zip 里的也读得出来', async () => {
    const body = deflateRawSync(Buffer.from('release_id\n7\n')), name = Buffer.from('x.csv'), head = Buffer.alloc(30), dir = Buffer.alloc(46), end = Buffer.alloc(22);
    head.writeUInt32LE(0x04034b50); head.writeUInt16LE(8, 8); head.writeUInt16LE(name.length, 26); dir.writeUInt32LE(0x02014b50); dir.writeUInt16LE(8, 10); dir.writeUInt32LE(body.length, 20); dir.writeUInt16LE(name.length, 28); end.writeUInt32LE(0x06054b50); end.writeUInt32LE(30 + name.length + body.length, 16);
    expect(await textOf(new Blob([head, name, body, dir, name, end]))).toBe('release_id\n7\n'); expect(await textOf(new Blob(['release_id\n8']))).toBe('release_id\n8');
  });
});
