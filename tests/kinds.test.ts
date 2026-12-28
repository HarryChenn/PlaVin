import { expect, test } from 'vitest';
import { type Entry, GENRES, toEntry } from '../src/catalog/all';
import { kinRows, kindsIn } from '../src/catalog/kinds';
import { merge } from '../src/catalog/seek';

let id = 0; const e = (artist: string, title: string, year: number, ...g: string[]): Entry => toEntry([++id, title, artist, year, g.reduce((n, x) => n | 1 << GENRES.indexOf(x), 0), 0] as never);
const none = { pk: [], more: [], old: [] }, names = (l: { title: string }[]) => l.map(a => a.title);
test('打的是一整类唱片：中英文、繁体、带年代的都认；人名、专辑名里碰巧有这个字的不算', () => {
  for (const [q, g] of [['爵士', '爵士'], ['jazz 1959', '爵士'], ['摇滚 70年代', '摇滚'], ['搖滾樂', '摇滚'], ['Hip-Hop', '嘻哈'], ['hip hop 90s', '嘻哈'], ['古典', '古典'], ['民谣', '民谣与世界音乐'], ['ジャズ', '爵士'], ['日本 80s', '日本流行'], ['华语', '华语流行'], ['soul', '放克与灵魂']]) expect(kindsIn(q).map(i => GENRES[i]), q).toEqual([g]);
  for (const q of ['kid rock', '爵士乐团', 'acid jazz', '1984', '', 'japan', 'pop will eat itself']) expect(kindsIn(q), q).toEqual([]);
  for (const q of ['日本 爵士', '日本爵士', 'japanese jazz 70s', 'jazz japanese']) expect(kindsIn(q).map(i => GENRES[i]), q).toEqual(['爵士', '日本流行']);
  for (const q of ['latin jazz', 'folk rock', '日本 演歌', '日本 华语']) expect(kindsIn(q), q).toEqual([]);
});
test('一整类里挑：带年代的只要那几年，两类一起打的都要占', () => {
  const all = [e('Miles Davis', 'Kind Of Blue', 1959, '爵士'), e('Weather Report', 'Heavy Weather', 1977, '爵士'), e('福居良', 'Scenery', 1976, '爵士', '日本流行'), e('Pink Floyd', 'Animals', 1977, '摇滚')], of = (q: string) => names((kinRows(q, all) ?? []).map(x => x.a)).sort();
  expect(of('jazz')).toEqual(['Heavy Weather', 'Kind Of Blue', 'Scenery']); expect(of('jazz 70s')).toEqual(['Heavy Weather', 'Scenery']); expect(of('日本 爵士')).toEqual(['Scenery']); expect(kinRows('miles davis', all)).toBeUndefined();
});
test('合成一份：正好叫这个名字的在前，接着是这一类热门的，碰巧有这个字的在后', () => {
  const queen = e('Queen', 'Jazz', 1978, '摇滚'), jeff = e('Jazz Jeff', 'Magnificent', 2002, '嘻哈'), all = [e('Miles Davis', 'Kind Of Blue', 1959, '爵士'), queen, jeff], r = merge('jazz', { ...none, all, deep: [jeff, queen] });
  expect(names(r.list)).toEqual(['Jazz', 'Kind Of Blue', 'Magnificent']); expect(names(r.named!)).toContain('Magnificent');
  // 打的是一种风格：名单由外面给
  const slow = e('Slowdive', 'Souvlaki', 1993, '摇滚'); expect(names(merge('瞪鞋', { ...none, all, deep: [], kin: [slow] }).list)).toEqual(['Souvlaki']);
  // 只有歌名对上：列这首歌在的那张
  expect(names(merge('晴天 周杰伦', { ...none, all, deep: [], songs: [{ title: '晴天', artist: '周杰倫', a: slow.a }, { title: '晴天', artist: '周杰倫', a: slow.a }] }).list)).toEqual(['Souvlaki']);
});
test('打的是乐队里的一个人，他自己的唱片排在乐队那张前面；没有自己的，乐队那张照列', () => {
  const ymo = { ...e('Yellow Magic Orchestra', 'Solid State Survivor', 1979, '电子').a, alias: 'YMO 细野晴臣' }, own = ['泰安洋行', 'Hosono House', 'はらいそ'].map(t => e('細野晴臣', t, 1976, '日本流行'));
  expect(names(merge('细野晴臣', { ...none, pk: [ymo], all: [], deep: own }).list)[0]).toBe('泰安洋行'); expect(names(merge('细野晴臣', { ...none, pk: [ymo], all: [], deep: [] }).list)).toEqual(['Solid State Survivor']);
});
test('一位艺人有两种署名：两边的唱片合着排；打的其实是专辑名就不动', () => {
  const a = e('細野晴臣', 'Super Xevious', 1984, '电子'), b = e('Haruomi Hosono', 'Hosono House', 1973, '摇滚'), r = merge('細野晴臣', { ...none, all: [], deep: [a], duo: [b, a] }); expect(names(r.list)).toEqual(['Hosono House', 'Super Xevious']); expect(names(r.named!)).toEqual(['Super Xevious']);
  const blue = e('Joni Mitchell', 'Blue', 1971, '摇滚'); expect(names(merge('blue', { ...none, all: [], deep: [blue], duo: [a] }).list)).toEqual(['Blue']);
});
test('“第五号”的 5 不会对上 Op. 125', () => {
  const nine = e('Beethoven', 'Symphony No. 9, Op. 125', 1955, '古典'), five = e('Beethoven', 'Symphonie Nr.5', 1963, '古典'); expect(names(merge('Beethoven Symphony 5', { ...none, all: [nine], deep: [five] }).list)).toEqual(['Symphonie Nr.5']);
});
