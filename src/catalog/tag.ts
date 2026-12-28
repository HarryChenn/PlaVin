import { colorsOf } from './parseVinyl';

/** 资料里写明的标芯：什么颜色的纸、第二种颜色；white 是没印东西的白标，test 是试压片 */
export interface Tag { kind?: 'white' | 'test'; paper?: string; second?: string; /** 注塑标芯：没有贴纸，漆直接刷在胶上 */ mould?: boolean; hub?: Hub }
/** 七寸的中孔：solid 实心小孔；wide 大孔；three、four 几个爪连着、能推出来的；tri 中间一块三角形 */
export type Hub = 'solid' | 'wide' | 'three' | 'four' | 'tri';
const MID = 'cent(?:re|er)s?', FEW = (n: string) => new RegExp(`\\b(?:${n})[ -]*(?:pro?ng|pong|lug|spoke|p(?:oint|in|k)?s?\\b(?=[^,;]*(?:cent|push|knock)))`);
const HUBS: [RegExp, Hub][] = [
  [new RegExp(`\\bwithout [^,;]{0,14}${MID}|\\b${MID.slice(0, -2)}less\\b`), 'wide'], [new RegExp(`\\btri[ -]{0,3}(?:${MID}|lug)|\\btriang\\w+[^,;]{0,14}${MID}`), 'tri'], [FEW('3|three'), 'three'], [FEW('4|four'), 'four'],
  [new RegExp(`\\b(?:push|knock)[ -]*out\\b|\\b4[ -]push|\\b(?:press|punch|snap|pop|push)(?:[ -]*out)?[ -]${MID}|\\bremove?able ${MID}`), 'four'],
  [new RegExp(`\\b(?:large|big|wide|juke ?box|open|hollow|dink(?:ed)?)[ -]+(?:sized )?(?:${MID}|spindle|hole)(?![ -]?labels?)`), 'wide'], [new RegExp(`\\b(?:solid|sold|small|plain|full|standard|regular)\\b[^,;]{0,14}?(?:${MID}|spindle|hole)`), 'solid'],
];
/** 格式文字里写明的中孔。只有七寸会写 */
export const hubOf = (f = ''): Hub | undefined => { const s = f.toLowerCase(); return HUBS.find(([r]) => r.test(s))?.[1]; };
const CLEAR = '#dfe6e4', INK = /\b(?:text|print(?:ed|ing)?|ink|logos?|letter\w*|names?|rims?|circles?|stamp\w*|sticker\w*|dots?|lines?|numbers?|borders?|ring|stripes?)\b/, OTHER = /\b(?:vinyls?|dis[ck]s?|sleeves?|covers?|jackets?|cent(?:re|er)s?|holes?|pressings?|inners?|inserts?|obi)\b/, LAST = /[\s-]*\b(?:cent(?:re|er)|record|paper|color|colour|colored|coloured|plastic|metallic|mottled|(?:injection|injected|inj)?[\s-]*(?:mou?ld(?:ed|ing)?)?)[\s-]*$/;
/** “Dark Blue Labels”“Black Print On White Labels”“White / Red Label” → 纸的颜色。说的是标芯上的字、说不清颜色的不算 */
function paper(s: string): string[] {
  const m = /^(.*?)\blabels?\b(.*)$/.exec(s); if (!m || !m[1].trim() || /^\s*(?:covers?|sleeves?|jackets?|logos?|text|names?|print|lettering)\b/.test(m[2])) return [];
  let t = m[1].split(/[\s-]on[\s-]/).at(-1)!; for (let k = 0; k < 3; k++) t = t.replace(LAST, ''); const l = t.split(/\s*(?:\/|&|\+|\band\b|\bwith\b|\bw\/|\s-\s)\s*/).filter(Boolean), from = l.reduce((n, x, i) => OTHER.test(x) ? i + 1 : n, 0);
  const ps = l.slice(from); if (!ps.length || INK.test(ps.at(-1)!)) return []; return [...new Set(ps.filter(x => !INK.test(x)).flatMap(colorsOf))].filter(c => c !== CLEAR).slice(0, 2);
}
const kept = new Map<string, Tag>();
/** notes 是这一版的整段格式文字 */
export function tagOf(notes = ''): Tag {
  const was = kept.get(notes); if (was) return was; const out: Tag = {}; if (kept.size > 400) kept.clear();
  for (const x of notes.replace(/^\d+ × ?/, '').toLowerCase().split(/[,;]/)) { const s = x.trim(); if (/^test ?press(?:ing)?s?$/.test(s)) out.kind = 'test'; else if (/^(?:(?:plain |blank )?white label|blank(?: white)? labels?)$/.test(s)) out.kind ??= 'white'; else if (!out.paper) { const c = paper(s); if (c.length) [out.paper, out.second] = c; } }
  if (/\binject|\bmou?lded\b[^,;]*\blabel|\blabels?\b[^,;]*\bmou?lded|\bplastic labels?\b/i.test(notes)) out.mould = true; out.hub = hubOf(notes);
  // 白标写了别的颜色的，照写的颜色
  if (out.kind === 'white' && out.paper && !/^#f/.test(out.paper)) out.kind = undefined; kept.set(notes, out); return out;
}
