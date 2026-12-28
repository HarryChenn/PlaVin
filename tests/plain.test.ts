import { expect, test } from 'vitest';
import type { Entry } from '../src/catalog/all';
import { looseAsk, plainAsk, shortAsk } from '../src/catalog/plain';
test('结尾说“要黑胶”的词略过，名字里的不动', () => {
  for (const [q, to] of [['陈奕迅 黑胶', '陈奕迅'], ['陈奕迅黑胶', '陈奕迅'], ['久石让 黑胶唱片', '久石让'], ['黑胶 王菲', '王菲'], ['周杰伦专辑', '周杰伦'], ['陈奕迅的黑胶', '陈奕迅'], ['王菲的唱片', '王菲'], ['radiohead lp', 'radiohead'], ['Radiohead OK Computer Vinyl LP', 'Radiohead OK Computer'], ['the beatles 12 inch', 'the beatles'], ['queen 7"', 'queen'], ['nujabes 7寸', 'nujabes'], ['olivia rodrigo sour vinyl record', 'olivia rodrigo sour']]) expect(plainAsk(q)).toBe(to);
  for (const q of ['vinyl', 'lp', '黑胶', 'music on vinyl', 'the lp', '滚石唱片', '无印良品 同名专辑', 'blackpink the album', 'blue note records', 'vinyl confessions', 'LP1', '1984', 'abbey road', '专辑', 'https://www.discogs.com/release/1-x']) expect(plainAsk(q)).toBe(q);
});
test('照原样没有时，再略过版次这类词', () => {
  expect(looseAsk('bill evans mono')).toBe('bill evans'); expect(looseAsk('pink floyd animals 180g reissue')).toBe('pink floyd animals'); expect(looseAsk('nujabes 唱片')).toBe('nujabes'); expect(looseAsk('kendrick gnx album vinyl')).toBe('kendrick gnx'); expect(looseAsk('eagles hotel california 45rpm')).toBe('eagles hotel california'); expect(looseAsk('frank ocean blonde red vinyl')).toBe('frank ocean blonde'); expect(looseAsk('radiohead')).toBe(''); expect(looseAsk('mono')).toBe(''); expect(looseAsk('blackpink the album')).toBe(''); expect(looseAsk('radiohead lp')).toBe('');
});
test('专辑名只打了首字母', () => {
  const l = [['Daft Punk', 'Discovery'], ['Daft Punk', 'Random Access Memories'], ['Kanye West', 'Late Registration'], ['Radiohead', 'In Rainbows (From The Basement)']].map(([artist, title]) => ({ a: { artist, title } }) as Entry);
  expect(shortAsk(l, 'daft punk ram')).toBe('Daft Punk Random Access Memories'); expect(shortAsk(l, 'ram daft punk')).toBe('Daft Punk Random Access Memories'); expect(shortAsk(l, 'kanye lr')).toBe('Kanye West Late Registration'); expect(shortAsk(l, 'radiohead ir')).toBe('Radiohead In Rainbows (From The Basement)'); for (const q of ['ram', 'kanye ram', 'daft punk xyz']) expect(shortAsk(l, q)).toBe('');
});
