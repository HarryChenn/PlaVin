import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, Crop, RotateCcw, X } from 'lucide-react';
import { fair, facesOf, pickFace, pickOf, quadOf, setQuad, shotKey, spreads, WHOLE, type Side } from '../catalog/faces';
import type { Album, Pressing } from '../catalog/types';
import { L, M } from '../i18n';
import { CD } from '../medium';
import { canvas, drawBack, drawGate } from '../scene/art';
import { drawBagged } from '../scene/house';
import { drawInlay } from '../cd/case';
import { drawLabel } from '../scene/label';
import { halfOf } from '../scene/warp';
import { IconBtn } from './bits';

/** 封套、标芯用哪张照片：列出这一版在 Discogs 上的照片，点哪张就换成哪张；带着背景的，把四个角拖到封套的角上。唱片拿出来以后换的是标芯，tag 是第几面；折门打开时换的是里面。mended 是换过以后要做的事，trimmed 是裁的时候 */
export function Faces({ a, p, rear, tag, gate, turn, mended, trimmed, close, boxRef }: { a: Album; p: Pressing; rear: boolean; tag?: number; gate?: boolean; turn: (rear: boolean) => void; mended: () => void; trimmed: () => void; close: () => void; boxRef: React.RefObject<HTMLElement | null> }) {
  const lab = tag !== undefined, side: Side = gate ? 'gate' : tag ?? (rear ? 'rear' : 'front'), url = gate ? p.gateUrl : lab ? p.labels?.[tag] : rear ? p.backUrl ?? p.bagBack ?? p.bagUrl : p.coverUrl ?? p.bagUrl, shots = gate ? spreads(p) : p.shots ?? [], [cut, setCut] = useState(''), lp = CD || /\b(LP|Album|Mini-Album|Compilation)\b/.test(p.notes ?? '');
  const pick = (v: string) => {
    pickFace(p.id, side, v);
    // 两面的标芯多半挨着拍：挑了这一面，那一面还空着就顺手贴上旁边那张
    if (lab && v !== '-' && !p.labels?.[tag ^ 1] && !pickOf(p.id, tag ^ 1) && p.sides[tag ^ 1]) { const s = shots[shots.findIndex(x => shotKey(x.u) === v) + (tag % 2 ? -1 : 1)]; if (s && ![p.coverUrl, p.backUrl, p.bagUrl, p.bagBack].includes(s.u)) pickFace(p.id, tag ^ 1, shotKey(s.u)); }
    Object.assign(p, facesOf(p)); mended();
  }, /** 不用照片时是什么样：封底、标芯照资料画；单曲装进纸袋；专辑用这张专辑的封面 */ other = gate || lab || rear || !lp ? '-' : '=', others = gate || lab || (rear ? !p.bagUrl : !lp || !!a.coverUrl && !shots.some(s => shotKey(s.u) === shotKey(a.coverUrl!)));
  const name = gate ? L('折页的照片', 'Gatefold photos') : lab ? M('标芯的照片', 'Label photos', '盘面的照片', 'Disc photos') : M('封套的照片', 'Sleeve photos', '盒子的照片', 'Case photos'), face = lab ? p.sides[tag]?.name ?? '' : '';
  useEffect(() => setCut(''), [side, p.id]);
  return <aside ref={boxRef} className="panel faces" aria-label={name}>
    <div className="head">{cut ? <h2>{lab ? L('圈出标芯', 'Crop to the label') : L('裁掉背景', 'Crop')}</h2>  : gate ? <h2>{L('折页里面', 'Inside the gatefold')}</h2> : lab ? <h2>{L(`${face} 面标芯`, `Side ${face} label`)}</h2> : <div className="seg" role="group" aria-label={L('哪一面', 'Side')}>{[false, true].map(r => <button key={+r} aria-pressed={rear === r} onClick={() => turn(r)}>{r ? L('封底', 'Back') : L('封面', 'Front')}</button>)}</div>}
      {cut ? <IconBtn label={L('裁好了', 'Done')} onClick={() => setCut('')}><Check /></IconBtn> : <IconBtn label={L('关闭', 'Close')} onClick={close}><X /></IconBtn>}</div>
    {cut ? lab ? <Ring key={cut} u={cut} done={trimmed} /> : <Corners key={cut} u={cut} fold={gate} done={trimmed} /> : <>
      <ul className={gate ? 'wide' : undefined}>{others && <li><button aria-pressed={!url} aria-label={gate ? L('照资料画的折页', 'Drawn from the listing') : lab ? L('照资料画的标芯', 'Drawn from the listing') : rear && !p.bare ? L('照资料画的封底', 'Drawn from the listing') : lp && !rear ? L('这张专辑的封面', 'Album cover') : L('纸袋', 'Paper sleeve')} onClick={() => pick(other)}>{other === '=' ? <img src={a.coverUrl} alt="" /> : <Drawn a={a} p={p} rear={rear} tag={tag} gate={gate} />}</button></li>}
        {side === 'rear' && p.knownBack && <li><button aria-pressed={url === p.knownBack} aria-label={L('写明是封底的图', 'Image listed as the back cover')} onClick={() => pick(shotKey(p.knownBack!))}><img src={p.knownBack} alt="" /></button></li>}
        {shots.map((s, i) => <li key={s.u}><button aria-pressed={s.u === url} aria-label={L(`第 ${i + 1} 张照片`, `Photo ${i + 1}`)} onClick={() => pick(shotKey(s.u))}><img src={s.t} alt="" loading="lazy" /></button>{s.u === url && <IconBtn label={lab ? L('圈出标芯', 'Crop to the label') : L('裁掉背景', 'Crop out the background')} onClick={() => setCut(s.u)}><Crop /></IconBtn>}</li>)}</ul>
      <p>{gate ? L('挑一张折页打开时的照片，一张管左右两面。照片带着背景的，点裁剪去掉。', 'Pick a photo of the open gatefold. It covers both halves. If it shows the background, crop it out.') : lab ? L('点哪张，这一面就贴哪张。拍的是整张唱片时，点裁剪把标芯圈出来。', 'Pick the photo for this side. If it shows the whole record, crop it to the label.') : rear ? L('Discogs 不标哪张是封底，不对就换一张。照片带着背景的，点裁剪去掉。', 'Discogs does not say which photo is the back cover, so change it if it is wrong. If a photo shows the background, crop it out.') : L('换成别的照片，或者裁掉照片里的背景。', 'Use another photo, or crop out the background.')}</p></>}
  </aside>;
}
/** 画好了当图片放：圆角的面板里再有圆角的画布，Chrome 会把后面的 3D 画面丢掉 */
function Drawn({ a, p, rear, tag, gate }: { a: Album; p: Pressing; rear: boolean; tag?: number; gate?: boolean }) {
  const [src, set] = useState(''); useEffect(() => { const [c, g] = canvas(240); const s = tag === undefined ? undefined : p.sides[tag]; if (gate) { c.width = 480; drawGate(g, 240, a, p, true); g.translate(240, 0); drawGate(g, 240, a, p, false); } else if (s) g.drawImage(drawLabel(a, p, s), 0, 0, 240, 240); else if (rear && CD) drawInlay(g, 240, 240, a, p); else if (rear && !p.bare) drawBack(g, 240, a, p); else drawBagged(g, 240, a, p); set(c.toDataURL()); }, [a, p, rear, tag, gate, p.bare]);
  return src ? <img src={src} alt="" /> : null;
}
const CORNERS: [string, string][] = [['左上角', 'Top left corner'], ['右上角', 'Top right corner'], ['右下角', 'Bottom right corner'], ['左下角', 'Bottom left corner']];
/** 照片上四个角各一个把手。手指会挡住要对的地方，拖的时候旁边放大给看 */
function Corners({ u, fold, done }: { u: string; /** 是折页：标出中缝，好对齐 */ fold?: boolean; done: () => void }) {
  const [q, setQ] = useState(() => quadOf(u) ?? WHOLE), [on, setOn] = useState(-1), box = useRef<HTMLDivElement>(null), [wide, setWide] = useState([1, 1]), late = useRef(0), now = useRef(q);
  const save = () => { late.current = 0; setQuad(u, now.current); done(); }, put = (i: number, x: number, y: number) => { const n = [...now.current]; n[i * 2] = Math.min(1, Math.max(0, x)); n[i * 2 + 1] = Math.min(1, Math.max(0, y)); if (!fair(n)) return; now.current = n; setQ(n); /* 封套跟着变，一帧最多一次 */ late.current ||= requestAnimationFrame(save); };
  useEffect(() => () => { if (late.current) { cancelAnimationFrame(late.current); save(); } }, []);
  const drag = (i: number) => (e: React.PointerEvent) => {
    if (e.button) return; const t = e.currentTarget as HTMLElement, r = box.current!.getBoundingClientRect(), [dx, dy] = [e.clientX - r.left - now.current[i * 2] * r.width, e.clientY - r.top - now.current[i * 2 + 1] * r.height]; t.setPointerCapture(e.pointerId); setOn(i); setWide([r.width, r.height]);
    const move = (m: PointerEvent) => put(i, (m.clientX - r.left - dx) / r.width, (m.clientY - r.top - dy) / r.height), end = () => { setOn(-1); t.removeEventListener('pointermove', move); t.removeEventListener('pointerup', end); t.removeEventListener('pointercancel', end); }; t.addEventListener('pointermove', move); t.addEventListener('pointerup', end); t.addEventListener('pointercancel', end);
  };
  const key = (i: number) => (e: React.KeyboardEvent) => { const s = e.shiftKey ? 0.05 : 0.005, d = ({ ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] } as Record<string, number[]>)[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); put(i, q[i * 2] + d[0], q[i * 2 + 1] + d[1]); } };
  const pts = [0, 1, 2, 3].map(i => `${q[i * 2] * 100},${q[i * 2 + 1] * 100}`).join(' '), Z = 2.4, R = 52, x = q[on * 2], y = q[on * 2 + 1];
  useLayoutEffect(() => { const r = box.current?.getBoundingClientRect(); if (r) setWide([r.width, r.height]); }, []);
  return <><div className="corners" ref={box}><img src={u} alt={L('要裁的照片', 'Photo to crop')} draggable={false} />
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path fillRule="evenodd" d={`M0 0H100V100H0ZM${pts.replace(/ /g, 'L')}Z`} /><polygon points={pts} />{fold && (() => { const h = halfOf(q, 0); return <line x1={h[2] * 100} y1={h[3] * 100} x2={h[4] * 100} y2={h[5] * 100} />; })()}</svg>
    {CORNERS.map(([zh, en], i) => <button key={en} aria-label={L(zh, en)} className={on === i ? 'on' : undefined} style={{ left: `${q[i * 2] * 100}%`, top: `${q[i * 2 + 1] * 100}%` }} onPointerDown={drag(i)} onKeyDown={key(i)} />)}
    {on >= 0 && <i aria-hidden="true" style={{ [x < 0.5 ? 'right' : 'left']: 6, [y < 0.5 ? 'bottom' : 'top']: 6, backgroundImage: `url("${u}")`, backgroundSize: `${wide[0] * Z}px ${wide[1] * Z}px`, backgroundPosition: `${R - x * wide[0] * Z}px ${R - y * wide[1] * Z}px` } as React.CSSProperties} />}</div>
    <div className="row"><p>{fold ? L('把四个角拖到折页的四个角上，中间的线对着中缝', 'Drag each corner to a corner of the open sleeve, with the line on the fold') : L('把四个角拖到封套的四个角上', 'Drag each corner to a corner of the sleeve')}</p>{q.some((v, i) => v !== WHOLE[i]) && <IconBtn label={L('恢复整张照片', 'Use the whole photo')} onClick={() => { now.current = WHOLE; setQ(WHOLE); setQuad(u); done(); }}><RotateCcw /></IconBtn>}</div></>;
}
/** 拍的是整张唱片：用一个圈把标芯圈出来。按住圈里拖是挪，拖边上的把手是放大缩小。存成圈外面那个正方形的四个角 */
function Ring({ u, done }: { u: string; done: () => void }) {
  const box = useRef<HTMLDivElement>(null), [size, setSize] = useState<[number, number]>(), late = useRef(0), now = useRef({ x: 0.5, y: 0.5, r: 0.5 }), [c, setC] = useState(now.current), /** 半径按短边算 */ m = size ? Math.min(...size) : 1, [w, h] = size ?? [1, 1];
  const save = () => { late.current = 0; const { x, y, r } = now.current, a = r * m / w, b = r * m / h, k = (v: number) => Math.min(1, Math.max(0, v)), q = [x - a, y - b, x + a, y - b, x + a, y + b, x - a, y + b].map(k); if (fair(q)) { setQuad(u, q); done(); } };
  const put = (x: number, y: number, r: number) => { const R = Math.min(0.5, Math.max(0.09, r)), a = R * m / w, b = R * m / h; now.current = { r: R, x: Math.min(1 - a, Math.max(a, x)), y: Math.min(1 - b, Math.max(b, y)) }; setC(now.current); late.current ||= requestAnimationFrame(save); };
  useEffect(() => () => { if (late.current) { cancelAnimationFrame(late.current); save(); } }, []);
  const ready = (i: HTMLImageElement | null) => { if (!i?.naturalWidth || size) return; const s: [number, number] = [i.naturalWidth, i.naturalHeight], q = quadOf(u), k = Math.min(...s); setSize(s); if (q) { now.current = { x: (q[0] + q[2]) / 2, y: (q[1] + q[5]) / 2, r: Math.min(0.5, (q[2] - q[0]) * s[0] / k / 2) }; setC(now.current); } };
  const drag = (grow: boolean) => (e: React.PointerEvent) => {
    if (e.button) return; e.stopPropagation(); const t = e.currentTarget as HTMLElement, b = box.current!.getBoundingClientRect(), s = now.current, [x0, y0] = [e.clientX, e.clientY], M = Math.min(b.width, b.height), cx = b.left + s.x * b.width, cy = b.top + s.y * b.height, d0 = Math.hypot(x0 - cx, y0 - cy); t.setPointerCapture(e.pointerId);
    const move = (n: PointerEvent) => grow ? put(s.x, s.y, s.r + (Math.hypot(n.clientX - cx, n.clientY - cy) - d0) / M) : put(s.x + (n.clientX - x0) / b.width, s.y + (n.clientY - y0) / b.height, s.r), end = () => { t.removeEventListener('pointermove', move); t.removeEventListener('pointerup', end); t.removeEventListener('pointercancel', end); }; t.addEventListener('pointermove', move); t.addEventListener('pointerup', end); t.addEventListener('pointercancel', end);
  };
  const key = (grow: boolean) => (e: React.KeyboardEvent) => { const s = e.shiftKey ? 0.05 : 0.005, d = ({ ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] } as Record<string, number[]>)[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); if (grow) put(c.x, c.y, c.r + (d[0] - d[1])); else put(c.x + d[0], c.y + d[1], c.r); };
  const a = c.r * m / w * 100, b = c.r * m / h * 100, X = c.x * 100, Y = c.y * 100, k = Math.SQRT1_2;
  return <><div className="corners ring" ref={box}><img src={u} ref={ready} onLoad={e => ready(e.currentTarget)} alt={L('要裁的照片', 'Photo to crop')} draggable={false} />
    {size && <><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path fillRule="evenodd" d={`M0 0H100V100H0ZM${X - a} ${Y}a${a} ${b} 0 1 0 ${a * 2} 0a${a} ${b} 0 1 0 ${-a * 2} 0Z`} /><ellipse cx={X} cy={Y} rx={a} ry={b} /></svg>
      <button className="whole" aria-label={L('标芯的位置', 'Label position')} style={{ left: `${X - a}%`, top: `${Y - b}%`, width: `${a * 2}%`, height: `${b * 2}%` }} onPointerDown={drag(false)} onKeyDown={key(false)} />
      <button aria-label={L('标芯的大小', 'Label size')} style={{ left: `${X + a * k}%`, top: `${Y + b * k}%`, cursor: 'nwse-resize' }} onPointerDown={drag(true)} onKeyDown={key(true)} /></>}</div>
    <div className="row"><p>{L('按住圈挪到标芯上，拖小圆点改大小', 'Move the circle onto the label and drag the dot to resize')}</p>{size && (c.r < 0.5 || c.x !== 0.5 || c.y !== 0.5) && <IconBtn label={L('恢复整张照片', 'Use the whole photo')} onClick={() => { now.current = { x: 0.5, y: 0.5, r: 0.5 }; setC(now.current); setQuad(u); done(); }}><RotateCcw /></IconBtn>}</div></>;
}
