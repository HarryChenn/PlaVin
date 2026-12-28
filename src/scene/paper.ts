import { printed, printedBy } from '../catalog/named';
import type { Album, Pressing } from '../catalog/types';
import { tagOf } from '../catalog/tag';
import { rng } from '../rng';
import { lum, paletteOf, rgb } from './art';
import { pushed } from './hub';

/** 标芯用哪种版式、什么颜色的纸。专辑页的小图和唱机上的标芯都从这里取，两边才对得上 */
const hex = (c: number[]) => '#' + c.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
export const mix = (a: string, b: string, k: number) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * k)); };
/** 压到够深、提到够浅，印在纸上才像油墨 */
export const deep = (c: string, to = 0.24) => { const l = lum(c); return l <= to ? mix(c, '#000000', 0.06) : mix(c, '#0b0a0c', 1 - to / l); };
export const pale = (c: string, to = 0.84) => { const l = lum(c); return l >= to ? c : mix(c, '#fffaf0', (to - l) / (0.985 - l)); };
export const vivid = (c: string) => { const v = rgb(c); return Math.max(...v) - Math.min(...v); };
export const BLANK = '#f3f0e8';
/** 印在这张纸上的墨 */
export const inkOn = (bg: string) => lum(bg) > 0.45 ? '#1b1817' : '#ece7da';
/** 最艳的那个颜色 */
export const hottest = (pal: string[]) => [...pal].sort((a, b) => vivid(b) - vivid(a))[0];

export type Kind = 'classic' | 'band' | 'horizon' | 'rings' | 'burst' | 'rim' | 'paper' | 'flood' | 'white' | 'test' | 'mould';
/** 各种版式的底色，跟着封面走 */
const GROUND: Record<Kind, (pal: string[], R: () => number) => string> = {
  classic: pal => deep(hottest(pal), 0.2), band: (pal, R) => R() < 0.55 ? pale(pal[0]) : deep(pal[0], 0.3), horizon: pal => hottest(pal), rings: (pal, R) => R() < 0.5 ? pale(pal[0], 0.88) : deep(pal[0], 0.16),
  burst: pal => { const hot = hottest(pal); return lum(hot) > 0.45 ? mix(hot, '#fff6e2', 0.25) : mix(hot, '#ffffff', 0.12); }, rim: (pal, R) => { const c = pal[Math.floor(R() * 2)]; return lum(c) > 0.5 ? pale(c, 0.78) : deep(c, 0.17); },
  paper: (_, R) => R() < 0.3 ? '#171716' : BLANK, flood: (pal, R) => pal[Math.floor(R() * 2)], white: () => BLANK, test: () => BLANK, /* 注塑标芯没写颜色的，多半是银的 */ mould: () => '#a9adb0',
};
/** 各年代常见的版式 */
const ERA: [number, Kind[]][] = [[1965, ['classic', 'classic', 'band']], [1976, ['classic', 'rings', 'burst', 'band', 'horizon']], [1990, ['horizon', 'band', 'rim', 'rings', 'paper']], [9999, ['rim', 'paper', 'flood', 'band', 'paper', 'flood', 'rings']]];
export const yearOf = (p: Pressing) => +/^\d{4}/.exec(p.year)?.[0]! || 9000;

/** bg 是纸的颜色；given：资料里写明了；promo：早年大厂的白标宣传片，平常的版式印在白纸上 */
export interface Paper { kind: Kind; name: string; bg: string; pal: string[]; given: boolean; promo: boolean; R: () => number }
export function paperOf(a: Album | undefined, p: Pressing, force?: Kind): Paper {
  const y = yearOf(p), era = ERA.findIndex(e => y < e[0]), /* 没有厂牌的，标芯最上面印艺人名 */ name = p.label ? p.label.replace(/\s*\(\d+\)$/, '') : printedBy(a?.artist ?? '') || (a ? printed(a.title) : ''), R = rng(`${name}${era}`), tag = tagOf(p.notes);
  const promo = tag.kind === 'white' && !!p.label && y < 1990 && p.size === 12 && /\bpromo\b/i.test(p.notes ?? ''), said = promo ? BLANK : tag.paper === '#0c0c0d' ? '#171616' : tag.paper, pal = said ? [said, tag.second ?? mix(said, inkOn(said), 0.72), mix(said, inkOn(said), 0.3)] : paletteOf(a);
  const list = ERA[era][1].filter(k => (!p.largeHole && !pushed(p) || !['rim', 'paper', 'horizon'].includes(k)) && (!said || k !== 'horizon' && (k !== 'burst' || vivid(said) > 60 && !tag.second))), kind = force ?? (tag.mould ? 'mould' : tag.kind && !promo ? tag.kind : p.rpm === 78 ? 'classic' : list[Math.floor(R() * list.length)]);
  const own = GROUND[kind](pal, R); return { kind, name, bg: kind === 'mould' ? /* 漆上是黑字，颜色都偏亮 */ mix(said ?? own, '#ffffff', Math.max(0, 0.46 - lum(said ?? own))) : said && kind !== 'white' && kind !== 'test' ? said : own, pal, given: !!said, promo, R };
}
