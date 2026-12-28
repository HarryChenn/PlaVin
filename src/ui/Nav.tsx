import { Heart, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { getLang, L, setLang } from '../i18n';
import { place } from './bits';
import { Finder } from './Finder';

export function Nav({ on }: { on?: 'find' | 'shelf' }) {
  const zh = getLang() === 'zh', find = L('搜索', 'Search'), shelf = L('收藏', 'Collection'), [open, setOpen] = useState(false), show = () => flushSync(() => setOpen(true));
  // 首页上按 / 直接到那个大搜索框；别的页面按 / 就在原地弹出来
  useEffect(() => { if (on === 'find') return; const f = (e: KeyboardEvent) => { if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest?.('input,select,textarea,dialog')) return; e.preventDefault(); show(); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [on]);
  return <nav className="nav"><a className="mark" href="#/" onClick={() => { place.y = 0; if (on === 'find') scrollTo(0, 0); }} aria-label="PlaVin"><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="#111" /><circle cx="16" cy="16" r="11.5" fill="none" stroke="#fff" strokeOpacity=".22" /><circle cx="16" cy="16" r="8.5" fill="none" stroke="#fff" strokeOpacity=".22" /><circle cx="16" cy="16" r="5" fill="#fff" /><circle cx="16" cy="16" r="1.2" fill="#111" /></svg><b>PlaVin</b></a>
    <div><button className="ic" aria-label={find} title={find} aria-haspopup="dialog" aria-expanded={open} onClick={show}><Search /></button><a className="ic" href="#/shelf" aria-label={shelf} title={shelf} aria-current={on === 'shelf' ? 'page' : undefined}><Heart /></a><button className="ic lang" lang={zh ? 'en' : 'zh-CN'} aria-label={zh ? 'EN, switch to English' : '中，切换到中文'} onClick={() => setLang(zh ? 'en' : 'zh')}>{zh ? 'EN' : '中'}</button></div>{open && createPortal(<Finder home={on === 'find'} close={() => setOpen(false)} />, document.body)}</nav>;
}
