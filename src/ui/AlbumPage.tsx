import { CD, R, swap } from '../medium';
import { artistOf, creditOf, otherSong, otherTitle, songOf, titleOf } from '../catalog/named';
import type React from 'react';
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Heart, MonitorPlay, Play, Search } from 'lucide-react';
import { byYear, getAlbum, getPressing, lacksPhotos, peekAlbum, type Source } from '../catalog';
import { fold } from '../catalog/all';
import { loadCovers } from '../catalog/apple';
import { deepSpot, deepTwin, deepVideos, findLabel, stylesOf } from '../catalog/deep';
import { withLinks } from '../catalog/linked';
import { picks } from '../catalog/picks';
import type { Album, Pressing, Holo } from '../catalog/types';
import { Head } from './Head';
import { SHAPE } from '../catalog/shape';
import { countryName } from '../catalog/country';
import { detail, hueText, lookText, makerText } from '../catalog/terms';
import { calledOf } from '../catalog/nick';
import { pickOut, tagsOf, wordsIn } from '../catalog/presses';
import { styleName } from '../catalog/styles';
import { isSaved, toggleSaved } from '../catalog/shelf';
import { getLang, L, M, tr, useLang } from '../i18n';
import { fmt } from '../audio/groove';
import { DiscIcon, DRAWN, errText, IconBtn, packOf, place, rpmText, Sleeve, Token, useOnline } from './bits';
import { Nav } from './Nav';
import { cdAlike, cdFacts, cdLabel, cdNotes, cdTile, trackNo } from '../cd/words';
import { goal, settle } from './trail';
import { Others } from './Others';
import { Photos } from './Photos';
import { useTitle } from './media';
import { prime } from '../audio/prime';
import { consent } from '../audio/tube';
import { discOf, discogsToken } from '../catalog/discogs';

/** 这一版和别的版本不同在哪 */
const notesOf = CD ? cdNotes : detail;
/** 署名里的每个名字都能点，去看这个人的其他唱片；合辑和佚名没有这样的一页 */
const Credit = ({ a }: { a: Album }) => <>{creditOf(a.artist).map((x, i) => <Fragment key={i}>{x.raw ? <a href={`${R}/by/${encodeURIComponent(x.raw)}`}>{x.name}</a> : x.name}{x.also && <em className="also">{x.also}</em>}</Fragment>)}</>;
/** 流派后面跟着风格，能点，去看同一种风格的唱片；最多三种 */
function Moods({ a }: { a: Album }) {
  const [l, set] = useState<string[]>([]); useEffect(() => { let on = true; if (a.source === 'discogs' || a.source === 'picks') stylesOf(a.id).then(x => { if (on) set(x.slice(0, 3)); }, () => {}); return () => { on = false; }; }, [a.source, a.id]);
  return <>{l.filter(s => styleName(s) !== tr(a.genre)).map(s => <a key={s} href={`${R}/style/${encodeURIComponent(s)}`}>{styleName(s)}</a>)}</>;
}
/** 厂牌的名字能点，去看这一家出的其他唱片；只出过几张的小厂牌没有这样的一页 */
function Maker({ name }: { name: string }) {
  const [has, set] = useState(''); useEffect(() => { let on = true; findLabel(name, false).then(l => { if (on) set(l?.name ?? ''); }, () => {}); return () => { on = false; }; }, [name]);
  return has ? <a href={`${R}/label/${encodeURIComponent(has)}`}>{name}</a> : <>{name}</>;
}
/** 看上去一样的压片放在一起：胶色、尺寸、外形、盘面图案都相同 */
/** 套装里比封套小的那几张是几寸 */
/** “A 面 45 转，B 面 33⅓ 转” */
/** 从里往外刻的是哪几面 */
const outText = (p: Pressing) => { const l = p.sides.filter(s => s.out), all = l.length === p.sides.filter(s => s.tracks.length).length, n = l.map(s => s.name).join(L('、', ', ')); return all ? L('从里往外放：唱针落在里圈，放到最外沿结束。', 'Plays from the inside out: the needle starts at the inner edge and finishes at the rim.') : L(`${n} 面从里往外放：唱针落在里圈，放到最外沿结束。`, `Side ${n} plays from the inside out: the needle starts at the inner edge and finishes at the rim.`); };
const perSide = (p: Pressing, side: string, unit: string) => [...new Set(p.sides.map(s => s.rpm))].flatMap(r => r ? [`${p.sides.filter(s => s.rpm === r).map(s => s.name).join(L('、', ', '))} ${side} ${rpmText(r)} ${unit}`] : []).join(L('，', '; '));
const bonus = (p: Pressing) => [...new Set(p.plates?.filter(d => (d.inch ?? d.size) !== (p.inch ?? p.size) || d.shape).map(d => `${d.shape ? L(...SHAPE[d.shape]) + ' ' : ''}${d.inch ?? d.size}″`))];
const speeds = (p: Pressing) => [...new Set([...p.mixed ?? [p.spin ?? p.rpm], ...p.plates?.flatMap(d => d.mixed ?? d.rpm) ?? []])].sort((a, b) => a - b).map(rpmText).join(' / ');
const alike = (p: Pressing) => CD ? cdAlike(p) : [p.look.style, p.look.colors, p.look.drops, p.look.sheen?.kind, p.look.glitter, p.inch ?? p.size, p.plates?.map(d => [d.inch ?? d.size, d.shape]), p.shape, p.holo?.kind, p.looks?.map(l => [l.style, l.colors])].join('|');
const many = (n: number) => M(`${n} 个版本`, `${n} ${n === 1 ? 'pressing' : 'pressings'}`, `${n} 个版本`, `${n} ${n === 1 ? 'version' : 'versions'}`), MORE = 12;
const HOLO: Record<Holo['kind'], [string, string]> = { hologram: ['全息图像', 'Hologram'], laser: ['激光刻纹', 'Laser etching'], foil: ['镭射膜', 'Holographic foil'], etched: ['蚀刻', 'Etching'] };
/** 盘面上有什么、在哪一面；图案不是照原唱片画的，要说明 */
function holoText(p: Pressing, h: Holo) {
  const n = h.side === undefined ? '' : p.sides[h.side]?.name ?? String.fromCharCode(65 + h.side), [zh, en] = HOLO[h.kind];
  return L(n ? `${n} 面有${zh}，图案是示意，不是原图` : h.kind === 'foil' ? `盘面是${zh}，花纹是示意` : `有${zh}，资料未注明在哪一面；图案是示意，不是原图`, n ? `${en} on side ${n}. The image is a stand-in, not the original artwork.` : h.kind === 'foil' ? `${en} surface. The pattern is a stand-in.` : `${en}; the database does not say which side. The image is a stand-in, not the original artwork.`);
}
/** 选中这一版的曲目，一面一列 */
type Find = Awaited<ReturnType<typeof deepVideos>>; type Spot = Awaited<ReturnType<typeof deepSpot>>;
/** 三张起、每张颜色不一样的套装：一张张摆出来 */
function Hues({ p, a }: { p: Pressing; a: Album }) { const l = useMemo(() => p.looks!.map((look, i) => ({ ...discOf(p, i), look, looks: undefined })), [p]); return <ul className="hues">{l.map((x, i) => <li key={i} title={lookText(x.look.text)} role="img" aria-label={lookText(x.look.text)}><DiscIcon p={x} a={a} size={34} /></li>)}</ul>; }
const Songs = ({ p, old, find, spot, href }: { p: Pressing; old?: boolean; find?: Find; spot?: Spot; /** 这一版的唱机页 */ href?: string }) => { const all = p.sides.flatMap(s => s.tracks), n = all.filter(t => find?.(t.title)).length, name = place.song.toLowerCase(), mine = name ? all.find(t => t.title.toLowerCase() === name) ?? (spot?.n === all.length ? all[spot.i] : undefined) : undefined; return <><div className={`songs${old ? ' old' : ''}${CD && p.sides.length > 2 ? p.sides.length > 18 ? ' no5' : ' no4' : ''}`} aria-busy={old}>{p.sides.map((s, k) => s.tracks.length > 0 && <ol key={s.name} aria-label={M(`${s.name} 面`, `Side ${s.name}`, `第 ${s.name} 张`, `Disc ${s.name}`)}>{s.tracks.map((t, i) => <li key={t.id} className={t === mine ? 'mine' : undefined}><Head l={s.tracks} i={i} /><a href={href} onClick={() => { prime(); place.cue = { pid: p.id, side: k, track: i }; }}><i>{trackNo(p, k, i)}</i><span>{songOf(t.title)}{otherSong(t.title) && <em className="also">{otherSong(t.title)}</em>}{t.by && <small>{artistOf(t.by)}</small>}</span><i>{find?.(t.title) && <MonitorPlay role="img" aria-label={L('能放整首', 'Plays in full')} />}<b>{t.assumed ? '' : fmt(t.duration)}</b></i></a></li>)}</ol>)}</div>
  <p className="key"><span>{M('点一首，唱机就放它。', 'Tap a track to play it.', '点一首就放它。', 'Tap a track to play it.')}</span>{n > 0 && <span><MonitorPlay />{consent.get() === 'no' ? M('有整首。你选了只放试听，在唱机页的“曲目”里能改回来', 'Has full songs. You chose previews only; change it under Tracks at the turntable', '有整首。你选了只放试听，在播放页的“曲目”里能改回来', 'Has full songs. You chose previews only; change it under Tracks on the player page') : n < all.length ? L('能用 YouTube 放整首，其余放 30 秒试听', 'Plays in full from YouTube; the rest are 30-second previews') : L('每一首都能用 YouTube 放整首', 'Every track plays in full from YouTube')}</span>}</p></>; };
/** 换版本时上面的说明和曲目会变长变短，这里让下面的版本格子留在原处：手机上补滚动（Safari 不会自己补），电脑上说明那块只增高不缩回；版本少了页面变短，也不让浏览器往上顶 */
function useSteady() {
  const grid = useRef<HTMLUListElement>(null), spec = useRef<HTMLDivElement>(null), was = useRef<{ top: number; w: number; tall: number } | null>(null), y = useRef(0);
  useEffect(() => { const f = () => { y.current = scrollY; }; f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); }, []);
  useLayoutEffect(() => {
    const g = grid.current, s = spec.current, w = innerWidth; if (!g) { was.current = null; return; }
    // 这时还没重新排版，先按原来的滚动位置把页面撑住，再量
    const page = g.closest<HTMLElement>('.album')!; const now = goal || y.current, need = now > 0 ? now + innerHeight : 0; page.style.minHeight = need ? need + 'px' : ''; if (need) page.style.minHeight = need - (document.documentElement.scrollHeight - page.offsetHeight) + 'px';
    const o = was.current?.w === w ? was.current : null; let tall = 0; if (s) { s.style.minHeight = ''; if (w > 820) { tall = Math.max(o?.tall ?? 0, s.offsetHeight); s.style.minHeight = tall + 'px'; } }
    const top = g.getBoundingClientRect().top + scrollY; if (o && Math.abs(top - o.top) > 0.5 && scrollY > 0 && o.top - scrollY < innerHeight / 2) scrollBy({ top: top - o.top, behavior: 'instant' }); was.current = { top, w, tall };
  });
  return { grid, spec };
}
/** 上面的播放键滑出去以后，右下角跟着一个，选完颜色不用滑回去 */
function Follow({ href, p, a }: { href: string; p: Pressing; a: Album }) {
  const mark = useRef<HTMLSpanElement>(null), [on, set] = useState(false);
  useEffect(() => { const o = new IntersectionObserver(([e]) => set(!e.isIntersecting && e.boundingClientRect.top < 0)); o.observe(mark.current!); return () => o.disconnect(); }, []);
  return <><span ref={mark} />{on && <a className="follow" href={href} tabIndex={-1} aria-hidden="true"><DiscIcon pair p={p} a={a} size={44} /><Play /></a>}</>;
}
/** 特别长的国名写明可以在哪里换行，不把版本列表那一列撑宽 */
const landText = (c: string) => countryName(c).replace(/^Czecho(?=s)/, 'Czecho\u00ad').replace(/(?=共和国$|斯洛伐克$)/, '\u200b');
export function AlbumPage({ src, id, pid = '' }: { src: Source; id: string; pid?: string }) {
  useLang();
  const [a, setA] = useState(() => peekAlbum(src, id, pid)), [busy, setBusy] = useState(true), [err, setErr] = useState(''), [land, setLand] = useState(''), [ask, setAsk] = useState(''), [wide, setWide] = useState(false), [full, setFull] = useState(false), [tick, setTick] = useState(0), [sel, setSel] = useState(pid), [hover, setHover] = useState(''), [again, setAgain] = useState(0), [bad, setBad] = useState('');
  // 看版本的工夫，把唱机和房间的模型取好。省流量模式下不取
  useEffect(() => { if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return; const t = setTimeout(() => void import('./Player').then(m => m.warm()).catch(() => {}), 1200); return () => clearTimeout(t); }, []);
  useEffect(() => { let on = true; if (a?.source === 'picks') void picks().then(loadCovers).then(() => { if (on) setTick(n => n + 1); }); return () => { on = false; }; }, [a]);
  useEffect(() => { let on = true; setBusy(true); setErr(''); getAlbum(src, id, true).then(x => { if (on) { setA(x); setBusy(false); } }, e => { if (on) { setErr(errText(e)); setBusy(false); } }); return () => { on = false; }; }, [src, id, again]);
  useOnline(!!err || !!bad, () => setAgain(n => n + 1));
  const maker = useRef(place.label); useEffect(() => { place.label = ''; }, []);
  const choose = (p: string) => { setSel(p); settle(`${R}/album/${src}/${encodeURIComponent(id)}/${encodeURIComponent(p)}`); };
  useEffect(() => { const l = fold(maker.current); if (busy || !a || !l) return; maker.current = ''; const p = !sel && byYear(a.pressings).find(p => fold(p.label).includes(l)); if (p) choose(p.id); }, [a, busy]);
  const pool = useMemo(() => byYear(a?.pressings ?? []).filter(p => !land || p.country === land), [a, land, tick]), rows = useMemo(() => ask.trim() ? pickOut(pool, ask, p => wordsIn({ tags: tagsOf(p), year: p.year, lands: [p.country, countryName(p.country)], code: p.barcode, rest: [p.catno, p.label, CD ? cdLabel(p) : hueText(p), p.look.text, p.notes, ...notesOf(p)] })) : pool, [pool, ask, getLang()]);
  // 打字只筛下面的列表，上面选中的那一版不跟着换，点了才换
  const picked = a?.pressings.find(p => p.id === sel) ?? pool.find(p => p.id === a?.star) ?? pool[0], want = !busy && picked && (!picked.sides.length || lacksPhotos(a!, picked)) ? picked.id : '';
  // 哪几首有整首的视频，和版本资料存在一起
  const [find, setFind] = useState<{ id: string; f: Find; spot?: Spot }>(); useEffect(() => { let on = true; Promise.all([src === 'discogs' || src === 'picks' ? deepVideos(id).catch(() => undefined) : undefined, place.song ? deepSpot(id, place.song) : undefined]).then(([f, spot]) => { if (on) setFind({ id, f: withLinks(`${src}/${id}`, f), spot }); }, () => {}); return () => { on = false; }; }, [src, id]); const vids = find?.id === id ? find.f : undefined, spot = find?.id === id ? find.spot : undefined;
  /** 版本的资料还在读：连着 Discogs 时，封面和曲目是一起来的 */ const due = busy || !!want && !bad && a?.source === 'discogs' && !!discogsToken.get(), [drawn, setDrawn] = useState(false);
  const { grid, spec } = useSteady(), songs = useRef<Pressing | undefined>(undefined); if (picked?.sides.length) songs.current = picked; else if (songs.current && !a?.pressings.includes(songs.current)) songs.current = undefined;
  // 停在哪一版，就去读那一版的曲目和详情
  useEffect(() => {
    setBad(''); if (!a || !want) return; let on = true, t = 0, left = 4;
    const ask = () => getPressing(a, want).then(p => {
      if (!on) return; if (p.borrowed !== 'missed') { setBad(''); setTick(n => n + 1); return; }
      // 答案可能只是来得慢：说明情况，再自己问几次
      setBad(M('曲目暂时没有取到，对方的数据库正忙。现在也能放上唱机，每面当一整段。', 'The track list did not load; the database is busy. You can still play it, with one long track per side.', '曲目暂时没有取到，对方的数据库正忙。现在也能放，整张当一首。', 'The track list did not load; the database is busy. You can still play it as one long track.')); if (left-- > 0) t = window.setTimeout(ask, 6000);
    }, e => { if (on) setBad(errText(e)); });
    t = window.setTimeout(ask, 250); return () => { on = false; clearTimeout(t); };
  }, [a, want, again]);
  // 同一张专辑另一边也有：可以直接换过去看
  const [twin, setTwin] = useState(false); useEffect(() => { let on = true; setTwin(false); if (src === 'discogs' || src === 'picks') void deepTwin(id).then(x => { if (on) setTwin(x); }, () => {}); return () => { on = false; }; }, [src, id]);
  useTitle(a && `${titleOf(a)} · ${artistOf(a.artist)}`);
  if (!a) return <main><Nav /><p className={err ? 'note bad' : 'note'} role={err ? 'alert' : 'status'}>{err || L('正在读取专辑…', 'Loading the album…')}{err && <button className="text" onClick={() => setAgain(n => n + 1)}>{L('再试一次', 'Try again')}</button>}</p>{err.includes('Discogs') && <div className="fine"><Token onChange={() => setAgain(n => n + 1)} /></div>}</main>;
  const lands = a.pressings.length > 8 ? [...new Set(a.pressings.map(p => p.country))].sort() : [], groups = new Map<string, Pressing[]>(); for (const p of rows) groups.set(alike(p), [...groups.get(alike(p)) ?? [], p]);
  // 两种样子叫法一样时，带上方括号里的商品名区分
  const nameOf = (p: Pressing, short = true) => CD ? cdLabel(p) : [hueText(p, short), p.shape && !hueText(p, short).includes(L(...SHAPE[p.shape])) && L(...SHAPE[p.shape]), (p.inch || p.size !== 12) && `${p.inch ?? p.size}″`, bonus(p).map(z => `+ ${lookText(p.look.text, short).includes(z.split(' ')[0]) ? z.split(' ').at(-1) : z}`).join(' ')].filter(Boolean).join(' '), named = [...groups.values()].map(l => nameOf(l[0])), twice = (l: string[], n: string) => l.filter(x => x === n).length > 1,
    // 名字一样、样子不一样的，把差在哪儿说出来：备注里才写半透明的、带蚀刻的、多碟各不相同的；还分不开就连商品名一起写
    differ = (p: Pressing) => { const n = nameOf(p), h = p.holo && HOLO[p.holo.kind]; return !twice(named, n) ? n : (p.look.style === 'translucent' && !/透明|trans|clear/i.test(n) ? L('半透明', 'Translucent ') : '') + n + (h ? L(` + ${h[0]}`, ` + ${h[1].toLowerCase()}`) : '') + (p.looks ? ` × ${p.looks.length}` : ''); },
    told = CD ? [] : [...groups.values()].map(l => differ(l[0])), called = (l: Pressing[], p: Pressing) => CD ? cdTile(p, groups.size < 2) : twice(told, differ(l[0])) ? nameOf(l.find(x => /\[/.test(x.look.text)) ?? p, false) : differ(l[0]) === nameOf(l[0]) ? nameOf(p) : differ(p);
  const cur = a.pressings.find(p => p.id === hover) ?? picked, kept = !!picked && isSaved(a, picked), href = picked && `${R}/play/${a.source}/${encodeURIComponent(a.id)}/${encodeURIComponent(picked.id)}`, play = M('放上唱机', 'Play on the turntable', '放进 CD 机', 'Play in the CD player'), same = ask.trim() ? rows : picked && groups.get(alike(picked)) || [], /** 颜色太多时先摆几行，剩下的收在最后一格里 */ room = innerWidth > 820 ? 20 : 12, tiles = [...groups].filter(([, l], i) => wide || groups.size < room + 2 || i < room - 1 || l.some(p => p.id === picked?.id)), /** 这一版自己的名字和专辑名不一样的，写出来 */ mine = cur?.title ? titleOf({ ...a, title: cur.title }) : '', own = mine && fold(mine) !== fold(titleOf(a)) && fold(mine) !== fold(otherTitle(a) ?? '') ? mine : '', discs = cur ? Number(/^(\d+) ?×/.exec(cur.notes ?? '')?.[1] ?? 1) : 1, more = cur ? notesOf(cur).join('，') : '';
  const peek = (id: string) => ({ onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType === 'mouse') setHover(id); }, onPointerLeave: () => setHover('') });
  return <main><Nav twin={twin ? ['album', 'discogs', id] : undefined} />
    <div className="album"><section className="stand">{href ? <a href={href} tabIndex={-1} aria-hidden="true"><Sleeve seek a={a} p={cur} out={1} size={800} due={due} onDrawn={setDrawn} /></a> : <Sleeve seek a={a} size={800} due={due} onDrawn={setDrawn} />}{drawn && <p className="fine drawn">{DRAWN()}{getLang() === 'zh' ? '。' : '.'}</p>}
        {picked?.shots && <Photos key={picked.id} l={picked.shots} link={`https://www.discogs.com/release/${picked.id}`} />}
        {picked && (picked.sides.length ? <Songs p={picked} find={vids} spot={spot} href={href} /> : songs.current && !bad ? <Songs old p={songs.current} find={vids} /> : <p className={bad ? 'note bad' : 'note'} role={bad ? 'alert' : undefined}>{bad || L('正在读取曲目…', 'Loading tracks…')}{bad && <button className="text" onClick={() => setAgain(n => n + 1)}>{L('再试一次', 'Try again')}</button>}</p>)}</section>
      <section className="about"><div className="head-info"><h1 className="title">{titleOf(a)}</h1>{otherTitle(a) && <p className="also">{otherTitle(a)}</p>}<p className="by"><Credit a={a} /></p><p className="meta">{[calledOf(a) && L(`又叫 ${calledOf(a)}`, `aka ${calledOf(a)}`), a.year, tr(a.genre)].filter(Boolean).join(' · ')}<Moods a={a} />{a.link && <a href={a.link} target="_blank" rel="noreferrer">{a.source === 'archive' ? 'Internet Archive' : a.source === 'musicbrainz' ? 'MusicBrainz' : 'Discogs'}<ExternalLink /></a>}{a.source === 'picks' && <a href={`${R}/album/discogs/${id}`}>{M('全部版本', 'All pressings', '全部版本', 'All versions')}</a>}{twin && <button className="text" onClick={() => swap(CD ? 'lp' : 'cd', ['album', 'discogs', id])}>{CD ? L('也出过黑胶', 'Also on vinyl') : L('也出过 CD', 'Also on CD')}</button>}</p>
        {picked && <div className="pick"><a className="go" href={href} aria-label={play} title={play} onClick={() => prime()}><Play /></a><IconBtn label={kept ? L('取消收藏', 'Remove from collection') : L('收藏', 'Save')} on={kept} onClick={() => { toggleSaved(a, picked); setTick(n => n + 1); }}><Heart /></IconBtn><Follow href={href!} p={picked} a={a} /></div>}
        {cur && <div className="spec" ref={spec}><h2>{CD ? cdLabel(cur) : hueText(cur)}</h2>
          {own && <p className="own">{own}</p>}
          {cur.looks && cur.looks.length > 2 && <Hues p={cur} a={a} />}
          <p>{[cur.year, countryName(cur.country)].filter(Boolean).map(x => `${x} · `)}{cur.label ? cur.label.split(', ').map((x, i) => <span key={i}>{i > 0 && ', '}<Maker name={x} /></span>) : makerText(cur)} {cur.catno}</p>
          {CD ? cdFacts(cur).length > 0 && <p>{cdFacts(cur).join(' · ')}</p> : <p>{[discs > 1 && L(`${discs} 张`, `${discs} discs`), [`${cur.inch ?? cur.size}″`, ...bonus(cur)].join(' + '), cur.shape && L(...SHAPE[cur.shape]), L(`${speeds(cur)} 转`, `${speeds(cur)} rpm`), `${cur.weight} g`, packOf(a, cur), cur.obi && !/\bobi\b/i.test(cur.notes ?? '') && L('带侧标', 'obi strip')].filter(Boolean).join(' · ')}</p>}
          {parseFloat(cur.inch ?? '') > 12 && <p>{L('广播电台用的大盘，家用唱机放不下，按 12″ 显示。', 'Too big for a home turntable, so it is shown at 12″.')}</p>}
          {cur.sides.some(s => s.rpm) && <p>{cur.sides.some(s => s.rpm && !s.told && s.tracks.length) ? L(`${perSide(cur, '面', '转')}。资料没写哪面是哪个，这里是估的。`, `Side ${perSide(cur, 'at', 'rpm')}. The listing does not say which side is which, so this is a guess.`) : L(perSide(cur, '面', '转'), `Side ${perSide(cur, 'at', 'rpm')}`)}</p>}
          {cur.sides.some(s => s.out) && <p>{outText(cur)}</p>}
          {cur.spin && cur.spin < 33 && <p>{L('唱机没有这么慢的一档，按 33⅓ 转转动。', 'Home turntables have no speed this slow, so it turns at 33⅓ rpm.')}</p>}
          {cur.look.text === 'Diamond Disc' && <p>{L('Edison 的钻石唱片约 6 毫米厚，木粉压的芯，外面一层酚醛树脂，规定放 80 转。', 'Edison Diamond Discs are about 6 mm thick, with a wood-flour core under a phenolic surface, and were made to play at 80 rpm.')}</p>}
          {a.source === 'archive' && <p>{L('能从头放到尾。1925 年中以前的录音，在美国已进入公有领域；录音和标芯照片来自 Internet Archive。', 'Plays from start to finish. Recorded before mid-1925 and in the public domain in the United States. Recording and label photo from the Internet Archive.')}</p>}
          {a.guess === 'missed' && <p>{M('版本和曲目暂时没有取到，对方的数据库正忙。先按普通黑胶显示，每面当一整段。', 'Pressings and tracks did not load; the databases are busy. This shows a standard black record with one long track per side.', '版本和曲目暂时没有取到，对方的数据库正忙。先按普通 CD 显示，整张当一首。', 'Versions and tracks did not load; the databases are busy. This shows a standard CD with one long track.')}<button className="text" onClick={() => setAgain(n => n + 1)}>{L('再试一次', 'Try again')}</button></p>}{a.guess && a.guess !== 'missed' && <p>{a.guess === 'none' ? M('免登录的数据库里没有这张唱片的曲目和版本，先按普通黑胶显示，每面当一整段。连接 Discogs 后能看到全部版本和曲目。', 'The open databases have no tracks or pressings for this record, so this shows a standard black record with one long track per side. Connect Discogs to see every pressing and track.', '免登录的数据库里没有这张 CD 的曲目和版本，先按普通 CD 显示，整张当一首。连接 Discogs 后能看到全部版本和曲目。', 'The open databases have no tracks or versions for this CD, so this shows a standard CD with one long track. Connect Discogs to see every version and track.') : M('没有查到这张黑胶的版本资料，先按普通黑胶显示。曲目来自 ' + a.guess + '，哪首在哪一面是估的。', 'No pressing data was found, so this shows a standard black record. Tracks come from ' + a.guess + '; the split between sides is a guess.', '没有查到这张 CD 的版本资料，先按普通 CD 显示。曲目来自 ' + a.guess + '。', 'No version data was found, so this shows a standard CD. Tracks come from ' + a.guess + '.')}</p>}{cur.borrowed && <p>{cur.borrowed === 'none' ? M('没有查到曲目，每面当一整段。', 'No track list was found, so each side plays as one long track.', '没有查到曲目，整张当一首。', 'No track list was found, so the disc plays as one long track.') : M(`曲目来自 ${cur.borrowed} 上的同一张专辑，这一版可能略有不同。`, `Tracks come from the same album on ${cur.borrowed}; this pressing may differ slightly.`, `曲目来自 ${cur.borrowed} 上的同一张专辑，这一版可能略有不同。`, `Tracks come from the same album on ${cur.borrowed}; this version may differ slightly.`)}</p>}{cur.holo && <p>{holoText(cur, cur.holo)}</p>}{more && <p>{getLang() === 'zh' ? more : more.replaceAll('，', ', ')}</p>}{!!cur.assumed?.length && <p>{L(`资料未注明${cur.assumed.join('、')}，按常见规格显示`, `Not listed in the database: ${cur.assumed.map(tr).join(', ')}. Showing a typical value.`)}</p>}</div>}</div>
        {a.source !== 'archive' && <div className="all"><div className="bar"><h2><span role="status">{busy ? M('正在读取版本…', 'Loading pressings…', '正在读取版本…', 'Loading versions…') : a.guess === 'none' || a.guess === 'missed' ? '' : many(rows.length)}</span></h2>{!busy && lands.length > 0 && <label className="which"><Search /><input type="search" enterKeyHint="done" autoComplete="off" value={ask} onChange={e => { setAsk(e.target.value); setFull(false); }} onKeyDown={e => { if (e.key !== 'Enter' || e.nativeEvent.isComposing) return; if (ask.trim() && rows[0]) choose(rows[0].id); e.currentTarget.blur(); }} placeholder={M('编号、年份、胶色', 'Number, year, color', '编号、年份、包装', 'Number, year, case')} aria-label={M('在这些版本里找', 'Search these pressings', '在这些版本里找', 'Search these versions')} /></label>}{!busy && lands.length > 1 && <select aria-label={L('国家', 'Country')} value={land} onChange={e => { setLand(e.target.value); setFull(false); }}><option value="">{L('国家', 'Country')}</option>{lands.map(v => <option key={v} value={v}>{countryName(v) || L('未知', 'Unknown')}</option>)}</select>}</div>
        {err && <p className="note bad" role="alert">{err}<button className="text" onClick={() => setAgain(n => n + 1)}>{L('再试一次', 'Try again')}</button></p>}
        {!busy && !err && !rows.length && <p className="note">{a.pressings.length ? M('没有符合条件的版本。', 'No pressings match.', '没有符合条件的版本。', 'No versions match.') : a.source === 'musicbrainz' ? M('MusicBrainz 上还没有登记这张专辑的黑胶版本。', 'MusicBrainz lists no vinyl pressings for this album.', 'MusicBrainz 上还没有登记这张专辑的 CD 版本。', 'MusicBrainz lists no CD versions of this album.') : M('这张专辑没有登记黑胶版本。', 'No vinyl pressings are listed for this album.', '这张专辑没有登记 CD 版本。', 'No CD versions are listed for this album.')}</p>}
        {!ask.trim() && <ul className="versions" ref={grid}>{a.guess !== 'none' && a.guess !== 'missed' && tiles.map(([k, l]) => { const p = l.find(x => x.id === picked?.id) ?? l.find(x => x.id === a.star) ?? l[0], on = same === l, name = called(l, p); return <li key={k} data-id={p.id}><button aria-pressed={on} onClick={() => { choose(p.id); setFull(false); }} {...peek(p.id)}><DiscIcon pair p={p} a={a} size={72} /><span>{name}</span>{' '}<small>{l.length === 1 && p.year || many(l.length)}</small></button></li>; })}{tiles.length < groups.size && <li><button onClick={() => setWide(true)}><i className="rest">+{groups.size - tiles.length}</i><span>{M('更多胶色', 'More colors', '更多版本', 'More versions')}</span></button></li>}</ul>}
        {same.length > (ask.trim() ? 0 : 1) && <ul className="prints" aria-label={ask.trim() ? M('找到的版本', 'Pressings found', '找到的版本', 'Versions found') : M('这种胶色的各个版本', 'Pressings in this color', '这一种的各个版本', 'Versions of this kind')}>{same.filter((p, i) => full || i < MORE || p.id === picked?.id).map(p => <li key={p.id}><button aria-pressed={picked?.id === p.id} onClick={() => choose(p.id)} {...peek(p.id)}><b>{p.year || '—'}</b><span>{landText(p.country)}</span><span>{makerText(p)} <em>{p.catno}</em></span><i>{[ask.trim() && (CD ? cdLabel(p) : p.look.style !== 'black' && hueText(p)), ...notesOf(p).slice(0, 3)].filter(Boolean).join(L('，', ', '))}</i></button></li>)}</ul>}
        {same.length > MORE && !full && <button className="text rest" onClick={() => setFull(true)}>{L(`全部 ${same.length} 个`, `Show all ${same.length}`)}</button>}
        {!busy && src === 'discogs' && <div className="fine"><Token onChange={() => setAgain(n => n + 1)} /></div>}</div>}
      </section></div>{!busy && <Others a={a} label={a.pressings[0]?.label.split(', ')[0] ?? ''} />}</main>;
}
