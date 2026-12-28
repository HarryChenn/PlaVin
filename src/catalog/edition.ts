/** 资料里常有人把印了多少份填进“几张”那一格：“300 × 12"”，曲目却只有 A、B 两面。看得出其实只有一两张的，返回真正几张；看不出就不动 */
const AT = /^(?:(?:track|face|side) ?)?(?:([A-D])\1?\d{0,2}[a-z]?|\d{1,2}([AB])?)\.?(?: side)?$/i;
/** 盒装、合辑、电台节目的一套真有这么多张 */
const SET = /\b(compilation|box|transcription|deluxe|club|vols?|volumes?)\b/i, SMALL = /\b(single|EP|limited|numbered|lathe\w*|white label|promo|dubplates?|mixtape)\b/i;
export function discsIn(qty: number, format: string, at: string[]): number {
  if (qty < 8) return qty; const l = at.filter(Boolean), n = l.length, m = l.map(p => AT.exec(p)); if (!n || m.some(x => !x)) return qty;
  const letters = new Set(m.map((x): string | undefined => (x![1] ?? x![2])?.toUpperCase())), sides = letters.has(undefined) ? 0 : letters.size, few = Math.max(1, Math.ceil(sides / 2));
  if (qty >= 40) return n < qty ? few : qty;
  if (SET.test(format) || n < 2 || n > 24 || new Set(l).size < n) return qty;
  /* “1A 1B 2A 2B”：第几张、哪一面，真是一套 */ const no = m.flatMap(x => x![2] ? parseInt(x![0].replace(/^\D+/, '')) : []); if (new Set(no).size < no.length) return qty;
  if (sides) return letters.has('A') && sides <= 2 && (sides === 2 || n <= 12) ? 1 : qty;
  return /\btest pressing\b/i.test(format) || n <= qty * 0.7 && SMALL.test(format) ? 1 : qty;
}
