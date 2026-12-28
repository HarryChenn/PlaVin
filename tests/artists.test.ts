import { describe, expect, it } from 'vitest';
import { alone, backs, houseFirst, mates, others, otherName, penNames, singers, voices } from '../src/catalog/artists';
import type { Album } from '../src/catalog/types';
import { aka } from '../src/catalog/words';

let id = 0; const al = (artist: string, title = 'T' + id) => ({ id: String(++id), source: 'discogs', title, artist, year: '', genre: '', pressings: [] }) as Album, raws = (q: string, l: Album[]) => singers(q, l).map(x => x.raw);
describe('搜索里的歌手', () => {
  it('大厂牌排在同名的小歌手前面；就叫这个名字又有名的还是人在前', () => {
    const star = (raw: string) => [{ raw, top: al(raw), n: 1 }], at = (n: number) => () => n;
    expect(houseFirst('blue note', { name: 'Blue Note', total: 2299 }, star('Blue Note'), at(-1))).toBe(true);
    expect(houseFirst('ecm', { name: 'ECM Records', total: 1500 }, [], at(-1))).toBe(true);
    expect(houseFirst('verve', { name: 'Verve Records', total: 5000 }, star('The Verve'), at(300))).toBe(false);
    expect(houseFirst('queen', { name: 'Queen', total: 12 }, star('Queen'), at(10))).toBe(false);
    expect(houseFirst('harvest', { name: 'Harvest', total: 1295 }, [{ raw: 'Neil Young', top: al('Neil Young', 'Harvest'), n: 1 }], at(40))).toBe(false);
    expect(houseFirst('apple', { name: 'Apple Records', total: 521 }, star('Fiona Apple'), at(900))).toBe(true); expect(houseFirst('apple', { name: 'Apple Records', total: 521 }, star('Fiona Apple'), at(900), true)).toBe(false);
    expect(houseFirst('columbia', { name: 'Columbia', total: 112435 }, star('The Columbia Symphony Orchestra'), at(3000), true)).toBe(true);
    expect(houseFirst('miles davis', undefined, star('Miles Davis'), at(3))).toBe(false);
  });
  it('名字对上的排第一，合写的署名不另算一位', () => {
    const l = [al('Nujabes / Fat Jon', 'Departure'), al('Nujabes'), al('Nujabes, L-Universe'), al('Nujabes Feat. Shing02')];
    expect(raws('nujabes', l)).toEqual(['Nujabes']); expect(singers('nujabes', l)[0].n).toBe(4);
  });
  it('打的是专辑名：唱它的人在前，哪怕有人就叫这个名字', () => { expect(raws('love supreme', [al('John Coltrane', 'A Love Supreme'), al('Love Supreme')])).toEqual(['John Coltrane', 'Love Supreme']); expect(raws('low', [al('David Bowie', 'Low'), al('Low')])).toEqual(['David Bowie', 'Low']); });
  it('只署姓的和写全名的只列一位', () => {
    const l = [al('Herbert von Karajan'), al('Karajan'), al('Herbert von Karajan')]; expect(raws('karajan', l)).toEqual(['Herbert von Karajan']); expect(raws('kiss', [al('Kiss'), al('Kiss'), al('French Kiss')])).toEqual(['Kiss', 'French Kiss']);
  });
  it('The 可以不打，只打一部分名字也列出来', () => {
    expect(raws('beatles', [al('The Beatles')])).toEqual(['The Beatles']);
    expect(raws('prince', [al('Prince'), al('Prince And The Revolution'), al('Prince Buster')])).toEqual(['Prince', 'Prince Buster']);
    expect(raws('davis', [al('Miles Davis'), al('Spencer Davis Group'), al('Davisson')])).toEqual(['Miles Davis', 'Spencer Davis Group']);
  });
  it('只打了名，先出最有名的那位；带乐队的不另算', () => {
    expect(raws('miles', [al('Miles Davis'), al('The New Miles Davis Quintet'), al('Miles'), al('Miles Davis All Stars')])).toEqual(['Miles Davis', 'Miles']);
  });
  it('译名、原名、繁简都认', () => {
    const l = [al('具島直子 = Naoko Gushima')]; expect(raws('naoko gushima', l)).toEqual([l[0].artist]); expect(raws('具岛直子', l)).toEqual([l[0].artist]);
  });
  it('另一种文字写在括号里的是同一个人；括号里是编号的不是', () => {
    const l = [al('周杰倫'), al('周杰伦 (Jay Chou)'), al('Jay Chou')]; expect(raws('周杰伦', l)).toEqual(['周杰倫 = Jay Chou']); expect(singers('周杰伦', l)[0].n).toBe(3); expect(raws('jay chou', l)).toEqual(['周杰伦 (Jay Chou)']);
    expect(['周杰伦 (Jay Chou)', 'Perfume（パフューム）', 'Genesis (2)', 'Air (French Band)', '東京 (都)', 'A = 乙女 (Bee)'].map(aka)).toEqual([['周杰伦', 'Jay Chou', 'Chou Jay'], ['Perfume', 'パフューム'], ['Genesis (2)'], ['Air (French Band)'], ['東京 (都)'], ['A', '乙女', 'Bee']]);
  });
  it('换了一种文字署名的认得出是同一个人', () => {
    const l = [al('周杰倫'), al('Jay Chou'), al('周杰倫'), al('周杰伦 (Jay Chou)'), al('周杰倫 / 費玉清')]; expect(otherName('Jay Chou', l)).toBe('周杰倫'); expect(otherName('周杰倫', l)).toBeUndefined(); expect(l.map(a => alone(a, 'Jay Chou = 周杰倫'))).toEqual([true, true, true, true, false]);
    const m = [al('Akina'), al('中森明菜'), al('中森明菜'), al('中森明菜')]; expect(otherName('Akina', m)).toBeUndefined(); expect(otherName('Akina', m, 1)).toBe('中森明菜'); expect([backs('Akina Nakamori', 'Akina'), backs('Kitaro', 'Kitaro'), backs('Lee So Ra', 'Sora'), backs(undefined, 'Sora'), backs('Naomi Aoki', 'Naoko Aoki')]).toEqual([true, true, false, false, false]);
    expect(otherName('Air', [al('Air'), al('Gilberto'), al('Gilberto')])).toBeUndefined(); expect(otherName('Nujabes', [al('Nujabes'), al('澤野弘之')])).toBeUndefined();
  });
  it('名字拼法不同、只写缩写的还是他自己，同姓的别人不是', () => {
    const own = (artist: string, who: string) => alone(al(artist), who); expect([own('Riuichi Sakamoto', 'Ryuichi Sakamoto'), own('Gushima N.', 'Naoko Gushima'), own('Bowie', 'David Bowie')]).toEqual([true, true, true]);
    expect([own('Janet Jackson', 'Michael Jackson'), own('David Sylvian Riuichi Sakamoto', 'Ryuichi Sakamoto'), own('Tin Machine', 'David Bowie'), own('Queen & David Bowie', 'David Bowie'), own('Miles Davis Quintet', 'Miles Davis')]).toEqual([false, false, false, false, false]);
    expect(mates('Ryuichi Sakamoto', [al('Riuichi Sakamoto / Alva Noto')]).map(x => x.raw)).toEqual(['Alva Noto']);
  });
  it('罗马字的姓名颠倒着写也是同一个人', () => {
    const l = [al('Hikaru Utada'), al('宇多田ヒカル'), al('宇多田ヒカル = Utada Hikaru'), al('宇多田ヒカル'), al('Hikaru Utada'), al('宇多田ヒカル')];
    expect(raws('hikaru utada', l)).toEqual(['Hikaru Utada = 宇多田ヒカル']); expect(raws('宇多田光', l)).toEqual(['Hikaru Utada = 宇多田ヒカル']); expect(raws('宇多田ヒカル', l)).toEqual(['宇多田ヒカル = Utada Hikaru']); expect(singers('hikaru utada', l)[0].n).toBe(6);
    expect(aka('Black Love')).toEqual(['Black Love']); expect(raws('beatles', [al('The Beatles'), al('The Beatles = ザ・ビートルズ')])).toEqual(['The Beatles']);
  });
  it('汉字名字里的空格不算；用过的艺名认得出', () => {
    expect(alone(al('久石 譲'), '久石譲')).toBe(true); expect(raws('久石让', [al('久石 譲'), al('久石譲')])).toEqual(['久石 譲']);
    const l = [al('王菲'), al('王靖雯'), al('王靖雯'), al('梁朝偉'), al('梁朝偉'), al('王菲, 張學友')]; expect(penNames('王菲', l)).toEqual(['王靖雯']); expect(alone(l[1], '王菲 = 王靖雯')).toBe(true); expect(penNames('Faye Wong', l.slice(0, 3))).toEqual(['王靖雯']); expect(penNames('Sora', [al('이소라'), al('이소라')])).toEqual([]); expect(penNames('鄧麗君 = Teresa Teng', [al('テレサ・テン'), al('テレサ・テン'), al('Theresa Teng'), al('尤雅')])).toEqual(['テレサ・テン']); expect(penNames('坂本龍一', [al('滝沢洋一'), al('滝沢洋一')])).toEqual([]); expect(penNames('荒井由実', [al('松任谷由実'), al('松任谷由実')])).toEqual(['松任谷由実']);
  });
  it('打的是专辑名，给唱这张的人；不相干的不给', () => {
    expect(raws('modal soul', [al('Nujabes', 'Modal Soul'), al('Various', 'Modal Soul Classics')])).toEqual(['Nujabes']);
    expect(raws('greatest hits', [al('Queen', 'Greatest Hits Live'), al('ABBA', 'The Greatest Hits')])).toEqual([]);
    expect(raws('blues', [al('Various', 'Blues')])).toEqual([]);
  });
  it('歌名和人一起打的，给唱这首歌的那位', () => {
    const a = al('周杰倫', '葉惠美'), who = (q: string, artist: string) => voices(q, [{ artist, a }]).map(x => x.raw); expect(who('晴天 周杰伦', '周杰倫')).toEqual(['周杰倫']); expect(who('dreams fleetwood mac', 'Fleetwood Mac')).toEqual(['Fleetwood Mac']); expect(who('dreams', 'Fleetwood Mac')).toEqual([]); expect(who('macarena', 'Mac')).toEqual([]);
  });
  it('一个人的和合作的分得开，合作过谁也认得出', () => {
    const l = [al('Nujabes'), al('Nujabes / Fat Jon'), al('Nujabes, Shing02'), al('Nujabes Feat. Shing02'), al('Uyama Hiroto & Nujabes')];
    expect(l.map(a => alone(a, 'Nujabes'))).toEqual([true, false, false, false, false]); expect(mates('Nujabes', l).map(x => x.raw)[0]).toBe('Shing02'); expect(mates('Nujabes', l).map(x => x.raw)).toContain('Fat Jon');
    expect(others('Nujabes', [al('DJ Shadow'), al('Nujabes'), al('DJ Shadow'), al('Various'), al('Gang Starr')]).map(x => x.raw)).toEqual(['DJ Shadow', 'Gang Starr']);
  });
});
it('打的是歌手加专辑名，也给出歌手；名字里只有一半的不算', () => {
  expect(raws('frank ocean blonde', [al('Frank Ocean', 'Blonde')])).toEqual(['Frank Ocean']); expect(raws('周杰伦 范特西', [al('周杰倫', '范特西')])).toEqual(['周杰倫']); expect(raws('ocean blonde', [al('Oceans', 'Blonde')])).toEqual([]);
});
