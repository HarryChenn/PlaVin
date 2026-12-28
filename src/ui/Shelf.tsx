import { artistOf, titleOf } from '../catalog/named';
import { Check, Heart, HeartPlus, Import, Search, Share, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { countryName } from '../catalog/country';
import { loadCovers } from '../catalog/apple';
import { picks } from '../catalog/picks';
import { sift } from '../catalog/seek';
import { endMove, moveIn, useMove } from '../catalog/move';
import { inLink, item, missing, openShelf, packShelf, readShelf, takeAll, type ShelfItem } from '../catalog/shelf';
import { lookText } from '../catalog/terms';
import type { Album } from '../catalog/types';
import { L } from '../i18n';
import { albumOf, IconBtn, Nav, Sleeve, useMore } from './bits';
import { useTitle } from './media';
// 只替前几张找备用封面，Apple 那边一分钟只让问二十来次
/** 点开先到专辑页，停在收藏的那个版本上。收藏的是哪一版要看得出来：彩胶露一点边，写上颜色 */
const tint = (x: ShelfItem) => { const l = x.pressing?.look; return l && l.style !== 'black' && x.src !== 'archive' ? lookText(l.text, true) : ''; };
function Row({ list }: { list: ShelfItem[] }) {
  const [n, end] = useMore(list.length), /** 同一张专辑收了几版的，写上是哪一版 */ many = useMemo(() => { const c = new Map<string, number>(); for (const x of list) c.set(x.id, (c.get(x.id) ?? 0) + 1); return c; }, [list]), which = (x: ShelfItem) => many.get(x.id)! > 1 && x.pressing ? [countryName(x.pressing.country), x.pressing.year.slice(0, 4)].filter(Boolean).join(' ') : '';
  return <><ul className="crate">{list.slice(0, n).map((x, i) => { const a = albumOf(x); return <li key={x.src + x.id + x.pid}><a href={`#/album/${x.src}/${encodeURIComponent(x.id)}/${encodeURIComponent(x.pid)}`}><Sleeve a={a} p={x.pressing} out={tint(x) ? 0.28 : 0} seek={i < 8 || 'slow'} /><strong>{titleOf(x)}</strong><span>{[artistOf(x.artist), which(x), tint(x)].filter(Boolean).join(' · ')}</span></a></li>; })}</ul><div ref={end} /></>;
}
/** 收藏的链接：手机上叫出系统的分享，电脑上复制。链接要先备好，点下去那一刻才来得及复制 */
function Send({ list }: { list: ShelfItem[] }) {
  const [url, setUrl] = useState(''), /** 链接还没压好时按钮先占着位置；压不了的浏览器不给 */ [no, setNo] = useState(false), pack = async () => `${location.href.split('#')[0]}#/shelf/${await packShelf(list)}`, [ok, setOk] = useState(false), n = inLink(list), label = n < list.length ? L(`分享收藏的链接（最近的 ${n} 张）`, `Share a link to the latest ${n} records`) : L('分享收藏的链接', 'Share a link to this collection');
  useEffect(() => { let on = true; pack().then(s => { if (on) setUrl(s); }, () => { if (on) setNo(true); }); return () => { on = false; }; }, [list]);
  useEffect(() => { if (!ok) return; const t = setTimeout(() => setOk(false), 2600); return () => clearTimeout(t); }, [ok]);
  const go = async () => { const to = url || await pack(); if (navigator.share && matchMedia('(pointer:coarse)').matches) return void navigator.share({ title: L('我的黑胶收藏', 'My vinyl collection'), url: to }).catch(() => {}); void navigator.clipboard.writeText(to).then(() => setOk(true), () => prompt(label, to)); };
  return <>{!no && <IconBtn label={label} onClick={() => void go()}>{ok ? <Check /> : <Share />}</IconBtn>}<span className="said" role="status">{ok && L('链接已复制', 'Link copied')}</span></>;
}
/** 还什么都没有的时候，摆几张好看的彩胶，点进去就能收 */
function Start() { const [l, setL] = useState<ShelfItem[]>([]); useEffect(() => { let on = true; const show = (all: Album[]) => { if (on) setL(all.flatMap(a => { const p = a.pressings.find(x => x.id === a.star) ?? a.pressings.find(x => x.look.style !== 'black'); return p ? [item(a, p)] : []; }).slice(0, 8)); }; picks().then(all => { show(all); return loadCovers(all).then(() => show(all)); }).catch(() => {}); return () => { on = false; }; }, []); return l.length > 0 && <><h2 className="sub">{L('从这几张开始', 'Start with one of these')}</h2><Row list={l} /></>; }
/** 从 Discogs 搬收藏：怎么导出、搬到第几张、哪些没搬来 */
function Bring({ open, close }: { open: boolean; close: () => void }) {
  const m = useMove(), pick = useRef<HTMLInputElement>(null), n = (x: number, one: string, many = one + 's') => `${x} ${x === 1 ? one : many}`; if (!open && !m) return null;
  const how = !m || m.bad, said = m && !m.busy && !m.bad && [L(`搬来 ${m.added} 张。`, `${n(m.added, 'record')} added.`), m.had && L(`${m.had} 张本来就有。`, `${m.had} already here.`), m.other && L(`${m.other} 张不是黑胶，没有搬。`, `${m.other} not vinyl, skipped.`), m.failed && L(`${m.failed} 张没有取到，再选一次文件就接着搬。`, `${m.failed} did not load. Choose the file again to continue.`), m.full && L('这台设备上存不下更多了。', 'This device has no room for more.'), m.lost.length && L(`${m.lost.length} 张没有找到：`, `${m.lost.length} not found:`)].filter(Boolean).join(L('', ' '));
  return <section className="bring" aria-label={L('从 Discogs 搬来收藏', 'Import from Discogs')}>
    {how ? <><p>{L('在 Discogs 的', 'On the Discogs ')}<a href="https://www.discogs.com/users/export" target="_blank" rel="noreferrer">{L('导出页', 'export page')}</a>{L('选 Collection，点 Request Data Export，把下载到的文件选进来', ', choose Collection and click Request Data Export. Choose the downloaded file here')}{!matchMedia('(pointer:coarse)').matches && L('，或者拖到这一页', ', or drop it on this page')}{L('。文件只在这台设备上读，不上传。', '. It is read on this device and never uploaded.')}</p>
      {m?.bad && <p className="bad" role="alert">{L('这个文件不是 Discogs 导出的收藏，里面没有 release_id 这一列。', 'This is not a Discogs collection export: it has no release_id column.')}</p>}
      <button className="primary" onClick={() => pick.current?.click()}>{L('选文件', 'Choose file')}</button><input ref={pick} type="file" accept=".csv,.zip,text/csv,application/zip" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void moveIn(f); }} /></>
      : m.busy ? <><p role="status">{m.total ? L(`正在找第 ${Math.min(m.done + 1, m.total)} 张，共 ${m.total} 张。找到的已经在下面，可以先去听。`, `Finding ${Math.min(m.done + 1, m.total)} of ${m.total}. Records appear below as they are found; feel free to go and play one.`) : L('正在读文件…', 'Reading the file…')}</p><progress max={m.total || 1} value={m.done} aria-label={L('进度', 'Progress')} /></>
      : <><p role="status">{said}</p>{m.lost.length > 0 && <ul>{m.lost.map(x => <li key={x.id}><a href={`https://www.discogs.com/release/${x.id}`} target="_blank" rel="noreferrer">{x.artist} · {x.title}</a></li>)}</ul>}</>}
    <IconBtn label={m?.busy ? L('停下', 'Stop') : L('关闭', 'Close')} onClick={() => { endMove(); close(); }}><X /></IconBtn></section>;
}
export function Shelf() {
  useTitle(L('收藏', 'Collection')); const m = useMove(), [saved, setSaved] = useState(() => readShelf('saved')), [recent] = useState(() => readShelf('recent')), [open, setOpen] = useState(false), [q, setQ] = useState(''), bring = L('从 Discogs 搬来收藏', 'Import from Discogs');
  /* 已经在列的沿用原来那份，封面不用重画 */ useEffect(() => { if (m?.added) setSaved(old => { const k = (x: ShelfItem) => `${x.src}/${x.id}/${x.pid}`, had = new Map(old.map(x => [k(x), x])); return readShelf('saved').map(x => had.get(k(x)) ?? x); }); }, [m?.added]);
  const list = useMemo(() => sift(saved, q), [saved, q]);
  return <main onDragOver={e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } }} onDrop={e => { const f = e.dataTransfer.files[0]; if (f) { e.preventDefault(); setOpen(true); void moveIn(f); } }}><Nav on="shelf" /><div className="topline"><h1 className="title">{L('收藏', 'Collection')}</h1>{saved.length > 0 && <Send list={saved} />}<IconBtn label={bring} aria-expanded={open || !!m} onClick={() => setOpen(x => !x)}><Import /></IconBtn></div>
    <Bring open={open} close={() => setOpen(false)} />
    {saved.length > 24 && <label className="sift"><Search /><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={L(`在 ${saved.length} 张里找`, `Search ${saved.length} records`)} aria-label={L('在收藏里找', 'Search your collection')} /></label>}
    {saved.length ? list.length ? <Row key={q.trim()} list={list} /> : <p className="note">{L('收藏里没有。', 'Not in your collection.')}</p> : <><p className="note"><Heart />{L('在专辑页点心形，唱片就会放到这里。', 'Tap the heart on an album and it will show up here.')}</p>{!open && !m && <p className="note move"><button className="text" onClick={() => setOpen(true)}><Import />{L('把 Discogs 上的收藏搬过来', 'Bring your collection from Discogs')}</button></p>}</>}
    {recent.length > 0 && !q.trim() && <><h2 className="sub">{L('最近播放', 'Recently played')}</h2><Row list={recent} /></>}{!saved.length && !recent.length && <Start />}</main>;
}
/** 打开别人发来的收藏（或者自己从另一台设备带过来的）：先看，想要再一次收下 */
export function Shared({ data }: { data: string }) {
  useTitle(L('分享的收藏', 'Shared collection')); const [list, setList] = useState<ShelfItem[]>(), fresh = useMemo(() => missing(list ?? []), [list]);
  useEffect(() => { let on = true; openShelf(data).catch(() => []).then(l => { if (on) setList(l); }); return () => { on = false; }; }, [data]);
  const label = L('全部加入我的收藏', 'Add all to my collection'), n = list?.length ?? 0;
  if (!list) return <main><Nav on="shelf" /></main>;
  return <main><Nav on="shelf" /><div className="topline"><h1 className="title">{L('分享的收藏', 'Shared collection')}</h1></div>
    {n ? <><div className="pick">{fresh.length > 0 && <button className="go" aria-label={label} title={label} onClick={() => { takeAll(list); location.hash = '#/shelf'; }}><HeartPlus /></button>}<span className="said">{fresh.length ? L(`${n} 张唱片`, `${n} record${n > 1 ? 's' : ''}`) + (fresh.length < n ? L(`，其中 ${n - fresh.length} 张你已经有了`, `, ${n - fresh.length} already in yours`) : '') : L(`${n} 张唱片，都在你的收藏里了`, `${n} record${n > 1 ? 's' : ''}, all in your collection already`)}</span></div><Row list={list} /></>
      : <p className="note">{L('这个链接不完整，打不开。请对方重新发一次。', 'This link is incomplete. Ask for it to be sent again.')}</p>}</main>;
}
