import { countryName } from '../catalog/country';
import { pieces, term } from '../catalog/terms';
import { getLang, L } from '../i18n';
import { CD } from '../medium';
import { caseIn, TECH } from './parse';
import type { CdCase, CdSpec, Pressing } from '../catalog/types';
/** CD 这边的叫法：是哪种碟、装在什么里 */
export const CASE_NAME: Record<CdCase, [string, string]> = { jewel: ['塑料盒', 'Jewel case'], slim: ['薄塑料盒', 'Slim case'], fat: ['厚塑料盒', 'Multi-disc case'], digipak: ['折页纸盒', 'Digipak'], book: ['精装书式', 'Book'], card: ['纸封套', 'Card sleeve'], mini: ['迷你 LP 纸封套', 'Mini-LP sleeve'], paper: ['纸袋', 'Paper sleeve'], snap: ['长条纸盒', 'Snap-pack'], box: ['套装盒', 'Box set'] };
const KIND: Record<CdSpec['kind'], [string, string]> = { cd: ['CD', 'CD'], sacd: ['SACD', 'SACD'], hybrid: ['SACD（普通机也能放）', 'Hybrid SACD'] };
/** 包装是猜的就不写 */
const told = (p: Pressing) => !p.assumed?.includes('包装');
/** 这一版是什么碟：SHM-CD、金碟、8 厘米小碟 */
export function cdName(p: Pressing): string { const c = p.cd; if (!c) return 'CD'; const t = c.tech?.[0], k = t ?? L(...KIND[c.kind]); return [c.small && L('8 厘米', '3-inch'), c.gold ? L(`${k === 'CD' ? '金碟' : `${k} 金碟`}`, `Gold ${k}`) : k].filter(Boolean).join(' '); }
export const caseName = (p: Pressing) => p.cd && told(p) ? L(...CASE_NAME[p.cd.case]) : '';
export const cdLabel = (p: Pressing) => [cdName(p), caseName(p)].filter(Boolean).join(' · ');
/** 版本格子上的名字，短一点：普通 CD 只写包装；资料没写的，旁边还有别的包装时说明白（only：只有这一格） */
export const cdTile = (p: Pressing, only = false) => { const n = cdName(p).replace(L(...KIND.hybrid), L('双层 SACD', 'Hybrid SACD')), c = caseName(p); return n === 'CD' && c ? c : n === 'CD' && !only ? L('包装没写', 'Case not listed') : [n, c].filter(Boolean).join(' '); };
/** 同一格里放哪些版本 */
export const cdAlike = (p: Pressing) => [p.cd?.kind, p.cd?.tech?.[0], p.cd?.small, p.cd?.gold, told(p) ? p.cd?.case : ''].join('|');
/** 同一套里别的东西：“2 × Vinyl”。没列的（DVD、Blu-ray）中文也这么叫 */
const ALSO: Record<string, [string, string]> = { Vinyl: ['黑胶', 'vinyl'], Cassette: ['磁带', 'cassette'], VHS: ['录像带', 'VHS'], File: ['数字文件', 'digital files'], 'Flexi-disc': ['薄膜唱片', 'flexi disc'], 'Floppy Disk': ['软盘', 'floppy disk'], 'Memory Stick': ['U 盘', 'memory stick'] };
const also = (x: string) => { const [, n, name] = /^(?:(\d+) × )?(.+)$/.exec(x)!, w = ALSO[name]; return (n ? `${n} × ` : '') + (w ? L(...w) : name); };
/** 说明那一行：几张、什么盒子、多厚的歌词本、一起装的别的东西 */
export const cdFacts = (p: Pressing): string[] => { const c = p.cd, n = p.sides.filter(s => s.tracks.length).length || Number(/^(\d+) ?×/.exec(p.notes ?? '')?.[1] ?? 1); return c ? [n > 1 || c.extra?.length ? [L(`${n} 张`, n > 1 ? `${n} discs` : '1 disc'), ...(c.extra ?? []).map(also)].join(' + ') : '', ...(c.tech ?? []).slice(1), c.pages ? L(`${c.pages} 页歌词本`, `${c.pages}-page booklet`) : '', p.obi && /\bobi\b/i.test(p.notes ?? '') ? L('带侧标', 'obi strip') : ''].filter(Boolean) : []; };
/** 只说包装的几个字：拆掉以后什么都不剩，而且说的就是这一种盒子，就是格子上已经写了的 */
const PACK = /\b(?:digi[- ]?(?:pa(?:c|k|ck)s?|sleeves?|books?|files?)?|eco[- ]?pac?k|car(?:d|board|dboard)|paper|(?:card|cardboard|paper)?sleeves?|covers?|wallets?|jackets?|(?:jewel|slim)?cases?|jewel|fatbox|box(?:set)?|set|slim(?:line)?|fat|double|hard(?:cover|back)?|books?|style|mini|lp|vinyl|replica|standard|plastic|snap(?:pack)?|pack)\b|[^\p{L}\p{N}]/giu;
const TOLD_TECH = /\b(?:shm|bscd ?2?|blu[- ]?spec(?: ?cd ?2?)?|u?hq ?cd|xrcd ?\d*|hdcd|k2 ?hd|mqa)\b|\bs?a?cd\b/gi;
/** CD 上常见的说明，中文怎么说 */
const SAY: Record<string, string> = Object.fromEntries('copy protected 防拷|multichannel 多声道|minimax 透明外圈小碟|slipcase 外套纸盒|slip case 外套纸盒|cardboard slipcase 外套纸盒|o-card 外套纸套|longbox 长条外盒|long box 长条外盒|super jewel box 圆角塑料盒|super jewel case 圆角塑料盒|live 现场|demo 小样|clean 净化版|clean version 净化版|expanded 扩充版|expanded edition 扩充版|signed 签名版|split 两位艺人合出|karaoke 卡拉OK|bonus tracks 加收曲目|bonus disc 附赠碟|bonus cd 附赠碟|black disc 黑色碟片|black cd 黑色碟片|paper sleeve 纸袋|cardboard sleeve 纸封套|digipak 折页纸盒|collector\'s edition 收藏版|watermarked 带水印|library 曲库唱片|dolby surround 杜比环绕|business card 名片碟|papersleeve 纸袋|bonus 附赠|bonus track 加收曲目|collectors edition 收藏版|edited 删减版|regular edition 普通版|standard edition 普通版|tour edition 巡演版|deluxe 豪华版|metal box 铁盒|tin box 铁盒|tinbox 铁盒|wooden box 木盒|not for sale 非卖品|white disc 白色碟片|target edition Target 店家版|target exclusive Target 店家版'.split('|').map(x => { const i = x.search(/ (?=[\u3400-\u9fff]|Target 店)/); return [x.slice(0, i), x.slice(i + 1)]; }));
const PLANT = /^(?:(?:sony )?dadc|pmdc|pdo|edc|uml|src|arc|cinram|arvato|technicolor|disctronics|nimbus|denon|jvc|olyphant|wea mfg\.?|universal m ?& ?l|emi (?:uden|swindon|jax|mfg\.?))(?: [\w.]+)?$/i;
const PRESSED = / press(?:ing|ed)?$/i;
/** 这一版和别的版本不同在哪：包装、碟种格子上已经写了，不重复 */
export function cdNotes(p: Pressing): string[] {
  const c = p.cd; if (!c) return pieces(p).map(term);
  const bare = (t: string) => (c.case === 'digipak' ? t.replace(/\bgatefold\b/i, '') : t).replace(PACK, ''), said = (t: string) => /^(?:NTSC|PAL|SECAM|Hybrid)$/i.test(t) || c.small && /^(?:mini|3["”]?|8 ?cm)(?: ?cd)?$/i.test(t) || c.gold && /^(?:24[- ]?k(?:t|arat)? )?gold (?:cds?|discs?|plated)$/i.test(t) || !!c.tech && TECH.some(x => c.tech!.includes(x[0]) && x[1].test(t) || /^(?:shm|bscd ?2?)$/i.test(t)) && !bare(t.replace(TOLD_TECH, '')) || told(p) && !bare(t) && (caseIn(t) ?? c.case) === c.case;
  const zh = (t: string) => SAY[t.toLowerCase()] ?? (/^target$/i.test(t) ? +p.year.slice(0, 4) < 1992 ? '靶心盘面' : 'Target 店家版' : PLANT.test(t.replace(PRESSED, '')) ? `${t.replace(PRESSED, '')} 压制` : /^[\w' ]+ exclusive$/i.test(t) ? `${t.replace(/ exclusive$/i, '')} 独家` : /^[A-Z][a-z]+$/.test(t) && countryName(t) !== t ? countryName(t) : term(t));
  return [...new Set(pieces(p).filter(t => !said(t)).map(t => getLang() === 'zh' ? zh(t) : term(t)))];
}
/** 曲目的编号。黑胶是“面 + 第几首”；CD 一张的只写第几首，几张的写“第几张-第几首” */
export const trackNo = (p: Pressing, side: number, i: number) => !CD ? `${p.sides[side].name}${i + 1}` : p.sides.filter(s => s.tracks.length).length > 1 ? `${p.sides[side].name}-${i + 1}` : `${i + 1}`;
