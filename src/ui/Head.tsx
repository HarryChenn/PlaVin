import type { Track } from '../catalog/types';

/** 换了一段（另一首交响曲、套装里的下一张）就写上它的名字；一段完了、后面不归它的，空一点 */
export const Head = ({ l, i }: { l: Track[]; i: number }) => { const h = l[i].head; return h === l[i - 1]?.head ? null : <h4 className={h ? 'part' : 'part none'}>{h}</h4>; };
