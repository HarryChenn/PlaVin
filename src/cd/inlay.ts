import type { Album, Pressing } from '../catalog/types';
import { printed, printedBy } from '../catalog/named';
import { obiOf } from '../catalog/remarks';
import { rng } from '../rng';
import { brief, drawCover, duotone, fit, FONT, inkOn, linesOf, pairOf, paletteOf, trim, type Ctx } from '../scene/art';

const mins = (n: number) => `${Math.floor(n / 60)}:${String(Math.round(n) % 60).padStart(2, '0')}`;
/** 封底怎么排：list 名字左上、曲目一列；mid 全部居中；side 右边一幅配图；run 曲目连成大字一段。曲目多、张数多的只用 list */
export type Back = 'list' | 'mid' | 'side' | 'run';
export function backOf(p: Pressing, cover = true): Back {
  const l = p.sides.filter(s => s.tracks.length), n = l.reduce((k, s) => k + linesOf(s.tracks).length, 0); if (p.sides.length > 2 || n > 15 || n < 3 || l.some(s => s.tracks.some(t => t.head))) return 'list';
  const r = rng(p.id + 'back')(); return r < 0.34 ? 'list' : r < 0.6 ? 'mid' : r < 0.82 ? cover ? 'side' : 'mid' : 'run';
}
/** 条码：照编号固定地画，只是样子 */
function bars(g: Ctx, p: Pressing, x: number, y: number, w: number) { if (!p.barcode) return; const h = w * 0.5, R = rng(p.barcode); g.fillStyle = '#fff'; g.fillRect(x, y, w, h); g.fillStyle = '#111'; let q = x + w * 0.07; while (q < x + w * 0.92) { const k = 1.4 + R() * 3.6; g.fillRect(q, y + h * 0.1, k, h * 0.66); q += k + 1.4 + R() * 3.6; } g.font = `500 ${h * 0.14}px ${FONT}`; g.textAlign = 'center'; g.fillText(p.barcode, x + w / 2, y + h * 0.94); }

/** 封底：没有照片时照资料画。CD 的封底是一整列编了号的曲目，编号从头数到尾；多张的分开写 DISC 1、DISC 2。坐标 1380×1180；有侧标的，右边被它盖住一条，字和条码都让开 */
export function drawInlay(g: Ctx, W: number, H: number, a: Album, p: Pressing, cover?: CanvasImageSource) {
  const pal = paletteOf(a), R = rng(p.id + 'inlay'), kind = backOf(p, !!cover), art = !!cover && R() < 0.5 && kind !== 'side', off = obiOf(p) ? 235 : 0, wide = 1240 - off, mid = 690 - off / 2, discs = p.sides.filter((_, i) => i % 2 === 0), many = discs.length > 1; g.save(); g.scale(W / 1380, H / 1180);
  const bg = pal[R() < 0.6 ? 0 : 1], ink = art ? '#f7f4ec' : inkOn(bg, pal), title = printed(a.title), who = printedBy(a.artist), only = discs[0]?.tracks ?? []; g.fillStyle = bg; g.fillRect(0, 0, 1380, 1180); if (art) { g.save(); g.filter = 'blur(26px)'; g.drawImage(cover!, -90, -190, 1560, 1560); g.restore(); g.fillStyle = 'rgba(12,12,14,.5)'; g.fillRect(0, 0, 1380, 1180); }
  g.fillStyle = ink; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; let lawX = 70, lawW = p.barcode ? wide - 280 : wide;
  if (kind === 'mid') {
    const lh = Math.min(62, 700 / only.length), z = Math.min(36, lh * 0.68), top = 232 + (700 - lh * only.length) / 2 + lh * 0.7; g.textAlign = 'center'; g.fillText(brief(g, title, wide - 40, 58, 800), mid, 124); g.fillText(brief(g, who, wide - 40, 32, 500), mid, 174);
    only.forEach((t, i) => { const time = t.duration && !t.assumed ? mins(t.duration) : ''; g.font = `600 ${z}px ${FONT}`; const tail = time ? g.measureText(`   ${time}`).width : 0, s = trim(g, `${i + 1}. ${printed(t.title, true)}`, wide - 60 - tail), w = g.measureText(s).width; g.textAlign = 'left'; const x = mid - (w + tail) / 2, y = top + i * lh; g.fillText(s, x, y); if (time) { g.globalAlpha = 0.66; g.fillText(`   ${time}`, x + w, y); g.globalAlpha = 1; } }); if (!p.barcode) lawX = mid;
  } else if (kind === 'side') {
    const [d, l] = pairOf(pal), c = duotone(cover!, 1.5, d, l, 560, 1180, 640); if (c) g.drawImage(c, 820, 0, 560, 1180); else { g.save(); g.beginPath(); g.rect(820, 0, 560, 1180); g.clip(); g.translate(820, 0); drawCover(g, 1180, a, true); g.restore(); }
    g.fillStyle = ink; g.fillText(brief(g, title, 690, 56, 800), 70, 118); g.fillText(brief(g, who, 690, 30, 500), 70, 166); const lh = Math.min(50, 740 / only.length), z = Math.min(28, lh * 0.68);
    only.forEach((t, i) => { const time = t.duration && !t.assumed ? mins(t.duration) : '', y = 262 + i * lh; g.font = `500 ${z}px ${FONT}`; g.fillText(String(i + 1), 70, y); g.textAlign = 'right'; g.fillText(time, 760, y); g.textAlign = 'left'; g.fillText(trim(g, printed(t.title, true), 690 - z * 1.8 - (time ? g.measureText(time).width + 20 : 0)), 70 + z * 1.8, y); }); lawW = 690;
  } else if (kind === 'run') {
    // 一首接一首连成一段，占满中间；字号从大往小试，挑放得下的最大的
    const bits = only.flatMap((t, i) => [{ s: String(i + 1), no: true }, ...printed(t.title, true).split(' ').map(s => ({ s, no: false }))]), flow = (z: number) => { g.font = `800 ${z}px ${FONT}`; const gap = z * 0.26, l: { s: string; no: boolean; x: number; row: number }[] = []; let x = 0, row = 0; bits.forEach((b, k) => { const w = g.measureText(b.s).width, next = b.no && bits[k + 1] ? gap + g.measureText(bits[k + 1].s).width : 0; if (x && x + w + next > wide) { x = 0; row++; } l.push({ ...b, x, row }); x += w + gap * (b.no ? 0.8 : bits[k + 1]?.no ? 2.2 : 1); }); return l; };
    let z = 96, l = flow(z); while (z > 24 && ((l[l.length - 1].row + 1) * z * 1.18 > 730 || l.some(b => b.x > wide))) l = flow(z *= 0.95);
    g.fillText(brief(g, title, wide, 40, 700), 70, 104); g.fillText(brief(g, who, wide, 30, 500), 70, 148); g.font = `800 ${z}px ${FONT}`; for (const b of l) { g.globalAlpha = b.no ? 0.45 : 1; g.fillText(b.s, 70 + b.x, 230 + z * 0.8 + b.row * z * 1.18); } g.globalAlpha = 1;
  } else {
    g.fillText(brief(g, title, wide, 62, 800), 70, 116); g.fillText(brief(g, who, wide, 34, 500), 70, 166);
    const all = discs.map((s, i) => ({ i, l: linesOf(s.tracks) })), total = all.reduce((n, d) => n + d.l.length + (many ? 1.6 : 0), 0), cols = total > 44 ? 3 : total > 17 ? 2 : 1, per = Math.ceil(total / cols), lh = Math.min(46, 760 / Math.max(per, 8)), z = Math.min(27, lh * 0.7), cw = (wide - 50 * (cols - 1)) / cols, x0 = cols === 1 && R() < 0.4 && !off ? 250 : 70; let col = 0, y = 250;
    const step = (n = 1) => { y += lh * n; if (y > 250 + lh * per + 2 && col < cols - 1) { col++; y = 250; } };
    for (const { i, l } of all) { if (many) { g.font = `800 ${z * 0.86}px ${FONT}`; g.fillText(`DISC ${i + 1}`, x0 + col * (cw + 50), y); step(1.15); } let n = 0; for (const { head, t } of l) { const X = x0 + col * (cw + 50); if (head) { g.font = `700 ${z}px ${FONT}`; g.fillText(trim(g, head, cw), X, y); step(); continue; } n++; g.font = `500 ${z}px ${FONT}`; const time = t.duration && !t.assumed ? mins(t.duration) : '', w = Math.min(cw, 880); g.fillText(String(n), X, y); g.textAlign = 'right'; g.fillText(time, X + w, y); g.textAlign = 'left'; g.fillText(trim(g, printed(t.title, true), w - z * 2 - (time ? g.measureText(time).width + 20 : 0)), X + z * 1.7, y); step(); } }
  }
  g.fillStyle = ink; g.textAlign = lawX > 500 ? 'center' : 'left'; const law = [p.label.split(', ').slice(0, 2).join(' / '), p.catno, p.year, p.country].filter(Boolean).join('   '); fit(g, law, lawW, 21, 600); g.fillText(law, lawX, 1116); bars(g, p, 1110 - off, 1012, 210); g.restore();
}
