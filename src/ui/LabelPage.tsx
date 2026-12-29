import { CD, R } from '../medium';
import { artistOf, titleOf } from '../catalog/named';
import { Shuffle } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { type Entry, keep } from '../catalog/all';
import { findLabel, type Label, labelRows, styleRows } from '../catalog/deep';
import { loadIds } from '../catalog/quick';
import { styleName } from '../catalog/styles';
import { L, M, useLang } from '../i18n';
import { errText, IconBtn, place, Sleeve, useMore, useOnline } from './bits';
import { Nav } from './Nav';
import { useTitle } from './media';
import { settle } from './trail';
import { byYear, DECADES, eraName, inDecade, isDecade, listAt } from './where';

const STEP = 48;
/** 看过的留着：退回来还是原来那么长，能滚回原处 */
const seen = new Map<string, { l?: Label; list: Entry[]; /** 名单取到第几张 */ to: number; /** 只看哪个年代的 */ dec?: string; /** 按年份排：new 从新到旧，old 从早到晚 */ by?: string; /** 筛过、排过的列到第几张 */ n?: number }>();
/** 一家厂牌、一种风格的唱片，热门的在前。名单分批取，翻到哪里取到哪里 */
export function LabelPage({ name, style = false, at: from }: { name: string; style?: boolean; /** 地址里写的年代 */ at?: string }) {
  useLang(); const [memo] = useState(() => { const k = (style ? '~' : '') + name, m = seen.get(k) ?? { list: [], to: 0 }; seen.set(k, m); m.dec = isDecade(from) ? from : ''; return m; }), [, redraw] = useState(0), draw = () => redraw(n => n + 1), [state, setState] = useState<'busy' | 'done' | 'none' | Error>(memo.list.length ? 'done' : 'busy'), [again, setAgain] = useState(0), end = useRef<HTMLDivElement>(null), at = useRef(false), { l, list } = memo;
  const called = style ? styleName(name) : l?.name ?? name; useTitle(called); useOnline(state instanceof Error, () => setAgain(n => n + 1));
  /** 再取一批；all：剩下的全取来 */
  const more = async (all = false) => {
    if (at.current || memo.l && memo.to >= memo.l.rows.length) return; at.current = true; setState('busy');
    // 直接打开链接的，封面编号还没取：等它一下，头一屏就能用上
    const ids = Promise.race([loadIds(), new Promise(ok => setTimeout(ok, 1200))]);
    try { memo.l ??= await (style ? styleRows(name) : findLabel(name, false)); if (!memo.l) return setState('none'); const n = memo.to, to = all ? memo.l.rows.length : n + STEP, rows = await labelRows(memo.l, n, to); await ids; memo.to = to; memo.list = [...memo.list, ...keep(rows)]; setState('done'); draw(); } catch (e) { setState(e as Error); } finally { at.current = false; }
  };
  // 按年代看、按年份排，要等整份名单到齐
  const { dec = '', by = '' } = memo, picky = !!(dec || by), whole = !!l && memo.to >= l.rows.length, shown = useMemo(() => { const x = list.filter(e => !dec || inDecade(e.a, dec)), way = byYear(by); return by ? x.sort((p, q) => way(p.a, q.a)) : x; }, [list, dec, by]), [k, tail] = useMore(picky && whole ? shown.length : 0, STEP, memo.n); memo.n = k;
  const pick = (x: { dec?: string; by?: string }) => { Object.assign(memo, x); settle(listAt(style ? 'style' : 'label', name, memo.dec)); draw(); };
  // 手改了地址里的年代
  useEffect(() => { memo.dec = isDecade(from) ? from : ''; draw(); }, [from]);
  useEffect(() => { if (!memo.list.length || again) void more(picky); }, [again]);
  useEffect(() => { if (picky && !whole && state === 'done') void more(true); }, [picky, whole, state]);
  useEffect(() => { const el = end.current; if (!el || !l || picky || memo.to >= l.rows.length) return; const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) void more(); }, { rootMargin: '1400px' }); o.observe(el); return () => o.disconnect(); }, [list.length, picky]);
  const go = (a: Entry['a']) => { place.song = ''; place.label = style ? '' : l!.name; return `${R}/album/discogs/${encodeURIComponent(a.id)}`; }, lucky = async () => { if (picky && whole && shown.length) { location.hash = go(shown[Math.floor(Math.random() * shown.length)].a); return; } const i = Math.floor(Math.random() * l!.rows.length), [e] = await labelRows(l!, i, i + 1).catch(() => list); if (e) location.hash = go(keep([e])[0].a); };
  const n = (x: number) => x.toLocaleString(L('zh-CN', 'en')), era = eraName(dec);
  return <main><Nav /><div className="named"><h1 className="title">{called}</h1>{l && <IconBtn label={L('随便来一张', 'Surprise me')} onClick={() => void lucky()}><Shuffle /></IconBtn>}</div>
    {l && <p className="lead">{style ? [called !== name && name, L(`${n(l.total)} 张${CD ? ' CD' : '黑胶唱片'}${l.total > l.rows.length ? `，这里是最热门的 ${n(l.rows.length)} 张` : ''}。`, `${n(l.total)} ${CD ? 'CDs' : 'vinyl records'}${l.total > l.rows.length ? `. These are the ${n(l.rows.length)} most collected` : ''}.`)].filter(Boolean).join(L('，', ', ')) : l.total > l.rows.length ? M(`厂牌，名下 ${n(l.total)} 张黑胶唱片，这里是最热门的 ${n(l.rows.length)} 张。`, `Label with ${n(l.total)} vinyl records. These are the ${n(l.rows.length)} most collected.`, `厂牌，名下 ${n(l.total)} 张 CD，这里是最热门的 ${n(l.rows.length)} 张。`, `Label with ${n(l.total)} CDs. These are the ${n(l.rows.length)} most collected.`) : M(`厂牌，名下 ${n(l.total)} 张黑胶唱片。`, `Label with ${n(l.total)} vinyl records.`, `厂牌，名下 ${n(l.total)} 张 CD。`, `Label with ${n(l.total)} CDs.`)}</p>}
    {l && l.rows.length > 12 && <div className="bar"><h2><span role="status">{picky && !whole ? state instanceof Error ? '' : L('正在取其余的唱片…', 'Loading the rest…') : dec ? M(`${n(shown.length)} 张`, `${n(shown.length)} ${shown.length === 1 ? 'record' : 'records'}`, `${n(shown.length)} 张`, `${n(shown.length)} ${shown.length === 1 ? 'CD' : 'CDs'}`) : ''}</span></h2><select aria-label={L('年代', 'Decade')} value={dec} onChange={e => pick({ dec: e.target.value })}><option value="">{L('年代', 'Decade')}</option>{DECADES.map(d => <option key={d} value={d}>{eraName(d)}</option>)}</select><select aria-label={L('排序', 'Sort')} value={by} onChange={e => pick({ by: e.target.value })}><option value="">{L('最多人收藏', 'Most collected')}</option><option value="new">{L('从新到旧', 'Newest first')}</option><option value="old">{L('从早到晚', 'Oldest first')}</option></select></div>}
    <ul className="crate">{(picky && whole ? shown.slice(0, k) : shown).map(({ a }) => <li key={a.id}><a href={`${R}/album/discogs/${encodeURIComponent(a.id)}`} onClick={() => { go(a); }}><Sleeve seek="slow" a={a} p={a.pressings[0]} /><strong>{titleOf(a)}</strong><span>{[artistOf(a.artist), a.year].filter(Boolean).join(' · ')}</span></a></li>)}</ul>
    <div ref={end} /><div ref={tail} />
    {dec && whole && !shown.length && <p className="note">{L(`这份名单里没有 ${era}的唱片。`, `Nothing on this list from the ${era}.`)}</p>}
    {state === 'busy' && !list.length && <p className="note" role="status">{L('正在取名单…', 'Loading the list…')}</p>}
    {state === 'none' && <p className="note">{style ? L('没有这种风格的名单。', 'No list for this style.') : L('没有这家厂牌的名单。', 'No list for this label.')}</p>}
    {state instanceof Error && <p className="note bad" role="alert">{errText(state)}<button className="text" onClick={() => setAgain(k => k + 1)}>{L('再试一次', 'Try again')}</button></p>}</main>;
}
