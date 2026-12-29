import { expect, test } from 'vitest';
import { pickOut, tagsOf, wordsIn } from '../src/catalog/presses';
const of = (year: string, land: string, zh: string, label: string, no: string, more = '', code = '') => ({ no, t: wordsIn({ year, lands: [land, zh], code, rest: [label, no, more] }) });
const L = [of('1973', 'UK', '英国', 'Harvest', 'SHVL 804', '第 1 版'), of('1973', 'US', '美国', 'Harvest', 'SMAS-11163'), of('1973', 'Germany', '德国', 'Harvest', '1 C 062-05 249'), of('1979', 'Australia', '澳大利亚', 'Harvest', 'Q4 SHVLA.804', '四声道'),
  of('2016', 'US & Canada', '美国、加拿大', 'Pink Floyd Records', 'PFRLP8', '再版', '8 88751 84271 1'), of('2023', 'Japan', '日本', 'Sony', 'SIJP 1973', '红胶')], hit = (q: string) => pickOut(L, q, x => x.t).map(x => x.no);
test('按编号找，标点空格不用照抄', () => { expect(hit('1c 062-05249')).toEqual(['1 C 062-05 249']); expect(hit('1 C 062 05 249')).toEqual(['1 C 062-05 249']); expect(hit('shvl804')).toEqual(['SHVL 804']); });
test('年份、国家要正好是，不拿编号里的数字、别国名字里的字母来凑', () => { expect(hit('1973')).toHaveLength(3); expect(hit('us')).toEqual(['SMAS-11163', 'PFRLP8']); expect(hit('加拿大')).toEqual(['PFRLP8']); expect(hit('uk 1973')).toEqual(['SHVL 804']); });
test('日版、首版、胶色、备注、条码', () => { expect(hit('日版')).toEqual(['SIJP 1973']); expect(hit('首版')).toEqual(['SHVL 804']); expect(hit('红胶 日本')).toEqual(['SIJP 1973']); expect(hit('888751842711')).toEqual(['PFRLP8']); expect(hit('  ')).toHaveLength(6); expect(hit('没有的')).toEqual([]); });
test('包装、尺寸、转速、几张：登记在格式里、备注没写也找得到，编号里碰巧有这几个数字的不算', () => {
  const v = (no: string, packaging: 'single' | 'gatefold' | 'paper' | 'box', size: 7 | 10 | 12, rpm: 33 | 45 | 78, notes: string) => ({ no, t: wordsIn({ year: '2012', lands: [], tags: tagsOf({ packaging, size, rpm, notes }), rest: [no, notes] }) });
  const l = [v('CAT 4510', 'box', 12, 33, '4 × LP, Album'), v('A 12', 'gatefold', 12, 45, '2 × LP'), v('B 7', 'paper', 7, 45, 'Single'), v('C 10', 'single', 10, 78, 'Shellac'), v('D 33', 'gatefold', 12, 33, 'Gatefold, LP')], f = (q: string) => pickOut(l, q, x => x.t).map(x => x.no);
  for (const q of ['box', '盒装', 'Box Set', '4LP', '4 x LP', '4张', '4 张']) expect(f(q), q).toEqual(['CAT 4510']); for (const q of ['7"', '7寸', '七寸', '7 inch', '7-inch', '7″']) expect(f(q), q).toEqual(['B 7']); expect(f('十寸')).toEqual(['C 10']);
  for (const q of ['折门', 'gatefold', '对开']) expect(f(q), q).toEqual(['A 12', 'D 33']); for (const q of ['45转', '45 转', '45rpm', '45 RPM']) expect(f(q), q).toEqual(['A 12', 'B 7']); expect(f('45转 12寸')).toEqual(['A 12']); expect(f('45')).toEqual(['CAT 4510']); expect(f('78转')).toEqual(['C 10']);
});
