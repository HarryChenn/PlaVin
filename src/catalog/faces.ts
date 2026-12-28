import { codeOf, ENGLISH } from './country';
import { wearsObi } from './remarks';
import type { Pressing, Shot } from './types';
/**
 * 封面、封底用哪张照片。Discogs 只给照片的先后和大小，不说拍的是什么，图也不让跨站读，认不出内容。
 * 规矩是看过 170 多个版本的照片定的：第二张不一定是封底，也可能是标芯、折页、赠品、摆在架子上的实拍；拿不准就不用，封底照资料画。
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

/** 照片的名字：地址里签名会变，最后这段不变 */
export const shotKey = (u: string) => u.replace(/^.*\/w:\d+\//, '').replace(/\W/g, '').slice(-40);
export type Side = 'front' | 'rear';
/** 自己挑的：照片的名字；'-' 是不用照片（封底照资料画，封面换成纸袋）；'=' 是用这张专辑的封面 */
type Mind = { /** 版本号 → [封面, 封底]，0 是没挑过 */ p: Record<string, [string | 0, string | 0]>; /** 照片 → 封套四个角在照片上的哪里（左上、右上、右下、左下，都是 0 到 1） */ q: Record<string, number[]> };
const KEY = 'vinyl-faces', AT = { front: 0, rear: 1 } as const; let had: { raw: string; v: Mind } | undefined;
const box = (x: unknown): Record<string, unknown> => x && typeof x === 'object' && !Array.isArray(x) ? x as Record<string, unknown> : {};
function read(): Mind {
  let raw = ''; try { raw = localStorage.getItem(KEY) ?? ''; if (had?.raw === raw) return had.v; const x = box(JSON.parse(raw || '{}')), word = (v: unknown) => typeof v === 'string' ? v : 0 as const;
    had = { raw, v: { p: Object.fromEntries(Object.entries(box(x.p)).flatMap(([k, v]) => Array.isArray(v) ? [[k, [word(v[0]), word(v[1])] as [string | 0, string | 0]]] : [])), q: Object.fromEntries(Object.entries(box(x.q)).filter((e): e is [string, number[]] => Array.isArray(e[1]) && fair(e[1]))) } };
  } catch { had = { raw, v: { p: {}, q: {} } }; } return had.v;
}
/** 存不下返回 false，这一次照样用 */
const write = (v: Mind) => { let raw = had?.raw ?? '', ok = true; try { localStorage.setItem(KEY, JSON.stringify(v)); raw = JSON.stringify(v); } catch { ok = false; } had = { raw, v }; return ok; };
export const pickOf = (pid: string, side: Side): string | 0 => read().p[pid]?.[AT[side]] ?? 0;
export function pickFace(pid: string, side: Side, v: string | 0) { const m = read(), l: [string | 0, string | 0] = [...m.p[pid] ?? [0, 0]]; l[AT[side]] = v; const p = { ...m.p, [pid]: l }; if (!l[0] && !l[1]) delete p[pid]; return write({ ...m, p }); }
/** 四个角合不合理：都在照片里，按顺序围成一块鼓的四边形，不会小得看不清 */
export function fair(q: number[]): boolean {
  if (q.length !== 8 || q.some(v => !(v >= 0 && v <= 1))) return false; let area = 0;
  for (let i = 0; i < 4; i++) { const [x, y, X, Y, a, b] = [0, 1, 2, 3, 4, 5].map(k => q[(i * 2 + k) % 8]); if ((X - x) * (b - Y) - (Y - y) * (a - X) <= 1e-4) return false; area += x * Y - X * y; } return area / 2 > 0.02;
}
export const WHOLE = [0, 0, 1, 0, 1, 1, 0, 1];
/** 裁过的四个角；没裁过就没有 */
export const quadOf = (u: string): number[] | undefined => read().q[shotKey(u)];
export function setQuad(u: string, q?: number[]) { const m = read(), k = shotKey(u), l = { ...m.q }; if (q && q.some((v, i) => v !== WHOLE[i])) l[k] = q.map(v => Math.round(v * 1e4) / 1e4); else delete l[k]; return write({ ...m, q: l }); }

/** 这一版用哪张当封面、封底：自己挑过的听自己的，没挑过的按上面的规矩 */
export function facesOf(p: Pressing): Pick<Pressing, 'coverUrl' | 'backUrl' | 'bare'> {
  const l = p.shots ?? [], find = (k: string | 0) => k ? l.find(s => shotKey(s.u) === k) : undefined, f = pickOf(p.id, 'front'), r = pickOf(p.id, 'rear'), mine = find(f), labels = labelsOnly(p), bare = f === '-' || !mine && f !== '=' && labels;
  // 长宽差得多的多半带着背景，换成专辑的封面
  const front = mine ?? (bare || f === '=' || !l[0] || off(l[0]) > 0.1 ? undefined : l[0]), back = find(r) ?? (r === '-' || labels && !mine || /* 带侧标的常常先拍一张带着的、再拍一张拿掉的，都是正面：看过 78 张日版 LP，第二张是封底的只有 50 张 */ wearsObi(p) ? undefined : backIn(l));
  return { coverUrl: front?.u, backUrl: back?.u, bare: bare || undefined };
}
