import { colorsOf } from './parseVinyl';

/** 资料里写明的标芯：什么颜色的纸、第二种颜色；white 是没印东西的白标，test 是试压片 */
export interface Tag { kind?: 'white' | 'test'; paper?: string; second?: string }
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
  // 白标写了别的颜色的，照写的颜色
  if (out.kind === 'white' && out.paper && !/^#f/.test(out.paper)) out.kind = undefined; kept.set(notes, out); return out;
}
