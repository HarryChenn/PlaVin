import { codeOf, ENGLISH } from './country';
import { wearsObi } from './remarks';
import type { Pressing, Shot } from './types';
import { CD } from '../medium';
/**
 * 封面、封底用哪张照片。Discogs 只给照片的先后和大小，不说拍的是什么，图也不让跨站读，认不出内容。
 * 规矩是看过六百多个版本的照片定的：第二张不一定是封底，也可能是标芯、折页、赠品、摆在架子上的实拍；拿不准就不用，照资料画。
 */
const off = (s: Shot) => Math.abs(Math.log(s.w / s.h)), long = (s: Shot) => Math.max(s.w, s.h);
/** 只配厂牌纸袋的地方：英语国家之外，看过的墨西哥、菲律宾单曲也都是。欧洲大陆和日本的单曲多有图片封套 */
const BAGS = new Set([...ENGLISH, 'MX', 'PH']);
/** 只有两张照片、又不是专辑的，拍的是 A、B 两面的标芯，没有封套 */
export function labelsOnly(p: Pick<Pressing, 'shots' | 'notes' | 'rpm' | 'country'>): boolean {
  const t = p.notes ?? ''; if (p.shots?.length !== 2 || /\b(picture|poster|printed) ?(sleeve|cover)|\bPS\b/i.test(t)) return false; if (/\bTest Pressing\b/.test(t)) return true;
  return !/\b(LP|Album|Mini-Album|Compilation)\b/.test(t) && (p.rpm === 78 || /\bPromo\b|\bWhite Label\b/.test(t) || BAGS.has(codeOf(p.country) ?? ''));
}
/** 拿得准的封底：照片拍全了（四张起，封面封底后面还有标芯），头两张都接近正方、差不多大。封面照着边裁、第二张却裁成整整齐齐的正方形，多半是另外拍的 */
export function backIn(l: Shot[] = []): Shot | undefined {
  const [a, b] = l; return l.length > 3 && off(a) < 0.06 && off(b) < 0.06 && long(a) > long(b) * 0.9 && !(a.w !== a.h && b.w === b.h) ? b : undefined;
}

const LONG = /\b(LP|EP|Album|Mini-Album|Compilation)\b/, SAID = /\b(company|generic|die[- ]?cut) (sleeve|cover)\b/i;
/** 折门封套里面的照片：宽是高的两倍上下，又排在封面、封底后面头一张。看过 180 个折门的版本，81 个有这种宽幅的；排在第 2、3 张的 56 个里 55 个就是里面，再往后的多半是外面整幅、海报、条码，不猜 */
export const spreadIn = (l: Shot[] = []): Shot | undefined => l.slice(1, 3).find(s => s.w / s.h > 1.85 && s.w / s.h < 2.2);
/** 能当折页用的：横着拍的 */
export const spreads = (p: Pressing): Shot[] => p.packaging === 'gatefold' ? (p.shots ?? []).filter(s => s.w / s.h > 1.25 && s.w / s.h < 3) : [];
/**
 * 标芯从第几张起、厂牌纸袋是哪一张。标芯照片几乎都是贴着纸边裁的，先 A 面后 B 面。看过 350 个版本：
 * 只有两张的，是标芯；1990 年以前英语国家的七寸拍三张的，标芯在前、第三张是装它的纸袋（29 张里 25 张）；
 * 拍四张的，封面、封底、A、B（LP 14 张全对，七寸 1978 年以后和欧洲日本的全对，十二寸 1990 年以前 17 张里 16 张）。英国那时的单曲多半没有图片封套，四张是 A、B 和纸袋的两面；美国的一半一半，不猜。
 * 五张以上的，中间可能夹着内袋、折页，只对一半，也不猜。彩胶爱拍整张唱片
 */
export function planOf(p: Pressing): { tag?: number; bag?: number } {
  const l = p.shots ?? [], n = l.length, t = p.notes ?? '', y = parseInt(p.year) || 0, c = codeOf(p.country) ?? ''; if (p.look.style === 'picture' || p.shape || p.packaging === 'box') return {}; if (labelsOnly(p)) return { tag: 0 };
  const one = p.size === 7 && !LONG.test(t) && BAGS.has(c), said = p.bag?.kind === 'house' || SAID.test(t), /** 牙买加的单曲多半什么袋子都没有，后面几张是另一张唱片的标芯 */ bag = c === 'JM' ? undefined : 2;
  if (one && n === 3 && !p.pictured && (said || y > 0 && y < 1990)) return { tag: 0, bag };
  if (n !== 4 || l.slice(2).some(s => off(s) > 0.1)) return {}; if (one && !p.pictured && (said || y > 0 && y < 1978)) return !said && (c === 'US' || c === 'CA') ? {} : { tag: 0, bag };
  return y >= 1995 && p.look.style !== 'black' || p.size === 12 && !LONG.test(t) && !(y > 0 && y < 1990) ? {} : { tag: 2 };
}

/** 照片的名字：地址里签名会变，最后这段不变 */
export const shotKey = (u: string) => u.replace(/^.*\/w:\d+\//, '').replace(/\W/g, '').slice(-40);
/** 数字是第几面的标芯，gate 是折页里面 */
export type Side = 'front' | 'rear' | 'gate' | number;
/** 自己挑的：照片的名字；'-' 是不用照片（封底、标芯照资料画，封面换成纸袋）；'=' 是用这张专辑的封面 */
type Mind = { /** 版本号 → [封面, 封底, A 面标芯, B 面标芯…]，0 是没挑过 */ p: Record<string, (string | 0)[]>; /** 照片 → 封套四个角在照片上的哪里（左上、右上、右下、左下，都是 0 到 1） */ q: Record<string, number[]> };
const KEY = 'vinyl-faces', at = (s: Side) => s === 'front' || s === 'gate' ? 0 : s === 'rear' ? 1 : s + 2, /** 折页另记一条，跟在版本号后面 */ under = (pid: string, s: Side) => s === 'gate' ? pid + '~' : pid; let had: { raw: string; v: Mind } | undefined;
const box = (x: unknown): Record<string, unknown> => x && typeof x === 'object' && !Array.isArray(x) ? x as Record<string, unknown> : {};
function read(): Mind {
  let raw = ''; try { raw = localStorage.getItem(KEY) ?? ''; if (had?.raw === raw) return had.v; const x = box(JSON.parse(raw || '{}')), word = (v: unknown) => typeof v === 'string' ? v : 0 as const;
    had = { raw, v: { p: Object.fromEntries(Object.entries(box(x.p)).flatMap(([k, v]) => Array.isArray(v) ? [[k, v.map(word)]] : [])), q: Object.fromEntries(Object.entries(box(x.q)).filter((e): e is [string, number[]] => Array.isArray(e[1]) && fair(e[1]))) } };
  } catch { had = { raw, v: { p: {}, q: {} } }; } return had.v;
}
/** 存不下返回 false，这一次照样用 */
const write = (v: Mind) => { let raw = had?.raw ?? '', ok = true; try { localStorage.setItem(KEY, JSON.stringify(v)); raw = JSON.stringify(v); } catch { ok = false; } had = { raw, v }; return ok; };
export const pickOf = (pid: string, side: Side): string | 0 => read().p[under(pid, side)]?.[at(side)] ?? 0;
export function pickFace(id: string, side: Side, v: string | 0) { const pid = under(id, side), m = read(), l = [...m.p[pid] ?? []]; while (l.length <= at(side)) l.push(0); l[at(side)] = v; while (l.length && !l[l.length - 1]) l.pop(); const p = { ...m.p, [pid]: l }; if (!l.length) delete p[pid]; return write({ ...m, p }); }
/** 四个角合不合理：都在照片里，按顺序围成一块鼓的四边形，不会小得看不清 */
export function fair(q: number[]): boolean {
  if (q.length !== 8 || q.some(v => !(v >= 0 && v <= 1))) return false; let area = 0;
  for (let i = 0; i < 4; i++) { const [x, y, X, Y, a, b] = [0, 1, 2, 3, 4, 5].map(k => q[(i * 2 + k) % 8]); if ((X - x) * (b - Y) - (Y - y) * (a - X) <= 1e-4) return false; area += x * Y - X * y; } return area / 2 > 0.02;
}
export const WHOLE = [0, 0, 1, 0, 1, 1, 0, 1];
/** 裁过的四个角；没裁过就没有 */
export const quadOf = (u: string): number[] | undefined => read().q[shotKey(u)];
export function setQuad(u: string, q?: number[]) { const m = read(), k = shotKey(u), l = { ...m.q }; if (q && q.some((v, i) => v !== WHOLE[i])) l[k] = q.map(v => Math.round(v * 1e4) / 1e4); else delete l[k]; return write({ ...m, q: l }); }

/**
 * CD 的封面、封底。塑料盒的封底纸连着两条盒脊扫，宽是高的 1.28 倍上下，封面和盘面都没有这种比例：看过 71 个版本的照片，第二张是这个比例的 20 个，20 个都是封底。
 * 1.1 到 1.2 的有封底，也有打开的盒子、盘面、贴纸，不猜；盘面没法从比例认，只用 Cover Art Archive 上写明的
 */
export const trayIn = (l: Shot[] = []): Shot | undefined => { const s = l[1], k = s ? s.w / s.h : 0; return k > 1.23 && k < 1.34 ? s : undefined; };
/** 顺序：自己挑的，写明是封底的，按比例认出来的 */
export function cdFaces(p: Pressing): Pick<Pressing, 'coverUrl' | 'backUrl'> {
  const l = p.shots ?? [], find = (k: string | 0) => k ? l.find(s => shotKey(s.u) === k) : undefined, f = pickOf(p.id, 'front'), r = pickOf(p.id, 'rear'), known = p.knownBack;
  const front = find(f) ?? (f || !l[0] || off(l[0]) > 0.1 ? undefined : l[0]), mine = find(r)?.u ?? (known && shotKey(known) === r ? known : undefined);
  return { coverUrl: front?.u, backUrl: mine ?? (r === '-' ? undefined : known ?? (p.cd?.case === 'jewel' ? trayIn(l)?.u : undefined)) };
}

/** 这一版用哪张当封面、封底、标芯：自己挑过的听自己的，没挑过的按上面的规矩 */
export function facesOf(p: Pressing): Pick<Pressing, 'coverUrl' | 'backUrl' | 'bare' | 'labels' | 'bagUrl' | 'bagBack' | 'gateUrl'> {
  if (CD) return cdFaces(p);
  const l = p.shots ?? [], find = (k: string | 0) => k ? l.find(s => shotKey(s.u) === k) : undefined, f = pickOf(p.id, 'front'), r = pickOf(p.id, 'rear'), { tag, bag } = planOf(p), first = tag === 0, mine = find(f), /** 挑的是装它的纸袋：中间照样开着孔 */ sack = !!mine && bag !== undefined && l.indexOf(mine) >= bag, bare = sack || f === '-' || !mine && f !== '=' && first;
  // 长宽差得多的多半带着背景，换成专辑的封面
  const front = sack ? undefined : mine ?? (bare || f === '=' || !l[0] || off(l[0]) > 0.1 ? undefined : l[0]), known = p.knownBack, back = find(r) ?? (r && known && shotKey(known) === r ? { u: known } : undefined) ?? (r === '-' || first && !front || /* 带侧标的常常先拍一张带着的、再拍一张拿掉的，都是正面：看过 78 张日版 LP，第二张是封底的只有 50 张 */ wearsObi(p) ? undefined : first ? undefined : backIn(l)) ?? (known && r !== '-' && !(first && !front) ? { u: known } : undefined);
  const own = sack ? mine : f === '-' || !bare || bag === undefined ? undefined : l[bag], labels = Array.from({ length: Math.max(2, p.sides.length) }, (_, i) => { const k = pickOf(p.id, i); return k === '-' ? undefined : (find(k) ?? (tag === undefined || i > 1 ? undefined : l[tag + i]))?.u; });
  const fold = p.packaging === 'gatefold' ? pickOf(p.id, 'gate') : '-', gate = fold === '-' ? undefined : find(fold) ?? spreadIn(l);
  return { coverUrl: front?.u, backUrl: back?.u, gateUrl: gate?.u, bare: bare || undefined, labels: labels.some(Boolean) ? labels : undefined, bagUrl: own?.u, bagBack: own && r !== '-' && !back && own === l[bag!] ? l[bag! + 1]?.u : undefined };
}
