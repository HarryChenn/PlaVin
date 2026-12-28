// @ts-nocheck 用到 Node 的文件接口，工程里没有装它的类型
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { find, type Row, toEntry } from '../src/catalog/all';
import { makersOf, nicked, spelt } from '../src/catalog/nick';
const all = ['top', 'rest'].flatMap(n => (JSON.parse(readFileSync(`public/catalog/${n}.json`, 'utf8')) as Row[]).map(toEntry)), first = (q: string) => { const a = find(all, q)[0]; return a && `${a.artist} · ${a.title} ${a.year}`; };

test('名字就叫乐队名、或者“无题”的专辑，按大家叫惯的名字搜得到', () => {
  for (const q of ['led zeppelin iv', 'Led Zeppelin 4', 'zoso']) expect(first(q)).toBe('Led Zeppelin · Untitled 1971');
  for (const q of ['white album', 'The White Album', 'beatles white album', 'the beatles white album']) expect(first(q)).toBe('The Beatles · The Beatles 1968');
  expect(first('metallica black album')).toBe('Metallica · Metallica 1991'); expect(first('weezer blue album')).toBe('Weezer · Weezer 1994'); expect(first('banana album')).toBe('The Velvet Underground & Nico · The Velvet Underground & Nico 1967');
  expect(first('peter gabriel melt')).toBe('Peter Gabriel · Peter Gabriel 1980'); expect(first('trans europe express')).toBe('Kraftwerk · Trans Europa Express 1977');
  // 别的专辑真叫这个名字的，还是它；只搜乐队的不受影响
  expect(first('jay z black album')).toBe('Jay-Z · The Black Album 2003'); expect(first('led zeppelin')).toBe(`Led Zeppelin · Untitled 1971`); expect(first('radiohead')).toMatch(/^Radiohead/);
});
test('外国艺人、作曲家、名盘和电影的中文名换成原名', () => {
  expect(['枪花', '鲍勃·迪伦', '披头士', '甲壳虫乐队', '齊柏林飛船', '月之暗面', '加州旅馆', '老鹰乐队 加州旅馆', '披头士白色专辑', '平克·弗洛伊德的迷墙'].map(nicked)).toEqual(["Guns N' Roses", 'Bob Dylan', 'The Beatles', 'The Beatles', 'Led Zeppelin', 'The Dark Side Of The Moon', 'Hotel California', 'Eagles Hotel California', 'The Beatles White Album', 'Pink Floyd The Wall']);
  expect(['巴赫 大提琴', '贝多芬第九交响曲', '哥德堡变奏曲', '马友友 巴赫', '银翼杀手 原声', '枪花 1987', '贝多芬 第五', '马勒第2号', '第九交响曲', '德沃夏克第九交响曲', '拉赫玛尼诺夫第2号钢琴协奏曲', '卡朋特 昨日重现'].map(nicked)).toEqual(['Bach Cello', 'Beethoven Symphony 9', 'Goldberg Variations', 'Yo-Yo Ma Bach', 'Blade Runner Soundtrack', "Guns N' Roses 1987", 'Beethoven Symphony 5', 'Mahler Symphony 2', 'Beethoven Symphony 9', 'Dvořák Symphony 9', 'Rachmaninoff Piano Concerto 2', 'Carpenters Yesterday Once More']);
  expect(['卡拉扬 命运交响曲', '古尔德 哥德堡变奏曲', '波利尼 肖邦 练习曲', '悲怆奏鸣曲', '悲怆交响曲', '自新大陆', '三大男高音', '杜普蕾', '小克莱伯 贝多芬'].map(nicked)).toEqual(['Karajan Beethoven Symphony 5', 'Glenn Gould Goldberg Variations', 'Pollini Chopin Études', 'Beethoven Pathetique', 'Tchaikovsky Symphony 6', 'Dvořák Symphony 9', 'Carreras Domingo Pavarotti', 'Jacqueline Du Pré', 'Carlos Kleiber Beethoven']);
  // 中文唱片照原样搜
  expect(['邓丽君', '滚石', '夜曲', '四季', '精选', 'beatles', '王菲 红豆', '罗大佑 之乎者也'].map(nicked).join('')).toBe('');
});
test('厂牌的中文叫法和缩写', () => { expect([makersOf('滚石')[0], makersOf('飛利浦')[0], makersOf('DG')[0], makersOf('索尼')]).toEqual(['Rock Records', 'Philips', 'Deutsche Grammophon', ['Sony Music', 'CBS/Sony']]); expect(makersOf('blue note')).toEqual([]); });
test('换成的原名在目录里真的有', async () => {
  const src = readFileSync('src/catalog/nick.ts', 'utf8'), names = [...src.matchAll(/const (?:WHO|COMPOSERS|TITLES) = `([^`]*)`/g)].flatMap(m => m[1].split(/[|\n]/)).map(x => x.replace(/:[^:]*$/, '')), more = (JSON.parse(readFileSync('public/catalog/more.json', 'utf8')) as Row[]).map(toEntry), l = [...all, ...more];
  expect(names.length).toBeGreaterThan(250); // 这几个出过黑胶，但不在这份热门目录里，在整份名单里
  expect(names.filter(x => !find(l, x).length)).toEqual(['Westlife', 'Celibidache', 'Schubert Winterreise']);
}, 30000); // 近三百个名字把七万多张逐个搜一遍，机器忙的时候要好几秒
test('打半个名字、倒着打、打缩写，也先出最可能要的那张', () => {
  for (const [q, who] of [['hendrix', /Hendrix/], ['marley', /^Bob Marley/], ['floyd', /^Pink Floyd/], ['stones', /Rolling Stones/], ['zeppelin', /^Led Zeppelin/]] as const) expect(first(q)).toMatch(who);
  expect(first('red taylor swift')).toMatch(/· Red/); expect(first('jay z blueprint')).toBe('Jay-Z · The Blueprint 2001'); expect(first('sgt peppers')).toMatch(/^The Beatles · Sgt/); expect(first('rumors')).toMatch(/^Fleetwood Mac/); expect(first('1984')).toBe('Van Halen · 1984 1984');
  // 同名的专辑本来就更热门的，不受影响
  expect(first('red')).toMatch(/ Red/); expect(first('bad')).toMatch(/^Michael Jackson/); expect(first('blue')).toMatch(/^Joni Mitchell/); expect(first('queen')).toMatch(/^Queen/); expect(first('the band')).toMatch(/^The Band/);
  expect(['rhcp', 'RATM', 'rhcp californication', 'biggie', 'radiohead'].map(spelt)).toEqual(['Red Hot Chili Peppers', 'Rage Against The Machine', 'Red Hot Chili Peppers californication', 'The Notorious B.I.G.', '']);
});
