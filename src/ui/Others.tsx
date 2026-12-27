import { useEffect, useRef, useState } from 'react';
import { type Entry, fold, keep } from '../catalog/all';
import { deepBy, findLabel, labelRows } from '../catalog/deep';
import { loadIds } from '../catalog/quick';
import type { Album } from '../catalog/types';
import { credits, nobody, tongues } from '../catalog/words';
import { L } from '../i18n';
import { place, Sleeve } from './bits';

/** 一排几张；厂牌名下超过多少张就不列了，Columbia 最热门的几张和手上这张没什么关系 */
const SHOW = 6, WIDE = 4000;
interface Row { by?: string; label?: string; list: Entry[] }
const kept = new Map<string, Row[]>();
async function rowsFor(a: Album, label: string): Promise<Row[]> {
  // 同一张、同名的单曲、重复登记的都不列
  const fresh = (l: Entry[]) => { const had = new Set([fold(a.title)]); return keep(l).filter(({ a: x }) => { const t = fold(x.title); return x.id !== a.id && !(a.mb && x.mb === a.mb) && !had.has(t) && had.add(t); }).slice(0, SHOW); }, out: Row[] = []; void loadIds();
  for (const by of credits(a.artist).filter((x, i) => i % 2 === 0 && !nobody(x)).slice(0, 2)) for (const t of tongues(by)) if (!out.length) { const list = fresh(await deepBy(t, undefined, SHOW + 4)); if (list.length) out.push({ by: by.trim(), list }); }
  if ((out[0]?.list.length ?? 0) < 3 && label) { const l = await findLabel(label, false), list = l && l.total <= WIDE ? fresh(await labelRows(l, 0, SHOW + 6)).filter(e => !out[0]?.list.some(x => x.a.id === e.a.id)) : []; if (l && list.length > 2) out.push({ label: l.name, list }); }
  return out;
}
/** 专辑页最底下：这位艺人的其他唱片。合辑和只出过一两张的，再列一排同一家厂牌的。滚到附近才去取，取不到就不显示 */
export function Others({ a, label }: { a: Album; label: string }) {
  const key = `${a.source}/${a.id}`, box = useRef<HTMLDivElement>(null), [rows, set] = useState(kept.get(key));
  useEffect(() => {
    if (rows) return; let on = true; const o = new IntersectionObserver(e => { if (!e.some(x => x.isIntersecting)) return; o.disconnect(); rowsFor(a, label).then(r => { kept.set(key, r); if (on) set(r); }, () => {}); }, { rootMargin: '700px' });
    o.observe(box.current!); return () => { on = false; o.disconnect(); };
  }, [key]);
  return <div ref={box}>{rows?.map(({ by, label: l, list }) => <section className="others" key={by ?? l}>
    <div className="bar"><h2>{by ? L(`${tongues(by)[0]} 的其他唱片`, `More by ${tongues(by)[0]}`) : L(`${l} 的其他唱片`, `More on ${l}`)}</h2><a href={by ? `#/by/${encodeURIComponent(by)}` : `#/label/${encodeURIComponent(l!)}`}>{L('全部', 'See all')}</a></div>
    <ul className="crate">{list.map(({ a: x }) => <li key={x.id}><a href={`#/album/discogs/${encodeURIComponent(x.id)}`} onClick={() => { place.song = ''; place.label = l ?? ''; }}><Sleeve seek="slow" a={x} p={x.pressings[0]} /><strong>{x.title}</strong><span>{[by ? '' : x.artist, x.year].filter(Boolean).join(' · ')}</span></a></li>)}</ul></section>)}</div>;
}
