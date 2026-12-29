import { R } from '../medium';
import { Shuffle } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { searchOnline } from '../catalog';
import { type Entry, isBy, keep, loadAll, state, useAll } from '../catalog/all';
import { alone, type Artist, backs, mates, otherName, others, penNames } from '../catalog/artists';
import { deepBy, deepMeta, hotter, labelRows, styleRows, stylesOf } from '../catalog/deep';
import { artistOf, titleOf } from '../catalog/named';
import { styleName } from '../catalog/styles';
import type { Album } from '../catalog/types';
import { aka } from '../catalog/words';
import { getLang, L, M, useLang } from '../i18n';
import { errText, IconBtn, place, Sleeve, useMore, useOnline } from './bits';
import { Nav } from './Nav';
import { useTitle } from './media';
import { byYear } from './where';
import { calledOf, Face, WhoCard } from './Who';

type Kind = 'all' | 'lp' | 'single' | 'with'; type Sort = 'hot' | 'new' | 'old';
interface Memo { deep: Entry[]; more: Album[]; kind: Kind; sort: Sort; n: number; full: boolean; /** 他的另一种文字的名字 */ alt?: string; /** 他用过的艺名 */ pens?: string[]; near?: { style: string; l: Artist[] } }
/** 看过的留着：点开一张再退回来，还是原来的样子 */
const seen = new Map<string, Memo>();
const KINDS: [Kind, string, string][] = [['all', '全部', 'All'], ['lp', '专辑', 'Albums'], ['single', '单曲和 EP', 'Singles & EPs'], ['with', '和别人合作', 'Collaborations']];
/** 一位歌手：他的全部黑胶，热门的在前；底下是合作过的人和同样风格的歌手 */
export function ArtistPage({ who }: { who: string }) {
  useLang(); const all = useAll(), [memo] = useState(() => { const m = seen.get(who) ?? { deep: [], more: [], kind: 'all' as Kind, sort: 'hot' as Sort, n: 48, full: false }; seen.set(who, m); return m; }), [, redraw] = useState(0), draw = () => redraw(n => n + 1), [busy, setBusy] = useState(!memo.full), [bad, setBad] = useState<unknown>(), [again, setAgain] = useState(0), run = useRef(0);
  const { name, also } = calledOf(who), learn = (l: Entry[]) => { memo.deep = l; memo.alt ??= otherName(who, l.map(e => e.a)); memo.pens = penNames(who, l.map(e => e.a)); }, /** 两个名字都算他 */ me = () => [who, ...memo.alt ? [memo.alt] : [], ...memo.pens ?? []].join(' = '), self = me(); useTitle(name); useOnline(!!bad, () => setAgain(n => n + 1));
  useEffect(() => {
    if (memo.full) return; const id = ++run.current, on = () => id === run.current; setBusy(true); setBad(undefined); void loadAll(deepMeta());
    void (async () => {
      const ids = new Set<string>(), once = (l: Entry[]) => keep(l).filter(e => !ids.has(e.a.id) && ids.add(e.a.id)); let rows: Entry[] = [], lost: unknown;
      try { const l = await Promise.all(aka(who).map(x => deepBy(x, y => { if (on() && y.length > memo.deep.length) { learn(keep(y)); draw(); } }))); rows = once(l.flat().sort(hotter)); if (!on()) return; learn(rows); draw(); const alt = otherName(who, rows.map(e => e.a), 1); if (alt) { const more = await deepBy(alt); if (!on()) return; const back = memo.alt ? '' : otherName(alt, more.map(e => e.a)); if (memo.alt || backs(back, who)) { memo.alt = alt; learn(rows = [...rows, ...once(more)].sort(hotter)); draw(); } } } catch (e) { lost = e; }
      // 他没出过黑胶的专辑，到网上再找；顺便配上封面
      try { await searchOnline(aka(who)[0], l => { if (!on()) return false; memo.more = l.filter(a => isBy(a, me())); draw(); return true; }, rows); } catch (e) { if (!rows.length) lost ??= e; }
      if (!on()) return; memo.full = !lost; setBad(lost); setBusy(false);
      const top = rows[0]?.a; if (top && !memo.near) for (const s of (await stylesOf(top.id).catch(() => [])).slice(0, 2)) { const g = await styleRows(s).catch(() => undefined), l = g ? others(me(), keep(await labelRows(g, 0, 90)).map(e => e.a)) : []; if (!on()) return; if (l.length > 3) { memo.near = { style: s, l }; draw(); break; } }
    })(); return () => { run.current++; };
  }, [who, again]);
  const list = useMemo(() => { const ids = new Set<string>(); return [...(memo.deep.length ? [] : state.list.filter(e => isBy(e.a, who)).map(e => e.a)), ...memo.deep.map(e => e.a), ...memo.more].filter(a => { if (ids.has(a.id) || a.mb && ids.has(a.mb)) return false; ids.add(a.id); if (a.mb) ids.add(a.mb); return true; }); }, [memo.deep, memo.more, all]);
  const kindOf = (a: Album): Kind => !alone(a, self) ? 'with' : a.kind ? 'single' : 'lp', count = (k: Kind) => k === 'all' ? list.length : list.filter(a => kindOf(a) === k).length, tabs = KINDS.filter(([k]) => count(k)), kind = tabs.some(([k]) => k === memo.kind) ? memo.kind : 'all';
  const by = memo.sort, shown = list.filter(a => kind === 'all' || kindOf(a) === kind); if (by !== 'hot') shown.sort(byYear(by));
  const [n, end] = useMore(shown.length, 48, memo.n); memo.n = Math.max(48, n); const years = list.map(a => +a.year).filter(y => y > 1890), from = Math.min(...years), to = Math.max(...years), num = (x: number) => x.toLocaleString(getLang() === 'zh' ? 'zh-CN' : 'en'), friends = useMemo(() => mates(self, list), [list, self]);
  const go = (a: Album) => { place.song = place.label = ''; return `${R}/album/${a.source}/${encodeURIComponent(a.id)}`; };
  return <main><Nav /><header className="star"><Face raw={who} top={list.find(a => alone(a, self)) ?? list[0]} /><div><h1 className="title">{name}</h1><p className="lead" role="status">{[also || memo.alt && calledOf(memo.alt).name, list.length ? M(`${num(list.length)} 张唱片`, `${num(list.length)} ${list.length === 1 ? 'record' : 'records'}`, `${num(list.length)} 张 CD`, `${num(list.length)} ${list.length === 1 ? 'CD' : 'CDs'}`) : busy ? M('正在找他的唱片…', 'Finding records…', '正在找他的 CD…', 'Finding CDs…') : '', years.length ? from === to ? `${from}` : `${from}–${to}` : ''].filter(Boolean).join(' · ')}</p></div></header>
    {list.length > 0 && <div className="bar pickers">{tabs.length > 2 ? <div className="tabs" role="tablist" aria-label={L('种类', 'Kind')}>{tabs.map(([k, zh, en]) => <button type="button" role="tab" key={k} aria-selected={kind === k} onClick={() => { memo.kind = k; draw(); }}>{L(zh, en)}<small>{num(count(k))}</small></button>)}</div> : <span />}
      {list.length > 3 && <><select aria-label={L('排序', 'Sort')} value={by} onChange={e => { memo.sort = e.target.value as Sort; draw(); }}><option value="hot">{L('最多人收藏', 'Most collected')}</option><option value="new">{L('从新到旧', 'Newest first')}</option><option value="old">{L('从早到晚', 'Oldest first')}</option></select><IconBtn label={L('随便来一张', 'Surprise me')} onClick={() => { location.hash = go(shown[Math.floor(Math.random() * shown.length)]); }}><Shuffle /></IconBtn></>}</div>}
    <ul className="crate">{shown.slice(0, n).map(a => <li key={a.source + a.id}><a href={go(a)}><Sleeve seek="slow" a={a} p={a.pressings.find(p => p.id === a.star) ?? a.pressings.find(p => p.look.style !== 'black') ?? a.pressings[0]} /><strong>{titleOf(a)}</strong><span>{[a.year, a.kind && (a.kind === 's' ? L('单曲', 'Single') : 'EP'), alone(a, self) ? '' : artistOf(a.artist)].filter(Boolean).join(' · ')}</span></a></li>)}</ul><div ref={end} />
    {!!bad && <p className="note bad" role="alert">{errText(bad)}<button className="text" onClick={() => setAgain(k => k + 1)}>{L('再试一次', 'Try again')}</button></p>}
    {!busy && !bad && !list.length && <p className="note">{M('没有找到这位歌手的黑胶。', 'No vinyl records found for this artist.', '没有找到这位歌手的 CD。', 'No CDs found for this artist.')}<a className="text" href={`${R}/find/${encodeURIComponent(aka(who)[0])}`}>{L('搜一下这个名字', 'Search for this name')}</a></p>}
    {!busy && n >= shown.length && <>{friends.length > 0 && <section className="people"><h2>{L('合作过的人', 'Worked with')}</h2><ul>{friends.map(x => <li key={x.raw}><WhoCard x={x} /></li>)}</ul></section>}
      {memo.near && <section className="people"><h2>{L(`${styleName(memo.near.style).replace(/(?<=[\w)])$/, ' ')}里的其他歌手`, `More ${memo.near.style} artists`)}<a href={`${R}/style/${encodeURIComponent(memo.near.style)}`}>{L('这种风格的唱片', 'See the style')}</a></h2><ul>{memo.near.l.map(x => <li key={x.raw}><WhoCard x={x} /></li>)}</ul></section>}</>}
  </main>;
}
