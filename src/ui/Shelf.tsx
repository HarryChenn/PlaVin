import { R } from '../medium';
import { artistOf, titleOf } from '../catalog/named';
import { Check, Heart, HeartPlus, Import, Search, Share, Shuffle, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { countryName } from '../catalog/country';
import { loadCovers } from '../catalog/apple';
import { picks } from '../catalog/picks';
import { sift } from '../catalog/seek';
import { discogsToken } from '../catalog/discogs';
import { endMove, moveIn, moveMine, useMove } from '../catalog/move';
import { arrange, inLink, item, missing, openShelf, type Order, packShelf, readShelf, takeAll, type ShelfItem } from '../catalog/shelf';
import { lookText } from '../catalog/terms';
import type { Album } from '../catalog/types';
import { getLang, L, M } from '../i18n';
import { albumOf, errText, IconBtn, Sleeve, Strip, useMore } from './bits';
import { Nav } from './Nav';
import { useTitle } from './media';
// 只替前几张找备用封面，Apple 那边一分钟只让问二十来次
/** 点开先到专辑页，停在收藏的那个版本上。收藏的是哪一版要看得出来：彩胶露一点边，写上颜色 */
const tint = (x: ShelfItem) => { const l = x.pressing?.look; return l && l.style !== 'black' && x.src !== 'archive' ? lookText(l.text, true) : ''; };
const linkTo = (x: ShelfItem) => `${R}/album/${x.src}/${encodeURIComponent(x.id)}/${encodeURIComponent(x.pid)}`;
function Row({ list, reel, start, keep }: { list: ShelfItem[]; /** 只占一条，横着翻 */ reel?: boolean; /** 退回来时先画到上次那么多 */ start?: number; keep?: (n: number) => void }) {
  const [n, end] = useMore(list.length, 48, start); useEffect(() => keep?.(n), [n]); const /** 同一张专辑收了几版的，写上是哪一版 */ many = useMemo(() => { const c = new Map<string, number>(); for (const x of list) c.set(x.id, (c.get(x.id) ?? 0) + 1); return c; }, [list]), which = (x: ShelfItem) => many.get(x.id)! > 1 && x.pressing ? [countryName(x.pressing.country), x.pressing.year.slice(0, 4)].filter(Boolean).join(' ') : '';
  const cells = list.slice(0, n).map((x, i) => { const a = albumOf(x); return <li key={x.src + x.id + x.pid}><a href={linkTo(x)}><Sleeve a={a} p={x.pressing} out={tint(x) ? 0.28 : 0} seek={i < 8 || 'slow'} /><strong>{titleOf(x)}</strong><span>{[artistOf(x.artist), which(x), tint(x)].filter(Boolean).join(' · ')}</span></a></li>; }); return reel ? <Strip n={list.length} name="crate">{cells}</Strip> : <><ul className="crate">{cells}</ul><div ref={end} /></>;
}
/** 收藏的链接：手机上叫出系统的分享，电脑上复制。链接要先备好，点下去那一刻才来得及复制 */
function Send({ list }: { list: ShelfItem[] }) {
  const [url, setUrl] = useState(''), /** 链接还没压好时按钮先占着位置；压不了的浏览器不给 */ [no, setNo] = useState(false), pack = async () => `${location.href.split('#')[0]}#/shelf/${await packShelf(list)}`, [ok, setOk] = useState(false), n = inLink(list), label = n < list.length ? M(`分享收藏的链接（最近的 ${n} 张）`, `Share a link to the latest ${n} records`, `分享收藏的链接（最近的 ${n} 张）`, `Share a link to the latest ${n} CDs`) : L('分享收藏的链接', 'Share a link to this collection');
  useEffect(() => { let on = true; pack().then(s => { if (on) setUrl(s); }, () => { if (on) setNo(true); }); return () => { on = false; }; }, [list]);
  useEffect(() => { if (!ok) return; const t = setTimeout(() => setOk(false), 2600); return () => clearTimeout(t); }, [ok]);
  const go = async () => { const to = url || await pack(); if (navigator.share && matchMedia('(pointer:coarse)').matches) return void navigator.share({ title: M('我的黑胶收藏', 'My vinyl collection', '我的 CD 收藏', 'My CD collection'), url: to }).catch(() => {}); void navigator.clipboard.writeText(to).then(() => setOk(true), () => prompt(label, to)); };
  return <>{!no && <IconBtn label={label} onClick={() => void go()}>{ok ? <Check /> : <Share />}</IconBtn>}<span className="said" role="status">{ok && L('链接已复制', 'Link copied')}</span></>;
}
/** 还什么都没有的时候，摆几张好看的彩胶，点进去就能收 */
function Start() { const [l, setL] = useState<ShelfItem[]>([]); useEffect(() => { let on = true; const show = (all: Album[]) => { if (on) setL(all.flatMap(a => { const p = a.pressings.find(x => x.id === a.star) ?? a.pressings.find(x => x.look.style !== 'black'); return p ? [item(a, p)] : []; }).slice(0, 8)); }; picks().then(all => { show(all); return loadCovers(all).then(() => show(all)); }).catch(() => {}); return () => { on = false; }; }, []); return l.length > 0 && <><h2 className="sub">{L('从这几张开始', 'Start with one of these')}</h2><Row list={l} /></>; }
/** 从 Discogs 搬收藏：怎么导出、搬到第几张、哪些没搬来 */
function Bring({ open, close }: { open: boolean; close: () => void }) {
  const m = useMove(), pick = useRef<HTMLInputElement>(null), n = (x: number, one: string, many = one + 's') => `${x} ${x === 1 ? one : many}`; if (!open && !m) return null;
  const how = !m || m.bad || !!m.err, linked = !!discogsToken.get(), said = m && !how && !m.busy && [M(`搬来 ${m.added} 张。`, `${n(m.added, 'record')} added.`, `搬来 ${m.added} 张。`, `${n(m.added, 'CD')} added.`), m.had && L(`${m.had} 张本来就有。`, `${m.had} already here.`), m.other && M(`${m.other} 张不是黑胶，没有搬。`, `${m.other} not vinyl, skipped.`, `${m.other} 张不是 CD，没有搬。`, `${m.other} not CDs, skipped.`), m.failed && L(`${m.failed} 张没有取到，再选一次文件就接着搬。`, `${m.failed} did not load. Choose the file again to continue.`), m.full && L('这台设备上存不下更多了。', 'This device has no room for more.'), m.lost.length && L(`${m.lost.length} 张没有找到：`, `${m.lost.length} not found:`)].filter(Boolean).join(L('', ' '));
  return <section className="bring" aria-label={L('从 Discogs 搬来收藏', 'Import from Discogs')}>
    {how ? <>{linked && <><p>{M('已经连接了 Discogs，可以直接从你的账号搬，每一版带着自己的封面。', 'Discogs is connected, so your collection can come straight from your account, each pressing with its own cover.', '已经连接了 Discogs，可以直接从你的账号搬，每一版带着自己的封面。', 'Discogs is connected, so your collection can come straight from your account, each version with its own cover.')}</p><button className="primary" onClick={() => void moveMine()}>{L('从账号搬', 'Import from my account')}</button></>}{m?.err !== undefined && <p className="bad" role="alert">{errText(m.err)}</p>}<p>{linked && L('也可以用文件：', 'Or use a file. ')}{L('在 Discogs 的', 'On the Discogs ')}<a href="https://www.discogs.com/users/export" target="_blank" rel="noreferrer">{L('导出页', 'export page')}</a>{L('选 Collection，点 Request Data Export，把下载到的文件选进来', ', choose Collection and click Request Data Export. Choose the downloaded file here')}{!matchMedia('(pointer:coarse)').matches && L('，或者拖到这一页', ', or drop it on this page')}{L('。文件只在这台设备上读，不上传。', '. It is read on this device and never uploaded.')}</p>
      {m?.bad && <p className="bad" role="alert">{L('这个文件不是 Discogs 导出的收藏，里面没有 release_id 这一列。', 'This is not a Discogs collection export: it has no release_id column.')}</p>}
      <button className={linked ? 'primary soft' : 'primary'} onClick={() => pick.current?.click()}>{L('选文件', 'Choose file')}</button><input ref={pick} type="file" accept=".csv,.zip,text/csv,application/zip" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void moveIn(f); }} /></>
      : m.busy ? <><p role="status">{m.total ? M(`正在找第 ${Math.min(m.done + 1, m.total)} 张，共 ${m.total} 张。找到的已经在下面，可以先去听。`, `Finding ${Math.min(m.done + 1, m.total)} of ${m.total}. Records appear below as they are found; feel free to go and play one.`, `正在找第 ${Math.min(m.done + 1, m.total)} 张，共 ${m.total} 张。找到的已经在下面，可以先去听。`, `Finding ${Math.min(m.done + 1, m.total)} of ${m.total}. CDs appear below as they are found; feel free to go and play one.`) : L('正在读收藏…', 'Reading your collection…')}</p><progress max={m.total || 1} value={m.done} aria-label={L('进度', 'Progress')} /></>
      : <><p role="status">{said}</p>{m.lost.length > 0 && <ul>{m.lost.map(x => <li key={x.id}><a href={`https://www.discogs.com/release/${x.id}`} target="_blank" rel="noreferrer">{x.artist} · {x.title}</a></li>)}</ul>}</>}
    <IconBtn label={m?.busy ? L('停下', 'Stop') : L('关闭', 'Close')} onClick={() => { endMove(); close(); }}><X /></IconBtn></section>;
}
/** 点开一张再退回来，还在原来的地方；中间又收了新的，就从头看 */
const memo = { of: '', q: '', by: 'new' as Order, n: 48, y: 0 }, mark = (l: ShelfItem[]) => `${l[0]?.id}/${l[0]?.pid}`;
export function Shelf() {
  useTitle(L('收藏', 'Collection')); const m = useMove(), [saved, setSaved] = useState(() => readShelf('saved')), [recent] = useState(() => readShelf('recent')), [open, setOpen] = useState(false), bring = L('从 Discogs 搬来收藏', 'Import from Discogs');
  useEffect(() => { if (m?.added) setSaved(readShelf('saved')); }, [m?.added]);
  useState(() => { if (memo.of !== mark(saved)) Object.assign(memo, { q: '', n: 48, y: 0 }); }); const [q, setQ] = useState(memo.q), [by, setBy] = useState(memo.by), start = useRef(memo.n), big = saved.length > 24;
  useLayoutEffect(() => { if (memo.y) scrollTo(0, memo.y); const f = () => { memo.y = scrollY; }; addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); }, []); useEffect(() => { Object.assign(memo, { of: mark(saved), q, by }); }, [saved, q, by]);
  const list = useMemo(() => arrange(sift(saved, q), by, artistOf, getLang()), [saved, q, by]), fresh = () => { start.current = 48; }, last = useRef(''), lucky = () => { const l = list.filter(x => x.pid !== last.current), x = l[Math.floor(Math.random() * l.length)] ?? list[0]; if (x) { last.current = x.pid; location.hash = linkTo(x); } }, played = recent.length > 0 && !q.trim() && <section className={big ? 'strip' : undefined}><h2 className="sub">{L('最近播放', 'Recently played')}</h2><Row list={recent} reel={big} /></section>;
  return <main onDragOver={e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } }} onDrop={e => { const f = e.dataTransfer.files[0]; if (f) { e.preventDefault(); setOpen(true); void moveIn(f); } }}><Nav on="shelf" /><div className="topline"><h1 className="title">{L('收藏', 'Collection')}</h1>{saved.length > 0 && <Send list={saved} />}<IconBtn label={bring} aria-expanded={open || !!m} onClick={() => setOpen(x => !x)}><Import /></IconBtn></div>
    <Bring open={open} close={() => setOpen(false)} />
    {big && played}
    {saved.length > 8 && <div className="bar sift"><label><Search /><input type="search" value={q} onChange={e => { fresh(); setQ(e.target.value); }} placeholder={innerWidth < 480 ? M(`${saved.length} 张`, `${saved.length} records`, `${saved.length} 张`, `${saved.length} CDs`) : M(`在 ${saved.length} 张里找`, `Search ${saved.length} records`, `在 ${saved.length} 张里找`, `Search ${saved.length} CDs`)} aria-label={L('在收藏里找', 'Search your collection')} /></label><select aria-label={L('怎么排', 'Sort')} value={by} onChange={e => { fresh(); setBy(e.target.value as Order); }}><option value="new">{L('新收的在前', 'Newest first')}</option><option value="artist">{L('按艺人', 'By artist')}</option><option value="year">{L('按年份', 'By year')}</option></select><IconBtn label={L('随便来一张', 'Surprise me')} onClick={lucky}><Shuffle /></IconBtn></div>}
    {saved.length ? list.length ? <Row key={`${by} ${q.trim()}`} list={list} start={start.current} keep={n => { memo.n = n; }} /> : <p className="note">{L('收藏里没有。', 'Not in your collection.')}</p> : <><p className="note"><Heart />{L('在专辑页点心形，唱片就会放到这里。', 'Tap the heart on an album and it will show up here.')}</p>{!open && !m && <p className="note move"><button className="text" onClick={() => setOpen(true)}><Import />{L('把 Discogs 上的收藏搬过来', 'Bring your collection from Discogs')}</button></p>}</>}
    {!big && played}{!saved.length && !recent.length && <Start />}</main>;
}
/** 打开别人发来的收藏（或者自己从另一台设备带过来的）：先看，想要再一次收下 */
export function Shared({ data }: { data: string }) {
  useTitle(L('分享的收藏', 'Shared collection')); const [list, setList] = useState<ShelfItem[]>(), fresh = useMemo(() => missing(list ?? []), [list]);
  useEffect(() => { let on = true; openShelf(data).catch(() => []).then(l => { if (on) setList(l); }); return () => { on = false; }; }, [data]);
  const label = L('全部加入我的收藏', 'Add all to my collection'), n = list?.length ?? 0;
  if (!list) return <main><Nav on="shelf" /></main>;
  return <main><Nav on="shelf" /><div className="topline"><h1 className="title">{L('分享的收藏', 'Shared collection')}</h1></div>
    {n ? <><div className="pick">{fresh.length > 0 && <button className="go" aria-label={label} title={label} onClick={() => { takeAll(list); location.hash = `${R}/shelf`; }}><HeartPlus /></button>}<span className="said">{fresh.length ? M(`${n} 张唱片`, `${n} record${n > 1 ? 's' : ''}`, `${n} 张 CD`, `${n} CD${n > 1 ? 's' : ''}`) + (fresh.length < n ? L(`，其中 ${n - fresh.length} 张你已经有了`, `, ${n - fresh.length} already in yours`) : '') : M(`${n} 张唱片，都在你的收藏里了`, `${n} record${n > 1 ? 's' : ''}, all in your collection already`, `${n} 张 CD，都在你的收藏里了`, `${n} CD${n > 1 ? 's' : ''}, all in your collection already`)}</span></div><Row list={list} /></>
      : <p className="note">{L('这个链接不完整，打不开。请对方重新发一次。', 'This link is incomplete. Ask for it to be sent again.')}</p>}</main>;
}
