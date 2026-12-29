import { R } from '../medium';
import { useEffect, useMemo, useState } from 'react';
import type { Artist } from '../catalog/artists';
import { useAll } from '../catalog/all';
import { faceOf } from '../catalog/discogs';
import { emblemOf } from '../catalog/emblem';
import { creditOf } from '../catalog/named';
import type { Album } from '../catalog/types';
import { Cover } from './bits';

export const byLink = (raw: string) => `${R}/by/${encodeURIComponent(raw)}`;
/** 名字和另一种写法 */
export const calledOf = (raw: string) => { const l = creditOf(raw); return { name: l.map(x => x.name).join(''), also: l.map(x => x.also).filter(Boolean).join(' / ') }; };
/** 歌手的圆像：连着 Discogs 时用它的照片，否则用他收藏的人最多的那张唱片的封面。top：目录里没有他时，用眼前这张 */
export function Face({ raw, top }: { raw: string; top?: Album }) {
  const [pic, set] = useState<string>(); useEffect(() => { let on = true; set(undefined); void faceOf(raw).then(u => { if (!u || !on) return; const i = new Image(); i.onload = () => { if (on) set(u); }; i.src = u; }); return () => { on = false; }; }, [raw]);
  // 目录先到最前面几百张，等后面的两万多张也到了再定，免得头像换来换去
  const { list, done } = useAll(), a = useMemo(() => done || list.length > 5000 ? emblemOf(raw, list, top) : undefined, [raw, top, list, done]);
  return <span className="face" aria-hidden>{a && <Cover a={a} size={240} seek="slow" round />}{pic && <img src={pic} alt="" draggable={false} />}</span>;
}
/** 一位歌手：点了到他的页面 */
export const WhoCard = ({ x, says, onClick }: { x: Artist; says?: string; onClick?: () => void }) => { const { name, also } = calledOf(x.raw); return <a className="who" href={byLink(x.raw)} onClick={onClick}><Face raw={x.raw} top={x.top} /><span><strong>{name}</strong><small>{[says, also].filter(Boolean).join(' · ')}</small></span></a>; };
