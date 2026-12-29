import { ChevronLeft, ChevronRight, ExternalLink, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Shot } from '../catalog/types';
import { getLang, L, M } from '../i18n';
import { IconBtn } from './bits';

/** 这一版的照片：封套、标芯、内页。一排小图，点开看大的。只有一张的就是封面，不再列 */
export function Photos({ l, link }: { l: Shot[]; /** 照片出自哪一页 */ link: string }) {
  const [at, set] = useState(-1); if (l.length < 2) return null;
  return <><ul className="photos" aria-label={M('这一版的照片', 'Photos of this pressing', '这一版的照片', 'Photos of this version')}>{l.map((s, i) => <li key={s.u}><button onClick={() => set(i)} aria-label={L(`看第 ${i + 1} 张照片`, `View photo ${i + 1}`)}><img src={s.t} alt="" loading="lazy" /></button></li>)}</ul>
    {at >= 0 && <Viewer l={l} from={at} link={link} close={() => set(-1)} />}</>;
}
/** 一张占一屏，左右划着看；电脑上用两边的箭头或方向键 */
function Viewer({ l, from, link, close }: { l: Shot[]; from: number; link: string; close: () => void }) {
  const box = useRef<HTMLDialogElement>(null), row = useRef<HTMLUListElement>(null), [at, set] = useState(from), calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const go = (i: number, jump = false) => { const r = row.current!, n = Math.min(l.length - 1, Math.max(0, i)); r.scrollTo({ left: n * r.clientWidth, behavior: jump || calm() ? 'instant' : 'smooth' }); };
  useLayoutEffect(() => { const d = box.current!; if (!d.open) d.showModal(); go(from, true); const e = document.documentElement, wide = innerWidth > e.clientWidth; e.style.overflow = 'hidden'; if (wide) e.style.scrollbarGutter = 'stable'; return () => { e.style.overflow = e.style.scrollbarGutter = ''; }; }, []);
  // 手机上划回上一页：弹出来的也收掉；转了屏幕，还停在这一张
  useEffect(() => { const turn = () => go(now.current, true); addEventListener('hashchange', close); addEventListener('resize', turn); return () => { removeEventListener('hashchange', close); removeEventListener('resize', turn); }; }, []); const now = useRef(at); now.current = at;
  return <dialog ref={box} className="viewer" lang={getLang()} aria-label={L('照片', 'Photos')} onClose={close} onClick={e => { if (!(e.target as Element).closest('img,button,a')) box.current!.close(); }} onKeyDown={e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); go(at + d); } }}>
    <ul ref={row} onScroll={e => { const r = e.currentTarget, i = Math.round(r.scrollLeft / r.clientWidth); if (r.clientWidth && i !== at) set(i); }}>{l.map((s, i) => <li key={s.u}>{Math.abs(i - at) < 2 && <img src={s.u} width={s.w} height={s.h} alt={L(`第 ${i + 1} 张照片`, `Photo ${i + 1}`)} draggable={false} />}</li>)}</ul>
    <div className="head"><p><span role="status">{at + 1} / {l.length}</span><a href={link} target="_blank" rel="noreferrer">Discogs<ExternalLink /></a></p><IconBtn label={L('关闭', 'Close')} onClick={() => box.current!.close()}><X /></IconBtn></div>
    {at > 0 && <IconBtn className="ic prev" label={L('上一张', 'Previous')} onClick={() => go(at - 1)}><ChevronLeft /></IconBtn>}{at < l.length - 1 && <IconBtn className="ic next" label={L('下一张', 'Next')} onClick={() => go(at + 1)}><ChevronRight /></IconBtn>}</dialog>;
}
