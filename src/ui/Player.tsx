import { CD, R } from '../medium';
import { machineOf } from '../cd/names';
import { shellOf } from '../cd/case';
import { CdStage } from '../cd/stage';
import { trackNo } from '../cd/words';
import { knownBack } from '../catalog/back';
import { scansOf } from '../cd/scans';
import { facesOf, pickOf, spreads } from '../catalog/faces';
import { flushSync } from 'react-dom';
import { artistOf, otherSong, songOf, titleOf } from '../catalog/named';
import type React from 'react';
import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { Armchair, ChevronLeft, ExternalLink, Heart, Images, Library, Lightbulb, Link2, ListMusic, MonitorPlay, Music, Play, Plus, Repeat, Repeat1, RotateCw, Search, Shuffle, SkipForward, Square, SwitchCamera, Unlink, Volume2, X } from 'lucide-react';
import { getAlbum, getPressing, leadOf, queueCover, type Source } from '../catalog';
import { fold, loadAll, state as all } from '../catalog/all';
import { type Found, searchAll, ready, sift } from '../catalog/seek';
import { plainAsk } from '../catalog/plain';
import type { Album, Pressing, Track } from '../catalog/types';
import { Faces } from './Faces';
import { Head } from './Head';
import { loadCovers, loadPreviews, untitled } from '../catalog/apple';
import { picks } from '../catalog/picks';
import { audioOnly, filesIn, lengthOf, listFrom, planFiles, restoreAudio, saveAudio, saveList, saveLong, spread } from '../catalog/localAudio';
import { fetchFull } from '../catalog/old';
import { addRecent, homeOf, isSaved, onWall, readShelf, renew, type ShelfItem, toggleSaved } from '../catalog/shelf';
import { deepVideos, plain } from '../catalog/deep';
import { linkOf, searchFor, setLink, videoIn, withLinks } from '../catalog/linked';
import { fmt } from '../audio/groove';
import { consent } from '../audio/tube';
import { Stage, type Cue, type StageState, type View } from '../scene/stage';
import { carried, carry, fetchModels } from '../scene/models';
import { deckName, turntable } from '../scene/turntables';
import { ROOMS, roomSays, roomSound, savedRoom, type RoomSpec } from '../scene/rooms';
import { roomTiles } from '../scene/room';
import { GEAR, gearTiles } from '../scene/gear';
import { caa } from '../catalog/all';
import { nobody, tongues } from '../catalog/words';
import { L, M, tr, useLang } from '../i18n';
import { useMedia } from './media';
import { albumOf, Cover, errText, IconBtn, Moving, place, rpmText, Strip, useKeyboard, useMore, useOnline } from './bits';
import { saidOf } from './Finder';
import { ScanBtn } from './Scan';
import { leave, settle } from './trail';
import { frontOf, pic } from '../pics';
import { quickCover } from '../catalog/quick';
import { type Row, rowLink, rowName, rowsFor } from './Others';

const VIEWS: Partial<Record<View, [zh: string, en: string]>> = { auto: ['自动', 'Auto'], low: ['平视', 'Eye level'], top: ['俯视', 'Top'], needle: CD ? ['显示屏', 'Display'] : ['唱针', 'Needle'], disc: ['碟面', 'Disc'], case: ['盒子', 'Case'], hifi: ['音响', 'Hi-fi'], room: ['房间', 'Room'] };
/** 一个视角的小图：打开菜单时当场拍一张 */
function Glimpse({ st, v }: { st: Stage; v: View }) { const c = useRef<HTMLCanvasElement>(null), [ok, set] = useState(false); useEffect(() => st.glimpse(v, c.current!, () => set(true)), [st, v]); const tall = innerHeight > innerWidth * 1.2; return <canvas ref={c} width={tall ? 180 : 270} height={tall ? 280 : 190} className={ok ? 'ok' : ''} aria-hidden />; }
/** 打开面板时，正用着的那套在下面没露出来，就滚到它 */
const reveal = (ul: HTMLElement | null) => { const box = ul?.closest('.panel'), on = ul?.querySelector('[aria-pressed=true]'); if (box && on) { const d = on.getBoundingClientRect().bottom + 12 - box.getBoundingClientRect().bottom; if (d > 0) box.scrollTop += d; } };
const THUMB = import.meta.glob<string>('./rooms/*.webp', { eager: true, query: '?url', import: 'default' });
const spinText = (r: number) => L(`${rpmText(r)} 转`, `${rpmText(r)} rpm`);

/** 还没进唱机页就先把模型取下来 */
function Haul({ done }: { done: boolean }) { const [part, set] = useState(0); useEffect(() => { if (done) return set(1); const t = setInterval(() => set(carried()), 150); return () => clearInterval(t); }, [done]); return <Moving done={done} part={part} />; }
const fetched = new Set<string>(), peek = (r: RoomSpec) => { if (fetched.has(r.id)) return; fetched.add(r.id); const tiles = [...new Set([...roomTiles(r), ...gearTiles(GEAR[r.id])])]; return CD ? fetchModels('', r.id, tiles, 'cd-' + machineOf(r.deck).id) : fetchModels(r.deck, r.id, tiles); };
export const warm = () => peek(savedRoom());

export default function Player({ src, id, pid }: { src: Source; id: string; pid: string }) {
  useLang();
  const host = useRef<HTMLDivElement>(null), [st, setSt] = useState<Stage | null>(null), [a, setA] = useState<Album>(), [p, setP] = useState<Pressing>(), [s, setS] = useState<StageState>(), [err, setErr] = useState(''), [seek, setSeek] = useState(false), /** 封底找过了的那一版 */ [sought, setSought] = useState(''), [lost, setLost] = useState(false), [part, setPart] = useState(0), [again, setAgain] = useState(0), [panel, setPanel] = useState<'' | 'tracks' | 'table' | 'crate' | 'views' | 'faces'>(''), [msg, setMsg] = useState(''), [store, setStore] = useState(''), [ready, setReady] = useState(false), [full, setFull] = useState(consent.get), [vids, setVids] = useState(0), [open, setOpen] = useState(false), tube = useRef<HTMLDivElement>(null), found = useRef<Awaited<ReturnType<typeof deepVideos>>>(undefined);
  // 房间和唱机只搭一次；换唱片时留着，只换手里那张
  useEffect(() => {
    let on = true, x: Stage; carry(); try { x = CD ? new CdStage(host.current!) : new Stage(host.current!); } catch { setErr(L('这个浏览器打不开 3D（WebGL）。换一个浏览器，或打开硬件加速。', 'This browser cannot show 3D (WebGL). Try another browser or turn on hardware acceleration.')); return; }
    setSt(x); if (import.meta.env.DEV || location.search.includes('debug')) (window as unknown as { stage: Stage }).stage = x; const un = x.subscribe(v => { if (on) setS(v); });
    return () => { on = false; un(); x.dispose(); setSt(null); };
  }, []);
  useOnline(!!err && !!st, () => setAgain(n => n + 1));
  // 收藏挂在唱机后面的墙上：点一下心形，墙上马上多一张或少一张；点墙上哪张就换哪张
  const [typing, setTyping] = useState(false), [kept, setKept] = useState(0); useEffect(() => { if (!st) return; st.wall.hang(onWall(readShelf('saved'))); }, [st, kept]);
  useEffect(() => { if (!st) return; st.seekCover = seekCover; st.onWall = x => { location.hash = `${R}/play/${x.src}/${encodeURIComponent(x.id)}/${encodeURIComponent(x.pid)}`; }; }, [st]);
  const want = useRef<typeof place.cue>(undefined);
  useEffect(() => {
    if (!st) return; let on = true; const x = st, quit = new AbortController(); setPart(0); setErr(''); setStore(''); setMsg(''); setReady(false); setSeek(false); setLost(false); setVids(0);
    // 在专辑页点了某一首进来的：直接上唱机，针落到那首
    if (place.cue) want.current = place.cue; place.cue = undefined; const cue = want.current?.pid === pid ? want.current : undefined, start = (pr: Pressing) => { want.current = undefined; if (cue && pr.sides[cue.side]?.tracks[cue.track]) void x.playAt(cue.side, cue.track, true); };
    (async () => {
      let gone = false; const get = async () => { const al = await getAlbum(src, id, again > 0); /* 旧链接里的那一版，资料里可能已经合并或删掉了：换成打开专辑页时先选的那一版，地址也跟着改 */ gone = !al.guess && !al.pressings.some(x => x.id === pid) && al.pressings.length > 0; const to = gone ? leadOf(al).id : pid; if (gone && on) settle(`${R}/play/${src}/${encodeURIComponent(id)}/${encodeURIComponent(to)}`); return [al, await getPressing(al, to, 2500)] as const; }, told = () => { if (gone) x.say(M('链接里的那一版已经不在资料里，换成了这张的另一版', 'The pressing in this link is no longer listed, so this is another pressing of the same record', '链接里的那一版已经不在资料里，换成了这张的另一版', 'The version in this link is no longer listed, so this is another version of the same CD'), 6); }, [[al, pr]] = await Promise.all([get(), x.away()]); if (!on) return; if (!pr.coverUrl) await Promise.race([quickCover(al), new Promise(r => setTimeout(r, 1500))]); if (!on) return; void pic(frontOf(al, pr)); const art = al.source === 'picks' ? Promise.race([picks().then(loadCovers), new Promise(r => setTimeout(r, 3500))]) : null; await restoreAudio(`${src}/${id}`, pr, untitled(pr)).catch(() => {}); await art; if (!on) return; setA(al); setP(pr); setReady(false); addRecent(al, pr); if (renew(al, pr)) setKept(n => n + 1); /* 封套、侧标、标芯上印这一版自己的名字 */ const own = pr.title && pr.title !== al.title ? { ...al, title: pr.title } : al; setSeek(true);
      if (al.source === 'archive') {
        x.coming = true; const full = (async () => { for (const [i, sd] of pr.sides.entries()) for (const [j, t] of sd.tracks.entries()) if (t.full && !t.audioUrl) { setPart(0); const u = await fetchFull(t, k => { if (on) setPart(k); }, quit.signal); if (!on) return; x.setTrackAudio(i, j, u); } })().then(() => true, () => false);
        await x.load(own, pr); if (!on) return; setS(x.state()); setReady(true); told(); start(pr); const ok = await full; if (!on) return; x.coming = false; setSeek(false); setLost(!ok); return;
      }
      x.coming = true; const clips = loadPreviews(al, pr).catch(() => null), songs = pr.sides.flatMap(sd => sd.tracks);
      // 整首的视频：编号跟着版本资料一起存着，有就先记在曲目上；没写时长的也按它的长度刻槽
      const find = al.source === 'musicbrainz' ? undefined : await Promise.race([deepVideos(al.id).catch(() => undefined), new Promise<undefined>(ok => setTimeout(() => ok(undefined), 2500))]); if (!on) return;
      found.current = find; const clip = withLinks(`${src}/${id}`, find);
      for (const t of songs) { t.video = clip(t.title); if (!t.video) continue; if (!t.video.len) t.video.len = t.duration; else if (t.assumed) t.duration = t.video.len; } setVids(whole(pr));
      // 唱片上没写时长的，等一等 Apple 上同一首的长度，槽宽和唱针走多久才对得上；不当成这一版的资料显示
      if (!untitled(pr) && songs.some(t => t.assumed && !t.video)) { const r = await Promise.race([clips, new Promise<null>(ok => setTimeout(() => ok(null), 2500))]); if (!on) return; let k = 0; for (const sd of pr.sides) for (const t of sd.tracks) { const n = r?.lens[k++]; if (n && t.assumed && !t.video) t.duration = n; } }
      await x.load(own, pr, al.source === 'picks' ? undefined : clips.then(r => r?.cover ?? (al.mb && caa(al.mb)))); if (!on) return; al.palette ??= own.palette; setS(x.state()); setReady(true); told(); start(pr); /* 封底还是照资料画的：找找有没有写明是封底的图，到了再换上 */ if (CD || !pr.backUrl) void (CD ? /* CD 的扫描图常常连盘面也有 */ scansOf(al, pr).then(s => { if (on) void (x as CdStage).wear(s); return s.back; }) : knownBack(al, pr)).catch(() => undefined).then(u => { if (!on) return; if (u && (CD || !pr.backUrl)) { const was = pr.backUrl; pr.knownBack = u; pr.backUrl = pr.shots ? facesOf(pr).backUrl : u; if (pr.backUrl && pr.backUrl !== was) x.reface(); } setSought(pr.id); }); else setSought(pr.id); const r = await clips; if (!on) return; setSeek(false); if (r) apply(x, pr, r); else setLost(true); x.coming = false;
    })().catch(e => { if (on) { x.coming = false; setErr(errText(e)); } });
    return () => { on = false; x.coming = false; quit.abort(); };
  }, [st, src, id, pid, again]);
  useEffect(() => {
    if (!st) return;
    const f = (e: KeyboardEvent) => { const el = e.target as HTMLElement; if (e.key === 'Escape') setPanel(''); if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) return; /* 焦点停在刚点过的按钮上时，只有空格归它，换歌、音量照样管用 */ if (e.key === ' ' && el.closest('button,a')) return; /* 和别的页面一样，按 / 就能搜 */ if (e.key === '/') { e.preventDefault(); flushSync(() => setPanel('crate')); document.querySelector<HTMLInputElement>('.panel input[type=search]')?.focus(); return; } const d = st.state().T >= 3; if (e.key === ' ') { e.preventDefault(); if (d && !st.deck.atRest) st.toggleCue(); else st.doNext(); } else if (e.key === 's' && d) st.toggleMotor(); else if (e.key === 'f') st.flipDisc(); else if (CD && st.state().book && /^Arrow(Left|Right)$|^Escape$/.test(e.key)) { const c = st as CdStage; if (e.key === 'Escape') c.closeBook(); else c.turnPage(e.key === 'ArrowRight' ? 1 : -1); } else if (d && e.key === 'ArrowRight') st.nextTrack(); else if (d && e.key === 'ArrowLeft') st.prevTrack(); else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !el.closest('.panel')) { e.preventDefault(); st.nudge(e.key === 'ArrowUp' ? 0.05 : -0.05); } else if (CD && d && /^\d$/.test(e.key)) (st as CdStage).digit(e.key); else if (/^[1-9]$/.test(e.key) && d && st.deck.groove?.bands[+e.key - 1]) { st.stopAuto(); st.cueTrack(+e.key - 1); } };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, [st]);
  // 放整首的小窗：同意过、这张又有视频才开；开了就留着，换唱片时不用重新连
  useEffect(() => { if (full === 'yes' && vids && ready) setOpen(true); else if (full !== 'yes') setOpen(false); }, [full, vids, ready]);
  useEffect(() => { if (!st || !open || !tube.current) return; st.setTube(tube.current); return () => st.setTube(null); }, [st, open]);
  useEffect(() => { st?.setOffer(full !== 'no'); }, [st, full]);
  const tubed = !!s?.screen && vids > 0, choose = (v: 'yes' | 'no') => { consent.set(v); setFull(v); if (v === 'yes') { st?.setOffer(true); st?.goOn(); } else { st?.setOffer(false); st?.say(clips ? L('以后只放 30 秒试听。想听整首，在曲目里再打开', 'Previews only from now on. Turn full songs back on under Tracks.') : L('想听的时候，在曲目里打开“用 YouTube 放整首”', 'Whenever you want to hear it, choose “Full songs from YouTube” under Tracks.'), 4.5); } if (v === 'yes' && open) { setOpen(false); setTimeout(() => setOpen(true)); } };
  // 面板打开时，画面让到没被挡住的那一边；竖屏上小窗在上面，画面往下让；小屏幕上问要不要放整首的卡片也一样
  const asking = ready && !full && !panel && vids > 0 && !!s && (s.auto || s.T >= 2.98);
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!st) return; const el = box.current, f = () => { const all = panel || innerWidth < 900 || innerHeight < 560 ? el?.getBoundingClientRect() : undefined, /* 换视角的小图只在手机上占一整条，才要让；别处是右上角一小块 */ r = panel === 'views' && all && all.width < innerWidth * 0.9 ? undefined : all, sheet = !!r && (r.width > innerWidth * 0.9 || /* 竖着的平板：问要不要放整首的那张卡在唱机下面，不用往左让 */ asking && innerHeight > innerWidth), top = tubed && innerWidth < 800 && innerHeight > 560 ? host.current?.parentElement?.querySelector('.tube')?.getBoundingClientRect().bottom ?? 0 : 0, /* 右下角那扇小窗、那张卡：往左上让，窗口越大越不用让 */ roomy = (tubed || asking) && innerWidth >= 800 && innerHeight > 560, nook = roomy && innerWidth > innerHeight, by = (n: number, from: number, to: number) => Math.min(1, Math.max(0, (to - n) / (to - from))), low = nook ? 108 * by(innerHeight, 800, 1150) : roomy ? 210 : /* 横着拿的手机：画面往上让一截，底座下面的开关不被播放键压住 */ innerHeight <= 480 ? 52 : -Math.max(0, top - 100), /* 横着拿的手机：小窗占一边，唱机让到另一边 */ v = tubed && !r && innerHeight <= 560 ? host.current?.parentElement?.querySelector('.tube')?.getBoundingClientRect() : undefined; st.inset(r && !sheet ? innerWidth - r.left : v ? v.left > innerWidth - v.right ? innerWidth - v.left : -v.right : nook ? 140 * by(innerWidth, 1280, 2000) : 0, r && sheet ? Math.min(innerHeight * 0.68, innerHeight - r.top) : low); }, o = new ResizeObserver(f); o.observe(host.current!); if (el) o.observe(el); f(); return () => o.disconnect();
  }, [st, panel, p, ready, tubed, asking]);
  const apply = (x: Stage, pr: Pressing, r: { urls: (string | undefined)[]; other?: Track['other'][]; link?: string }) => { let k = 0; const l: Parameters<Stage['give']>[0] = []; pr.sides.forEach((sd, i) => sd.tracks.forEach((t, j) => { const o = r.other?.[k], url = r.urls[k++]; if (url && !t.audioUrl) l.push({ side: i, track: j, url, clip: true, other: o }); })); x.give(l); if (r.link) setStore(r.link); return l.length; };
  // 自己贴的链接：配给哪首就记住，换别的版本也用它。给空的是拿掉
  const relink = (side: number, track: number, text: string | null) => {
    const t = p?.sides[side]?.tracks[track], v = text === null ? undefined : videoIn(text); if (!p || !st || !t || text !== null && !v) return false; const key = `${src}/${id}`, kept = setLink(key, t.title, v);
    if (t.audioUrl && !t.clip) { st.say(L('这首已经有整首录音了', 'This one already has a full recording')); return true; }
    p.sides.forEach((sd, i) => sd.tracks.forEach((x, j) => { if (plain(x.title) === plain(t.title)) st.link(i, j, v ? { id: v, len: 0 } : found.current?.(x.title)); })); setVids(whole(p)); if (!v) return true;
    if (full === 'no') { consent.set(''); setFull(''); } if (full !== 'yes') setPanel(''); void st.playAt(side, track); st.say(kept ? L(`《${songOf(t.title)}》换成这个视频了`, `“${songOf(t.title)}” now plays this video`) : L('视频换上了，但这台设备存不下，下次要再贴一次', 'Video added, but this device could not save it for next time')); return true;
  };
  // 拖过来、直接粘贴的链接，配给唱针底下的，或者正要落到的那首
  const linked = (text: string) => { const i = s?.aim ?? -1; if (!st || !s) return; if (!videoIn(text)) st.say(L('这不是 YouTube 视频的链接', 'That is not a link to a YouTube video')); else if (i < 0 || s.T < 2.98) st.say(M('先把唱片放上唱机，再把链接拖到要换的那首上', 'Put the record on first, then drop the link on the song you want', '先把 CD 放进去，再把链接拖到要换的那首上', 'Put the CD in first, then drop the link on the song you want')); else relink(s.sideIndex, i, text); };
  const hear = useRef(linked); hear.current = linked;
  useEffect(() => { const f = (e: ClipboardEvent) => { if ((e.target as HTMLElement).closest?.('input,textarea')) return; const x = e.clipboardData?.getData('text') ?? ''; if (/youtu/i.test(x)) { e.preventDefault(); hear.current(x); } }; addEventListener('paste', f); return () => removeEventListener('paste', f); }, []);
  useEffect(() => { if (!st || !p) return; const key = `${src}/${id}`; st.onFail = v => { const l = p.sides.flatMap(sd => sd.tracks).filter(t => linkOf(key, t.title) === v); for (const t of l) { setLink(key, t.title); t.video = found.current?.(t.title); } setVids(whole(p)); return l.length ? L('你贴的这个视频放不了，可能不许在别的网站放。换一个试试', 'The video you added cannot play here; its owner may not allow it on other sites. Try another one') : undefined; }; return () => { st.onFail = undefined; }; }, [st, p, src, id]);
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 4000); };
  const add = async (files: File[]) => {
    if (!files.length || !p || !st) return; const key = `${src}/${id}`, say = (m: string) => { flash(m); st.say(m); }; setMsg(L('正在读文件…', 'Reading files…'));
    const names = files.map(f => f.name), lens = await Promise.all(files.map(lengthOf));
    if (untitled(p) && files.length > p.sides.length) { const { sides, order } = listFrom(names, lens, Math.ceil(p.sides.length / 2)); let k = 0; try { await saveList(key, sides); for (const [i, x] of sides.entries()) for (const j of x.tracks.keys()) await saveAudio(key, i, j, files[order[k++]]); setAgain(n => n + 1); setPanel(''); } catch { say(L('这台设备存不下这些文件', 'These files could not be stored on this device')); } return; }
    const { long, songs } = planFiles(names, lens, p.sides), by = new Map<number, typeof long>(); for (const l of long) by.set(l.file, [...by.get(l.file) ?? [], l]);
    for (const [f, l] of by) { const url = URL.createObjectURL(files[f]); for (const x of l) { spread(p.sides[x.side], url, x.from, x.dur); st.relay(x.side); } void saveLong(key, files[f], l, p.sides).catch(() => {}); }
    for (const x of songs) { st.setTrackAudio(x.side, x.track, URL.createObjectURL(files[x.file])); void saveAudio(key, x.side, x.track, files[x.file]).catch(() => {}); }
    const n = songs.length, m = long.length; say([m && M(`配上 ${m} 整面`, `${m} full ${m === 1 ? 'side' : 'sides'} matched`, `配上 ${m} 张整碟`, `${m} full ${m === 1 ? 'disc' : 'discs'} matched`), n && L(`配上 ${n} 首`, `${n} ${n === 1 ? 'track' : 'tracks'} matched`)].filter(Boolean).join(L('，', ', ')) || L('没有配上', 'Nothing matched')); setStore('');
  };
  // 文件、文件夹直接拖到唱机上
  const [over, setOver] = useState<'' | 'file' | 'link'>(''), kind = (e: React.DragEvent) => e.dataTransfer.types.includes('Files') ? 'file' : !inside.current && e.dataTransfer.types.includes('text/uri-list') ? 'link' : '', /* 页面自己的链接被拖起来的不算 */ inside = useRef(false), drop = { onDragStart: () => { inside.current = true; }, onDragEnd: () => { inside.current = false; }, onDragOver: (e: React.DragEvent) => { const k = kind(e); if (k) { e.preventDefault(); setOver(k); } }, onDragLeave: (e: React.DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(''); }, onDrop: (e: React.DragEvent) => { const k = kind(e); if (!k) return; e.preventDefault(); setOver(''); if (k === 'link') return linked(e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text')); void filesIn(e.dataTransfer).then(l => { if (l.length) void add(l); else st?.say(L('没有认出音频文件', 'No audio files found')); }); } };
  const previews = async () => {
    if (!a || !p || !st || seek) return; if (untitled(p)) return setAgain(x => x + 1); setMsg(L('正在找试听…', 'Looking for previews…')); setLost(false);
    try { const n = apply(st, p, await loadPreviews(a, p)); flash(n ? L(`找到 ${n} 首，每首约 30 秒`, `Found ${n}, about 30 seconds each`) : L('没有找到对得上的试听', 'No matching previews')); } catch { flash(L('连不上 Apple 的试听服务，稍后再试。', 'Could not reach Apple previews. Try again later.')); }
  };
  const T = s?.T ?? 0, onDeck = T >= 3, side = p?.sides[s?.sideIndex ?? 0], sound = side?.tracks.some(t => t.audioUrl || t.video && s?.tube), song = p?.sides.reduce((n, x) => n + x.tracks.length, 0) ?? 0, old = src === 'archive', track = onDeck && s && s.spot.track >= 0 && s.down ? side?.tracks[s.spot.track] : undefined, running = !!s && (s.auto || (onDeck && (s.motor || !s.atRest)));
  /** 有没有试听；还在找就先当有 */ const clips = seek || !!p?.sides.some(x => x.tracks.some(t => t.audioUrl));
  const shutLabel = clips ? L('关掉视频，只放 30 秒试听', 'Close the video, 30-second previews only') : L('关掉视频', 'Close the video');
  // 唱针底下的，或者正要落到的那首：小窗里的就是它
  const aimed = s && s.aim >= 0 ? side?.tracks[s.aim] : undefined, aim = aimed ? songOf(aimed.title) : '', goOn = s?.offer?.over && !s.offer.none ? L('接着放整首', 'Keep playing') : L('放整首', 'Play in full');
  const mine = TOUCH ? ['在曲目里可以贴 YouTube 链接，或换上自己的音频', 'Under Tracks you can paste a YouTube link or add your own audio'] : [CD ? '把 YouTube 链接或自己的音频拖到 CD 机上就能放' : '把 YouTube 链接或自己的音频拖到唱机上就能放', `Drop a YouTube link or your own audio on the ${CD ? 'player' : 'turntable'} to play it`];
  const note = !s || !p ? '' : s.message || (s.buffering ? L('正在缓冲…', 'Buffering…') : '') || (s.waiting ? s.waiting === 'load' ? L('视频正在打开，可能先放一段广告', 'Opening the video. An ad may play first.') : s.waiting === 'shut' ? L('点一下视频窗，就开始放', 'Tap the video to start it') : L('视频还没开始。在放广告就等一下，没动静就点一下视频窗', 'The video has not started. If an ad is playing, wait for it; if nothing moves, tap the video.') : s.offer?.over ? s.offer.none ? L('这首没有试听，选了放整首才有声音', 'No preview for this one. Choose full songs to hear it.') : L('试听放完了，选一下要不要接着放整首', 'Preview finished. Choose whether to go on with the full song.') : s.hush && sound ? s.hush.next ? L(`《${aim}》没有录音可放，接着放下一首`, `Nothing to play for “${aim}”. Moving on to the next track.`) : L(`《${aim}》没有录音可放`, `Nothing to play for “${aim}”`) : onDeck && !s.table.speeds.includes(s.want) ? L(`唱片是 ${spinText(p.spin ?? s.want)}，这台唱机没有这一档`, `${spinText(p.spin ?? s.want)} record: this turntable cannot play it`) : s.down && s.speed !== s.want ? L(`唱片是 ${spinText(s.want)}，现在是 ${spinText(s.speed)}`, `This record is ${spinText(s.want)}, playing at ${spinText(s.speed)}`) : (s.down || onDeck && s.auto && s.motor) && !sound && seek ? old ? L(`正在取整首录音… ${Math.floor(part * 100)}%`, `Loading the full recording… ${Math.floor(part * 100)}%`) : L('正在取试听…', 'Loading previews…') : s.down && !sound ? old ? L('录音没有取到，Internet Archive 没有回应。在曲目里点“再取一次”', 'The recording did not load; the Internet Archive did not respond. Tap “Try again” under Tracks') : untitled(p) ? L(`没查到这张的曲目，配不上试听。${mine[0]}`, `No track list found, so no previews. ${mine[1]}`) : lost ? L('Apple 的试听服务没有回应，稍后在曲目里点“30 秒试听”', 'Apple previews did not respond. Try “30-second previews” under Tracks later') : side?.tracks.some(t => t.video) ? full === 'no' ? L('Apple Music 上没有试听。在曲目里点“用 YouTube 放整首”就能听', 'Apple Music has no previews. Choose “Full songs from YouTube” under Tracks to hear it') : L('Apple Music 上没有试听，选“放整首”才有声音', 'Apple Music has no previews. Choose “Play in full” to hear it') : M(`Apple Music 上没有这一面的试听。${mine[0]}`, `Apple Music has no previews for this side. ${mine[1]}`, `Apple Music 上没有这张的试听。${mine[0]}`, `Apple Music has no previews for this disc. ${mine[1]}`) : '');
  useMedia(st, a, p, track ?? (s?.offer?.over || onDeck && s && !s.atRest ? side?.tracks[s.aim] : undefined), !!track, s);
  // 视角菜单：点一下画面就收起来
  useEffect(() => { const el = host.current; if (panel !== 'views' || !el) return; const f = () => setPanel(''); el.addEventListener('pointerdown', f); return () => el.removeEventListener('pointerdown', f); }, [panel]);
  const view = s?.view ?? 'auto', /** 封套还在手里，又有照片可挑 */ photo = ready && !s?.auto && !!p?.shots?.length, /** 折门打开着，又有横着拍的照片：换的是里面 */ within = photo && T < 0.05 && !!s?.gate && !!p && spreads(p).length > 0, faced = photo && T < 0.05 && !within, toggle = (k: 'tracks' | 'table' | 'crate' | 'views' | 'faces') => setPanel(panel === k ? '' : k);
  useEffect(() => { setPanel(v => v === 'faces' ? '' : v); }, [faced, within]);
  const opened = useRef(false); useEffect(() => { if (!st || !within || panel || opened.current || !p || p.gateUrl || pickOf(p.id, 'gate')) return; opened.current = true; st.say(L('里面是照资料画的。点右上角的图片，可以换成折页的照片', 'The inside is drawn from the listing. Use the photos button above to put a real photo there'), 6); }, [st, within, panel, p]);
  // 翻到背面，看到的是画出来的：说一声哪里能换
  const hinted = useRef(false); useEffect(() => { if (!st || !s?.rear || !faced || panel || sought !== p?.id || hinted.current || !p || p.backUrl || p.bare || p.bagUrl) return; hinted.current = true; st.say(L('照片里认不准哪张是封底，这面是照资料画的。点右上角的图片可以自己挑', 'No photo is clearly the back cover, so this side is drawn from the listing. Pick one with the photos button above'), 6); }, [st, s?.rear, faced, panel, p, sought]);
  // 画面上看得到的进展，念给用读屏的人
  const at = Math.floor(T + 0.001), up = side && L(`${side.name} 面`, `side ${side.name}`), say = !ready || !s ? '' : track ? L(`正在播放 ${trackNo(p!, s.sideIndex, s.spot.track)} ${songOf(track.title)}`, `Playing ${trackNo(p!, s.sideIndex, s.spot.track)}, ${songOf(track.title)}`) : CD ? onDeck ? s.open ? L('仓门开着，碟在里面', 'The disc is in the player and the door is open') : L('碟在 CD 机里', 'The disc is in the player') : at === 2 ? L('碟拿在手里', 'The disc is in your hand') : at === 1 ? L('盒子打开了，碟在里面', 'The case is open with the disc inside') : L('盒子合着', 'The case is closed') : onDeck ? L(`唱片在唱盘上，${up}朝上${s.motor ? '，唱盘在转' : ''}`, `The record is on the platter, ${up} up${s.motor ? ', spinning' : ''}`) : at === 2 ? L(`唱片拿出来了，${up}朝前`, `The record is out, ${up} facing you`) : at === 1 ? M('内袋拿出来了', 'The inner sleeve is out', '盒子打开了', 'The case is open') : M('封套拿在手里', 'You are holding the sleeve', '盒子拿在手里', 'You are holding the case');
  return <div role="main" className={['player', s?.dark && 'dark', panel && 'open', tubed && 'tubed', s?.staged && 'staged'].filter(Boolean).join(' ')} data-t={T.toFixed(2)} data-zone={s?.spot.zone} {...drop}><div className="gl" ref={host} />
    {!err && <Haul done={!!s?.staged} />}
    {st && ready && <Overlay st={st} p={p!} onShelf={() => setPanel('crate')} />}
    <header role="group" aria-label={M('唱机页工具', 'Player tools', '播放页工具', 'Player tools')} className="top"><a className="ic" href={`${R}/album/${src}/${encodeURIComponent(id)}/${encodeURIComponent(p && a?.id === id ? p.id : pid)}`} onClick={e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); leave(e.currentTarget.hash); }} aria-label={L('返回', 'Back')} title={L('返回', 'Back')}><ChevronLeft /></a>
      <div className="cluster">
        {s?.glow && <IconBtn label={L('开关灯', 'Lights')} on={s.dark} onClick={() => st!.toggleDark()}><Lightbulb /></IconBtn>}
        {(faced || within) && <IconBtn label={within ? L('折页的照片', 'Gatefold photos') : M('封套的照片', 'Sleeve photos', '盒子的照片', 'Case photos')} on={panel === 'faces'} onClick={() => toggle('faces')}><Images /></IconBtn>}
        <IconBtn label={L('换视角', 'Change view')} on={panel === 'views'} onClick={() => toggle('views')}><SwitchCamera /></IconBtn>
        <IconBtn label={M('换唱片', 'Records', '换 CD', 'CDs')} on={panel === 'crate'} onClick={() => toggle('crate')}><Library /></IconBtn>
        <IconBtn label={L('场景', 'Scene')} on={panel === 'table'} onClick={() => toggle('table')}><Armchair /></IconBtn>
        <IconBtn label={L('曲目', 'Tracks')} on={panel === 'tracks'} onClick={() => toggle('tracks')}><ListMusic /></IconBtn>
      </div></header>
    {err && <div className="sheet" role="alert"><p>{err}</p>{st && <button onClick={() => setAgain(n => n + 1)}><RotateCw />{L('再试一次', 'Try again')}</button>}</div>}
    {panel === 'views' && st && ready && <aside ref={box} className="panel views" aria-label={L('视角', 'View')}><ul style={{ '--n': st.views.length } as CSSProperties}>{st.views.map(v => <li key={v}><button aria-pressed={view === v} onClick={() => { st.setView(v); setPanel(''); }}><Glimpse st={st} v={v} />{L(...VIEWS[v]!)}</button></li>)}</ul></aside>}
    {panel === 'faces' && (faced || within) && a && p && s && <Faces gate={within} boxRef={box} a={p.title ? { ...a, title: p.title } : a} p={p} rear={s.rear} turn={r => st!.showFace(r)} mended={() => { if (faced) st!.reface(); st!.relabel(); addRecent(a, p); renew(a, p); setKept(n => n + 1); }} trimmed={() => st!.recut()} close={() => setPanel('')} />}
    {panel === 'crate' && <aside ref={box} className={typing ? 'panel tall' : 'panel'} aria-label={M('换唱片', 'Records', '换 CD', 'CDs')}>
      <div className="head"><h2>{L('换一张', 'Pick another')}</h2><IconBtn label={L('关闭', 'Close')} onClick={() => setPanel('')}><X /></IconBtn></div>
      <Crate now={`${src}/${id}`} a={a} label={p?.label.split(', ')[0]} go={() => setPanel('')} seeking={setTyping} />
    </aside>}
    {panel === 'table' && p && s && <aside ref={box} className="panel" aria-label={L('场景', 'Scene')}>
      <div className="head"><h2>{L('场景', 'Scene')}</h2><IconBtn label={L('关闭', 'Close')} onClick={() => setPanel('')}><X /></IconBtn></div>
      <ul className="decks" ref={reveal}>{ROOMS.map(r => <li key={r.id}><button aria-pressed={s.room.id === r.id} aria-busy={s.arranging && s.room.id === r.id} onPointerEnter={() => void (r.id !== s.room.id && peek(r))} onClick={() => void st!.setRoom(r.id)}><img src={THUMB[`./rooms/${CD ? 'cd-' : ''}${r.id}.webp`]} alt="" width="320" height="220" /><span>{tr(r.name)}<small>{roomSays(r)}</small>{roomSound(r).map(x => <small key={x}>{x}</small>)}</span></button></li>)}</ul>
      <p className="aside">{p.rpm === 78 && !turntable(s.room.deck).speeds.includes(78) && L('这台唱机没有 78 转，老唱片改用 Victor V 留声机放。', 'This turntable has no 78 rpm, so old records play on a Victor V gramophone. ')}{M('唱机、功放和音箱照实物仿建，型号和商标归各自的所有者，与本站无关。', 'Turntables, amplifiers and speakers are modeled on real ones. Names and trademarks belong to their owners, who have no connection with this site.', 'CD 机、功放和音箱照实物仿建，型号和商标归各自的所有者，与本站无关。', 'CD players, amplifiers and speakers are modeled on real ones. Names and trademarks belong to their owners, who have no connection with this site.')}</p>
    </aside>}
    {panel === 'tracks' && p && s && <aside ref={box} className="panel list" aria-label={L('曲目', 'Tracks')}>
      <div className="head"><h2>{L('曲目', 'Tracks')}</h2>{CD && song > 1 && <><IconBtn label={s.mix ? L('按顺序放', 'Play in order') : L('随机播放', 'Shuffle')} on={s.mix} onClick={() => (st as CdStage).setMix(!s.mix)}><Shuffle /></IconBtn><IconBtn label={s.again === 'one' ? L('不重复', 'Repeat off') : s.again ? L('重复这一首', 'Repeat this track') : L('重复整张', 'Repeat the disc')} on={!!s.again} onClick={() => (st as CdStage).setAgain(s.again === 'one' ? '' : s.again ? 'one' : 'all')}>{s.again === 'one' ? <Repeat1 /> : <Repeat />}</IconBtn></>}<IconBtn label={L('关闭', 'Close')} onClick={() => setPanel('')}><X /></IconBtn></div>
        <Songs p={p} s={s} mixed={vids > 0 && full !== 'no'} known={!seek && song > 0} play={(i, j) => void st!.playAt(i, j)} own={t => !!linkOf(`${src}/${id}`, t)} link={old ? undefined : relink} find={t => searchFor(a?.artist && !nobody(a.artist) ? tongues(a.artist)[0] : '', untitled(p) ? a?.title ?? '' : tongues(t)[0])} />
        <label className="vol"><Volume2 aria-label={L('音量', 'Volume')} /><input type="range" min="0" max="1" step="0.01" value={s.volume} onChange={e => st!.setVolume(+e.target.value)} /></label>
        {vids > 0 && <div className="own"><button onClick={() => choose(s.tube ? 'no' : 'yes')}><MonitorPlay />{s.tube ? clips ? L('不用 YouTube，只放 30 秒试听', 'Leave YouTube, 30-second previews only') : L('不用 YouTube', 'Leave YouTube') : L('用 YouTube 放整首', 'Full songs from YouTube')}</button></div>}
        <div className="own"><label><Plus />{L('用自己的音频', 'Use your own audio')}<input type="file" accept="audio/*" multiple onChange={e => { void add(audioOnly([...e.target.files ?? []])); e.target.value = ''; }} /></label>{old ? lost && <button onClick={() => setAgain(n => n + 1)}><RotateCw />{L('再取一次', 'Try again')}</button> : !store && <button onClick={() => void previews()}><Play />{L('30 秒试听', '30-second previews')}</button>}</div>
        <p role="status">{msg || (TOUCH ? M('一首一个文件或整面一个文件，只留在这台设备上。', 'One file per track or side, kept on this device.', '一首一个文件或整张一个文件，只留在这台设备上。', 'One file per track or per disc, kept on this device.') : M('一首一个文件，或整面一个文件都行。文件和 YouTube 链接也能直接拖到唱机上，只留在这台设备上。', 'One file per track or per side. You can also drop files and YouTube links on the turntable. They stay on this device.', '一首一个文件，或整张一个文件都行。文件和 YouTube 链接也能直接拖到 CD 机上，只留在这台设备上。', 'One file per track or per disc. You can also drop files and YouTube links on the player. They stay on this device.'))}</p>
        {old && <a className="store" href={a?.link} target="_blank" rel="noreferrer">{L('整首录音和标芯照片来自 Internet Archive', 'Full recording and label photo from the Internet Archive')}<ExternalLink /></a>}
        {store && <a className="store" href={store} target="_blank" rel="noreferrer">{L('试听由 Apple Music 提供', 'Previews from Apple Music')}<ExternalLink /></a>}
    </aside>}
    {open && <aside className="tube" hidden={!tubed} aria-label={L('YouTube 视频', 'YouTube video')}><div ref={tube} />
      <div className="row"><span>{aim}</span>{(s?.waiting === 'tap' || s?.waiting === 'shut') && aimed?.audioUrl && <button className="alt" onClick={() => st?.spare()}>{L('先听试听', 'Hear the preview')}</button>}<button className="x" aria-label={shutLabel} title={shutLabel} onClick={() => choose('no')}><X /></button></div><p><Terms /></p></aside>}
    {asking && <aside ref={box} className="ask" aria-label={L('放整首', 'Full songs')}><strong>{vids < song ? L(`这张有 ${vids} 首能放整首`, `${vids} of ${song} songs can play in full`) : song > 1 ? L('这张每首都能放整首', 'Every song here can play in full') : L('这首能放整首', 'This one can play in full')}</strong>
      <p>{M('由 YouTube 播放，唱机旁会开一个小视频窗，可能有广告。', 'Played by YouTube in a small video window beside the turntable. There may be ads.', '由 YouTube 播放，CD 机旁会开一个小视频窗，可能有广告。', 'Played by YouTube in a small video window beside the player. There may be ads.')}{vids < song && (clips ? L('其余的放 30 秒试听。', ' The rest are 30-second previews.') : L('其余的没有录音。', ' There is no recording of the rest.'))}</p>
      <div><button className="yes" onClick={() => choose('yes')}><Play />{goOn}</button><button onClick={() => choose('no')}>{clips ? L('只听试听', 'Previews only') : L('不用', 'No thanks')}</button></div>
      <p className="tiny">{L(`选“${goOn}”表示同意 YouTube 的条款，YouTube 会按 Google 的隐私政策收集数据。本站不收集数据，收藏和记录只存在这台设备上。`, `Choosing “${goOn}” means you agree to YouTube’s terms; YouTube collects data under Google’s privacy policy. This site collects nothing: your shelf and history stay on this device.`)} <Terms /></p></aside>}
    <footer role="group" aria-label={L('播放', 'Playback')} className="deck">
      {ready && s && <button className="go" aria-label={running ? L('停下', 'Stop') : L('自动播放', 'Play for me')} title={running ? L('停下', 'Stop') : L('自动播放', 'Play for me')} onClick={() => { if (running) st!.stop(); else void st!.autoplay(); }}>{running ? <Square /> : <Play />}</button>}
      {ready && s && onDeck && song > 1 && <IconBtn label={L('下一首', 'Next track')} disabled={!s.more} onClick={() => st!.nextTrack()}><SkipForward /></IconBtn>}
      <div className={track ? 'info on' : 'info'} hidden={!!err && !track && !a}><strong>{track ? songOf(track.title) : (s?.offer?.over ? aim : a && titleOf(p?.title ? { ...a, title: p.title } : a)) ?? (err ? '' : M('正在取唱片…', 'Fetching the record…', '正在取 CD…', 'Fetching the CD…'))}</strong><span>{track && s ? <>{`${trackNo(p!, s.sideIndex, s.spot.track)}  ${s.hush ? L('没有录音', 'No recording') : s.clip ? `${vids > 0 && full !== 'no' && !track.video ? L('只有试听', 'Preview only') : L('试听', 'Preview')} ${fmt(s.clip.at)}` : fmt(s.spot.time)}`}{!s.hush && <i>{` / ${fmt(s.clip ? s.clip.len : s.plays[s.spot.track] ?? track.duration)}`}</i>}{track.head && `  ${track.head}`}</> : s?.offer?.over ? `${trackNo(p!, s.sideIndex, s.aim)}  ${s.offer.none ? L('没有试听', 'No preview') : L('试听放完了', 'Preview finished')}` : a && artistOf(a.artist)}</span>{ready && a && p && <IconBtn label={isSaved(a, p) ? L('取消收藏', 'Remove from collection') : L('收藏', 'Save')} on={isSaved(a, p)} onClick={() => { if (toggleSaved(a, p)) st?.say(L('收藏了，收起来以后挂在后面的墙上', 'Saved. It goes on the wall behind when you put it away')); setKept(n => n + 1); }}><Heart /></IconBtn>}</div>
      {ready && T === 0 && p && p.sides.length > 2 && <div className="seg discs" role="group" aria-label={L('第几张', 'Disc')}>{p.sides.filter((_, i) => i % 2 === 0).map((x, i) => <button key={i} aria-pressed={s?.disc === i} onClick={() => st!.pickDisc(i)}>{x.name}{!CD && `/${p.sides[i * 2 + 1]?.name ?? ''}`}</button>)}</div>}
    </footer>
    {over && <div className="dropzone"><p>{over === 'link' && aimed ? L(`松手，《${aim}》就放这个视频`, `Drop to play it as “${aim}”`) : M('松手，放到这张唱片上', 'Drop to play on this record', '松手，放到这张 CD 上', 'Drop to play on this CD')}</p></div>}
    <p className="toast" role="status">{note}</p><p className="sr" role="status">{say}</p>
  </div>;
}

/** 手机、平板没法把文件拖进网页，不提这个 */
const TOUCH = matchMedia('(hover: none)').matches;
/** YouTube 要求页面上能找到的两份条款 */
const Terms = () => <><a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">{L('YouTube 服务条款', 'YouTube Terms')}</a> <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">{L('Google 隐私政策', 'Google Privacy Policy')}</a></>;

/** 有几首能用 YouTube 放整首 */
const whole = (p: Pressing) => p.sides.reduce((n, sd) => n + sd.tracks.filter(t => t.video && (!t.audioUrl || t.clip)).length, 0);

/** 给一首歌贴上视频链接：左边贴，右边去 YouTube 找 */
function Paste({ title, url, own, done }: { title: string; url: string; own: boolean; done: (text: string | null) => boolean }) {
  const box = useRef<HTMLDivElement>(null), [bad, setBad] = useState(false); useEffect(() => { box.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, []); const take = (v: string) => setBad(!!v.trim() && !done(v));
  return <div ref={box} className="paste"><div><input type="text" inputMode="url" /* 手机上多半要先去找，别急着弹键盘 */ autoFocus={!TOUCH} autoComplete="off" spellCheck={false} placeholder={L(`《${title}》的视频链接`, `Video link for “${title}”`)} aria-label={L(`《${title}》的 YouTube 视频链接`, `YouTube link for “${title}”`)} aria-invalid={bad} onChange={e => take(e.target.value)} /><a className="ic" href={url} target="_blank" rel="noreferrer" aria-label={L('去 YouTube 找这首', 'Find it on YouTube')} title={L('去 YouTube 找这首', 'Find it on YouTube')}><Search /></a>{own && <IconBtn label={L('拿掉这个视频', 'Remove this video')} onClick={() => done(null)}><Unlink /></IconBtn>}</div>
    <p role="status">{bad ? L('这不是 YouTube 视频的链接', 'That is not a link to a YouTube video') : L('点放大镜去 YouTube 找到这首，复制链接贴在这里，就能放整首。只记在这台设备上。', 'Tap the magnifier to find it on YouTube, then paste the link here to play the full song. Saved on this device only.')}</p></div>;
}

/** 整套的曲目，一面一段。点哪首就翻面、换碟、落针到那首 */
function Songs({ p, s, mixed, known, play, own, link, find }: { /** 这首的视频是自己贴的 */ own: (title: string) => boolean; /** 贴链接；这张本来就有整首录音的不给 */ link?: (side: number, track: number, text: string | null) => boolean; /** 去哪里找这首 */ find: (title: string) => string; p: Pressing; s: StageState; /** 有的能放整首，有的只有试听 */ mixed: boolean; /** 试听取完了，没有就是没有 */ known: boolean; play: (side: number, track: number) => void }) {
  const box = useRef<HTMLDivElement>(null), here = s.sideIndex, deck = s.T >= 3, any = known && p.sides.some(x => x.tracks.some(t => t.audioUrl || mixed && t.video));
  useEffect(() => { const b = box.current, e = b?.children[here] as HTMLElement | undefined; if (!b || !e) return; /* 地方小的时候是整块面板在滚 */ const all = getComputedStyle(b).overflowY === 'visible'; (all ? b.parentElement! : b).scrollTo({ top: here ? e.offsetTop - (all ? 12 : b.offsetTop) : 0 }); }, [here]);
  // 放到的那首不在看得见的地方时，滚到它；下面还有没露出来的，底边渐隐
  useEffect(() => { box.current?.querySelector('.now')?.scrollIntoView({ block: 'nearest' }); }, [s.spot.track, s.down]);
  useEffect(() => { const b = box.current; if (!b) return; const f = () => b.classList.toggle('fades', b.scrollHeight - b.scrollTop - b.clientHeight > 6), o = new ResizeObserver(f); f(); o.observe(b); b.addEventListener('scroll', f, { passive: true }); return () => { o.disconnect(); b.removeEventListener('scroll', f); }; }, [p]);
  const [form, setForm] = useState(''); useEffect(() => setForm(''), [p]);
  return <div ref={box} className={link ? 'sides linky' : 'sides'}>{p.sides.map((sd, i) => <section key={i} aria-label={M(`${sd.name} 面`, `Side ${sd.name}`, `第 ${sd.name} 张`, `Disc ${sd.name}`)}>{p.sides.filter(x => !CD || x.tracks.length).length > 1 && sd.tracks.length > 0 && <h3>{M(`${sd.name} 面`, `Side ${sd.name}`, `第 ${sd.name} 张`, `Disc ${sd.name}`)}{sd.rpm && ` · ${spinText(sd.rpm)}`}</h3>}
    <ol className="tracks">{sd.tracks.map((t, j) => { const mine = deck && i === here, now = mine && s.spot.track === j && s.down, my = own(t.title), at = `${i}/${j}`; return <li key={t.id} className={now ? 'now' : ''}><Head l={sd.tracks} i={j} /><button aria-current={now || undefined} onClick={() => play(i, j)}><i>{j + 1}</i><span>{songOf(t.title)}{otherSong(t.title) && <em className="also">{otherSong(t.title)}</em>}{t.by && <small>{artistOf(t.by)}</small>}{t.video && mixed ? null : t.audioUrl ? t.clip && (t.other || mixed) && <small>{t.other === 'maybe' ? L('只有试听，可能是另一次录音', 'Preview only, may be another recording') : t.other ? L('只有试听，是另一个版本', 'Preview only, a different version') : L('只有 30 秒试听', '30-second preview only')}</small> : any && <small>{L('没有录音可放', 'Nothing to play')}</small>}</span><span className="num">{now ? fmt(s.clip?.at ?? s.spot.time) : t.assumed ? /* 没写时长的，放出来才知道；试听的 30 秒不是歌长 */ mine && s.plays[j] && (!t.clip || s.plays[j] > 32) ? fmt(s.plays[j]) : '' : fmt(t.duration)}</span></button>{link && known && (my || !t.video) && (!t.audioUrl || t.clip) && <IconBtn label={my ? L(`《${songOf(t.title)}》放的是你贴的视频`, `“${songOf(t.title)}” plays the video you added`) : L(`给《${songOf(t.title)}》贴上整首的视频`, `Add a full-length video for “${songOf(t.title)}”`)} on={form === at || my} onClick={() => setForm(form === at ? '' : at)}><Link2 /></IconBtn>}{form === at && link && <Paste title={t.title} url={find(t.head && /^(\d+|[ivx]+)\s*[.:)]/i.test(t.title) ? `${t.head} ${t.title}` : t.title)} own={my} done={x => { const ok = link(i, j, x); if (ok) setForm(''); return ok; }} />}</li>; })}</ol></section>)}</div>;
}

/** 墙上哪张收藏的封面打不开了，再去找一张 */
async function seekCover(x: ShelfItem): Promise<string | undefined> {
  if (x.src === 'picks') { const l = await picks(); await loadCovers(l); return l.find(a => a.id === x.id)?.coverUrl; }
  const a = { ...x, source: x.src, year: '', genre: '', pressings: [] } as Album; if (a.spareUrl) return; return new Promise(ok => { const leave = queueCover(a, () => ok(a.spareUrl)); setTimeout(() => { leave(); ok(a.spareUrl); }, 20000); });
}

/** 柜子里的唱片：收藏的、最近放过的，再加上精选；打字就在全部唱片里找，点哪张就换哪张 */
function Crate({ now, a: cur, label = '', go, seeking }: { now: string; /** 唱机上这张 */ a?: Album; label?: string; go: () => void; /** 在打字、在看搜索结果：手机上面板要占满，不被键盘挡住 */ seeking: (on: boolean) => void }) {
  const [pk, setPk] = useState<Album[]>([]), [q, setQ] = useState(''), [got, setGot] = useState<Found>(), [busy, setBusy] = useState(''), [bad, setBad] = useState(''), [like, setLike] = useState<Row[]>([]), [focus, setFocus] = useState(false), field = useRef<HTMLInputElement>(null), alive = useRef(true), text = plainAsk(q), typing = focus || !!q;
  useEffect(() => { let on = true; void (CD ? loadAll().then(() => all.list.slice(0, 60).map(e => e.a)) : picks()).then(l => { if (on) setPk(l); if (!CD) void loadCovers(l).then(() => { if (on) setPk([...l]); }); }); alive.current = true; const t = setTimeout(ready, 200); return () => { on = alive.current = false; clearTimeout(t); }; }, []);
  useEffect(() => { let on = true; if (cur) rowsFor(cur, label).then(r => { if (on) setLike(r); }, () => {}); return () => { on = false; }; }, [cur?.id, label]);
  useEffect(() => { seeking(typing); return () => seeking(false); }, [typing]);
  useKeyboard();
  useEffect(() => { setBad(''); if (!text) return setGot(undefined); let on = true; const t = setTimeout(() => void searchAll(text, x => { if (on) setGot(x); }, () => on).catch(() => {}), 200); return () => { on = false; clearTimeout(t); }; }, [text]);
  const [held] = useState(() => [...readShelf('saved'), ...readShelf('recent')]), { mine, rest } = useMemo(() => {
    const seen = new Set([text ? '' : now.replace(/^picks\//, 'discogs/')]), once = (k: string) => !seen.has(k) && !!seen.add(k), mark = (a: { artist: string; title: string }) => fold(`${tongues(a.artist)[0]} ${tongues(a.title)[0]}`);
    const mine = sift(held, text).filter(x => once(`${homeOf(x.src)}/${x.id}`)).slice(0, text ? 24 : undefined).map(x => ({ a: albumOf(x), pid: x.pid, url: x.pressing.coverUrl })); if (text) return { mine, rest: [] };
    const same = new Set(mine.map(m => mark(m.a))); if (cur) same.add(mark(cur)); return { mine, rest: pk.filter(a => once(`discogs/${a.id}`) && !same.has(mark(a))).map(a => ({ a, pid: a.star ?? a.pressings[0]?.id ?? '', url: undefined })) };
  }, [held, text, now, pk, cur?.id]), had = new Set(mine.map(x => x.a.id)), hit = got && text ? got : undefined, songs = hit?.songs ?? [], list = hit?.list.filter(a => !had.has(a.id)).slice(0, 60) ?? [];
  const racks = [...mine, ...rest], [shown, end] = useMore(racks.length, 40);
  // 搜到的还不知道有哪些版本：先取资料，用最早的（精选用指定的）那一版。从歌曲点进来的，放上去就落到那首
  const take = async (a: Album, song?: string, pid?: string) => {
    const k = a.id + (song ?? ''); setBusy(k); setBad('');
    try {
      const al = await getAlbum(a.source, a.id, true), p = al.pressings.find(x => x.id === pid) ?? leadOf(al); if (song) { const pr = await getPressing(al, p.id), same = fold(song); pr.sides.some((sd, side) => { const track = sd.tracks.findIndex(t => fold(t.title) === same); if (track >= 0) place.cue = { pid: p.id, side, track }; return track >= 0; }); }
      if (!alive.current) return; location.hash = `${R}/play/${al.source}/${encodeURIComponent(al.id)}/${encodeURIComponent(p.id)}`; go();
    } catch (e) { if (alive.current) { setBusy(''); setBad(errText(e)); } }
  };
  const no = new Map(hit?.of === text ? hit.nos.map(x => [x.e.a.id, x]) : []), open = (a: Album, song?: string) => ({ href: `${R}/album/${a.source}/${encodeURIComponent(a.id)}`, 'aria-busy': busy === a.id + (song ?? ''), onClick: (e: React.MouseEvent) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); if (!busy) void take(a, song, song ? undefined : no.get(a.id)?.p.id); } });
  return <><form className="seek" role="search" onSubmit={e => { e.preventDefault(); field.current?.blur(); }}><Search /><input ref={field} type="search" enterKeyHint="search" value={q} onChange={e => setQ(e.target.value)} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} onKeyDown={e => { if (e.key === 'Escape' && q) { e.stopPropagation(); setQ(''); } }} placeholder={L('唱片、艺人、歌名、编号或条码', 'Album, artist, song or barcode')} aria-label={L('搜索唱片、艺人、歌曲或唱片编号', 'Search albums, artists, songs or catalog numbers')} />{q ? <IconBtn label={L('清空', 'Clear')} onClick={() => { setQ(''); field.current?.focus(); }}><X /></IconBtn> : <ScanBtn onFound={setQ} />}</form>
    {!text && like.map(r => <section className="like" key={rowLink(r)}><h3>{rowName(r)}<a href={rowLink(r)}>{L('全部', 'See all')}</a></h3><Strip n={r.list.length}>{r.list.map(({ a }) => <li key={a.id}><a {...open(a)}><Cover a={a} size={240} seek="slow" /><strong>{titleOf(a)}</strong><span>{r.by ? a.year : artistOf(a.artist)}</span></a></li>)}</Strip></section>)}
    {!text && <h3>{mine.length ? M('收藏、最近放过的和精选', 'Saved, recent and picks', '收藏、最近放过的和热门的', 'Saved, recent and popular') : M('精选', 'Picks', '热门', 'Popular')}<a href={`${R}/`}>{M('全部唱片', 'All records', '全部 CD', 'All CDs')}</a></h3>}
    {bad && <p className="bad" role="alert">{bad}</p>}
    {text && <p role="status">{saidOf(text, hit, !list.length && !songs.length && !mine.length)}</p>}
    <ul className="crates">{racks.slice(0, shown).map(({ a, pid, url }) => <li key={a.source + a.id}><a {...pid ? { href: `${R}/play/${a.source}/${encodeURIComponent(a.id)}/${encodeURIComponent(pid)}`, onClick: go } : open(a)}><Cover a={a} size={240} url={url} seek="slow" /><strong>{titleOf(a)}</strong><span>{artistOf(a.artist)}</span></a></li>)}
      {songs.map(x => <li key={'s' + x.a.id + x.title}><a {...open(x.a, x.title)}><Cover a={x.a} size={240} seek="slow" /><strong><Music />{songOf(x.title)}</strong><span>{artistOf(x.artist)} · {titleOf(x.a)}</span></a></li>)}
      {list.map(a => <li key={a.source + a.id}><a {...open(a)}><Cover a={a} size={240} seek="slow" /><strong>{titleOf(a)}</strong><span>{artistOf(a.artist)}{no.has(a.id) && ` · ${no.get(a.id)!.no}`}</span></a></li>)}</ul><div ref={end} /></>;
}

/** 每台 CD 机的碟放在哪里、怎么放 */
const seatOf = (id: string) => id === 'cdp101' ? L('把碟拖到托盘上', 'Drag the disc onto the tray') : id === 'muji' ? L('把碟拖过来，按到转轴上', 'Drag the disc here and press it on') : id === 'bs3000' ? L('把碟竖着按到转轴上', 'Stand the disc up on the hub') : id === 'apollo' || id === 'd50' ? L('把碟拖进来，按到转轴上', 'Drag the disc in and press it on') : L('把碟拖进碟仓', 'Drag the disc into the well');
const wallName = (st: Stage, h: string) => { const x = st.wall.item(h); return x ? `${titleOf(x)} · ${artistOf(x.artist)}` : ''; };
const KEY = CD ? 'cd-learned' : 'vinyl-learned', learned = new Set<string>((() => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]; } catch { return []; } })());
/** 跟着 3D 走的提示：下一步的光圈、拿着唱臂时的落点、鼠标下的部件名。做过一次的动作不再提示，停住不动才出现。 */
function Overlay({ st, p, onShelf }: { st: Stage; p: Pressing; onShelf: () => void }) {
  const ring = useRef<HTMLButtonElement>(null), tag = useRef<HTMLDivElement>(null), tip = useRef<HTMLDivElement>(null), [cue, setCue] = useState<Cue | null>(null);
  useEffect(() => {
    let cur: Cue | null = null, last: Cue | null = null, since = performance.now(); /* 每台 CD 机的碟位、仓门、播放都不一样，会了这台不等于会了那台 */ const tagged = (c: Cue) => CD && /^(seat|shut|play)$/.test(c) ? `${c}:${st.state().table.id}` : c, learn = (c: Cue) => { if (c === 'change' || learned.has(tagged(c))) return; learned.add(tagged(c)); try { localStorage.setItem(KEY, JSON.stringify([...learned])); } catch { /* 禁用存储 */ } };
    st.onFrame = () => {
      const n = st.next(), now = performance.now(), r = ring.current, t = tag.current; if (!r || !t) return;
      // 真的走到了下一步才算会了；拖到一半退回来，马上再提示一次
      if (st.auto) last = null; else if (!n && last && st.deck.down && (last === 'arm' || last === 'lever')) { learn(last); last = null; }
      if (n !== cur) { if (n) { if (last && n !== last) learn(last); last = n; } cur = n; since = now; setCue(n); }
      const show = !!n && (CD && st.dragging === 'disc' || now - since > (learned.has(tagged(n)) ? 6000 : 350)); r.classList.toggle('show', show); if (n) { const [x, y] = st.spotOf(n); r.style.transform = `translate(${x}px,${y}px)`; /* 快到左下角的曲名了，或者手机上被下面的面板挡住，字翻到光点上面 */ r.classList.toggle('low', x < 420 && y > innerHeight - Math.max(150, innerWidth < 640 ? st.covered + 70 : 0)); const w = innerWidth, h = r.lastElementChild as HTMLElement, half = h.offsetWidth / 2 + 12; /* 退后看时只留光圈，字会盖住桌上的东西 */ h.style.opacity = st.view === 'room' ? '0' : ''; h.style.marginLeft = `${n === 'seat' && !CD ? Math.min(w - 40 - h.offsetWidth - x, 0) : Math.max(half - x, 0) + Math.min(w - half - x, 0)}px`; }
      const d = st.deck; let text = '', at: 'stylus' | 'vol' = 'stylus';
      // 对着外圈或两首之间的空隙，松手放的是接下来那首，就写那首
      if (d.held && d.overDisc) { const q = d.spot, side = p.sides[st.state().sideIndex], i = q.track < 0 ? st.audio.ahead(d) : q.track, t = side.tracks[i]; text = t ? `${trackNo(p, st.state().sideIndex, i)}  ${songOf(t.title)}${q.track < 0 || t.clip && !st.audio.takes(t) ? '' : `  ${fmt(q.time)}`}` : L('这一面放完的地方', 'End of the side'); }
      else if (st.dragging === 'vol' || now - st.turned < 1100) { at = 'vol'; text = L(`音量 ${Math.round(st.state().volume * 100)}`, `Volume ${Math.round(st.state().volume * 100)}`); }
      t.classList.toggle('show', !!text); if (text) { t.textContent = text; const [x, y] = st.spotOf(at); t.style.transform = at === 'vol' ? `translate(${x}px,${y}px) translate(-50%,-3.6rem)` : `translate(${Math.max(8, x - t.offsetWidth - 22)}px,${y}px) translateY(-3.2rem)`; }
    };
    const disc = (i: number) => [p.sides[i * 2], p.sides[i * 2 + 1]].filter(x => x?.name).map(x => x.name).join('/');
    const pads: Record<string, string> = { off: L('停止，收回唱臂', 'Stop and return the arm'), cueup: L('抬起唱臂', 'Lift the arm'), cuedown: L('放下唱臂', 'Lower the arm'), cuein: L('往里移，按住一直走', 'Move in, hold to keep going'), cueout: L('往外移，按住一直走', 'Move out, hold to keep going') };
    /* 换了场景就是另一台机器，用到时再现写 */ const cds = (): Record<string, string> => ({ open: L('开仓 / 关仓', 'Open / close'), play: L('播放', 'Play'), pause: L('暂停', 'Pause'), stop: L('停止', 'Stop'), prev: L('上一首', 'Previous track'), next: L('下一首', 'Next track'), door: st.state().table.id === 'cdp101' ? L('托盘，推一下自己进去', 'Tray: nudge it') : st.state().table.id === 'bs3000' ? L('玻璃门', 'Glass doors') : L('盖子，掀开、压下', 'Lid: lift or press down'), lift: L('把碟拿出来，拖或者点', 'Take the disc out: drag or tap'), disc: st.state().T > 1.9 ? L('点一下翻面', 'Tap to turn it over') : '', deck: L('放进 CD 机', 'Put it in the player'), store: L('收回盒子', 'Put it back in the case'), leaf: st.state().T > 0.5 ? L('合上盒子', 'Close the case') : L('翻开盒子', 'Open the case'), book: L('翻歌词本', 'Read the booklet'), fore: L('下一页', 'Next page'), aft: L('上一页', 'Previous page'), shut: L('放回盒子里', 'Put it back in the case'), shelf: L('换一张 CD', 'Pick another CD'), one: L('重复这一首', 'Repeat this track'), all: L('重复整张', 'Repeat the disc'), screen: L('已放时间 / 剩余时间', 'Time elapsed / remaining'), dial: L('快进快退，按住拧', 'Search: hold and turn'), ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => ['n' + i, i ? L(`第 ${i} 首`, `Track ${i}`) : L('10、20 这样的曲号用', 'For tracks like 10 and 20')])),
      ...st.state().table.id === 'muji' && { play: L('拉绳：往下拉一下放，再拉一下停', 'Cord: pull down to play, pull again to stop') } });
    const names = (h: string) => (CD ? cds()[h] : undefined) ?? pads[h] ?? (h === 'start' ? st.state().table.at.off ? L('开始，自己落针', 'Start, drops the needle itself') : L('启动 / 停止', 'Start / stop') : h.startsWith('rpm') ? spinText(+h.slice(3)) : h === 'cue' ? L('抬臂杆', 'Cue lever') : h === 'vol' ? L('音量，拖动旋转', 'Volume, drag to turn') : h === 'arm' ? L('唱臂', 'Tonearm') : h === 'power' ? L('电源', 'Power') : h === 'deck' ? L('放上唱盘', 'Place on the platter') : h === 'store' ? L('收回封套', 'Put the record away') : h === 'hold' ? L('拿起来', 'Pick it up') : h.startsWith('mate') ? L(`拿 ${disc(+h.slice(4))} 这张`, `Take the disc with ${disc(+h.slice(4))}`) : h === 'platter' ? L('用手拨唱盘', 'Spin the platter by hand') : h === 'lamp' ? L('开关灯', 'Lights') : h === 'shelf' ? M('换一张唱片', 'Pick another record', '换一张 CD', 'Pick another CD') : h.startsWith('wall') ? wallName(st, h) : '');
    st.onHover = (h, x, y) => { const e = tip.current; if (!e) return; const n = h && names(h); e.classList.toggle('show', !!n); if (n) { e.textContent = n; e.style.transform = `translate(${x}px,${y}px) translate(-50%,1.6rem)`; } };
    st.onShelf = onShelf;
    return () => { st.onFrame = undefined; st.onHover = undefined; st.onShelf = undefined; };
  }, [st, p]);
  const text: Record<Cue, string> = { pull: L('往右拖出内袋', 'Drag right to pull out the inner sleeve'), take: L('往右抽出唱片', 'Drag right to slide the record out'), seat: L('往下拖，放到唱盘上\n点标芯翻面', 'Drag onto the platter\nTap the label to flip'), change: L(`点一下，换成${deckName(st.fitting(st.state().want))}`, `Tap to switch to the ${deckName(st.fitting(st.state().want))}`), start: st.state().table.autoPlay ? L('按一下，自己落针', 'Press once, it plays by itself') : st.state().table.start === 'turn' ? L('拧一下，开始转', 'Turn to start') : st.state().table.throw ? L('拨到 ON，开始转', 'Turn it to ON') : st.state().table.start === 'lever' ? L('松开刹车，开始转', 'Release the brake to start') : st.state().table.start === 'rock' ? L('开关在底座下面，按一下', 'Press the switch underneath') : L('按一下开机', 'Press to start'), speed: L(`切到 ${spinText(st.state().want)}`, `Set to ${spinText(st.state().want)}`), arm: L('拖到唱片上，松手落针', 'Drag over the record, let go to play'), lever: L('放下唱臂', 'Lower the arm'), lift: L('放完了，把唱臂拖回去', 'Side finished, drag the arm back'), flip: L('点一下唱片，翻面', 'Tap the record to flip it'), swap: L('这张放完了，换下一张', 'Disc finished, get the next one'), store: CD ? shellOf(p) === 'slip' ? L('都放完了，收回纸套', 'All done, put it away') : L('都放完了，收回盒子', 'All done, put it away') : L('都放完了，收回封套', 'All done, put it away'), open: shellOf(p) === 'slip' ? L('往右把碟抽出来', 'Slide the disc out to the right') : L('往左翻开盒子', 'Swing the case open to the left'), shut: st.state().table.id === 'cdp101' ? L('推一下托盘，它自己收进去', 'Nudge the tray and it slides in') : L('把盖子压下来', 'Press the lid down'), play: st.state().table.id === 'muji' ? L('往下拉绳子，开始放', 'Pull the cord down to play') : L('按播放', 'Press play'), resume: L('接着放', 'Resume'), ...CD && { take: shellOf(p) === 'slip' ? L('把碟从纸套里拿出来', 'Take the disc out of the sleeve') : shellOf(p) === 'box' ? L('把碟从纸套里抽出来', 'Slide the disc out of its sleeve') : L('把碟从盒子里拿出来', 'Lift the disc out of the case'), seat: seatOf(st.state().table.id), swap: L('这张放完了，换下一张', 'Disc finished, get the next one') } };
  // 刚按过、焦点还在上面时不藏，等下一步的名字换上来
  const held = !!ring.current && document.activeElement === ring.current;
  return <><button ref={ring} className={`cue ${CD && cue === 'seat' ? 'here' : cue ?? ''}`} tabIndex={cue || held ? 0 : -1} aria-hidden={!cue && !held} aria-label={cue ? undefined : L('正在进行', 'In progress')} onClick={() => st.doNext()}><i /><span>{cue ? text[cue] : ''}</span></button><div ref={tag} className="tag" /><div ref={tip} className="tag tip" /></>;
}
