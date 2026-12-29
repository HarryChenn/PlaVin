import { atDoor, CD, mediumOf, R } from '../medium';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Source } from '../catalog';
import { useLang } from '../i18n';
import { again } from '../again';
import { ArtistPage } from './ArtistPage';
import { Browse } from './Browse';
import { Door } from './Door';
import { Shared, Shelf } from './Shelf';
import { AlbumPage } from './AlbumPage';
import { LabelPage } from './LabelPage';
import { Moving } from './bits';
import { arrive, read, restore } from './trail';
const Player = lazy(() => again(() => import('./Player')));

export function App() {
  useLang();
  const [r, set] = useState(read), back = useRef(0);
  useEffect(() => { arrive(); const f = () => { /* 换到了另一边：名单、文字、场景都不一样，整页重开 */ if (mediumOf(location.hash) === 'cd' !== CD) return location.reload(); document.documentElement.classList.remove('away'); back.current = arrive(); set(read()); if (!location.hash.startsWith(`${R}/play`)) scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  // 退回专辑页、收藏时还在原来的位置；找唱片那页自己会记
  useLayoutEffect(() => { const y = back.current; back.current = 0; if (y && (r[0] === 'album' || r[0] === 'shelf' || r[0] === 'by' || r[0] === 'label' || r[0] === 'style')) return restore(y); }, [r]);
  if (atDoor()) return <Door />;
  if (r[0] === 'play' && r[3]) return <Suspense fallback={<Moving />}><Player src={r[1] as Source} id={r[2]} pid={r[3]} /></Suspense>;
  // 播放的网址少了版本号，就去那张专辑的页面
  if ((r[0] === 'album' || r[0] === 'play') && r[2]) return <AlbumPage key={r[1] + r[2]} src={r[1] as Source} id={r[2]} pid={r[3]} />;
  if (r[0] === 'shelf') return r[1] ? <Shared key={r[1]} data={r[1]} /> : <Shelf />;
  if ((r[0] === 'label' || r[0] === 'style') && r[1]?.trim()) return <LabelPage key={r[0] + r[1]} name={r[1].trim()} style={r[0] === 'style'} at={r[2]} />;
  return r[0] === 'by' && r[1]?.trim() ? <ArtistPage key={r[1]} who={r[1].trim()} /> : <Browse at={r} />;
}
