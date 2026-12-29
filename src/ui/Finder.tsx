import { R } from '../medium';
import { ArrowLeft, ArrowRight, Disc3, History, LayoutGrid, Music2, Search, X } from 'lucide-react';
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { rankOf } from '../catalog/all';
import { houseFirst, singers, voices } from '../catalog/artists';
import { findLabel, findStyle, type Label } from '../catalog/deep';
import { kindsIn } from '../catalog/kinds';
import { artistOf, songOf, titleOf } from '../catalog/named';
import { plainAsk } from '../catalog/plain';
import { type Found, noBarcode, ready, searchAll } from '../catalog/seek';
import { styleName } from '../catalog/styles';
import { getLang, L, M } from '../i18n';
import { asks, forget, remember, ways } from './asks';
import { Cover, errText, IconBtn, place, useKeyboard } from './bits';
import { ScanBtn } from './Scan';
import { eraIn, eraName, kindName, listAt, toHash } from './where';
import { byLink, calledOf, Face } from './Who';

/** 有没有搜过的、能举的例子可列 */
export const anyAsked = () => asks().length + ways(getLang() === 'zh').length > 0;
/** 搜索框空着时：最近搜过的，和几个例子 */
export function Asked({ ask, changed }: { ask: (q: string) => void; changed?: () => void }) {
  const [, again] = useState(0), had = asks(), eg = ways(getLang() === 'zh');
  return <>{had.length > 0 && <><h2>{L('最近搜过', 'Recent searches')}</h2><ul>{had.map(x => <li key={x}><button type="button" onClick={() => ask(x)}><History />{x}</button><button type="button" className="ic" aria-label={L(`不再列出 ${x}`, `Remove ${x}`)} onClick={() => { forget(x); again(n => n + 1); changed?.(); }}><X /></button></li>)}</ul></>}
    {eg.length > 0 && <><h2>{L('可以这样搜', 'Ways to search')}</h2><ul>{eg.map(([x, what]) => <li key={x}><button type="button" onClick={() => ask(x)}><Search />{x}<small>{what}</small></button></li>)}</ul></>}</>;
}
/** 搜索框底下那句话：正在找、换了什么写法、没找到。none：什么都还没列出来 */
export function saidOf(text: string, hit: Found | undefined, none: boolean): string {
  if (hit?.of !== text) return L('正在找…', 'Searching…');
  if (hit.guess && hit.fix) { const to = hit.fix.to; return hit.fix.whose ? M(`没有找到“${text}”，下面是${to}的唱片`, `Nothing for “${text}”. Records by ${to}`, `没有找到“${text}”，下面是${to}的 CD`, `Nothing for “${text}”. CDs by ${to}`) : hit.fix.han ? L(`下面是 ${to}`, `Showing ${to}`) : L(`没有“${text}”，下面是 ${to}`, `Nothing for “${text}”. Showing ${to}`); }
  return !none ? '' : !hit.done ? L('正在找…', 'Searching…') : hit.err ? errText(hit.err) : noBarcode(text) || L('没有找到。换个写法，或只搜艺人。', 'Nothing found. Try another spelling, or just the artist.');
}

/** 右上角放大镜点开的搜索框：盖在当前页面上，边打边列；关掉还在原来的地方 */
export function Finder({ close, home }: { close: () => void; /** 是从首页点开的：点了唱片再退回来，首页还停在原处 */ home?: boolean }) {
  const box = useRef<HTMLDialogElement>(null), field = useRef<HTMLInputElement>(null), [q, setQ] = useState(''), text = plainAsk(q), [got, setGot] = useState<Found>(), [spots, setSpots] = useState<{ of: string; label?: Label; style?: string }>({ of: '' });
  // 要在点下去的那一刻聚焦，手机才会弹出键盘
  useLayoutEffect(() => { const d = box.current!; if (!d.open) d.showModal(); field.current?.focus(); }, []); useEffect(ready, []); useKeyboard();
  // 底下的页面不跟着滚。滚动条占地方的机器上把那一条留着，页面不左右挪
  useLayoutEffect(() => { const e = document.documentElement, wide = innerWidth > e.clientWidth; e.style.overflow = 'hidden'; if (wide) e.style.scrollbarGutter = 'stable'; return () => { e.style.overflow = e.style.scrollbarGutter = ''; }; }, []);
  // 手机上划回上一页：弹出来的也收掉
  useEffect(() => { addEventListener('hashchange', close); return () => removeEventListener('hashchange', close); }, []);
  useEffect(() => {
    if (!text) { setGot(undefined); return; } let on = true;
    const t = setTimeout(() => { void searchAll(text, x => { if (on) setGot(x); }, () => on).catch(() => {}); void Promise.all([findLabel(text).catch(() => undefined), findStyle(text).catch(() => undefined)]).then(([l, s]) => { if (on) setSpots({ of: text, label: l, style: s?.name }); }); }, 180);
    return () => { on = false; clearTimeout(t); };
  }, [text]);
  // 接着往下打时，上一次搜到的先留着，免得一闪一闪
  const hit = text ? got : undefined, songs = hit?.songs.slice(0, 3) ?? [], /** 只有歌名对上：那些唱片就是这几首歌所在的，不重复列 */ tuned = !!hit && songs.length > 0 && hit.list.every(a => hit.songs.some(x => x.a.id === a.id)), list = hit && !tuned ? hit.list : [], era = text ? eraIn(text) : '', genre = useMemo(() => text ? kindsIn(text)[0] : undefined, [text]), at = spots.of === text ? spots : undefined;
  const stars = useMemo(() => hit && genre === undefined && !hit.nos.length ? (l => l.length ? l : voices(hit.of, hit.songs))(singers(hit.guess && hit.fix ? hit.fix.to : hit.of, hit.list)).slice(0, 2) : [], [hit, genre]), no = new Map(hit?.nos.map(x => [x.e.a.id, x])), none = !list.length && !songs.length && !stars.length, said = text ? saidOf(text, hit, none) : '';
  const shut = () => box.current?.close(), /** y：回到首页时停在哪；从别的页面点开的，不动它原来记的 */ leave = (y = home ? scrollY : place.y) => { if (text) remember(text); place.y = y; place.song = place.label = ''; shut(); };
  const go = () => { if (!q.trim()) return; const to = toHash({ tab: 'all', q, dec: '', kind: '' }); leave(0); location.hash = to; }, rows = () => [...box.current!.querySelectorAll<HTMLElement>('.found a, .found li > button:first-child')];
  const who = <Fragment key="who">{stars.map(x => { const { name, also } = calledOf(x.raw); return <li key={x.raw}><a href={byLink(x.raw)} onClick={() => leave()}><Face raw={x.raw} top={x.top} /><span><strong>{name}</strong><small>{[L('歌手', 'Artist'), also].filter(Boolean).join(' · ')}</small></span></a></li>; })}</Fragment>,
    house = genre === undefined && at?.label && <li key="label"><a href={listAt('label', at.label.name, era)} onClick={() => leave()}><span className="face"><Disc3 /></span><span><strong>{at.label.name}</strong><small>{L('厂牌', 'Label')}</small></span></a></li>;
  return <dialog ref={box} className="finder" aria-label={L('搜索', 'Search')} onClose={e => { if (e.target === e.currentTarget) close(); }} onClick={e => { if (e.target === e.currentTarget) shut(); }}
    onKeyDown={e => {
      // 浏览器自己的做法是头一下只清空字；这里一下就收起来
      if (e.key === 'Escape' && !e.nativeEvent.isComposing && !(e.target as HTMLElement).closest('.scan')) { e.preventDefault(); shut(); return; }
      const l = rows(), i = l.indexOf(document.activeElement as HTMLElement), d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
      if (d && l.length && !e.nativeEvent.isComposing) { e.preventDefault(); const to = i + d; if (to < 0) field.current?.focus(); else l[Math.min(to, l.length - 1)].focus(); }
      // 选着下面的一行又接着打字：字还进搜索框
      else if (i >= 0 && e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) field.current?.focus();
    }}>
    <div className="card">
      <form role="search" onSubmit={e => { e.preventDefault(); go(); }}><span className="glass"><Search /></span><IconBtn type="button" label={L('关闭', 'Close')} onClick={shut}><ArrowLeft /></IconBtn>
        <input ref={field} type="search" enterKeyHint="search" autoComplete="off" value={q} onChange={e => setQ(e.target.value)} placeholder={innerWidth < 640 ? L('唱片、艺人或歌名', 'Album, artist, song') : L('唱片、艺人、歌名、编号或条码', 'Album, artist, song or barcode')} aria-label={L('搜索唱片、艺人、歌曲、唱片编号或条码', 'Search albums, artists, songs, catalog numbers or barcodes')} />
        {q ? <IconBtn type="button" label={L('清空', 'Clear')} onClick={() => { setQ(''); field.current?.focus(); }}><X /></IconBtn> : <ScanBtn onFound={setQ} />}</form>
      {!text ? anyAsked() && <div className="found past"><Asked ask={x => { setQ(x); field.current?.focus(); }} /></div> : <div className="found">
        <p role="status">{said}</p>
        <ul>
          {genre !== undefined && <li><a href={toHash({ tab: genre, q: '', dec: era, kind: '' })} onClick={() => leave(0)}><span className="face"><LayoutGrid /></span><span><strong>{kindName(genre)}</strong><small>{[L('分类', 'Category'), era && eraName(era)].filter(Boolean).join(' · ')}</small></span></a></li>}
          {genre === undefined && at?.style && <li><a href={listAt('style', at.style, era)} onClick={() => leave()}><span className="face"><Music2 /></span><span><strong>{styleName(at.style)}</strong><small>{L('风格', 'Style')}</small></span></a></li>}
          {houseFirst(text, at?.label, stars, rankOf) ? [house, who] : [who, house]}
          {list.slice(0, songs.length ? 5 : 7).map(a => <li key={a.source + a.id}><a href={`${R}/album/${a.source}/${encodeURIComponent(a.id)}${no.has(a.id) ? `/${encodeURIComponent(no.get(a.id)!.p.id)}` : ''}`} onClick={() => leave()}><Cover a={a} size={160} seek="slow" /><span><strong>{titleOf(a)}</strong><small>{[artistOf(a.artist), no.get(a.id)?.no ?? a.year].filter(Boolean).join(' · ')}</small></span></a></li>)}
          {songs.map(x => <li key={'s' + x.a.id + x.title}><a href={`${R}/album/discogs/${x.a.id}`} onClick={() => { leave(); place.song = x.title; }}><Cover a={x.a} size={160} seek="slow" /><span><strong>{songOf(x.title)}</strong><small>{[L('歌曲', 'Song'), artistOf(x.artist), titleOf(x.a)].join(' · ')}</small></span></a></li>)}
          {!none && <li className="more"><a href={toHash({ tab: 'all', q, dec: '', kind: '' })} onClick={() => leave(0)}><span className="face"><ArrowRight /></span><strong>{L('全部结果', 'All results')}</strong></a></li>}
        </ul></div>}
    </div></dialog>;
}
