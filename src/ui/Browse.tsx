import { artistOf, songOf, titleOf } from '../catalog/named';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { searchOnline, spareCovers } from '../catalog';
import { discogsQuery, type Entry, fold, freshen, GENRES, isBy, keep, loadAll, loadMore, state, useAll } from '../catalog/all';
import { loadCovers } from '../catalog/apple';
import { type Coded, deepBy, deepMeta, findCodes, findDeep, findLabel, findMade, findStyle, type Label, type Made, styleHits, stylesIn, type Song } from '../catalog/deep';
import { discogsToken, listCovers } from '../catalog/discogs';
import { filmHits } from '../catalog/films';
import { kindsIn } from '../catalog/kinds';
import { joined } from '../catalog/near';
import { OLD_KINDS, oldRecords } from '../catalog/old';
import { picks } from '../catalog/picks';
import { findLink, linkOf } from '../catalog/bring';
import { barcodeOf, findBarcode } from '../catalog/barcode';
import { findTunes, type Fix, heard, mend, merge, noBarcode, ready } from '../catalog/seek';
import type { Album } from '../catalog/types';
import { styleName } from '../catalog/styles';
import { kindFirst, split } from '../catalog/words';
import { useTitle } from './media';
import { getLang, L, tr, useLang } from '../i18n';
import { Disc3, History, LayoutGrid, Music2, Shuffle, X } from 'lucide-react';
import { Cover, errText, IconBtn, Nav, place, Sleeve, Token } from './bits';
import { ScanBtn } from './Scan';
import { read, settle } from './trail';
import { type Artist, singers, voices } from '../catalog/artists';
import { asks, forget, remember } from './asks';
import { WhoCard } from './Who';
import { byYear, DECADES, eraIn, eraName, fromHash, inDecade, listAt, type Tab, toHash } from './where';

/** 分类：全部、精选、能放整首的老唱片，其余是流派在 GENRES 里的位置 */
const TABS: Tab[] = ['all', 'picks', 'old', 15, 16, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
/** 分类栏里用短一点的名字，一行放得下 */
const SHORT: Partial<Record<number, [string, string]>> = { 15: ['华语', 'Chinese'], 16: ['日本', 'Japanese'], 4: ['灵魂乐', 'Soul'], 7: ['民谣', 'Folk'], 11: ['影视', 'Screen'] };
const STEP = 48, both = (l: Artist[], more: Artist[], by: Album[]) => more.length ? [...more, ...l.filter(x => more.every(y => y.raw !== x.raw))].slice(0, 4).sort((a, b) => by.indexOf(a.top) - by.indexOf(b.top)) : l;
const asked = new Set<string>(), short = (n: number) => new Intl.NumberFormat(getLang() === 'zh' ? 'zh-CN' : 'en', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
/** 看完一张退回来，还是原来的列表 */
const blank = (q: string) => ({ tab: 'all' as Tab, q, dec: '', n: STEP, pk: [] as Album[], more: [] as Album[], deep: [] as Entry[], tunes: { of: '', l: [] as Song[] }, codes: { of: '', l: [] as Coded[] }, maker: { of: '', l: undefined as Label | undefined }, /** 一头打的是厂牌：blue note coltrane。lead：不比照名字搜到的少，排在前面 */ made: { of: '', lead: false, x: undefined as Made | undefined }, mood: { of: '', s: undefined as Awaited<ReturnType<typeof findStyle>>, /** 这种风格最热门的 */ l: [] as Entry[] }, film: { of: '', l: [] as Entry[] }, fix: undefined as Fix | undefined, old: [] as Album[], kind: '', form: '', by: '', /** 目录还没取全时已经列出来的，后来取到的接在后面，不挪它们 */ pin: { of: '', at: 0, l: [] as Album[] } }), last: { m?: ReturnType<typeof blank> } = {};
export function Browse({ at }: { /** 地址切开的各段 */ at: string[] }) {
  useLang(); const [memo] = useState(() => { let m = last.m; const w = fromHash(at); if (!m || m.q.trim() !== w.q || m.tab !== w.tab || m.dec !== w.dec || w.tab === 'old' && m.kind !== w.kind) { m = { ...blank(''), ...w, pk: m?.pk ?? [], old: m?.old ?? [] }; place.y = 0; } last.m = m; return m; });
  const all = useAll(), [tab, setTab] = useState(memo.tab), [q, setQ] = useState(memo.q), [dec, setDec] = useState(memo.dec), [n, setN] = useState(memo.n), [pk, setPk] = useState(memo.pk), [more, setMore] = useState(memo.more), [deep, setDeep] = useState(memo.deep), [tunes, setTunes] = useState(memo.tunes), [codes, setCodes] = useState(memo.codes), [maker, setMaker] = useState(memo.maker), [made, setMade] = useState(memo.made), [mood, setMood] = useState(memo.mood), [film, setFilm] = useState(memo.film), [sorts, setSorts] = useState<{ tab: Tab; l: string[] }>({ tab: 'all', l: [] }), [fix, setFix] = useState(memo.fix), [old, setOld] = useState(memo.old), [lost, setLost] = useState(false), [kind, setKind] = useState(memo.kind), [form, setForm] = useState(memo.form), [by, setBy] = useState(memo.by), [past, setPast] = useState(false), [, again] = useState(0), [total, setTotal] = useState(0), [net, setNet] = useState(''), [fin, setFin] = useState(''), [tok, setTok] = useState(!!discogsToken.get()), run = useRef(0), timer = useRef(0), end = useRef<HTMLDivElement>(null);
  Object.assign(memo, { tab, q, dec, n, pk, more, deep, tunes, codes, maker, made, mood, film, fix, old, kind, form, by });
  useEffect(() => { const meta = deepMeta(); void loadAll(meta); let on = true; void meta.then(m => { if (on && m) setTotal(m.total); }, () => {}); void picks().then(l => { if (on) setPk(l); void loadCovers(l).then(() => { if (on) setPk([...l]); }); }); return () => { on = false; }; }, []);
  useLayoutEffect(() => { if (place.y) scrollTo(0, place.y); }, []); const leave = () => { place.y = scrollY; if (text) remember(text); place.song = place.label = ''; note(); };
  const text = q.trim(), /** 打的是一整类：爵士、摇滚 70年代 */ genres = useMemo(() => text ? kindsIn(text) : [], [text]), genre: number | undefined = genres[0], aged = !text && tab === 'old', field = useRef<HTMLInputElement>(null), seen = useRef(at), /** 页面上这些对应的是哪个地址 */ stands = useRef(at.join('/')), pen = useRef(0);
  // 在看什么就写进地址；地址变了（点了标志、前进后退、改了网址）就照地址来
  const note = () => { const h = toHash({ tab, q, dec, kind }); place.find = h; if (location.hash !== h && (location.hash || h !== '#/')) settle(h); stands.current = read().join('/'); };
  // 等的时候浏览器已经退到、转到别的页，页面还没跟上：别把那一页的地址盖掉
  useEffect(() => { pen.current = window.setTimeout(() => { if (read().join('/') === stands.current) note(); }, 400); return () => clearTimeout(pen.current); }, [text, tab, dec, kind]);
  useEffect(() => { if (seen.current === at) return; seen.current = at; stands.current = at.join('/'); clearTimeout(pen.current); const w = fromHash(at); setQ(w.q); setTab(w.tab); setDec(w.dec); setKind(w.kind); setN(STEP); }, [at]);
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest?.('input,select,textarea')) return; e.preventDefault(); field.current?.select(); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);
  // 这一类底下有哪些风格
  useEffect(() => { let on = true; if (typeof tab === 'number') void stylesIn(tab).then(l => { if (on) setSorts({ tab, l }); }, () => {}); return () => { on = false; }; }, [tab]);
  // 老唱片的名单点开这一类、或开始搜索时才取
  const fetchOld = () => { setLost(false); oldRecords().then(setOld, () => setLost(true)); };
  useEffect(() => { if ((aged || text.length > 1) && !old.length) fetchOld(); }, [aged, text]);
  // 目录里有的马上出来，接着翻分片名单；停下来不打字了，再到数据库里找，顺便配上封面
  const deeper = async (t: string, put?: (l: Entry[]) => void) => keep(await findDeep(t, undefined, l => put?.(keep(l))).catch(() => []));
  const known = async (id: number) => {
    // 贴的是 Discogs 链接：就是那一张，别的都不用找
    if (linkOf(text)) { const l = await findLink(text) ?? []; keep(l.map(x => x.e)); if (id === run.current) setCodes({ of: text, l }); return []; }
    const nos = findCodes(text).then(l => { keep(l.map(x => x.e)); if (id === run.current) setCodes({ of: text, l }); return l; }).catch(() => []);
    void findLabel(text).then(l => { if (id === run.current) setMaker({ of: text, l }); }, () => {}); void findStyle(text).then(async s => { if (id !== run.current) return; setMood({ of: text, s, l: [] }); if (!s || genre !== undefined) return; const l = keep(await styleHits(s.name, text)); if (id === run.current) setMood({ of: text, s, l }); }).catch(() => {});
    // 歌曲排在唱片上面，片子的原声排在最前，都有了才一起露出来，免得把正在看的往下推
    const crate = findMade(text).then(x => { keep(x?.l ?? []); return x; }).catch(() => undefined), songs = findTunes(text).catch(() => []), score = filmHits(text).then(keep).catch(() => []), show = async (part: Entry[]) => { const [l, f] = await Promise.all([songs, score]); if (id !== run.current) return; setTunes({ of: text, l }); setFilm({ of: text, l: f }); if (part.length) setDeep(part); };
    const rows = await deeper(text, l => void show(l)); if (rows.length <= 12 || eraIn(text)) { const x = await crate; if (id !== run.current) return rows; if (rows.length <= 12 || x && !x.who) setMade({ of: text, lead: !!x?.l.length && x.l.length >= rows.length, x }); } await show(rows); if (rows.length <= 12 && (await crate)?.l.length) return rows; let sure = false; if ((await nos).length || barcodeOf(text) || genre !== undefined) return rows; void heard(text, rows, deeper, f => { if (!sure && id === run.current) setFix(f); }).catch(() => {}); await loadAll(deepMeta()); if (id !== run.current) return rows; const f = await mend(text, rows, pk, deeper); sure = true; if (id === run.current) setFix(f); return rows;
  };
  const online = async () => { clearTimeout(timer.current); const id = ++run.current; if (text.length < 2 && !/[^\x00-\x7f]/.test(text)) return; setNet('busy'); if (linkOf(text)) { try { await known(id); if (id === run.current) { setNet(''); setFin(text); } } catch (e) { if (id === run.current) setNet(errText(e)); } return; } const rows = await known(id); if (id !== run.current) return; setDeep(rows);
    // 认出了编号，又没有叫这个名字的唱片：不用再到网上按名字找
    if (!rows.length && (await findCodes(text).catch(() => [])).length) { if (id === run.current) { setNet(''); setFin(text); } return; }
    // 按“厂牌 + 艺人”找到了，或打的是一整类：网上按名字找不到更多
    if (genre !== undefined || rows.length <= 12 && (await findMade(text).catch(() => undefined))?.l.length) { if (id === run.current) { setNet(''); setFin(text); } return; }
    // 照着封底条码打的
    const bar = barcodeOf(text);
    if (bar && !rows.length) { try { const r = bar.ok ? await findBarcode(bar.code) : undefined; if (id !== run.current) return; if (r) { keep(r.l.map(x => x.e)); setCodes({ of: text, l: r.l }); setMore(r.more); } setNet(''); setFin(text); } catch (e) { if (id === run.current) { setNet(errText(e)); setFin(text); } } return; }
    // 打的正好是一位艺人的名字，前面这些又没列完：把他其余的唱片接在后面
    if (rows.length > 60 && rows.some(e => isBy(e.a, text))) void deepBy(text).then(l => { if (id === run.current) { const had = new Set(rows.map(e => e.a.id)); setDeep([...rows, ...keep(l.filter(e => !had.has(e.a.id)))]); } }, () => {});
    const s = split(text), ask = s.name && s.years.length && !rows.some(e => s.years.every(y => fold(e.a.title).includes(y.word))) ? s.name : joined(state.list, text) || text; try { await searchOnline(ask, l => { if (id !== run.current) return false; setMore(l); return true; }, rows); if (id === run.current) { setNet(''); setFin(text); } } catch (e) { if (id === run.current) { setNet(errText(e)); setFin(text); } } };
  const first = useRef(true); useEffect(() => setPast(false), [at]);
  useEffect(() => { if (first.current) { first.current = false; if (!text || memo.more.length) return; } const id = ++run.current; setMore([]); setNet(''); if (!text) { setDeep([]); setFix(undefined); return; } timer.current = window.setTimeout(() => { void known(id).then(l => { if (id === run.current) setDeep(l); }, () => {}); timer.current = window.setTimeout(() => void online(), 600); }, 200); return () => clearTimeout(timer.current); }, [text, tok]);
  const { list, guess, order, total: found } = useMemo(() => {
    const mine = new Map(pk.map(a => [a.id, a])), rest = (l: Album[]) => l.filter(a => !mine.has(a.id)); let l: Album[], guess = false, near: Album[] | undefined;
    if (text) ({ list: l, guess, named: near } = merge(text, { pk, all: all.list, deep, more, old, fix, nos: codes.of === text ? codes.l : [], made: made.of === text && made.x ? { lead: made.lead, l: made.x.l } : undefined, kin: mood.of === text ? mood.l : [], film: film.of === text ? film.l : [], songs: tunes.of === text ? tunes.l : [] }));
    else if (tab === 'picks') l = pk; else if (tab === 'old') return { list: kind ? old.filter(a => a.genre === kind) : old, guess, order: [], total: 0 }; else if (tab === 'all') l = [...pk, ...rest(all.list.map(e => e.a))]; else { l = kindFirst(all.list, tab, e => e.bits).map(e => mine.get(e.a.id) ?? e.a); const p = memo.pin; if (p.of === tab + dec && Date.now() - p.at > 800) { const had = new Set(p.l.map(a => a.id)); l = [...p.l, ...l.filter(a => !had.has(a.id))]; } }
    const order = l; if (text && form) l = l.filter(a => form === 'lp' ? !a.kind : !!a.kind);
    if (text && by) l = [...l].sort(byYear(by));
    return { list: dec ? l.filter(a => inDecade(a, dec)) : l, guess, order: near ?? order, total: order.length };
  }, [text, genres, tab, dec, pk, all, more, deep, codes, made, mood, film, tunes, fix, old, kind, form, by]), /** 打的字指的是哪几位歌手 */ stars = useMemo(() => !text || linkOf(text) || barcodeOf(text) || codes.of === text && codes.l.length ? [] : made.of === text && made.lead ? singers(made.x!.who, made.x!.l.map(e => e.a)) : guess && fix ? singers(fix.to, order) : /* 打的是中文叫法、拼错了的，又碰巧有唱片写着这几个字：两边的人都要有 */ both(singers(text, order), fix?.of === text ? singers(fix.to, order).slice(0, 1) : [], order), [text, order, guess, fix, codes, made]), voice = !stars.length && text && tunes.of === text ? voices(text, tunes.l) : [], house = genre !== undefined ? undefined : maker.of === text && maker.l || made.of === text && !(mood.of === text && mood.s) && made.x?.label, no = new Map(text && codes.of === text ? codes.l.map(x => [x.e.a.id, x]) : []);
  useEffect(() => { const p = memo.pin, of = !text && typeof tab === 'number' ? tab + dec : ''; if (p.of !== of) memo.pin = { of, at: Date.now(), l: list.slice(0, n) }; else if (of && (!all.done || all.part)) p.l = list.slice(0, n); }, [list, n]);
  // 按分类、年代筛，或真的翻到底了，才去取排在后面的五万张
  useEffect(() => { if (all.part && !all.bad && (text ? genre !== undefined && (dec || split(text).years.length || n >= list.length) : tab !== 'picks' && tab !== 'old' && (dec || tab !== 'all' || n >= list.length))) loadMore(); }, [all, text, genre, tab, dec, n]);
  // 搜完以后，排在前面还没有封面的再去补一次
  useEffect(() => { if (!fin || fin !== text || tok) return; void spareCovers(list.slice(0, 24)).then(ok => { if (ok) setMore(l => [...l]); }, () => {}); }, [fin]);
  // 连了 Discogs 时，翻到哪里就把那一段的备用封面取来
  useEffect(() => { if (!tok || text || typeof tab !== 'number' && tab !== 'all' || !all.done) return; for (let p = 1; p <= Math.ceil(n / 100); p++) for (const c of discogsQuery(tab)) { const k = `${c}/${p}`; if (asked.has(k)) continue; asked.add(k); listCovers(c, p).then(freshen, () => asked.delete(k)); } }, [tok, text, tab, all.done, n]);
  useEffect(() => { const el = end.current; if (!el || n >= list.length) return; const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) setN(k => k + STEP); }, { rootMargin: '1400px' }); o.observe(el); return () => o.disconnect(); }, [list, n]);
  // 从眼下这一类里抽；名单按收藏人数排，越靠前越容易抽到
  const lucky = () => { const a = list[Math.floor(list.length * Math.random() ** (list.length > 500 ? 2.2 : 1))]; leave(); location.hash = `#/album/${a.source}/${encodeURIComponent(a.id)}`; };
  const name = (t: Tab) => t === 'all' ? L('全部', 'All') : t === 'picks' ? L('精选', 'Picks') : t === 'old' ? L('整首', 'Full songs') : SHORT[t] ? L(...SHORT[t]) : tr(GENRES[t]), count = list.length.toLocaleString(getLang() === 'zh' ? 'zh-CN' : 'en'), waiting = aged ? !old.length && !lost : !all.done && tab !== 'picks', whole = !text && tab === 'all' && !dec && total > list.length; useTitle(text || (tab === 'all' ? '' : name(tab))); const /** 搜的字里写着年代：厂牌、风格直接翻到那十年 */ era = text ? eraIn(text) : '';
  return <main><Nav on="find" /><h1 className="sr">{L('找唱片', 'Find records')}</h1>
    <form className="search" role="search" onSubmit={e => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); if (text) remember(text); void online(); }}>
      <div className="typed"><input ref={field} type="search" value={q} onFocus={() => { ready(); setPast(true); }} onClick={() => setPast(true)} onBlur={() => setPast(false)} onKeyDown={e => { if (e.key === 'Escape') setPast(false); }} onChange={e => { if (!text) setDec(''); setForm(''); setBy(''); setQ(e.target.value); setTab('all'); setN(STEP); }} placeholder={innerWidth < 640 ? L('唱片、艺人或歌名', 'Album, artist or song') : L('唱片、艺人、歌名、编号或条码', 'Album, artist, song or barcode')} aria-label={L('搜索唱片、艺人、歌曲、唱片编号或条码', 'Search albums, artists, songs, catalog numbers or barcodes')} />{!q && <ScanBtn onFound={c => { setDec(''); setQ(c); setTab('all'); setN(STEP); }} />}
        {past && !q && asks().length > 0 && <div className="past" onPointerDown={e => e.preventDefault()}><h2>{L('最近搜过', 'Recent searches')}</h2><ul>{asks().map(x => <li key={x}><button type="button" onClick={() => { setQ(x); setTab('all'); setN(STEP); field.current?.blur(); }}><History />{x}</button><button type="button" className="ic" aria-label={L(`不再列出 ${x}`, `Remove ${x}`)} onClick={() => { forget(x); again(n => n + 1); }}><X /></button></li>)}</ul></div>}</div>
      <div className="tabs" role="tablist" aria-label={L('分类', 'Categories')} onKeyDown={e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, l = [...e.currentTarget.children] as HTMLElement[], i = l.indexOf(document.activeElement as HTMLElement); if (d && i >= 0) { e.preventDefault(); l[(i + d + l.length) % l.length].focus(); } }}>{TABS.map(t => <button type="button" role="tab" key={t} tabIndex={tab === t ? 0 : -1} aria-selected={!text && tab === t} onClick={() => { setTab(t); setQ(''); setN(STEP); }}>{name(t)}</button>)}</div>
      {!text && typeof tab === 'number' && <nav className="kinds" aria-label={L('风格', 'Styles')}>{sorts.tab === tab && sorts.l.map(s => <a key={s} href={`#/style/${encodeURIComponent(s)}`} onClick={leave}>{styleName(s)}</a>)}</nav>}
    </form>
    {text && (stars.length > 0 || voice.length > 0 || genre !== undefined || house || mood.of === text && mood.s) && <section className="people" aria-label={L('歌手、厂牌和风格', 'Artists, labels and styles')}><ul>{genres.map(g => <li key={g}><a className="who" href={toHash({ tab: g, q: '', dec: era, kind: '' })} onClick={leave}><span className="face" aria-hidden><LayoutGrid /></span><span><strong>{name(g)}</strong><small>{[L('分类', 'Category'), era && eraName(era)].filter(Boolean).join(' · ')}</small></span></a></li>)}{mood.of === text && mood.s && !(genre !== undefined && kindsIn(mood.s.name)[0] === genre) && <li><a className="who" href={listAt('style', mood.s.name, era)} onClick={leave}><span className="face" aria-hidden><Music2 /></span><span><strong>{styleName(mood.s.name)}</strong><small>{L('风格', 'Style')} · {era ? eraName(era) : L(`${mood.s.total.toLocaleString('zh-CN')} 张`, `${mood.s.total.toLocaleString('en')} records`)}</small></span></a></li>}
      {[...stars, ...voice].map(x => <li key={x.raw}><WhoCard x={x} says={L('歌手', 'Artist')} onClick={leave} /></li>)}
      {house && <li><a className="who" href={listAt('label', house.name, era)} onClick={leave}><span className="face" aria-hidden><Disc3 /></span><span><strong>{house.name}</strong><small>{L('厂牌', 'Label')} · {era ? eraName(era) : L(`${house.total.toLocaleString('zh-CN')} 张`, `${house.total.toLocaleString('en')} ${house.total === 1 ? 'record' : 'records'}`)}</small></span></a></li>}</ul></section>}
    {text && tunes.of === text && tunes.l.length > 0 && <section className="tunes"><h2>{L('歌曲', 'Songs')}</h2><ul>{tunes.l.map(x => <li key={x.a.id + x.title}><a href={`#/album/discogs/${x.a.id}`} onClick={() => { leave(); place.song = x.title; }}><Cover a={x.a} size={160} seek="slow" /><span><strong>{songOf(x.title)}</strong><small>{artistOf(x.artist)} · {titleOf(x.a)}</small></span></a></li>)}</ul></section>}
    <div className="bar"><h2><span role="status">{waiting && !list.length ? L('正在取目录…', 'Loading the catalog…') : waiting ? L('正在取其余的唱片…', 'Loading the rest…') : whole ? L(`${short(total).replace(/(\D)$/, ' $1')}张`, `${short(total)} records`) : L(`${count} 张`, `${count} ${list.length === 1 ? 'record' : 'records'}`)}</span></h2>{aged ? <select aria-label={L('流派', 'Genre')} value={kind} onChange={e => { setKind(e.target.value); setN(STEP); }}><option value="">{L('流派', 'Genre')}</option>{OLD_KINDS.map(k => <option key={k} value={k}>{tr(k)}</option>)}</select> : <select aria-label={L('年代', 'Decade')} value={dec} onChange={e => { setDec(e.target.value); setN(STEP); }}><option value="">{L('年代', 'Decade')}</option>{DECADES.map(d => <option key={d} value={d}>{eraName(d)}</option>)}</select>}{text && <select aria-label={L('形式', 'Format')} value={form} onChange={e => { setForm(e.target.value); setN(STEP); }}><option value="">{L('形式', 'Format')}</option><option value="lp">{L('专辑', 'Albums')}</option><option value="s">{L('单曲和 EP', 'Singles & EPs')}</option></select>}{text && list.length > 3 && <select aria-label={L('排序', 'Sort')} value={by} onChange={e => { setBy(e.target.value); setN(STEP); }}><option value="">{L('排序', 'Sort')}</option><option value="new">{L('从新到旧', 'Newest first')}</option><option value="old">{L('从早到晚', 'Oldest first')}</option></select>}{!text && list.length > 1 && <IconBtn label={L('随便来一张', 'Surprise me')} onClick={lucky}><Shuffle /></IconBtn>}</div>
    {aged && <p className="lead">{L('这里的唱片能从头放到尾。都是 1925 年中以前的 78 转，录音在美国已进入公有领域。录音和标芯照片来自 Internet Archive。', 'These records play from start to finish. All are 78s from before mid-1925, and the recordings are in the public domain in the United States. Recordings and label photos come from the Internet Archive.')}</p>}
    {!guess && fix?.also && fix.of === text && <p className="note guess">{L('也列出了', 'Also showing')}<button className="text" onClick={() => setQ(fix.to)}>{fix.to}</button></p>}
    {guess && fix && <p className="note guess">{fix.han ? L('下面是', 'Showing') : L(`没有“${text}”，下面是`, `Nothing for “${text}”. Showing`)}<button className="text" onClick={() => setQ(fix.to)}>{fix.to}</button></p>}
    <ul className="crate" onClick={leave}>{list.slice(0, n).map(a => <li key={a.source + a.id}><a href={`#/album/${a.source}/${encodeURIComponent(a.id)}${no.has(a.id) ? `/${encodeURIComponent(no.get(a.id)!.p.id)}` : ''}`}><Sleeve seek="slow" a={a} p={no.get(a.id)?.p ?? a.pressings.find(p => p.id === a.star) ?? a.pressings.find(p => p.look.style !== 'black') ?? a.pressings[0]} /><strong>{titleOf(a)}</strong><span>{by && a.year ? `${a.year} · ` : ''}{artistOf(a.artist)}{text && !by && a.year ? ` · ${a.year}` : ''}{no.has(a.id) ? ` · ${no.get(a.id)!.no}` : a.kind && ` · ${a.kind === 's' ? L('单曲', 'Single') : 'EP'}`}</span></a></li>)}</ul>
    <div ref={end} />
    {aged && lost && <p className="note bad" role="alert">{L('名单没有取到。', 'The list did not load.')}<button className="text" onClick={fetchOld}>{L('再试一次', 'Try again')}</button></p>}
    {all.bad && tab !== 'picks' && !aged && <p className="note bad" role="alert">{L('目录没有取到。', 'The catalog did not load.')}<button className="text" onClick={() => all.part ? loadMore() : void loadAll(deepMeta())}>{L('再试一次', 'Try again')}</button></p>}
    {text && net === 'busy' && <p className="note" role="status">{linkOf(text) ? L('正在找这一张…', 'Finding this release…') : L(`正在 ${tok ? 'Discogs' : 'MusicBrainz'} 里找更多…`, `Searching ${tok ? 'Discogs' : 'MusicBrainz'} for more…`)}</p>}
    {text && net && net !== 'busy' && <p className="note bad" role="alert">{net}<button className="text" onClick={() => void online()}>{L('再试一次', 'Try again')}</button></p>}
    {text && !list.length && found > 0 && <p className="note">{L(`搜到的 ${found} 张都被筛掉了。`, `The filters hide all ${found} records found.`)}<button className="text" onClick={() => { setForm(''); setDec(''); setN(STEP); }}>{L('全部列出', 'Show them')}</button></p>}
    {text && !net && !found && <p className="note">{noBarcode(text) || L('没有找到。换个写法，或只搜艺人。', 'Nothing found. Try another spelling, or just the artist.')}</p>}
    {n >= list.length && !waiting && !aged && <div className="fine foot"><p>{L('唱片资料来自 Discogs 每月公开的数据，按收藏人数排列；流派里，只属于这一类的往前排。封面来自 Cover Art Archive 和 Apple Music，30 秒试听来自 Apple Music，整首由 YouTube 播放。', 'Record data comes from the monthly Discogs data release, sorted by how many members own each album; within a genre, albums filed only under that genre come first. Covers from Cover Art Archive and Apple Music; 30-second previews from Apple Music; full songs from YouTube.')}</p><Token onChange={() => setTok(!!discogsToken.get())} /></div>}
  </main>;
}
