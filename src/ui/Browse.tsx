import { artistOf, songOf, titleOf } from '../catalog/named';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { searchOnline, spareCovers } from '../catalog';
import { addCovers, discogsQuery, type Entry, fold, GENRES, isBy, keep, loadAll, loadMore, state, useAll } from '../catalog/all';
import { loadCovers } from '../catalog/apple';
import { type Coded, deepBy, deepMeta, findCodes, findDeep, findLabel, findStyle, type Label, stylesIn, type Song } from '../catalog/deep';
import { discogsToken, listCovers } from '../catalog/discogs';
import { joined } from '../catalog/near';
import { OLD_KINDS, oldRecords } from '../catalog/old';
import { picks } from '../catalog/picks';
import { findLink, linkOf } from '../catalog/bring';
import { barcodeOf, findBarcode } from '../catalog/barcode';
import { findTunes, type Fix, heard, mend, merge, noBarcode, ready } from '../catalog/seek';
import type { Album } from '../catalog/types';
import { styleName } from '../catalog/styles';
import { kindFirst, split, tongues } from '../catalog/words';
import { useTitle } from './media';
import { getLang, L, tr, useLang } from '../i18n';
import { Shuffle } from 'lucide-react';
import { Cover, errText, IconBtn, Nav, place, Sleeve, Token } from './bits';
import { ScanBtn } from './Scan';
import { read, settle } from './trail';
import { DECADES, fromHash, type Tab, toHash } from './where';

/** 分类：全部、精选、能放整首的老唱片，其余是流派在 GENRES 里的位置 */
const TABS: Tab[] = ['all', 'picks', 'old', 15, 16, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
/** 分类栏里用短一点的名字，一行放得下 */
const SHORT: Partial<Record<number, [string, string]>> = { 15: ['华语', 'Chinese'], 16: ['日本', 'Japanese'], 4: ['灵魂乐', 'Soul'], 7: ['民谣', 'Folk'], 11: ['影视', 'Screen'] };
const STEP = 48;
const asked = new Set<string>(), short = (n: number) => new Intl.NumberFormat(getLang() === 'zh' ? 'zh-CN' : 'en', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
/** 看完一张退回来，还是原来的列表 */
const blank = (q: string) => ({ tab: 'all' as Tab, q, dec: '', n: STEP, pk: [] as Album[], more: [] as Album[], deep: [] as Entry[], tunes: { of: '', l: [] as Song[] }, codes: { of: '', l: [] as Coded[] }, maker: { of: '', l: undefined as Label | undefined }, mood: { of: '', s: undefined as Awaited<ReturnType<typeof findStyle>> }, fix: undefined as Fix | undefined, old: [] as Album[], kind: '', /** 目录还没取全时已经列出来的，后来取到的接在后面，不挪它们 */ pin: { of: '', at: 0, l: [] as Album[] } }), memos = new Map<string, ReturnType<typeof blank>>();
/** who：从唱片上点了艺人名字来的，列出他的唱片；改了搜索框里的字就是平常的搜索 */
export function Browse({ who = '', at }: { who?: string; /** 地址切开的各段 */ at: string[] }) {
  useLang(); const [memo] = useState(() => { let m = memos.get(who); const w = fromHash(at); if (!m || m.q.trim() !== w.q || m.tab !== w.tab || m.dec !== w.dec || w.tab === 'old' && m.kind !== w.kind) { m = { ...blank(''), ...w, pk: m?.pk ?? [], old: m?.old ?? [] }; if (!who) place.y = 0; } memos.set(who, m); return m; });
  const all = useAll(), [tab, setTab] = useState(memo.tab), [q, setQ] = useState(memo.q), [dec, setDec] = useState(memo.dec), [n, setN] = useState(memo.n), [pk, setPk] = useState(memo.pk), [more, setMore] = useState(memo.more), [deep, setDeep] = useState(memo.deep), [tunes, setTunes] = useState(memo.tunes), [codes, setCodes] = useState(memo.codes), [maker, setMaker] = useState(memo.maker), [mood, setMood] = useState(memo.mood), [sorts, setSorts] = useState<{ tab: Tab; l: string[] }>({ tab: 'all', l: [] }), [fix, setFix] = useState(memo.fix), [old, setOld] = useState(memo.old), [lost, setLost] = useState(false), [kind, setKind] = useState(memo.kind), [total, setTotal] = useState(0), [net, setNet] = useState(''), [fin, setFin] = useState(''), [tok, setTok] = useState(!!discogsToken.get()), run = useRef(0), timer = useRef(0), end = useRef<HTMLDivElement>(null);
  Object.assign(memo, { tab, q, dec, n, pk, more, deep, tunes, codes, maker, mood, fix, old, kind });
  useEffect(() => { const meta = deepMeta(); void loadAll(meta); let on = true; void meta.then(m => { if (on && m) setTotal(m.total); }, () => {}); void picks().then(l => { if (on) setPk(l); void loadCovers(l).then(() => { if (on) setPk([...l]); }); }); return () => { on = false; }; }, []);
  useLayoutEffect(() => { if (place.y && !who) scrollTo(0, place.y); }, []); const leave = () => { if (!who) place.y = scrollY; place.song = place.label = ''; note(); };
  const text = q.trim(), by = !!who && text === who, aged = !text && tab === 'old', field = useRef<HTMLInputElement>(null), seen = useRef(at), /** 页面上这些对应的是哪个地址 */ stands = useRef(at.join('/')), pen = useRef(0);
  // 在看什么就写进地址；地址变了（点了标志、前进后退、改了网址）就照地址来
  const note = () => { const h = toHash({ tab, q, dec, kind }, who); if (!by) place.find = h; if (location.hash !== h && (location.hash || h !== '#/')) settle(h); stands.current = read().join('/'); };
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
  const deeper = async (t: string, put?: (l: Entry[]) => void) => {
    if (!by) return keep(await findDeep(t, undefined, l => put?.(keep(l))).catch(() => []));
    const ids = new Set<string>(), l = await Promise.all(tongues(t).map(x => deepBy(x, y => put?.(keep(y))).catch(() => []))); return keep(l.flat().filter(e => !ids.has(e.a.id) && ids.add(e.a.id)));
  };
  const known = async (id: number) => {
    // 贴的是 Discogs 链接：就是那一张，别的都不用找
    if (!by && linkOf(text)) { const l = await findLink(text) ?? []; keep(l.map(x => x.e)); if (id === run.current) setCodes({ of: text, l }); return []; }
    const nos = by ? Promise.resolve([]) : findCodes(text).then(l => { keep(l.map(x => x.e)); if (id === run.current) setCodes({ of: text, l }); return l; }).catch(() => []);
    if (!by) { void findLabel(text).then(l => { if (id === run.current) setMaker({ of: text, l }); }, () => {}); void findStyle(text).then(s => { if (id === run.current) setMood({ of: text, s }); }, () => {}); }
    // 歌曲排在唱片上面，两样都有了才一起露出来，免得把正在看的往下推
    const songs = by ? Promise.resolve([]) : findTunes(text).catch(() => []), show = async (part: Entry[]) => { const l = await songs; if (id !== run.current) return; setTunes({ of: text, l }); if (part.length) setDeep(part); };
    const rows = await deeper(text, l => void show(l)); await show(rows); let sure = false; if ((await nos).length || !by && barcodeOf(text)) return rows; if (!by) void heard(text, rows, deeper, f => { if (!sure && id === run.current) setFix(f); }).catch(() => {}); await loadAll(deepMeta()); if (id !== run.current || by) return rows; const f = await mend(text, rows, pk, deeper); sure = true; if (id === run.current) setFix(f); return rows;
  };
  const online = async () => { clearTimeout(timer.current); const id = ++run.current; if (text.length < 2 && !/[^\x00-\x7f]/.test(text)) return; setNet('busy'); if (!by && linkOf(text)) { try { await known(id); if (id === run.current) { setNet(''); setFin(text); } } catch (e) { if (id === run.current) setNet(errText(e)); } return; } const rows = await known(id); if (id !== run.current) return; setDeep(rows);
    // 认出了编号，又没有叫这个名字的唱片：不用再到网上按名字找
    if (!by && !rows.length && (await findCodes(text).catch(() => [])).length) { if (id === run.current) { setNet(''); setFin(text); } return; }
    // 照着封底条码打的
    const bar = by ? undefined : barcodeOf(text);
    if (bar && !rows.length) { try { const r = bar.ok ? await findBarcode(bar.code) : undefined; if (id !== run.current) return; if (r) { keep(r.l.map(x => x.e)); setCodes({ of: text, l: r.l }); setMore(r.more); } setNet(''); setFin(text); } catch (e) { if (id === run.current) { setNet(errText(e)); setFin(text); } } return; }
    // 打的正好是一位艺人的名字，前面这些又没列完：把他其余的唱片接在后面
    if (!by && rows.length > 60 && rows.some(e => isBy(e.a, text))) void deepBy(text).then(l => { if (id === run.current) { const had = new Set(rows.map(e => e.a.id)); setDeep([...rows, ...keep(l.filter(e => !had.has(e.a.id)))]); } }, () => {});
    const s = split(text), ask = s.name && s.years.length && !rows.some(e => s.years.every(y => fold(e.a.title).includes(y.word))) ? s.name : joined(state.list, text) || text; try { await searchOnline(by ? tongues(text)[0] : ask, l => { if (id !== run.current) return false; setMore(l); return true; }, rows); if (id === run.current) { setNet(''); setFin(text); } } catch (e) { if (id === run.current) { setNet(errText(e)); setFin(text); } } };
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; if (!text || memo.more.length) return; } const id = ++run.current; setMore([]); setNet(''); if (!text) { setDeep([]); setFix(undefined); return; } timer.current = window.setTimeout(() => { void known(id).then(l => { if (id === run.current) setDeep(l); }, () => {}); timer.current = window.setTimeout(() => void online(), 600); }, 200); return () => clearTimeout(timer.current); }, [text, tok]);
  const { list, guess } = useMemo(() => {
    const mine = new Map(pk.map(a => [a.id, a])), rest = (l: Album[]) => l.filter(a => !mine.has(a.id)); let l: Album[], guess = false;
    if (by) { const ids = new Set<string | undefined>(); l = [...pk.filter(a => isBy(a, text)), ...all.list.filter(e => isBy(e.a, text)).map(e => e.a), ...deep.map(e => e.a), ...[...more, ...old].filter(a => isBy(a, text))].map(a => mine.get(a.id) ?? a).filter(x => { if (ids.has(x.id) || x.mb && ids.has(x.mb)) return false; ids.add(x.id); if (x.mb) ids.add(x.mb); return true; }); }
    else if (text) ({ list: l, guess } = merge(text, { pk, all: all.list, deep, more, old, fix, nos: codes.of === text ? codes.l : [] }));
    else if (tab === 'picks') l = pk; else if (tab === 'old') return { list: kind ? old.filter(a => a.genre === kind) : old, guess }; else if (tab === 'all') l = [...pk, ...rest(all.list.map(e => e.a))]; else { l = kindFirst(all.list, tab, e => e.bits).map(e => mine.get(e.a.id) ?? e.a); const p = memo.pin; if (p.of === tab + dec && Date.now() - p.at > 800) { const had = new Set(p.l.map(a => a.id)); l = [...p.l, ...l.filter(a => !had.has(a.id))]; } }
    return { list: dec ? l.filter(a => dec === '1950' ? a.year && +a.year < 1960 : +a.year >= +dec && +a.year < +dec + 10) : l, guess };
  }, [text, tab, dec, pk, all, more, deep, codes, fix, old, kind]), no = new Map(text && codes.of === text ? codes.l.map(x => [x.e.a.id, x]) : []);
  useEffect(() => { const p = memo.pin, of = !text && typeof tab === 'number' ? tab + dec : ''; if (p.of !== of) memo.pin = { of, at: Date.now(), l: list.slice(0, n) }; else if (of && (!all.done || all.part)) p.l = list.slice(0, n); }, [list, n]);
  // 按分类、年代筛，或真的翻到底了，才去取排在后面的五万张
  useEffect(() => { if (all.part && !all.bad && !text && tab !== 'picks' && tab !== 'old' && (dec || tab !== 'all' || n >= list.length)) loadMore(); }, [all, text, tab, dec, n]);
  // 搜完以后，排在前面还没有封面的再去补一次
  useEffect(() => { if (!fin || fin !== text || tok) return; void spareCovers(list.slice(0, 24)).then(ok => { if (ok) setMore(l => [...l]); }, () => {}); }, [fin]);
  // 连了 Discogs 时，翻到哪里就把那一段的备用封面取来
  useEffect(() => { if (!tok || text || typeof tab !== 'number' || !all.done) return; for (let p = 1; p <= Math.ceil(n / 100); p++) for (const c of discogsQuery(tab)) { const k = `${c}/${p}`; if (asked.has(k)) continue; asked.add(k); listCovers(c, p).then(addCovers, () => asked.delete(k)); } }, [tok, text, tab, all.done, n]);
  useEffect(() => { const el = end.current; if (!el || n >= list.length) return; const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) setN(k => k + STEP); }, { rootMargin: '1400px' }); o.observe(el); return () => o.disconnect(); }, [list, n]);
  // 从眼下这一类里抽；名单按收藏人数排，越靠前越容易抽到
  const lucky = () => { const a = list[Math.floor(list.length * Math.random() ** (list.length > 500 ? 2.2 : 1))]; leave(); location.hash = `#/album/${a.source}/${encodeURIComponent(a.id)}`; };
  const name = (t: Tab) => t === 'all' ? L('全部', 'All') : t === 'picks' ? L('精选', 'Picks') : t === 'old' ? L('整首', 'Full songs') : SHORT[t] ? L(...SHORT[t]) : tr(GENRES[t]), count = list.length.toLocaleString(getLang() === 'zh' ? 'zh-CN' : 'en'), waiting = aged ? !old.length && !lost : !all.done && tab !== 'picks', whole = !text && tab === 'all' && !dec && total > list.length; useTitle(by ? artistOf(who) : text || (tab === 'all' ? '' : name(tab)));
  return <main><Nav on="find" /><h1 className="sr">{L('找唱片', 'Find records')}</h1>
    <form className="search" role="search" onSubmit={e => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); void online(); }}>
      <div className="typed"><input ref={field} type="search" value={by ? artistOf(who) : q} onFocus={ready} onChange={e => { if (!text) setDec(''); setQ(e.target.value); setTab('all'); setN(STEP); }} placeholder={innerWidth < 640 ? L('唱片、艺人或歌名', 'Album, artist or song') : L('唱片、艺人、歌名、编号或条码', 'Album, artist, song, catalog no. or barcode')} aria-label={L('搜索唱片、艺人、歌曲、唱片编号或条码', 'Search albums, artists, songs, catalog numbers or barcodes')} />{!q && !by && <ScanBtn onFound={c => { setDec(''); setQ(c); setTab('all'); setN(STEP); }} />}</div>
      <div className="tabs" role="tablist" aria-label={L('分类', 'Categories')} onKeyDown={e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, l = [...e.currentTarget.children] as HTMLElement[], i = l.indexOf(document.activeElement as HTMLElement); if (d && i >= 0) { e.preventDefault(); l[(i + d + l.length) % l.length].focus(); } }}>{TABS.map(t => <button type="button" role="tab" key={t} tabIndex={tab === t ? 0 : -1} aria-selected={!text && tab === t} onClick={() => { setTab(t); setQ(''); setN(STEP); }}>{name(t)}</button>)}</div>
      {!text && typeof tab === 'number' && <nav className="kinds" aria-label={L('风格', 'Styles')}>{sorts.tab === tab && sorts.l.map(s => <a key={s} href={`#/style/${encodeURIComponent(s)}`} onClick={leave}>{styleName(s)}</a>)}</nav>}
    </form>
    {text && tunes.of === text && tunes.l.length > 0 && <section className="tunes"><h2>{L('歌曲', 'Songs')}</h2><ul>{tunes.l.map(x => <li key={x.a.id + x.title}><a href={`#/album/discogs/${x.a.id}`} onClick={() => { leave(); place.song = x.title; }}><Cover a={x.a} size={160} seek="slow" /><span><strong>{songOf(x.title)}</strong><small>{artistOf(x.artist)} · {titleOf(x.a)}</small></span></a></li>)}</ul></section>}
    <div className="bar"><h2><span role="status">{waiting && !list.length ? L('正在取目录…', 'Loading the catalog…') : waiting ? L('正在取其余的唱片…', 'Loading the rest…') : whole ? L(`${short(total).replace(/(\D)$/, ' $1')}张`, `${short(total)} records`) : L(`${count} 张`, `${count} ${list.length === 1 ? 'record' : 'records'}`)}</span></h2>{aged ? <select aria-label={L('流派', 'Genre')} value={kind} onChange={e => { setKind(e.target.value); setN(STEP); }}><option value="">{L('流派', 'Genre')}</option>{OLD_KINDS.map(k => <option key={k} value={k}>{tr(k)}</option>)}</select> : <select aria-label={L('年代', 'Decade')} value={dec} onChange={e => { setDec(e.target.value); setN(STEP); }}><option value="">{L('年代', 'Decade')}</option>{DECADES.map(d => <option key={d} value={d}>{d === 1950 ? L('1950 年代及更早', '1950s and earlier') : L(`${d} 年代`, `${d}s`)}</option>)}</select>}{!text && list.length > 1 && <IconBtn label={L('随便来一张', 'Surprise me')} onClick={lucky}><Shuffle /></IconBtn>}</div>
    {aged && <p className="lead">{L('这里的唱片能从头放到尾。都是 1925 年中以前的 78 转，录音在美国已进入公有领域。录音和标芯照片来自 Internet Archive。', 'These records play from start to finish. All are 78s from before mid-1925, and the recordings are in the public domain in the United States. Recordings and label photos come from the Internet Archive.')}</p>}
    {text && mood.of === text && mood.s && <p className="note guess">{L('风格', 'Style')}<a className="text" href={`#/style/${encodeURIComponent(mood.s.name)}`} onClick={leave}>{styleName(mood.s.name)} · {L(`${mood.s.total.toLocaleString('zh-CN')} 张`, `${mood.s.total.toLocaleString('en')} records`)}</a></p>}
    {text && maker.of === text && maker.l && <p className="note guess">{L('厂牌', 'Label')}<a className="text" href={`#/label/${encodeURIComponent(maker.l.name)}`} onClick={leave}>{maker.l.name} · {L(`${maker.l.total.toLocaleString('zh-CN')} 张`, `${maker.l.total.toLocaleString('en')} records`)}</a></p>}
    {!guess && fix?.also && fix.of === text && <p className="note guess">{L('也列出了', 'Also showing')}<button className="text" onClick={() => setQ(fix.to)}>{fix.to}</button></p>}
    {guess && fix && <p className="note guess">{fix.han ? L('下面是', 'Showing') : L(`没有“${text}”，下面是`, `Nothing for “${text}”. Showing`)}<button className="text" onClick={() => setQ(fix.to)}>{fix.to}</button></p>}
    <ul className="crate" onClick={leave}>{list.slice(0, n).map(a => <li key={a.source + a.id}><a href={`#/album/${a.source}/${encodeURIComponent(a.id)}${no.has(a.id) ? `/${encodeURIComponent(no.get(a.id)!.p.id)}` : ''}`}><Sleeve seek={tok ? undefined : 'slow'} a={a} p={no.get(a.id)?.p ?? a.pressings.find(p => p.id === a.star) ?? a.pressings.find(p => p.look.style !== 'black') ?? a.pressings[0]} /><strong>{titleOf(a)}</strong><span>{artistOf(a.artist)}{no.has(a.id) ? ` · ${no.get(a.id)!.no}` : a.kind && ` · ${a.kind === 's' ? L('单曲', 'Single') : 'EP'}`}</span></a></li>)}</ul>
    <div ref={end} />
    {aged && lost && <p className="note bad" role="alert">{L('名单没有取到。', 'The list did not load.')}<button className="text" onClick={fetchOld}>{L('再试一次', 'Try again')}</button></p>}
    {all.bad && tab !== 'picks' && !aged && <p className="note bad" role="alert">{L('目录没有取到。', 'The catalog did not load.')}<button className="text" onClick={() => all.part ? loadMore() : void loadAll(deepMeta())}>{L('再试一次', 'Try again')}</button></p>}
    {text && net === 'busy' && <p className="note" role="status">{linkOf(text) ? L('正在找这一张…', 'Finding this release…') : L(`正在 ${tok ? 'Discogs' : 'MusicBrainz'} 里找更多…`, `Searching ${tok ? 'Discogs' : 'MusicBrainz'} for more…`)}</p>}
    {text && net && net !== 'busy' && <p className="note bad" role="alert">{net}<button className="text" onClick={() => void online()}>{L('再试一次', 'Try again')}</button></p>}
    {text && !net && !list.length && <p className="note">{noBarcode(text) || L('没有找到。换个写法，或只搜艺人。', 'Nothing found. Try another spelling, or just the artist.')}</p>}
    {n >= list.length && !waiting && !aged && <div className="fine foot"><p>{L('唱片资料来自 Discogs 每月公开的数据，按收藏人数排列；流派里，只属于这一类的往前排。封面来自 Cover Art Archive 和 Apple Music，30 秒试听来自 Apple Music，整首由 YouTube 播放。', 'Record data comes from the monthly Discogs data release, sorted by how many members own each album; within a genre, albums filed only under that genre come first. Covers from Cover Art Archive and Apple Music; 30-second previews from Apple Music; full songs from YouTube.')}</p><Token onChange={() => setTok(!!discogsToken.get())} /></div>}
  </main>;
}
