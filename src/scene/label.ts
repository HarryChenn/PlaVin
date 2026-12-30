import { printed, printedBy } from '../catalog/named';
import * as THREE from 'three';
import type { Album, Pressing, Side } from '../catalog/types';
import { dimsOf, fmt } from '../audio/groove';
import { rpmText } from './turntables';
import { rng } from '../rng';
import { brief, canvas, type Ctx, fit, FONT, linesOf, lum } from './art';
import { gapsOf } from './hub';
import { deep, hottest, inkOn, type Kind, mix, pale, paperOf, vivid, yearOf } from './paper';

/** 标芯：纸贴在唱片中间。版式都是自己画的，按年代换，同一家厂牌同一时期用同一种；颜色跟着封面走 */
const S = 1024, H = S / 2, TAU = Math.PI * 2;

/** 沿圆周写一行，字头朝外。mid 是正中在哪个角度（-90° 是正上方） */
function arc(g: Ctx, text: string, r: number, mid: number, gap = 0) {
  const ch = [...text], w = ch.map(c => g.measureText(c).width + gap), all = w.reduce((a, b) => a + b, 0) - gap; let a = mid - all / r / 2; g.save(); g.textAlign = 'center';
  ch.forEach((c, i) => { const q = a + (w[i] - gap) / r / 2; g.save(); g.translate(H + Math.cos(q) * r, H + Math.sin(q) * r); g.rotate(q + Math.PI / 2); g.fillText(c, 0, 0); g.restore(); a += w[i] / r; }); g.restore();
}
/** 弧形字放不下就缩小 */
function arcFit(g: Ctx, text: string, r: number, mid: number, max: number, size: number, weight: number, stretch: number) { let s = size; for (; s > 16; s *= 0.95) { fit(g, 'x', 999, s, weight, stretch); if (g.measureText(text).width / r < max) break; } arc(g, text, r, mid); }
/** 这个高度上，圆里能写多宽 */
const chord = (y: number, edge = 46) => 2 * Math.sqrt(Math.max(0, (H - edge) ** 2 - (y - H) ** 2));
const cut = (g: Ctx, s: string, w: number) => { if (g.measureText(s).width <= w) return s; while (s.length > 2 && g.measureText(s + '…').width > w) s = s.slice(0, -1); return s.trimEnd() + '…'; };
const RIGHTS = 'ALL RIGHTS RESERVED  ·  UNAUTHORISED COPYING, HIRING, LENDING, PUBLIC PERFORMANCE AND BROADCASTING OF THIS RECORD PROHIBITED  ·  ';

interface Sheet { g: Ctx; name: string; cat: string; year: string; rpm: string; side: string; title: string; artist: string; tracks: Side['tracks']; pal: string[]; R: () => number; /** 纸的颜色；given：资料里写明了，pal 就是它和配它的墨 */ bg: string; given: boolean; /** 胶的颜色 */ base: string }
/** 大孔唱片中间挖掉一大块，字往上下让开。画之前定好 */
let wide = false; const dodge = (y: number) => !wide ? y : y > H + 100 ? 766 + (y - 640) * 0.8 : y > 240 && y < 400 ? 240 + (y - 240) * 0.35 : y;
/** 曲目：center 居中一行一首；否则歌名靠左、时长靠右 */
function songs(s: Sheet, x: number, y: number, w: number, h: number, ink: string, center = false, edge = 46) {
  y = dodge(y); if (wide) h = Math.min(h, 936 - y); if (edge > 46) h = Math.min(h, S - edge - 22 - y); const { g } = s, rows = linesOf(s.tracks); let lh = Math.min(34, h / Math.max(1, rows.length)), z = Math.min(25, lh * 0.8); g.fillStyle = ink; g.font = `500 ${z}px ${FONT}`;
  // 靠左靠右的那种，宽度按最窄的一行算，时长才对得齐
  const room = Math.min(w, H + chord(y + lh * (rows.length - 0.2), 64) / 2 - x);
  // 有放不下的曲名：整面的曲目先一起缩小一点（最多两成，行距跟着收，圆里靠上的地方宽一些），还放不下才截短
  for (const least = z * 0.8; z > least;) {
    const need = Math.max(0, ...rows.map(({ head, t, i }, k) => head ? 0 : (g.measureText(`${center && /^\d+\. /.test(t.title) ? '' : `${i + 1}. `}${printed(t.title, true)}${t.assumed || !t.duration ? '' : fmt(t.duration)}`).width + 18) / (center ? Math.min(w, chord(y + lh * (k + 0.8), edge)) : room)));
    if (need <= 1) break; const q = Math.max(least / z, Math.min(0.96, 0.995 / need)); z *= q; lh = Math.min(lh, Math.max(lh * q, z * 1.25)); g.font = `500 ${z}px ${FONT}`;
  }
  rows.forEach(({ head, t, i }, k) => {
    const b = y + lh * (k + 0.8); if (head) { line(g, head, x, b, center ? Math.min(w, chord(b, edge)) : room, z, 700, center ? 'center' : 'left'); g.font = `500 ${z}px ${FONT}`; return; }
    const time = t.assumed || !t.duration ? '' : fmt(t.duration), tw = time ? g.measureText(time).width + 18 : 0, n = /^\d+\. /.test(t.title) ? '' : `${i + 1}. `; /* 曲名自己带着第几乐章的，不再编号 */
    if (center) { g.textAlign = 'center'; g.fillText(cut(g, n + printed(t.title, true), Math.min(w, chord(b, edge)) - tw) + (time ? `  ${time}` : ''), x, b); return; }
    const nw = z * 1.35; g.textAlign = 'left'; g.fillText(`${i + 1}`, x, b); g.fillText(cut(g, printed(t.title, true), room - nw - tw), x + nw, b); g.textAlign = 'right'; g.fillText(time, x + room, b);
  }); g.textAlign = 'left'; return y + lh * rows.length;
}
const line = (g: Ctx, text: string, x: number, y: number, max: number, size: number, weight: number, align: CanvasTextAlign = 'center', stretch = 100) => { fit(g, text, max, size, weight, stretch); /* 特别长的曲名、署名截短；厂牌名再长也写全 */ if (text.replace(/[\u3040-\u9fff]/g, 'xx').length > 40 && parseFloat(/([\d.]+)px/.exec(g.font)![1]) < size * 0.6) text = brief(g, text, max, size, weight); g.textAlign = align; g.fillText(text, x, dodge(y)); };
const ring = (g: Ctx, r: number, w: number, c: string) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(H, H, r, 0, TAU); g.stroke(); };
const rim = (g: Ctx, r: number, size: number, c: string) => { g.fillStyle = c; g.font = `500 ${size}px ${FONT}`; const w = [...RIGHTS].reduce((a, x) => a + g.measureText(x).width, 0), n = Math.max(1, Math.round(TAU * r / (w * 1.12))), t = RIGHTS.repeat(n); arc(g, t, r, Math.PI / 2, (TAU * r - w * n) / (t.length)); };
/** 中间两边：左边编号、年份，右边转速、面 */
function flank(s: Sheet, ink: string, y = H, big = 60, inset = 0) {
  const { g } = s; g.fillStyle = ink; const l = 176 + inset, r = 846 - inset, w = 2 * (l - 62 - inset * 1.35); line(g, s.cat, l, y - 8, w, 30, 600); line(g, s.year, l, y + 30, 160, 24, 500); line(g, s.side, r, y + 4, 120, big, 800); line(g, `${s.rpm} RPM`, r, y + 42, w, 24, 500);
}

type Draw = (s: Sheet) => void;
const LOOKS: Record<Kind, Draw> = {
  /** 深色底、银字，厂牌名沿着上沿 */
  classic(s) {
    const { g, bg, R } = s, metal = R() < 0.35 ? '#dcc184' : '#d8d8d3', ink = lum(bg) > 0.45 ? inkOn(bg) : metal; g.fillStyle = bg; g.fillRect(0, 0, S, S); ring(g, 484, 3, ink);
    g.fillStyle = ink; arcFit(g, s.name.toUpperCase(), 372, -Math.PI / 2, 2.35, 96, 800, 120); g.font = `600 22px ${FONT}`; arc(g, s.rpm === '45' ? '45 R.P.M.' : s.rpm === '78' ? '78 R.P.M.' : 'LONG PLAYING  ·  33⅓ R.P.M.', 316, -Math.PI / 2, 5); flank(s, ink);
    g.fillStyle = ink; line(g, s.title, H, 716, 620, 46, 700); line(g, s.artist, H, 760, 560, 30, 500); songs(s, H, 780, 700, 150, ink, true);
  },
  /** 上下两色，中间一条宽带 */
  band(s) {
    const { g, pal, bg } = s, light = lum(bg) > 0.45, acc = s.given ? pal[1] : pal.find(c => Math.abs(lum(c) - lum(bg)) > 0.3 && vivid(c) > 30) ?? (light ? deep(pal[1]) : pale(pal[1])), ink = light ? '#1a1817' : '#f2ede0', on = lum(acc) > 0.55 ? '#1a1817' : '#f7f2e6'; g.fillStyle = bg; g.fillRect(0, 0, S, S);
    g.fillStyle = acc; g.fillRect(0, H - 66, S, 132); g.fillStyle = ink; line(g, s.name, H, 300, 640, 118, 900, 'center', 120); g.fillRect(H - 250, dodge(338), 500, 3); flank(s, on, H - 2, 56);
    g.fillStyle = ink; line(g, s.title, H, 648, 700, 44, 700); line(g, s.artist, H, 690, 600, 28, 500); songs(s, H, 712, 720, 200, ink, true);
  },
  /** 天色渐变，一组由粗到细的横条 */
  horizon(s) {
    const { g, pal } = s, l = [...pal].sort((a, b) => lum(a) - lum(b)), low = deep(l[0], 0.2), hot = s.bg, sky = g.createLinearGradient(0, 0, 0, H + 20); sky.addColorStop(0, deep(hot, 0.34)); sky.addColorStop(1, pale(hot, 0.72)); g.fillStyle = low; g.fillRect(0, 0, S, S); g.fillStyle = sky; g.fillRect(0, 0, S, H + 20);
    for (let i = 0; i < 6; i++) { g.fillStyle = pale(hot, 0.72 - i * 0.06); g.fillRect(0, H + 34 + i * 24 - i, S, 15 - i * 2.2); } const ink = '#f6f0e2'; g.fillStyle = ink; line(g, s.name, H, 268, 660, 120, 800, 'center', 120); line(g, s.artist, H, 340, 560, 32, 600);
    g.fillStyle = '#191614'; line(g, s.cat, 178, H - 6, 200, 28, 600); line(g, `${s.side}`, 850, H - 4, 100, 60, 800); g.fillStyle = ink; line(g, s.title, H, 736, 660, 46, 700); songs(s, H, 758, 700, 160, ink, true);
  },
  /** 外沿几道彩色同心圈 */
  rings(s) {
    const { g, pal, bg } = s, ink = lum(bg) > 0.45 ? '#1b1918' : '#f3eee1', cs = [...pal].filter(c => Math.abs(lum(c) - lum(bg)) > 0.12).sort((a, b) => lum(a) - lum(b)); g.fillStyle = bg; g.fillRect(0, 0, S, S);
    const q = cs.length > 1 ? cs : [ink, mix(ink, bg, 0.5)]; q.slice(0, 4).forEach((c, i) => ring(g, 494 - i * 26, 20, c)); const edge = 512 - q.slice(0, 4).length * 26 - 24; g.fillStyle = ink; line(g, s.name, H, 268, chord(230, 512 - edge) - 60, 108, 900, 'center', 80); flank(s, ink, H, 64, (512 - edge) * 0.42);
    g.fillStyle = ink; line(g, s.title, H, 664, Math.min(600, chord(dodge(664), 512 - edge) - 24), 46, 800); line(g, s.artist, H, 704, 560, 28, 600); songs(s, H, 720, 620, 140, ink, true, 512 - edge + 4);
  },
  /** 放射状的两种近色 */
  burst(s) {
    const { g, bg: a } = s, b = mix(a, lum(a) > 0.45 ? '#7a3b16' : '#000000', 0.2), ink = lum(a) > 0.5 ? '#1d1613' : '#f8f2e2', n = 36; g.fillStyle = a; g.fillRect(0, 0, S, S); g.fillStyle = b; for (let i = 0; i < n; i++) { g.beginPath(); g.moveTo(H, H); g.arc(H, H, 740, i / n * TAU, (i + 0.5) / n * TAU); g.fill(); }
    // 中间留一块素的写字
    const f = g.createRadialGradient(H, H, 300, H, H, 470); f.addColorStop(0, a); f.addColorStop(1, a + '00'); g.fillStyle = f; g.fillRect(0, 0, S, S); g.fillStyle = ink; arcFit(g, s.name, 372, -Math.PI / 2, 2.1, 110, 900, 120); flank(s, ink); g.fillStyle = ink; line(g, s.title, H, 690, 620, 46, 800); line(g, s.artist, H, 732, 560, 28, 500); songs(s, H, 752, 600, 160, ink, true); ring(g, 490, 4, ink);
  },
  /** 外圈一行小字，左边厂牌、右边曲目 */
  rim(s) {
    const { g, bg } = s, ink = lum(bg) > 0.45 ? '#181716' : '#f1ede4'; g.fillStyle = bg; g.fillRect(0, 0, S, S); rim(g, 474, 15.5, mix(ink, bg, 0.25)); g.fillStyle = ink;
    line(g, s.name, H, 236, 620, 92, 800, 'center', 100); line(g, s.title, H, 328, 660, 38, 600); line(g, s.artist, H, 368, 600, 26, 500); g.fillRect(92, H - 1, 232, 2); g.fillRect(700, H - 1, 232, 2); line(g, s.cat, 100, H - 18, 220, 28, 600, 'left'); line(g, `${s.rpm} RPM`, 100, H + 36, 200, 24, 500, 'left'); line(g, s.side, 924, H - 16, 100, 62, 800, 'right'); line(g, s.year, 924, H + 36, 160, 24, 500, 'right'); songs(s, 244, 640, 536, 200, ink);
  },
  /** 素白纸，一个大面号 */
  paper(s) {
    const { g, pal, bg } = s, dark = lum(bg) <= 0.45, ink = dark ? '#efece4' : '#171716', acc = s.given ? pal[1] : hottest(pal), hue = s.given ? acc : vivid(acc) > 40 ? (dark ? pale(acc, 0.55) : lum(acc) > 0.6 ? deep(acc, 0.5) : acc) : ink; g.fillStyle = bg; g.fillRect(0, 0, S, S);
    g.fillStyle = hue; line(g, s.side, 246, 408, 260, 300, 900, 'center', 120); g.fillStyle = ink; line(g, s.name, 420, 236, 430, 50, 800, 'left'); line(g, s.cat, 420, 280, 400, 28, 500, 'left'); line(g, [s.year, `${s.rpm} RPM`].filter(Boolean).join('   '), 420, 318, 400, 28, 500, 'left');
    g.fillRect(110, dodge(660), 804, 3); line(g, s.title, 150, 712, 430, 38, 700, 'left'); line(g, s.artist, 874, 712, 270, 26, 500, 'right'); songs(s, 206, 732, 612, 190, ink);
  },
  /** 满版封面色，下方小字 */
  flood(s) {
    const { g, pal, bg } = s, ink = lum(bg) > 0.52 ? '#151414' : '#f8f4ea', acc = pal.filter(c => c !== bg).sort((a, b) => Math.abs(lum(b) - lum(bg)) - Math.abs(lum(a) - lum(bg)))[0]; g.fillStyle = bg; g.fillRect(0, 0, S, S); g.fillStyle = acc; g.beginPath(); g.arc(H, H, 262, 0, TAU); g.fill(); g.fillStyle = bg; g.beginPath(); g.arc(H, H, 176, 0, TAU); g.fill();
    g.fillStyle = ink; line(g, s.title, H, 156, chord(130) - 60, 62, 800, 'center', 120); line(g, s.artist, H, 206, chord(180) - 80, 30, 500); line(g, s.side, 120, H + 24, 110, 74, 900); line(g, s.cat, 902, H - 4, 170, 24, 600); line(g, `${s.rpm} RPM`, 902, H + 30, 170, 22, 500); songs(s, H, 792, 640, 120, ink, true); g.fillStyle = ink; line(g, s.name, H, 948, 300, 24, 700);
  },
  /** 白标：一张没印的白纸，盖了个章 */
  white(s) {
    const { g, R } = s; g.fillStyle = s.bg; g.fillRect(0, 0, S, S); const [c, q] = canvas(S), hue = ['#27356e', '#27356e', '#7c1f24', '#24211f'][Math.floor(R() * 4)]; q.fillStyle = hue;
    line(q, s.title, H, 236, 620, 78, 800, 'center', 100); line(q, [s.name, s.artist].filter(Boolean)[1] ?? s.name, H, 296, 520, 36, 600); if (s.cat) line(q, s.cat, H, 344, 420, 34, 600); line(q, s.side, H, 816, 200, 150, 800);
    // 章上的油墨厚薄不匀
    q.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 2600; i++) { q.globalAlpha = 0.25 + R() * 0.6; q.beginPath(); q.arc(R() * S, 150 + R() * 690, 0.6 + R() * 2.2, 0, TAU); q.fill(); }
    g.save(); g.translate(H, H); g.rotate((R() - 0.5) * 0.16); g.globalAlpha = 0.86; g.drawImage(c, -H + (R() - 0.5) * 24, -H + (R() - 0.5) * 16); g.restore();
  },
  /** 试压片：压片厂印好的表格，填上是哪张 */
  test(s) {
    const { g } = s, ink = '#1b1a19', pen = '#26356f'; g.fillStyle = s.bg; g.fillRect(0, 0, S, S); ring(g, 488, 3, ink); g.fillStyle = ink; line(g, 'TEST PRESSING', H, 214, 640, 74, 800, 'center', 110); if (s.name !== s.artist) line(g, s.name, H, 268, 460, 30, 600);
    const row = (k: string, v: string, x: number, y: number, w: number) => { const q = dodge(y); g.fillStyle = ink; g.fillRect(x, q + 10, w, 2); g.font = `500 17px ${FONT}`; g.textAlign = 'left'; g.fillText(k, x, q - 40); g.fillStyle = pen; line(g, v, x + 8, y, w - 16, 38, 600, 'left'); };
    row('SIDE', s.side, 106, H + 20, 180); row('SPEED', `${s.rpm} RPM`, 738, H + 20, 180); row('ARTIST', s.artist || s.name, 232, 700, 560); row('TITLE', s.title, 232, 790, 560); row('CAT. NO.', s.cat, 312, 880, 400);
  },
  /** 注塑标芯：漆刷在凸出来的一圈上，字和中间一圈留着胶的本色 */
  mould(s) {
    const { g, bg, base } = s, one = s.tracks.length < 2, t = one && s.tracks[0], time = t && !t.assumed && t.duration ? fmt(t.duration) : ''; g.fillStyle = base; g.fillRect(0, 0, S, S);
    g.fillStyle = bg; g.beginPath(); g.arc(H, H, 502, 0, TAU); g.arc(H, H, 272, 0, TAU, true); g.fill(); ring(g, 486, 3, base); g.fillStyle = base;
    line(g, s.name, H, 172, chord(120) - 70, 80, 800, 'center', 110); line(g, `${s.rpm} RPM`, 146, H - 14, 176, 30, 600); line(g, s.year, 146, H + 26, 150, 26, 500); line(g, s.cat, 878, H - 14, 176, 30, 700); line(g, `SIDE ${s.side}`, 878, H + 26, 150, 26, 600);
    line(g, t ? printed(t.title, true) : s.title, H, one ? 846 : 822, one ? 600 : 640, one ? 46 : 38, 700); line(g, s.artist, H, one ? 888 : 852, 520, one ? 32 : 26, 500); if (one) line(g, time, H, 922, 200, 24, 500); else songs(s, H, 858, 560, 92, base, true);
  },
};

/** 标芯的纸比声槽里圈大出来的一点 */
export const LIP = 0.003;
/** gaps：能推出来的中孔周围的缝，挖成透明；back 是背面，左右对调才对得上 */
export function drawLabel(a: Album, p: Pressing, side: Side, force?: Kind, back = false): HTMLCanvasElement {
  const [c, g] = canvas(S), { kind, promo, ...sheet } = paperOf(a, p, force), gaps = gapsOf(p), base = p.look.style === 'black' ? '#101010' : p.look.colors[0];
  wide = kind !== 'mould' && (!!p.largeHole || gaps.length > 0); g.save(); g.beginPath(); g.arc(H, H, H, 0, TAU); g.clip(); LOOKS[kind]({ g, ...sheet, base, cat: p.catno, year: /^\d{4}/.test(p.year) ? p.year.slice(0, 4) : '', rpm: rpmText(side.rpm ?? (p.rpm === 33 && p.spin || p.rpm)), side: side.name, title: printed(a.title), artist: p.label ? printedBy(a.artist) : '', tracks: side.tracks });
  if (promo) { g.fillStyle = '#1b1817'; g.font = `600 20px ${FONT}`; arc(g, 'PROMOTIONAL COPY  ·  NOT FOR SALE', 470, Math.PI / 2, 4); }
  // 纸的颗粒，和印刷时墨色的深浅
  const N = rng(p.id + side.name); if (kind !== 'mould') for (let i = 0; i < 5200; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.055)'; const q = 1 + N() * 2.4; g.fillRect(N() * S, N() * S, q, q); }
  g.restore(); if (gaps.length) { const k = 0.191 / (dimsOf(p).label + LIP) * H, m = back ? -k : k; /* 圆外面补上底色，挖缝时边上不缺口 */ g.globalCompositeOperation = 'destination-over'; g.fillStyle = kind === 'mould' ? base : sheet.bg; g.fillRect(0, 0, S, S); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; for (const l of gaps) { g.beginPath(); for (const [x, y] of l) g.lineTo(H + x * m, H + y * k); g.closePath(); g.fill(); } g.globalCompositeOperation = 'source-over'; } return c;
}

const molds = new Map<string, THREE.Texture>();
/** 压片时模具留下的圈：老唱片是靠外的一道深槽，后来是靠里的浅台阶。全站共用 */
export function press(p: Pressing) {
  const old = yearOf(p) < 1966 && p.size !== 7, k = old ? 'deep' : 'step'; let t = molds.get(k); if (t) return t;
  const [c, g] = canvas(S), R = rng(k), at = (r: number) => old ? 128 - 90 * Math.exp(-(((r - 352) / 9) ** 2)) : 128 + 34 * (1 / (1 + Math.exp((r - 160) / 3))) - 22 * Math.exp(-(((r - 172) / 6) ** 2)); const f = g.createRadialGradient(H, H, 0, H, H, H); for (let i = 0; i <= 256; i++) { const v = Math.round(at(i / 256 * H)); f.addColorStop(i / 256, `rgb(${v},${v},${v})`); } g.fillStyle = f; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 9000; i++) { const x = R() * S, y = R() * S, a = R() * 7, l = 3 + R() * 9; g.strokeStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.07)'; g.lineWidth = 1 + R(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.channel = 1; t.userData.keep = true; molds.set(k, t); return t;
}
