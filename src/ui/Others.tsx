import { CD, R } from '../medium';
import { artistOf, titleOf } from '../catalog/named';
import { useEffect, useRef, useState } from 'react';
import { type Entry, fold, keep } from '../catalog/all';
import { deepBy, findLabel, labelRows, styleRows, stylesOf } from '../catalog/deep';
import { loadIds } from '../catalog/quick';
import { styleName } from '../catalog/styles';
import type { Album } from '../catalog/types';
import { credits, nobody, tongues } from '../catalog/words';
import { L } from '../i18n';
import { place, Sleeve } from './bits';

/** 一排几张；厂牌名下超过多少张就不列了，Columbia 最热门的几张和手上这张没什么关系 */
const SHOW = 6, WIDE = 4000;
export interface Row { by?: string; label?: string; style?: string; list: Entry[] }
const kept = new Map<string, Row[]>();
/** 这一排叫什么、全部在哪一页 */
export const rowName = ({ by, label: l, style: s }: Row) => s ? L(`更多${/^[a-z]/i.test(styleName(s)) ? ' ' : ''}${styleName(s)}`, `More ${s}`) : by ? L(`${artistOf(by)}${/[\u3040-\u9fff]$/.test(artistOf(by)) ? '' : ' '}的其他${CD ? ' CD' : '唱片'}`, `More by ${artistOf(by)}`) : L(`${l} 的其他${CD ? ' CD' : '唱片'}`, `More on ${l}`);
export const rowLink = ({ by, label: l, style: s }: Row) => s ? `${R}/style/${encodeURIComponent(s)}` : by ? `${R}/by/${encodeURIComponent(by)}` : `${R}/label/${encodeURIComponent(l!)}`;
/** 听着这张，还可以听哪些：这位艺人的，不够就这家厂牌的、这种风格的 */
export async function rowsFor(a: Album, label: string): Promise<Row[]> {
  const key = `${a.source}/${a.id}`, had = kept.get(key); if (had) return had; const r = await find(a, label); kept.set(key, r); return r;
}
async function find(a: Album, label: string): Promise<Row[]> {
  // 同一张、同名的单曲、重复登记的都不列
  const fresh = (l: Entry[], most = SHOW) => { const had = new Set([fold(a.title)]); return keep(l).filter(({ a: x }) => { const t = fold(x.title); return x.id !== a.id && !(a.mb && x.mb === a.mb) && !had.has(t) && had.add(t); }).slice(0, most); }, out: Row[] = []; void loadIds();
  for (const by of credits(a.artist).filter((x, i) => i % 2 === 0 && !nobody(x)).slice(0, 2)) for (const t of tongues(by)) if (!out.length) { const list = fresh(await deepBy(t, undefined, SHOW + 4)); if (list.length) out.push({ by: by.trim(), list }); }
  if ((out[0]?.list.length ?? 0) < 3 && label) { const l = await findLabel(label, false), list = l && l.total <= WIDE ? fresh(await labelRows(l, 0, SHOW + 6)).filter(e => !out[0]?.list.some(x => x.a.id === e.a.id)) : []; if (l && list.length > 2) out.push({ label: l.name, list }); }
  // 都没有的（大厂牌的合辑、电影原声）：同一种风格最热门的里面，挑年份最近的
  if (!out.length) for (const s of (await stylesOf(a.id)).slice(0, 1)) { const l = await styleRows(s); if (!l) break; const far = (e: Entry) => a.year && e.a.year ? Math.abs(+e.a.year - +a.year) : 99, list = fresh(await labelRows(l, 0, 24), 24).map((e, i) => [e, far(e), i] as const).sort((x, y) => x[1] - y[1] || x[2] - y[2]).slice(0, SHOW).map(x => x[0]); if (list.length > 2) out.push({ style: s, list }); }
  return out;
}
/** 专辑页最底下：这位艺人的其他唱片。合辑和只出过一两张的，再列一排同一家厂牌的；都没有就列同一种风格的。滚到附近才去取，取不到就不显示 */
export function Others({ a, label }: { a: Album; label: string }) {
  const key = `${a.source}/${a.id}`, box = useRef<HTMLDivElement>(null), [rows, set] = useState(kept.get(key));
  useEffect(() => {
    if (rows) return; let on = true; const o = new IntersectionObserver(e => { if (!e.some(x => x.isIntersecting)) return; o.disconnect(); rowsFor(a, label).then(r => { if (on) set(r); }, () => {}); }, { rootMargin: '700px' });
    o.observe(box.current!); return () => { on = false; o.disconnect(); };
  }, [key]);
  return <div ref={box}>{rows?.map(r => { const { by, label: l, list } = r; return <section className="others" key={rowLink(r)}>
    <div className="bar"><h2>{rowName(r)}</h2><a href={rowLink(r)}>{L('全部', 'See all')}</a></div>
    <ul className="crate">{list.map(({ a: x }) => <li key={x.id}><a href={`${R}/album/discogs/${encodeURIComponent(x.id)}`} onClick={() => { place.song = ''; place.label = l ?? ''; }}><Sleeve seek="slow" a={x} p={x.pressings[0]} /><strong>{titleOf(x)}</strong><span>{[by ? '' : artistOf(x.artist), x.year].filter(Boolean).join(' · ')}</span></a></li>)}</ul></section>; })}</div>;
}
