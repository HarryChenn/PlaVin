import { titleOf } from '../catalog/named';
import type React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Album, Packaging, Pressing, VinylStyle } from '../catalog/types';
import type { ShelfItem } from '../catalog/shelf';
import { DIMS, dimsOf } from '../audio/groove';
import { bagged, bagOf, bagSize, bareOf, drawBagged } from '../scene/house';
import { drawCover, drawDiscIcon, drawFace, drawDiscPair, kraftSheet, loadArtFont } from '../scene/art';
import { L, M, tr } from '../i18n';
import { CD } from '../medium';
import { drawCaseIcon, drawCdIcon } from '../cd/icon';
import { slender } from '../cd/strip';
import { queueCover, spareCover, wants } from '../catalog';
import { discogsToken, dress } from '../catalog/discogs';
import { note, patience, pic } from '../pics';
import { pending, quickCover } from '../catalog/quick';
import { dropArt } from '../catalog/arts';
import { quadOf } from '../catalog/faces';
import { warpCss } from '../scene/warp';

/** 首页滚到了哪里：从专辑页退回来还在原处，点左上角的标志才回到顶上 */
export const place = { y: 0, /** 从歌曲点进专辑页的：是哪首 */ song: '', /** 从厂牌点进专辑页的：先看这一家出的那版 */ label: '', /** 在专辑页点了哪首：进唱机页后就放它 */ cue: undefined as { pid: string; side: number; track: number } | undefined };
/** 已经显示出来的封面：画胶的盘面就是这张图 */
const faces = new WeakMap<Album, HTMLImageElement>(), waiting = new Set<(a: Album) => void>();
/** seek：封面库里没有图时去 Apple 找一张；slow 用在长列表里，看得见的才排队慢慢问 */
type CoverProps = { a: Album; size?: number; url?: string; seek?: boolean | 'slow'; /** 哪一版：没有封面图时，装在厂牌纸袋里的照着画 */ p?: Pressing; /** 圆头像：没有图时画一张小唱片 */ round?: boolean };
/** 没有封面图时画一张。大图上的标芯要带字，画标芯的那份代码用到再取 */
const turn = new WeakMap<HTMLCanvasElement, object>();
async function paint(c: HTMLCanvasElement, size: number, a: Album, p?: Pressing, round = false) {
  const me = {}; turn.set(c, me); c.width = c.height = size; const g = c.getContext('2d')!, bag = p && bagged(a, p, false); if (round) return drawFace(g, size, a); if (!bag) return drawCover(g, size, a); drawBagged(g, size, a, p); if (size < 500 || !p.sides[0]) return;
  const u = p.labels?.[0], [m, real] = await Promise.all([import('../scene/label').catch(() => undefined), u ? tag(u) : undefined]); if (turn.get(c) === me && (real || m)) drawBagged(g, size, a, p, real ?? m!.drawLabel(a, p, p.sides[0]));
}
/** 真标芯的照片，裁成正方形。读不了像素，画出来看没问题 */
const tag = (u: string) => new Promise<HTMLCanvasElement | undefined>(ok => { const i = new Image(); i.onerror = () => ok(undefined); i.onload = () => { const c = document.createElement('canvas'), { naturalWidth: w, naturalHeight: h } = i, k = Math.min(w, h), q = quadOf(u) ?? [(w - k) / 2 / w, (h - k) / 2 / h, (w + k) / 2 / w, 0, 0, (h + k) / 2 / h]; c.width = c.height = 600; c.getContext('2d')!.drawImage(i, q[0] * w, q[1] * h, (q[2] - q[0]) * w, (q[5] - q[1]) * h, 0, 0, 600, 600); ok(c); }; i.src = u; });
export const Cover = (x: CoverProps) => x.a.source === 'archive' ? <Bag a={x.a} url={x.url} /> : <Art {...x} />;
/** 老唱片没有封面，是一只中间开孔的牛皮纸套，孔里露出真标芯的照片 */
function Bag({ a, url }: { a: Album; url?: string }) {
  const [bad, setBad] = useState<string[]>([]), src = [url, a.coverUrl].find(u => u && !bad.includes(u)); useEffect(kraftSheet, []);
  return <div className="cover bag"><span>{src && <img src={src} alt={L(`${titleOf(a)} 的标芯`, `${titleOf(a)} label`)} loading="lazy" onError={() => setBad(l => [...l, src])} />}</span></div>;
}
/** 在唱机上裁掉过背景的照片，别处也照着裁 */
function Cut({ src, quad, alt, bad }: { src: string; quad: number[]; alt: string; bad: () => void }) {
  const ref = useRef<HTMLDivElement>(null), [k, set] = useState(0); useLayoutEffect(() => { const o = new ResizeObserver(([e]) => set(e.contentRect.width / 600)); set(ref.current!.clientWidth / 600); o.observe(ref.current!); return () => o.disconnect(); }, []);
  return <div className="cover cut-out" ref={ref}><img src={src} alt={alt} loading="lazy" onError={bad} style={{ transform: `scale(${k}) ${warpCss(quad, 600)}` }} /></div>;
}
function Art({ a, size = 480, url, seek, p, round }: CoverProps) {
  dress(a); const /** 写明装纸袋的、只拍了标芯的，不拿专辑的图当它的封套；长列表里认封面，还是用图 */ bag = !!p && seek !== 'slow' && (p.bare || bagged(a, p, false) === 'said'), [waited, setWaited] = useState<Album>(), /** 整屏的封面地址正在一起取，先空着 */ hold = !bag && !url && waited !== a && pending(a), ref = useRef<HTMLCanvasElement>(null), img = useRef<HTMLImageElement>(null), [bad, setBad] = useState<string[]>([]), /** 迟迟没到的几张 */ [late, setLate] = useState<string[]>([]), [stand, setStand] = useState(''), [got, setGot] = useState(''), good = (bag ? [p.bagUrl] : [url, a.coverUrl, a.spareUrl]).filter(u => u && !bad.includes(u)), src = good.find(u => u === got || !late.includes(u!)) ?? good.at(-1), slow = !!src && src !== got && late.includes(src), alt = L(`${a.title} 封面`, `${a.title} cover`), [, redraw] = useState(0);
  useEffect(() => { if (!hold) return; let on = true; const go = () => { if (on) setWaited(a); }, t = setTimeout(go, 2500); void quickCover(a).then(go); return () => { on = false; clearTimeout(t); }; }, [hold, a]);
  useEffect(() => {
    const bare = (!src || slow) && !a.spareUrl; if (hold || bag || !seek || !bare && !(seek === 'slow' && !url && wants(a))) return; let on = true, leave = () => {}; const done = () => { if (on) redraw(n => n + 1); }; if (seek !== 'slow') { leave = spareCover(a, done); return () => { on = false; leave(); }; }
    const o = new IntersectionObserver(e => { leave(); if (e.some(x => x.isIntersecting)) leave = queueCover(a, done, !bare); }); const e = ref.current ?? img.current; if (e) o.observe(e); return () => { on = false; leave(); o.disconnect(); };
  }, [hold, bag, seek, !src, slow, a]);
  // 看得见了还迟迟不到（archive.org 常这样）：先画一张垫着，再去 Apple 找；哪张先到用哪张
  useEffect(() => {
    const e = img.current; if (!e || !src || src === got || slow) return; let t = 0; const o = new IntersectionObserver(l => { clearTimeout(t); if (l.some(x => x.isIntersecting)) t = window.setTimeout(() => { if (e.complete) return; note(src, false); setLate(l => [...l, src]); void loadArtFont(a.title + a.artist).then(() => { const c = document.createElement('canvas'); void paint(c, Math.min(size, 480), a, p, round); setStand(c.toDataURL('image/jpeg', 0.85)); }); }, patience(src)); });
    o.observe(e); return () => { clearTimeout(t); o.disconnect(); };
  }, [src, got, slow, a, size]);
  useEffect(() => { const c = ref.current; if (!c) return; let off = soon(c, () => void paint(c, size, a, p, round)), on = true; void loadArtFont(a.title + a.artist + (p?.label ?? '')).then(() => { if (on) off = soon(c, () => void paint(c, size, a, p, round)); }); return () => { on = false; off(); }; }, [a, size, src, p]);
  if (hold) return <div className="cover" role="img" aria-label={alt} />; const quad = src && !round && quadOf(src); if (quad) return <Cut src={src} quad={quad} alt={alt} bad={() => setBad(l => [...l, src])} />;
  return src ? <img ref={img} className="cover" src={src} alt={alt} loading="lazy" style={slow && stand ? { background: `url(${stand}) center/cover`, color: 'transparent' } : undefined} onLoad={e => { note(src, true); setGot(src); if (!bag && !faces.has(a)) { faces.set(a, e.currentTarget); waiting.forEach(f => f(a)); } }} onError={() => { dropArt(src); setBad(l => [...l, src]); }} /> : <canvas ref={ref} className="cover" role="img" aria-label={alt} />;
}
/** 画的封面、小唱片图标：快滚到了才画，一帧画几张就让出来。首页一下露出几十张，一口气画完，慢的手机要卡一两秒 */
const jobs = new Map<Element, () => void>(), near = new Set<Element>(); let eye: IntersectionObserver | undefined, busy = 0;
const work = () => { busy = 0; const end = performance.now() + 8; for (const e of near) { const f = jobs.get(e); near.delete(e); jobs.delete(e); eye?.unobserve(e); f?.(); if (performance.now() > end) break; } if (near.size) busy = requestAnimationFrame(work); };
function soon(e: Element, f: () => void) {
  eye ??= new IntersectionObserver(l => { for (const x of l) if (x.isIntersecting && jobs.has(x.target)) near.add(x.target); else near.delete(x.target); if (near.size && !busy) busy = requestAnimationFrame(work); }, { rootMargin: '300px' });
  jobs.set(e, f); eye.unobserve(e); eye.observe(e); return () => { jobs.delete(e); near.delete(e); eye!.unobserve(e); };
}
/** 版本的小图：黑胶按胶色画，CD 画读取面，版本格子上（pair）画盒子 */
export const DiscIcon = (x: { p: Pressing; a: Album; size?: number; pair?: boolean }) => !CD ? <WaxIcon {...x} /> : x.pair ? <CaseIcon p={x.p} a={x.a} /> : <CdIcon {...x} />;
function CaseIcon({ p, a }: { p: Pressing; a: Album }) {
  const ref = useRef<HTMLCanvasElement>(null), [face, setFace] = useState<HTMLImageElement>(); useEffect(() => { const f = (x: Album) => { if (x === a) setFace(faces.get(a)); }; f(a); waiting.add(f); return () => { waiting.delete(f); }; }, [a]);
  useEffect(() => { const c = ref.current!, w = 264, h = 180; c.width = w; c.height = h; let on = true; const draw = (i?: HTMLImageElement) => { const g = c.getContext('2d')!; g.clearRect(0, 0, w, h); g.drawImage(drawCaseIcon(w, h, p.cd, i, !!p.obi && /\bobi\b/i.test(p.notes ?? '')), 0, 0); }; draw(face); /* 要读像素才认得出留白 */ if (face && p.cd?.case === 'snap') void pic(face.currentSrc).then(i => { if (i && on) draw(i); }); return () => { on = false; }; }, [p, face]); return <span className="pack"><canvas ref={ref} /></span>;
}
function CdIcon({ p, size = 56 }: { p: Pressing; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null), { gold, small } = p.cd ?? {}; useEffect(() => { const c = ref.current!, s = size * 2; return soon(c, () => { c.width = c.height = s; c.getContext('2d')!.drawImage(drawCdIcon(s, p.cd), 0, 0); }); }, [gold, size]); const w = small ? size * 0.72 : size; return <span className="disc-icon" style={{ width: size, height: size }}><canvas ref={ref} style={{ width: w, height: w }} /></span>;
}
function WaxIcon({ p, a, size = 56, pair }: { p: Pressing; a: Album; size?: number; pair?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), look = p.look, pic = [look, ...p.looks ?? []].some(l => l.style === 'picture'), [face, setFace] = useState<HTMLImageElement>();
  useEffect(() => { if (!pic) return; const f = (x: Album) => { if (x === a) setFace(faces.get(a)); }; f(a); waiting.add(f); return () => { waiting.delete(f); }; }, [a, pic]);
  useEffect(() => { const c = ref.current!, s = size * 2; return soon(c, () => { c.width = c.height = s; c.getContext('2d')!.drawImage((pair ? drawDiscPair : drawDiscIcon)(s, p, a, pic ? face : undefined), 0, 0); }); }, [p, look, a, size, pair, pic, face]);
  const w = dimsOf(p).far / DIMS[12].radius, k = w < 0.57 ? 0.64 - (0.57 - w) * 0.6 : Math.max(0.64, w); return <span className={p.shape ? 'disc-icon cut' : 'disc-icon'} style={{ width: size, height: size }}><canvas ref={ref} style={{ width: size * k, height: size * k }} /></span>;
}
const STYLE: Record<VinylStyle, [string, string]> = { black: ['黑胶', 'Black'], solid: ['纯色', 'Solid'], translucent: ['半透明', 'Translucent'], clear: ['透明', 'Clear'], marble: ['大理石纹', 'Marble'], splatter: ['泼溅', 'Splatter'], swirl: ['漩涡', 'Swirl'], half: ['双拼', 'Split'], tri: ['三色', 'Tri-color'], colorInColor: ['套色', 'Color in color'], smoke: ['烟雾', 'Smoke'], picture: ['画胶', 'Picture disc'], glow: ['夜光', 'Glow'], galaxy: ['星云', 'Galaxy'], merge: ['交融', 'Merge'], pinwheel: ['风车', 'Pinwheel'], burst: ['放射', 'Burst'], quad: ['四拼', 'Quad'], sides: ['两面异色', 'A-side/B-side'] };
const PLAIN: Record<string, [string, string]> = { white: ['白色', 'white'], black: ['黑色', 'black'], brown: ['棕色', 'brown'], kraft: ['牛皮纸', 'kraft'], red: ['红色', 'red'], blue: ['蓝色', 'blue'], green: ['绿色', 'green'], yellow: ['黄色', 'yellow'], orange: ['橙色', 'orange'], pink: ['粉色', 'pink'], grey: ['灰色', 'grey'] };
const PACK: Record<Packaging, [string, string]> = { single: ['单封套', 'Single sleeve'], gatefold: ['折门封套', 'Gatefold'], paper: ['开窗纸套', 'Paper sleeve'], box: ['盒装', 'Box set'] };
export const styleName = (s: VinylStyle) => L(...STYLE[s]), /** 装在厂牌纸袋里的写纸套；只是照年代和国家猜的不写 */ packOf = (a: Album, p: Pressing) => { const b = bagged(a, p, false), c = b && bareOf(bagOf(p), p.size); if (b === 'likely') return ''; if (!c) return L(...PACK[b ? 'paper' : p.packaging]); const cut = bagSize(p).r > 0, [zh, en] = PLAIN[c] ?? PLAIN.white; return L(cut ? `${zh}开窗纸套` : `素面${zh.replace('色', '')}封套`, `Plain ${en} ${cut ? 'die-cut ' : ''}sleeve`); };
export { rpmText } from '../scene/turntables';
/** 一排横着翻的封面：停下来总是整张，后面还有就在边上给个箭头，点一下翻一屏 */
export function Strip({ n, name, children }: { n: number; name?: string; children: React.ReactNode }) {
  const list = useRef<HTMLUListElement>(null), [more, setMore] = useState([false, false]);
  const look = () => { const e = list.current; if (!e) return; const l = e.scrollLeft > 4, r = e.scrollLeft < e.scrollWidth - e.clientWidth - 4; setMore(m => m[0] === l && m[1] === r ? m : [l, r]); };
  useEffect(() => { look(); const o = new ResizeObserver(look); o.observe(list.current!); return () => o.disconnect(); }, [n]);
  const turn = (d: number) => { const e = list.current!; e.scrollBy({ left: d * (e.clientWidth - 16), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  return <div className="reel"><ul ref={list} className={name} onScroll={look}>{children}</ul>{more[0] && <button className="turn prev" aria-label={L('往前翻', 'Previous')} onClick={() => turn(-1)}><i><ChevronLeft /></i></button>}{more[1] && <button className="turn next" aria-label={L('往后翻', 'Next')} onClick={() => turn(1)}><i><ChevronRight /></i></button>}</div>;
}
/** 长列表看到哪里画到哪里：先画 step 个，底下那条线快露出来时再多画一截 */
export function useMore(total: number, step = 48, start = step): [n: number, end: React.RefObject<HTMLDivElement | null>] {
  const [n, setN] = useState(start), end = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = end.current; if (!el || n >= total) return; const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) setN(k => k + step); }, { rootMargin: '1400px' }); o.observe(el); return () => o.disconnect(); }, [total, n]); return [n, end];
}
const albums = new Map<string, Album>();
/** 收藏里的一张当专辑用。同一张每次给同一份，重画时封面不用再认一遍 */
export function albumOf(x: ShelfItem): Album { const k = [x.src, x.id, x.pid, x.coverUrl, x.spareUrl].join('\n'); let a = albums.get(k); if (!a) { if (albums.size > 4000) albums.clear(); albums.set(k, a = { ...x, source: x.src, year: '', genre: '', pressings: [] } as Album); } return a; }
/** 没取到的，网一通自己再取 */
export const useOnline = (on: boolean, f: () => void) => useEffect(() => { if (!on) return; addEventListener('online', f); return () => removeEventListener('online', f); }, [on]);
export function errText(e: unknown) {
  // 断网、超时在各家浏览器里的说法都不一样
  const said = e instanceof Error ? e.message : '', m = /fetch|network|load failed|timed? ?out|connection/i.test(said) ? '断网' : said;
  return m === '要 token' ? M('免登录的数据库里没有这张唱片的资料。它在 Discogs 上有，连接后就能看版本和播放。', 'The open databases have no data for this record. Discogs does; connect it to see pressings and play it.', '免登录的数据库里没有这张 CD 的资料。它在 Discogs 上有，连接后就能看版本和播放。', 'The open databases have no data for this CD. Discogs does; connect it to see versions and play it.') : m === 'HTTP 401' ? L('Discogs 没有接受这个 token，请检查后重新填写。', 'Discogs did not accept this token. Check it and try again.') : m === 'HTTP 503' || m === 'HTTP 429' ? L('数据库那边请求太多，等几秒再试。', 'The database is busy. Wait a few seconds and try again.') : m.startsWith('HTTP') ? L(`数据库返回了错误（${m}），稍后再试。`, `The database returned an error (${m}). Try again later.`) : m === '断网' ? M('连不上数据库。检查网络，或先放“精选”里的唱片。', 'Could not reach the database. Check your connection, or stay with Picks for now.', '连不上数据库，检查一下网络。', 'Could not reach the database. Check your connection.') : tr(m) || L('出错了', 'Something went wrong');
}
export function IconBtn({ label, on, children, ...x }: { label: string; on?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) { return <button className="ic" aria-label={label} title={label} aria-pressed={on} {...x}>{children}</button>; }

/** 短冊的封面夹在方图正中、两边留白的：只露中间那一条 */
const narrow = (e: React.SyntheticEvent) => { const i = e.target as HTMLImageElement; if (i.tagName !== 'IMG') return; const u = i.currentSrc; delete i.dataset.strip; void pic(u).then(x => { if (x && i.currentSrc === u && slender(x)) i.dataset.strip = ''; }); };
/** 封套里露出半张唱片；胶色跟着版本走 */
export function Sleeve({ a, p, out = 0, size = 480, seek }: { a: Album; p?: Pressing; out?: number; size?: number; seek?: boolean | 'slow' }) {
  // CD 装在塑料盒里：左边一条带齿的合页，封面嵌在盒盖里；纸做的包装就是一张封面
  if (CD) { const kind = p?.cd?.case ?? 'jewel', box = /^(jewel|slim|fat)$/.test(kind); return <div className={`sleeve cdcase k-${kind}${box ? ' plastic' : ''}`} style={{ '--out': out } as React.CSSProperties}>{p && <DiscIcon p={p} a={a} size={size / 2} />}<div className="shell" onLoadCapture={kind === 'snap' ? narrow : undefined}><Cover a={a} size={size} url={p?.coverUrl} seek={seek} p={p} /></div></div>; }
  return <div className="sleeve" style={{ '--out': out } as React.CSSProperties}>{p && <DiscIcon p={p} a={a} size={size / 2} />}<Cover a={a} size={size} url={a.source === 'archive' ? p?.sides[0]?.label : p?.coverUrl} seek={seek} p={p} /></div>;
}
/** Discogs 的 token 是可选的：不填也能找、能放，填了版本更全、有胶色 */
export function Token({ onChange }: { onChange: () => void }) {
  const [open, setOpen] = useState(false), [v, setV] = useState(''), has = !!discogsToken.get(), save = (t: string) => { discogsToken.set(t); setV(''); setOpen(false); onChange(); };
  if (!open) return <p>{has ? M('已连接 Discogs，版本、曲目和封面从那里取。', 'Connected to Discogs for pressings, tracks and covers.', '已连接 Discogs，每一版的封面和照片从那里取。', 'Connected to Discogs for the cover and photos of each version.') : M('连接 Discogs 后，还能看到每一版自己的封面。', 'Connect Discogs to see the cover of each pressing.', '连接 Discogs 后，还能看到每一版自己的封面。', 'Connect Discogs to see the cover of each version.')} <button className="text" onClick={() => setOpen(true)}>{has ? L('更换 token', 'Change token') : L('连接 Discogs', 'Connect Discogs')}</button>{has && <> <button className="text" onClick={() => save('')}>{L('断开', 'Disconnect')}</button></>}</p>;
  return <form className="token" onSubmit={e => { e.preventDefault(); if (v.trim()) save(v); }}><label htmlFor="tok">{L('Discogs 个人 token', 'Discogs personal token')}</label><div><input id="tok" type="password" value={v} onChange={e => setV(e.target.value)} autoComplete="off" autoFocus /><button className="primary">{L('保存', 'Save')}</button></div><p>{L('在 ', 'Create one at ')}<a href="https://www.discogs.com/settings/developers" target="_blank" rel="noreferrer">discogs.com/settings/developers</a>{L(' 里生成，要有 Discogs 账号。只存在这台设备上。', '. You need a Discogs account. It stays on this device.')}</p></form>;
}

/** 房间和唱机还没搬好时挡在前面的幕布 */
/** 等模型时转着的小唱片，外面一圈是搬到了几成 */
export const Moving = ({ done, part = 0 }: { done?: boolean; part?: number }) => <div className={`moving${CD ? ' cd' : ''}${done ? ' done' : ''}`} aria-hidden={done}><div><i /><svg viewBox="0 0 92 92" aria-hidden><circle cx="46" cy="46" r="44" stroke="#ddd5c7" /><circle cx="46" cy="46" r="44" pathLength="1" stroke="#2b2824" strokeDasharray="1" style={{ strokeDashoffset: 1 - part }} /></svg></div><p>{M('正在搬唱机…', 'Setting up the turntable…', '正在搬 CD 机…', 'Setting up the CD player…')}</p></div>;
/** 手机键盘盖住多高，列表底下就多留多高（样式里的 --kb） */
export const useKeyboard = () => useEffect(() => { const v = window.visualViewport, e = document.documentElement.style; if (!v) return; const f = () => e.setProperty('--kb', `${Math.max(0, Math.round(innerHeight - v.height - v.offsetTop))}px`); f(); v.addEventListener('resize', f); v.addEventListener('scroll', f); return () => { v.removeEventListener('resize', f); v.removeEventListener('scroll', f); e.removeProperty('--kb'); }; }, []);
