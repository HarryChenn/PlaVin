import { artistOf, titleOf } from '../catalog/named';
import { Shuffle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { type Entry, keep } from '../catalog/all';
import { findLabel, type Label, labelRows, styleRows } from '../catalog/deep';
import { loadIds } from '../catalog/quick';
import { styleName } from '../catalog/styles';
import { L, useLang } from '../i18n';
import { errText, IconBtn, Nav, place, Sleeve, useOnline } from './bits';
import { useTitle } from './media';

const STEP = 48;
/** 看过的留着：退回来还是原来那么长，能滚回原处 */
const seen = new Map<string, { l?: Label; list: Entry[]; /** 名单取到第几张 */ to: number }>();
/** 一家厂牌、一种风格的唱片，热门的在前。名单分批取，翻到哪里取到哪里 */
export function LabelPage({ name, style = false }: { name: string; style?: boolean }) {
  useLang(); const [memo] = useState(() => { const k = (style ? '~' : '') + name, m = seen.get(k) ?? { list: [], to: 0 }; seen.set(k, m); return m; }), [, redraw] = useState(0), [state, setState] = useState<'busy' | 'done' | 'none' | Error>(memo.list.length ? 'done' : 'busy'), [again, setAgain] = useState(0), end = useRef<HTMLDivElement>(null), at = useRef(false), { l, list } = memo;
  const called = style ? styleName(name) : l?.name ?? name; useTitle(called); useOnline(state instanceof Error, () => setAgain(n => n + 1));
  const more = async () => {
    if (at.current || memo.l && memo.to >= memo.l.rows.length) return; at.current = true; setState('busy');
    // 直接打开链接的，封面编号还没取：等它一下，头一屏就能用上
    const ids = Promise.race([loadIds(), new Promise(ok => setTimeout(ok, 1200))]);
    try { memo.l ??= await (style ? styleRows(name) : findLabel(name, false)); if (!memo.l) return setState('none'); const n = memo.to, rows = await labelRows(memo.l, n, n + STEP); await ids; memo.to = n + STEP; memo.list = [...memo.list, ...keep(rows)]; setState('done'); redraw(n + 1); } catch (e) { setState(e as Error); } finally { at.current = false; }
  };
  useEffect(() => { if (!memo.list.length || again) void more(); }, [again]);
  useEffect(() => { const el = end.current; if (!el || !l || memo.to >= l.rows.length) return; const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) void more(); }, { rootMargin: '1400px' }); o.observe(el); return () => o.disconnect(); }, [list.length]);
  const go = (a: Entry['a']) => { place.song = ''; place.label = style ? '' : l!.name; return `#/album/discogs/${encodeURIComponent(a.id)}`; }, lucky = async () => { const i = Math.floor(Math.random() * l!.rows.length), [e] = await labelRows(l!, i, i + 1).catch(() => list); if (e) location.hash = go(keep([e])[0].a); };
  const n = (x: number) => x.toLocaleString(L('zh-CN', 'en'));
  return <main><Nav /><div className="named"><h1 className="title">{called}</h1>{l && <IconBtn label={L('随便来一张', 'Surprise me')} onClick={() => void lucky()}><Shuffle /></IconBtn>}</div>
    {l && <p className="lead">{style ? [called !== name && name, L(`${n(l.total)} 张黑胶唱片${l.total > l.rows.length ? `，这里是最热门的 ${n(l.rows.length)} 张` : ''}。`, `${n(l.total)} vinyl records${l.total > l.rows.length ? `. These are the ${n(l.rows.length)} most collected` : ''}.`)].filter(Boolean).join(L('，', ', ')) : l.total > l.rows.length ? L(`厂牌，名下 ${n(l.total)} 张黑胶唱片，这里是最热门的 ${n(l.rows.length)} 张。`, `Label with ${n(l.total)} vinyl records. These are the ${n(l.rows.length)} most collected.`) : L(`厂牌，名下 ${n(l.total)} 张黑胶唱片。`, `Label with ${n(l.total)} vinyl records.`)}</p>}
    <ul className="crate">{list.map(({ a }) => <li key={a.id}><a href={`#/album/discogs/${encodeURIComponent(a.id)}`} onClick={() => { go(a); }}><Sleeve seek="slow" a={a} p={a.pressings[0]} /><strong>{titleOf(a)}</strong><span>{[artistOf(a.artist), a.year].filter(Boolean).join(' · ')}</span></a></li>)}</ul>
    <div ref={end} />
    {state === 'busy' && !list.length && <p className="note" role="status">{L('正在取名单…', 'Loading the list…')}</p>}
    {state === 'none' && <p className="note">{style ? L('没有这种风格的名单。', 'No list for this style.') : L('没有这家厂牌的名单。', 'No list for this label.')}</p>}
    {state instanceof Error && <p className="note bad" role="alert">{errText(state)}<button className="text" onClick={() => setAgain(k => k + 1)}>{L('再试一次', 'Try again')}</button></p>}</main>;
}
