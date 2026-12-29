import { L } from '../i18n';
import { CD } from '../medium';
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
export const cdFacts = (p: Pressing): string[] => { const c = p.cd, n = p.sides.filter(s => s.tracks.length).length || Number(/^(\d+) ?×/.exec(p.notes ?? '')?.[1] ?? 1); return c ? [n > 1 ? L(`${n} 张`, `${n} discs`) : '', ...(c.tech ?? []).slice(1), c.pages ? L(`${c.pages} 页歌词本`, `${c.pages}-page booklet`) : '', p.obi && /\bobi\b/i.test(p.notes ?? '') ? L('带侧标', 'obi strip') : '', ...(c.extra ?? []).map(x => `+ ${also(x)}`)].filter(Boolean) : []; };
/** 曲目的编号。黑胶是“面 + 第几首”；CD 一张的只写第几首，几张的写“第几张-第几首” */
export const trackNo = (p: Pressing, side: number, i: number) => !CD ? `${p.sides[side].name}${i + 1}` : p.sides.filter(s => s.tracks.length).length > 1 ? `${p.sides[side].name}-${i + 1}` : `${i + 1}`;
