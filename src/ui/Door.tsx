import { getLang, L, setLang, useLang } from '../i18n';
import { type Medium, swap } from '../medium';
import { Mark } from './Nav';
import lp from './door-lp.webp';
import lp2 from './door-lp@2x.webp';
import cd from './door-cd.webp';
import cd2 from './door-cd@2x.webp';

/** 头一次进来：先选放黑胶还是放 CD。选过就记住，以后在顶栏换 */
export function Door() {
  useLang(); const zh = getLang() === 'zh', side = (to: Medium, img: string, big: string, name: string) => <button className={to} onClick={() => swap(to, [''])}><img src={img} srcSet={`${img} 1240w, ${big} 2480w`} sizes="(max-aspect-ratio:1/1) min(86vw, 620px), min(46vw, 820px)" alt="" width="1240" height="1016" fetchPriority="high" draggable={false} /><span>{name}</span></button>;
  return <main className="door"><h1 className="sr">{L('放黑胶还是放 CD', 'Vinyl or CD')}</h1><div className="dtop"><span className="mark"><Mark /><b>PlaVin</b></span><button className="ic lang" lang={zh ? 'en' : 'zh-CN'} aria-label={zh ? 'EN, switch to English' : '中，切换到中文'} onClick={() => setLang(zh ? 'en' : 'zh')}>{zh ? 'EN' : '中'}</button></div>
    {side('lp', lp, lp2, L('黑胶', 'Vinyl'))}{side('cd', cd, cd2, 'CD')}</main>;
}
