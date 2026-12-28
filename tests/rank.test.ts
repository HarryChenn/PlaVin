import { expect, test } from 'vitest';
import { find, toEntry } from '../src/catalog/all';
import top from '../public/catalog/top.json';
import rest from '../public/catalog/rest.json';
// 用真目录量：打名字的一部分，名气大得多的那张要排第一
test('只打了专辑名中间一个词，或歌手的一半名字，先出最有名的那张', () => {
  const l = ([...top, ...rest] as unknown as Parameters<typeof toEntry>[0][]).map(toEntry), first = (q: string) => { const a = find(l, q)[0]; return `${a.artist} / ${a.title}`; };
  for (const [q, want] of [['david bowie ziggy', /Rise And Fall/], ['miles davis blue', /Kind Of Blue/], ['fleetwood', /Rumours/], ['hendrix', /Are You Experienced/], ['king', /Carole King/], ['simon', /Paul Simon/], ['floyd', /Dark Side/], ['blue', /Joni Mitchell/], ['legend', /Bob Marley/], ['gold', /ABBA/], ['red', /Taylor Swift/]] as const) expect(first(q)).toMatch(want);
});
