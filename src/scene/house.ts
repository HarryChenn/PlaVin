import type { Album, Bag as Said, Pressing } from '../catalog/types';
import { remarksOf } from '../catalog/remarks';
import { codeOf } from '../catalog/country';
import { rng } from '../rng';
import { dimsOf } from '../audio/groove';
import { canvas, type Ctx, drawDiscIcon, fit, FONT, lum } from './art';
import { deep, hottest, inkOn, mix, pale, paperOf, vivid, yearOf } from './paper';

/** 厂牌自己的开窗纸袋：以前单曲多半没有图片封套，一家厂牌的都装同一种袋子，中间开个圆窗露出标芯。
 *  图案是自己画的，按年代换，同一家厂牌同一时期用同一种；不仿哪一家的样子 */
const ENGLISH = new Set(['GB', 'US', 'CA', 'IE', 'AU', 'NZ', 'ZA', 'JM']);
/** 这一版是不是装在这种袋子里。78 转单张都是；资料写明的（Company Sleeve、Die-Cut Sleeve）也是，除非有这一版自己的照片；pic：手上有这张专辑的封面图；
 *  没写又没有图的，1979 年以前英语国家出的七寸单曲按这种画：那时配图片封套的主要是欧洲大陆和日本 */
export function bagged(a: Pick<Album, 'source'>, p: Pressing, pic: boolean): '' | 'said' | 'likely' {
  const t = p.notes ?? ''; if (p.coverUrl || a.source === 'archive' || p.packaging === 'box' || p.packaging === 'gatefold' || p.shape) return ''; if (p.bag && bagOf(p)) return 'said'; if (p.sides.length > 2) return '';
  if (p.packaging === 'paper') return 'said'; if (p.rpm === 78 || /\b(picture|poster|laminated|printed|screen\w*|hand[- ]?\w*|fold[\w-]*|flip[- ]?back) ?(sleeve|cover|bag|jacket)|\bPS\b/i.test(t)) return '';
  if (bagOf(p)) return 'said';
  return !pic && p.size === 7 && !/\bEP\b|album|compilation|flexi/i.test(t) && yearOf(p) < 1979 && ENGLISH.has(codeOf(p.country) ?? '') ? 'likely' : '';
}
const LONG = (p: Pressing) => p.size > 7 && /\b(LP|Album|Mini-Album|Compilation)\b/.test(p.notes ?? '');
/** 写明的是哪种袋子：先看备注，再看格式。专辑只写“镂空”的，是封面的设计，不是纸袋 */
export function bagOf(p: Pressing): Said | undefined {
  const t = p.notes ?? '', b = p.bag ?? t.split(/[,;]/).map(x => remarksOf(x).bag).find(Boolean) ?? (/\bdie[- ]?cut\b|\bdisco (sleeve|cover|jacket|bag)\b/i.test(t) ? { cut: true as const } : undefined); return b && !b.kind && LONG(p) ? undefined : b;
}
/** 素的袋子：写明 plain、generic 又写了颜色的；十寸、十二寸没写颜色的按白的。七寸只写 generic 的多半还是厂牌的 */
export const bareOf = (b?: Said, size = 12) => b?.kind === 'plain' && (b.hue || size > 7) ? b.hue ?? 'white' : undefined;
/** 袋子多宽（单位 1 = 10 厘米）、圆窗多大（0 是没开窗：素的专辑封套） */
export const bagSize = (p: Pressing) => { const b = bagOf(p); return { w: dimsOf(p).far * 2 + (p.packaging === 'paper' ? 0.06 : 0.09), r: bareOf(b, p.size) && !b!.cut && LONG(p) ? 0 : dimsOf(p).label + 0.05 }; };
const STOCK: Record<string, string> = { white: '#f0ece2', black: '#201e1d', brown: '#a98357', kraft: '#bd9763', red: '#a83a30', blue: '#31557f', green: '#386a4d', yellow: '#dcb03f', orange: '#cf6e30', pink: '#d993a0', grey: '#9b988f' };
type Bag = { g: Ctx; name: string; /** 圆窗半径 */ r: number; /** 纸 */ stock: string; /** 主色 */ hue: string; ink: string; R: () => number; rpm: string };
const TAU = Math.PI * 2, C = 500;
const disc = (g: Ctx, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(C, C, r, 0, TAU); g.fill(); }, ring = (g: Ctx, r: number, w: number, c: string) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(C, C, r, 0, TAU); g.stroke(); };
const say = (g: Ctx, t: string, x: number, y: number, max: number, size: number, c: string, align: CanvasTextAlign = 'center', stretch = 110, weight = 800) => { g.fillStyle = c; fit(g, t, max, size, weight, stretch); g.textAlign = align; g.fillText(t, x, y); g.textAlign = 'left'; };
const DRAW: Record<string, (b: Bag) => void> = {
  /** 牛皮纸，一种墨：双线框，厂牌名在上，转速在下 */
  frame({ g, name, r, stock, ink, rpm }) {
    g.fillStyle = stock; g.fillRect(0, 0, 1000, 1000); g.strokeStyle = ink; g.lineWidth = 10; g.strokeRect(40, 40, 920, 920); g.lineWidth = 3; g.strokeRect(60, 60, 880, 880); ring(g, r + 26, 5, ink); ring(g, r + 40, 2, ink);
    say(g, name.toUpperCase(), C, Math.min(206, C - r - 74), 760, 112, ink, 'center', 118, 850); g.fillStyle = ink; g.fillRect(C - 150, 846, 90, 3); g.fillRect(C + 60, 846, 90, 3); say(g, rpm, C, 860, 110, 42, ink); say(g, 'R.P.M.', C, 900, 200, 22, ink, 'center', 100, 600);
  },
  /** 竖条，上下各留一块写厂牌名 */
  stripe({ g, name, r, stock, hue, R, rpm }) {
    const n = 9 + Math.floor(R() * 4) * 2, w = 1000 / n; g.fillStyle = stock; g.fillRect(0, 0, 1000, 1000); g.fillStyle = hue; for (let i = 0; i < n; i += 2) g.fillRect(i * w, 0, w, 1000); disc(g, r + 58, stock); ring(g, r + 40, 6, hue);
    g.fillStyle = stock; g.fillRect(0, 74, 1000, 150); g.fillRect(0, 850, 1000, 62); const ink = deep(hue, 0.24); say(g, name, C, 184, 880, 116, ink, 'center', 118, 850); say(g, `${rpm} RPM`, C, 894, 300, 38, ink, 'center', 110, 700);
  },
  /** 厂牌名一行一行印满，隔行错开、一深一浅 */
  repeat({ g, name, r, stock, hue }) {
    const soft = mix(stock, hue, 0.42); g.fillStyle = stock; g.fillRect(0, 0, 1000, 1000); g.font = `850 74px ${FONT}`; const t = `${name}   `, w = g.measureText(t).width; g.save(); g.translate(C, C); g.rotate(-0.21); for (let i = -9; i <= 9; i++) { g.fillStyle = i % 2 ? hue : soft; for (let x = -900 - (i & 1 ? w / 2 : 0); x < 900; x += w) g.fillText(t, x, i * 92 + 26); } g.restore(); disc(g, r + 54, hue); ring(g, r + 36, 5, stock);
  },
  /** 从圆窗往外一圈一圈 */
  rings({ g, name, r, stock, hue, R }) {
    const cs = [hue, mix(hue, stock, 0.55), stock, mix(hue, '#000000', 0.35)], step = 62 + R() * 34; const n = Math.ceil((720 - r) / step); for (let i = n; i >= 0; i--) disc(g, r + 20 + i * step, cs[i % 4]); g.fillStyle = cs[n % 4]; g.globalCompositeOperation = 'destination-over'; g.fillRect(0, 0, 1000, 1000); g.globalCompositeOperation = 'source-over';
    g.fillStyle = stock; g.fillRect(0, 872, 1000, 128); say(g, name, 44, 966, 912, 92, deep(hue, 0.24), 'left', 118, 850);
  },
  /** 从圆窗往外放射 */
  sun({ g, name, r, stock, hue, R }) {
    const n = 16 + Math.floor(R() * 3) * 4, to = mix(hue, stock, 0.72); g.fillStyle = to; g.fillRect(0, 0, 1000, 1000); g.fillStyle = hue; for (let i = 0; i < n; i++) { g.beginPath(); g.moveTo(C, C); g.arc(C, C, 760, (i + 0.25) / n * TAU, (i + 0.75) / n * TAU); g.fill(); } disc(g, r + 70, stock); ring(g, r + 48, 10, hue);
    g.fillStyle = stock; g.fillRect(0, 0, 1000, 150); say(g, name, C, 112, 900, 100, deep(hue, 0.24), 'center', 118, 850);
  },
  /** 几道波浪 */
  wave({ g, name, stock, hue, R }) {
    const cs = [hue, mix(hue, stock, 0.5), mix(hue, '#000000', 0.3)], k = 0.006 + R() * 0.003, q = R() * 6; g.fillStyle = stock; g.fillRect(0, 0, 1000, 1000); for (let i = 0; i < 7; i++) { const y = 250 + i * 104; g.fillStyle = cs[i % 3]; g.beginPath(); for (let x = 0; x <= 1000; x += 20) g.lineTo(x, y + Math.sin(x * k + q) * 58); for (let x = 1000; x >= 0; x -= 20) g.lineTo(x, y + 62 + Math.sin(x * k + q + 0.25) * 58); g.fill(); }
    say(g, name, 44, 146, 912, 112, deep(hue, 0.24), 'left', 118, 850);
  },
  /** 一整片颜色，厂牌名放大到边 */
  flat({ g, name, r, stock, hue }) { const on = inkOn(hue); g.fillStyle = hue; g.fillRect(0, 0, 1000, 1000); say(g, name, C, 176, 920, 170, on === '#1b1817' ? on : stock, 'center', 122, 900); ring(g, r + 22, 4, on === '#1b1817' ? on : stock); },
};
const ERA: [number, string[]][] = [[1958, ['frame']], [1968, ['stripe', 'repeat', 'frame', 'sun']], [1979, ['rings', 'wave', 'sun', 'repeat', 'stripe']], [9999, ['flat', 'rings', 'repeat', 'flat']]];
/** 画一面，两面一样。r 是圆窗半径，按边长 1 算。没有厂牌的，袋子上什么都不印 */
export function drawHouse(g: Ctx, size: number, a: Album, p: Pressing, r: number) {
  const { bg, pal } = paperOf(a, p), y = p.rpm === 78 ? Math.min(1957, yearOf(p)) : yearOf(p), name = p.label.replace(/\s*\(\d+\)$/, '').trim(), at = ERA.findIndex(e => y < e[0]), R = rng(`bag${name}${at}`), kind = ERA[at][1][Math.floor(R() * ERA[at][1].length)];
  const b = bagOf(p), bare = bareOf(b, p.size), told = b?.hue && !/white|black|grey/.test(b.hue) ? STOCK[b.hue] : undefined;
  let hue = told ?? (vivid(bg) > 45 ? bg : hottest(pal)); if (!told && lum(hue) > 0.7) hue = mix(hue, '#3a2a1a', 0.3); if (vivid(hue) < 40) hue = ['#8c2f26', '#28506e', '#2f5d46', '#b5642a'][Math.floor(R() * 4)]; const kraft = kind === 'frame', stock = kraft ? ['#c9a873', '#d6bd92', '#bfa67c'][Math.floor(R() * 3)] : pale(mix('#efe5cf', hue, 0.06), 0.84);
  g.save(); g.scale(size / 1000, size / 1000); g.beginPath(); g.rect(0, 0, 1000, 1000); g.clip();
  if (bare) { g.fillStyle = STOCK[bare]; g.fillRect(0, 0, 1000, 1000); } else if (name) DRAW[kind]({ g, name, r: r * 1000, stock, hue, ink: kraft ? deep(hue, 0.17) : deep(hue), R, rpm: p.rpm === 33 ? '33⅓' : String(p.rpm) }); else { g.fillStyle = y < 1968 ? '#cdb083' : '#efe9dc'; g.fillRect(0, 0, 1000, 1000); }
  // 便宜的薄纸：颗粒粗一点，墨印得不太匀
  const N = 200, [c, h] = canvas(N), d = h.createImageData(N, N), Q = rng(name + 'grain'); for (let i = 0; i < N * N; i++) { d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = Q() < 0.5 ? 0 : 255; d.data[i * 4 + 3] = Q() * (bare === 'black' ? 6 : bare ? 9 : 16); } h.putImageData(d, 0, 0); g.drawImage(c, 0, 0, 1000, 1000); g.restore();
}
/** 平面的一整只袋子，圆窗里露出唱片。label 是按这一版画好的标芯，没给就用小图标上那种没有字的 */
export function drawBagged(g: Ctx, size: number, a: Album, p: Pressing, label?: CanvasImageSource) {
  const { w, r } = bagSize(p), m = size / 2, k = size / w, D = Math.round(dimsOf(p).far * 2 * k), q = dimsOf(p).label * k; drawHouse(g, size, a, p, r / w); if (!r) return; g.save(); g.beginPath(); g.arc(m, m, r * k, 0, TAU); g.clip(); g.fillStyle = '#857a69'; g.fillRect(0, 0, size, size); g.drawImage(drawDiscIcon(D, p, a), m - D / 2, m - D / 2, D, D);
  if (label) { g.save(); g.beginPath(); g.arc(m, m, q, 0, TAU); g.clip(); g.drawImage(label, m - q, m - q, q * 2, q * 2); g.restore(); g.fillStyle = '#857a69'; g.beginPath(); g.arc(m, m, (p.largeHole ? 0.191 : 0.036) * k, 0, TAU); g.fill(); }
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = size * 0.006; g.shadowColor = '#000a'; g.shadowBlur = size * 0.02; g.beginPath(); g.arc(m, m, r * k + size * 0.003, 0, TAU); g.stroke(); g.restore();
}
