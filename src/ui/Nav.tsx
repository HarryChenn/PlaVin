import { CD, R, swap } from '../medium';
import { Heart, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { getLang, L, setLang } from '../i18n';
import { place } from './bits';
import { Finder } from './Finder';

export const Mark = () => <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="#111" /><circle cx="16" cy="16" r="11.5" fill="none" stroke="#fff" strokeOpacity=".22" /><circle cx="16" cy="16" r="8.5" fill="none" stroke="#fff" strokeOpacity=".22" /><circle cx="16" cy="16" r="5" fill="#fff" /><circle cx="16" cy="16" r="1.2" fill="#111" /></svg>;
/** twin：另一边也有这一页时，换过去的地址 */
export function Nav({ on, twin }: { on?: 'find' | 'shelf'; twin?: string[] }) {
  const zh = getLang() === 'zh', find = L('搜索', 'Search'), shelf = L('收藏', 'Collection'), [open, setOpen] = useState(false), show = () => flushSync(() => setOpen(true));
  // 首页上按 / 直接到那个大搜索框；别的页面按 / 就在原地弹出来
  useEffect(() => { if (on === 'find') return; const f = (e: KeyboardEvent) => { if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest?.('input,select,textarea,dialog')) return; e.preventDefault(); show(); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [on]);
  // 往下翻时顶栏让开，往回翻一点就回来：翻到多深都能搜
  const bar = useRef<HTMLElement>(null); useEffect(() => {
    const b = bar.current!, show = () => b.classList.remove('off'); let last = Math.max(0, scrollY); b.classList.toggle('off', last > 40); b.classList.toggle('over', last > 0);
    // 苹果手机翻到底会弹一下，那一下不算往回翻
    const f = () => { const y = Math.max(0, scrollY), low = y + innerHeight > document.documentElement.scrollHeight - 2; b.classList.toggle('over', y > 0); if (y <= 40) show(); else if (y > last + 6) b.classList.add('off'); else if (y < last - 6 && !low) show(); else return; last = y; };
    addEventListener('scroll', f, { passive: true }); b.addEventListener('focusin', show); return () => { removeEventListener('scroll', f); b.removeEventListener('focusin', show); };
  }, []);
  return <nav className="nav" ref={bar}><a className="mark" href={`${R}/`} onClick={() => { place.y = 0; if (on === 'find') scrollTo(0, 0); }} aria-label="PlaVin"><Mark /><b>PlaVin</b></a>
    <div className="seg sort" role="group" aria-label={L('放黑胶还是放 CD', 'Vinyl or CD')}><button aria-pressed={!CD} onClick={() => CD && swap('lp', twin)}>{L('黑胶', 'Vinyl')}</button><button aria-pressed={CD} onClick={() => CD || swap('cd', twin)}>CD</button></div>
    <div className="tools"><button className="ic" aria-label={find} title={find} aria-haspopup="dialog" aria-expanded={open} onClick={show}><Search /></button><a className="ic" href={`${R}/shelf`} aria-label={shelf} title={shelf} aria-current={on === 'shelf' ? 'page' : undefined}><Heart /></a><button className="ic lang" lang={zh ? 'en' : 'zh-CN'} aria-label={zh ? 'EN, switch to English' : '中，切换到中文'} onClick={() => setLang(zh ? 'en' : 'zh')}>{zh ? 'EN' : '中'}</button></div>{open && createPortal(<Finder home={on === 'find'} close={() => setOpen(false)} />, document.body)}</nav>;
}
