import { describe, expect, it } from 'vitest';
import { fromFormat, fromRow, noted } from '../src/catalog/discogs';
import { parseVinylLook } from '../src/catalog/parseVinyl';
import { lookText } from '../src/catalog/terms';
import { setLang } from '../src/i18n';

// 句子都是从整份数据里真的写法里挑的
const c = (t: string) => { const l = parseVinylLook(t); return [l.style, l.colors.length, l.colors[0], l.loose].filter(x => x !== undefined).join(' '); };
const row = (t: string) => fromRow(['1', '', '', '', '', `1|${t}|LP`]);

describe('胶色的写法', () => {
  it('深浅写在后面，后头还跟着别的词，也认得出颜色', () => {
    expect(c('Blue Light Transparent')).toBe('translucent 1 #8fc1e3'); expect(c('Green Dark Opaque')).toBe(c('Dark Green Opaque')); expect(c('Grey Dark Marbled')).toBe(c('Dark Grey Marbled'));
    expect(c('Green Neon')).toBe(c('Neon Green')); expect(c('Dark Red')).not.toBe(c('Red')); expect(c('Light Green')).not.toBe(c('Green'));
    expect(parseVinylLook('Brown Dark Red Splatter').colors).toHaveLength(2);
  });
  it('一个名字说的是好几种颜色', () => {
    expect(c('Rainbow')).toBe('swirl 6 #b9151f'); expect(c('Lucky Rainbow')).toBe('swirl 6 #b9151f'); expect(c('Rainbow Splatter')).toBe('splatter 7 #dfe6e4'); expect(c('Black with Rainbow Splatter')).toBe('splatter 7 #0c0c0d');
    expect(c('Cotton Candy')).toBe('merge 2 #f2c0cf 花纹'); expect(c('Tie-Dye')).toBe('swirl 6 #b9151f'); expect(c('Camo')).toBe('marble 2 #5d6a2d'); expect(c('Pink Camo')).toBe(c('Pink Camouflage'));
    expect(c('White w/ Multi-Colored Splatter')).toBe('splatter 4 #f1efe9 胶色');
  });
  it('只说是彩胶、没说什么颜色的，照画，但标明资料没写', () => {
    for (const t of ['Coloured Vinyl', 'Colored', '180 Gram, Coloured', 'Color Vinyl', 'Voodoo Coloured']) expect(c(t), t).toBe('solid 1 #b9151f 胶色');
    for (const t of ['Multicolored', 'Random Color', 'Splatter', 'Marbled', 'Translucent', 'Wax Mage', 'Starburst']) expect(parseVinylLook(t).loose, t).toBe('胶色');
    expect(row('Coloured Vinyl').assumed).toContain('胶色'); for (const t of ['Full Color Cover', 'Colour Difference', 'Remixed', 'Version Cleared']) expect(parseVinylLook(t).style, t).toBe('black');
  });
  it('别的语言写的颜色', () => { expect(['Vinilo Rojo', 'Vinile Bianco', 'Vinyle Bleu', 'Azul Traslucido', 'Schwarz', 'Gelb'].map(t => c(t).split(' ')[2])).toEqual([c('Red'), c('White'), c('Blue'), c('Translucent Blue'), c('Black'), c('Yellow')].map(x => x.split(' ')[2])); });
  it('夹着封套说明的，只取唱片那一半；说的只是标芯、墨色、贴条的，不当胶色', () => {
    expect(['Red Vinyl / Yellow Cover', 'Blue Vinyl With Blue Labels', 'Pink Smoke (Gizzard Tongue)', 'Clear / Blue Splatter + OBI', 'Hard Cover Edition (Translucent Orange Vinyl)', 'Orange w/ Black Ink'].map(t => row(t).look.colors[0])).toEqual(['#b9151f', '#1d57ab', '#e58aa6', '#dfe6e4', '#e2701b', '#e2701b']);
    for (const t of ['Red Ink', 'Gold Writing', 'White Lining', 'Red Tag', 'Cherry Hill', 'Blue Solid Centre', 'Orange Paper', 'Silver Edition', 'Navy Department Version', 'Green Sleeve', 'Red Labels']) expect(row(t).look.style, t).toBe('black');
  });
  it('格式里没写、备注写明这一版是什么胶的，按备注；说的是别的版本或只有一部分的，不算', () => {
    const p = fromFormat({ id: '1', title: '', year: '1999', country: '', label: '', catno: '' }, 'LP, Album'), see = (n: string) => { const q = noted(p, n); return q.assumed!.includes('胶色') ? undefined : q.look.text; };
    expect(['Pressed on transparent orange vinyl.', 'Limited edition of 100 copies on transparent red vinyl.', 'LP comes in clear green vinyl', 'Blue translucent vinyl', 'Limited edition TRANSLUCENT BLUE vinyl!'].map(see)).toEqual(['Transparent Orange', 'Transparent Red', 'Clear Green', 'Blue Translucent', 'Translucent Blue']);
    for (const n of ['Also available in transparent red vinyl in 200 copies', 'Some copies have translucent blue vinyl', '200 black vinyl and 800 clear red vinyl', '100 copies on transparent blue vinyl', 'Translucent brown vinyl when held up to a bright light', '[url=https://www.discogs.com/release/3046945]transparent blue vinyl[/url]', 'Release ships in clear vinyl sleeve', 'Test pressing for release on transparent blue vinyl']) expect(see(n), n).toBeUndefined();
  });
  it('英文照抄，只把颜色词的大小写理齐', () => { setLang('en'); expect(['BLUE', 'ORANGE & WHITE SPLATTER', 'translucent red', 'Red [Blood]', 'DMM', 'EMI Red', 'Black And White', 'Clear Vinyl', 'Orange Marble Vinyl', 'Recycled Vinyl', 'red vinyl'].map(t => lookText(t))).toEqual(['Blue', 'Orange & White Splatter', 'Translucent Red', 'Red [Blood]', 'DMM', 'EMI Red', 'Black And White', 'Clear', 'Orange Marble', 'Recycled Vinyl', 'Red']); setLang('zh'); });
  it('中文说法', () => { setLang('zh'); expect(['Coloured Vinyl', 'Random Color', 'Vinilo Rojo', 'Cotton Candy', 'Tie-Dye', 'Dark Red', 'Strawberry', 'Red, White & Blue Swirl'].map(t => lookText(t))).toEqual(['彩胶', '随机颜色', '红胶', '棉花糖', '扎染', '深红胶', '草莓红胶', '红 + 白 + 蓝漩涡']); setLang('en'); });
});

describe('掺了云母粉、闪粉的胶', () => {
  const l = (s: string) => parseVinylLook(s), metal = (s: string) => { const x = l(s).sheen; return x ? [x.kind, ...x.colors] : []; };
  it('金、银、铜色和写明 Metallic 的带金属光；芥末黄、透明的金色不带', () => {
    expect(metal('Gold')).toEqual(['metal', '#c39a35']); expect(metal('Silver [Metallic]')).toEqual(['metal', '#a9adb0']); expect(metal('Metallic Blue')).toEqual(['metal', '#1d57ab']); expect(metal('Copper')).toEqual(['metal', '#b0683c']);
    expect(metal('White Gold')).toEqual(['metal', '#d8ccaa']); expect(l('Umber & Gold Marble').colors).toHaveLength(2);
    for (const s of ['Golden yellow', 'Golden Brown Marble', 'Mustard', 'Clear Gold', 'Translucent Gold', 'Red', 'Black', 'Direct Metal Mastering', '']) expect(metal(s), s).toEqual([]);
  });
  it('几种颜色的，只有说到的那种带光', () => { expect(metal('Gold & Black Splatter')).toEqual(['metal', '#c39a35']); expect(metal('Metallic Gold w/ Black Smoke')).toEqual(['metal', '#c39a35']); expect(metal('Golden Pearl Marble')).toEqual(['pearl', '#c39a35', '#624d1b']); expect(metal('Iridescent Green')).toEqual(['pearl', '#17764a']); });
  it('闪粉撒在前面说的那种胶里，不算另一种颜色', () => {
    const a = l('Clear With Silver Glitter [Campfire Glitter]'); expect([a.style, a.glitter]).toEqual(['clear', ['#a9adb0']]);
    const b = l('Violet With Black And Gold Marbling And Gold Glitter [Violet Shimmer Marbled]'); expect([b.style, b.colors.length, b.glitter]).toEqual(['marble', 3, ['#c39a35']]);
    const c = l('Orange Translucent With Gold Glitter'); expect([c.style, c.colors, c.glitter]).toEqual(['translucent', ['#e2701b'], ['#c39a35']]); expect(l('Black Ice w/ Glitter').glitter).toHaveLength(1); expect(l('Red Sparkle').colors).toEqual(['#b9151f']);
  });
});
