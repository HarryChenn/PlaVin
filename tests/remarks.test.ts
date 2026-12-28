// @ts-nocheck 用到打包脚本，工程里没有它的类型
import { describe, expect, it } from 'vitest';
import * as discogs from '../src/catalog/discogs';
import { gist, obiOf, paced, remarksOf, turned } from '../src/catalog/remarks';
import * as house from '../src/scene/house';
import { add } from '../tools/pack-notes.mjs';

const list = [['A', 'One', '3:00', ''], ['B', 'Two', '5:00', '']], dump = (f: string, notes = '') => discogs.fromDump(['1', '1999', 'US', 'Stax', 'X', f, '0', notes], list), sides = (n: string[]) => n.map(name => ({ name, tracks: [{ id: name, title: 't', duration: 200 }] }));
describe('备注里写明的', () => {
  it('折门：说的是这一版的封套才算', () => {
    for (const t of ['Gatefold sleeve', 'Comes in a gate-fold cover with lyrics.', 'Limited edition of 300 copies in a gatefold sleeve', 'Issued in a gatefold jacket, no insert', 'Inside gatefold artwork is the same as all other retail releases']) expect(remarksOf(t).fold, t).toBe(true);
    for (const t of ['Non-gatefold sleeve', 'Standard sleeve, not gatefold', 'Gatefold sleeve.\nThis pressing is not a gatefold', 'Originally released in a gatefold cover', 'Also available in a gatefold sleeve', 'The gatefold version is here [r=7881489]', 'Unlike other releases, comes in a gatefold', 'Includes a gatefold insert with lyrics', 'Gatefold inner sleeve', 'Some copies come in a gatefold', '']) expect(remarksOf(t).fold, t).toBeUndefined();
  });
  it('哪一面多少转', () => {
    for (const [t, want] of [['Side A plays at 45 RPM, side B plays at 33 ⅓ RPM', { A: 45, B: 33 }], ['A-side is 33 1/3 RPM\nB-side is 45 RPM', { A: 33, B: 45 }], ['Sides A, C and D play at 45 RPM. Side B plays 33⅓ RPM', { A: 45, C: 45, D: 45, B: 33 }], ['Side 1: 45 rpm / Side 2: 33 rpm', { A: 45, B: 33 }], ['Side AA: 45 RPM', { AA: 45 }], ['Sides A to C play at 33⅓ RPM\nSide D plays at 45 RPM', { A: 33, B: 33, C: 33, D: 45 }], ['Sides 1-3: 33 1/3 RPM', { A: 33, B: 33, C: 33 }], ['Side A - 45 RPM', { A: 45 }], ['45 RPM on side A', { A: 45 }]] as const) expect(remarksOf(t).speed, t).toEqual(want);
    for (const t of ['Total time side A: 24:45', 'Matrix / Runout (Side A): 33Д8301', 'The label incorrectly states 45 RPM for side A', 'Side A track 45 seconds long', 'Both sides play at 45 RPM']) expect(remarksOf(t).speed, t).toBeUndefined();
    const r = remarksOf('Side A plays at 45 RPM'), l = paced(sides(['A', 'B']), r, true).map(s => s.rpm); expect(l).toEqual([45, 33]); expect(paced(sides(['A', 'B']), r, false).map(s => s.rpm)).toEqual([undefined, undefined]); expect(paced(sides(['A', 'AA']), remarksOf('Side A: 33 RPM. Side AA: 45 RPM'), true).map(s => s.rpm)).toEqual([33, 45]);
    // 照时长估会反过来，备注说了算
    const p = dump('1||12",33 ⅓ RPM,45 RPM', 'Side A: 33 RPM. Side B: 45 RPM'); expect(p.sides.map(s => s.rpm)).toEqual([33, 45]); expect(dump('1||12",33 ⅓ RPM,45 RPM').sides.map(s => s.rpm)).toEqual([45, 33]); expect(dump('1||12",45 RPM', 'Side A at 33 RPM and side B at 45 RPM').mixed).toEqual([33, 45]);
  });
  it('纸袋：厂牌的、素的、只说开窗的分得开；内袋、图片封套不算', () => {
    for (const [t, want] of [['In company sleeve', { kind: 'house' }], ['Comes in a generic MCA sleeve', { kind: 'house' }], ['Issued in a plain white sleeve', { kind: 'plain', hue: 'white' }], ['White label with black printing in generic white jacket', { kind: 'plain', hue: 'white' }], ['Black generic die-cut sleeve', { kind: 'plain', hue: 'black', cut: true }], ['Die-cut sleeve', { cut: true }], ['Housed in a blue company die cut sleeve', { kind: 'house', hue: 'blue', cut: true }]] as const) expect(remarksOf(t).bag, t).toEqual(want);
    for (const t of ['Generic white inner sleeve', 'Company sleeve with picture insert', 'No company sleeve', 'Also issued in a company sleeve', 'Company sleeve is [r15127767]', '"Plainsong" is spelled "Plain Song" on sleeve']) expect(remarksOf(t).bag, t).toBeUndefined();
    const a = { source: 'discogs' }; expect(house.bagged(a, dump('1||7",45 RPM,Single', 'Company sleeve'), false)).toBe('said'); expect(house.bagged(a, dump('1|Die-Cut Sleeve|LP,Album'), false)).toBe(''); expect(house.bagged(a, dump('1||LP,Album,Promo', 'Plain white sleeve'), false)).toBe('said');
    expect(house.bagSize(dump('1||LP,Album,Promo', 'Plain white sleeve')).r).toBe(0); expect(house.bagSize(dump('1||12",45 RPM', 'Plain white sleeve')).r).toBeGreaterThan(0); expect(house.bagged(a, dump('1|Gatefold|7",Single', 'Company sleeve'), false)).toBe('');
  });
  it('从里往外刻：整张、一面、一首', () => {
    for (const [t, want] of [['Both sides play inside-out.', []], ['Side B plays from the inside out', ['B']], ['A-side plays inside-out and has etchings', ['A']], ['Track B2 plays from the inside out', ['B2']], ['Tracks A2 & B2 play inside-out', ['A2', 'B2']], ['Centre start disc', []]] as const) expect(remarksOf(t).out, t).toEqual(want);
    for (const t of ['Sleeve printed inside out', 'This does not play inside out', 'Information from the center labels', 'Etched in the runout groove furthest from the centre', 'A gatefold printed inside-out']) expect(remarksOf(t).out, t).toBeUndefined();
    const out = (l, r, text = '') => turned(l, r, text).map(s => !!s.out); expect(out(sides(['A', 'B']), remarksOf('Side B plays inside out'))).toEqual([false, true]); expect(out(sides(['A', 'B']), remarksOf('Both sides play inside out'))).toEqual([true, true]); expect(out(sides(['A', 'B']), {})).toEqual([false, false]);
    expect(out([{ name: 'A', tracks: [{}, {}] }, { name: 'B', tracks: [{}] }, { name: 'C', tracks: [] }], { out: ['A2', 'B1'] })).toEqual([false, true, false]);
    // 格式里自己写的
    for (const t of ['Reverse Groove', 'Plays Inside-Out', 'Vertical Cut, Centre Start', 'Inside Out Cut!', 'Reverse Playing', 'Center-start, Sapphire']) expect(dump(`1|${t}|LP,Album`).sides.map(s => !!s.out), t).toEqual([true, true]); expect(dump('1|Inside-Out Cut (A Side)|LP').sides.map(s => !!s.out)).toEqual([true, false]);
    for (const t of ['Black & White Inside Out', 'Inside Out Edition', 'inside-out sleeve', 'Red & Blue [Inside-Outside Splatter]']) expect(dump(`1|${t}|LP,Album`).sides.some(s => s.out), t).toBe(false);
  });
  it('侧标：写明有、写明没有；只有一部分有、别的版本有，不算', () => {
    for (const t of ['Comes with obi strip', 'With insert & OBI.', 'Hand-numbered obi, limited to 100 copies', 'Limited to 100 copies on pink vinyl with Japanese Obi Strip']) expect(remarksOf(t).obi, t).toBe(true);
    for (const t of ['No obi', 'Promo version, white label, without OBI', 'There was no obi strip with this release, only a sticker']) expect(remarksOf(t).obi, t).toBe(false);
    for (const t of ['25 copies come with obi strip', 'Also available with obi', 'Originally came with an obi', '200 copies were retailed by Assai Records with a signed obi', 'Some copies had a flyer affixed to the obi', 'Red obi for 50 copies. No obi for the other half', 'Unknown Mobile']) expect(remarksOf(t).obi, t).toBeUndefined();
    const obi = (country: string, year: string, f: string, notes = '') => obiOf(discogs.fromDump(['1', year, country, 'X', '1', f, '0', notes], list)); // 日本 1960 年以后的十二寸默认有；七寸、十寸、九十年代起的十二寸单曲默认没有
    expect([obi('Japan', '1978', '1||LP,Album'), obi('Japan', '', '1||LP,Album'), obi('Japan', '1985', '1||12",45 RPM,Single'), obi('Japan', '1957', '1||LP'), obi('Japan', '1978', '1||7",45 RPM,Single'), obi('Japan', '1962', '1||10",33 ⅓ RPM'), obi('Japan', '1998', '1||12",33 ⅓ RPM'), obi('Japan', '1978', '1||LP,Album,Test Pressing'), obi('US', '1978', '1||LP,Album')]).toEqual([true, true, true, false, false, false, false, false, false]);
    expect([obi('Japan', '1978', '1||LP,Album', 'No obi'), obi('Japan', '1978', '1||7",EP', 'Comes with obi'), obi('US', '2020', '1|Red, Obi|LP,Album'), obi('US', '2020', '1||LP,Album', 'With obi strip'), obi('Japan', '1978', '1|No obi|LP,Album'), obi('Japan', '1998', '1||12",45 RPM', 'With obi')]).toEqual([false, true, true, true, false, true]);
  });
  it('收成几个字，读回来一样', () => { for (const t of ['Gatefold sleeve with obi. Side A at 45 RPM, side B at 33 RPM', 'Company sleeve. Side B plays inside-out', 'Generic black die-cut sleeve', 'No obi', 'Die cut sleeve', 'Track B1 plays from the inside out', 'Plays inside out']) { const r = remarksOf(t); expect(remarksOf(gist(r)), t).toEqual(r); } expect(gist({})).toBe(''); });
  it('格式里的“不折门”不当折门', () => { expect(['Gatefold', 'Non-Gatefold', 'Not Gatefold', 'No Gatefold', 'Red Gatefold'].map(t => dump(`1|${t}|LP,Album`).packaging)).toEqual(['gatefold', 'single', 'single', 'single', 'gatefold']); });
  it('长句子不会卡住', () => { const t = performance.now(); for (const s of ['generic '.repeat(36), 'side a '.repeat(42), 'play '.repeat(55), 'red vinyl '.repeat(29), 'A '.repeat(149)]) { remarksOf(s); discogs.noted(dump('1||LP'), s); } expect(performance.now() - t).toBeLessThan(120); });
  it('补丁只补格式里没写的，已有的备注留着', () => {
    const t = { ...discogs, gist, obiOf, remarksOf, ...house }, row = (f: string, had = '') => ['1', '1999', 'US', 'X', '1', f, '0', had], put = (f: string, said: string[], had = '') => add(t, row(f, had), said);
    expect(put('1||LP,Album', ['Comes in a gatefold sleeve with poster', 'Pressed on red vinyl'])).toBe('Gatefold sleeve. Red vinyl'); expect(put('1|Gatefold|LP,Album', ['Gatefold sleeve'])).toBeUndefined(); expect(put('1|Red|LP,Album', ['Red vinyl'])).toBeUndefined();
    expect(put('1||12",33 ⅓ RPM,45 RPM', ['Side A plays at 45 RPM'])).toBe('Side A: 45 RPM'); expect(put('1||12",45 RPM', ['Side A plays at 45 RPM'])).toBeUndefined(); expect(put('1||LP', ['Gatefold sleeve'], 'Hologram on side B')).toBe('Hologram on side B. Gatefold sleeve'); expect(put('1||LP', ['Recorded in Memphis'])).toBeUndefined(); expect(put('1||LP', ['Comes with obi'])).toBe('With obi'); expect(put('1|Obi|LP', ['Comes with obi'])).toBeUndefined();
  });
});
