import { type Entry, fold, keyOf } from './all';
// 打在搜索框里、但不是唱片名字的词

/** 说的是“要黑胶”，这里本来就全是黑胶：结尾的 vinyl、LP、黑胶唱片、专辑、12 寸 */
const SURE = /(?:^|\s+)(?:(?:vinyl|黑[胶膠])\s*(?:lps?|records?|唱片)|vinyls?|lps?|黑[胶膠]|彩[胶膠]|专辑|專輯|(?:7|10|12)\s*(?:["”″]|''|-?inch(?:es)?|[寸吋]))$/i;
/** 紧挨着中文名字写的：陈奕迅黑胶、周杰伦专辑、王菲的唱片。“滚石唱片”是厂牌，不动 */
const STUCK = /(?<=[\u3400-\u9fff]{2})(?:的?黑[胶膠](?:唱片)?|(?<!同名)的?(?:专辑|專輯)|的唱片)$/, AHEAD = /^黑[胶膠](?:唱片)?\s+(?=\S)/;
/** 前面是这些词的，是名字的一部分：Music On Vinyl、The LP */
const TIED = /(?:^|\s)(?:the|an?|on|this|my|your|our|of|in|for|to|and|&)$/i;
export function plainAsk(q: string): string {
  for (let t = q.trim(); ;) { const u = t.replace(AHEAD, '').replace(SURE, '').replace(STUCK, '').trim(); if (!u || u === t || TIED.test(u)) return t; t = u; }
}
/** 版次、录音方式这类词，名字里也可能真有（The Beatles In Mono），照原样一张都没有时才略过；没有这种词就是空的 */
const MAYBE = /\s+(?:mono|stereo|re-?issued?|re-?press(?:ed)?|remaster(?:ed)?|180\s*g(?:rams?)?|(?:33|45|78)\s*(?:rpm|转|轉)|33\s*1\/3(?:\s*rpm)?|colou?red|limited(?: edition)?|picture disc|(?:red|blue|green|yellow|pink|purple|orange|gold|silver|white|clear|splatter|marbled?)|(?:first|1st|original|og) press(?:ing)?|records?|albums?|discography|songs?|唱片|歌曲|首版|头版|頭版|原版|再版|单声道|立体声)$/i;
export function looseAsk(q: string): string {
  let t = plainAsk(q); for (; ;) { const u = plainAsk(t.replace(MAYBE, '')); if (u === t || !u || TIED.test(u)) break; t = u; } return t === plainAsk(q) ? '' : t;
}
/** 专辑名只打了首字母：daft punk ram → Daft Punk Random Access Memories。list 按热门排，取最热门的那张 */
export function shortAsk(list: Entry[], q: string): string {
  const w = fold(q).split(' '); if (w.length < 2) return '';
  for (const [who, abbr] of [[w.slice(0, -1), w.at(-1)!], [w.slice(1), w[0]]] as const) {
    if (!/^[a-z]{2,8}$/.test(abbr)) continue; const name = who.join(' ');
    const e = list.find(e => (e.key ||= keyOf(e.a)).includes(name) && ` ${fold(e.a.artist)} `.includes(` ${name} `) && fold(e.a.title.replace(/[([].*$/, '')).split(' ').map(x => x[0]).join('') === abbr); if (e) return `${e.a.artist} ${e.a.title}`;
  }
  return '';
}
