import { beforeEach, expect, test } from 'vitest';
import { backIn, facesOf, fair, labelsOnly, pickFace, quadOf, setQuad, shotKey, WHOLE } from '../src/catalog/faces';
import { obiOf } from '../src/catalog/remarks';
import { bagged } from '../src/scene/house';
import { through, toSquare } from '../src/scene/warp';
import type { Pressing, Shot } from '../src/catalog/types';
const kept = new Map<string, string>(); beforeEach(() => { kept.clear(); (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) }; });
let n = 0; const shots = (...l: string[]): Shot[] => l.map(x => { const [w, h] = x.split('x').map(Number), u = `https://i.discogs.com/sig${n}/rs:fit/g:sm/q:90/h:${h}/w:${w}/czM6Ly9kaXNjb2dz/LWltYWdlcy9SLTM2/pic${n++}.jpeg`; return { u, t: u, w, h }; });
const p = (l: Shot[], notes = 'LP, Album', x: Partial<Pressing> = {}) => ({ id: 'p1', year: '1980', country: 'UK', label: 'X', catno: '1', size: notes.includes('7"') ? 7 : 12, rpm: 33, look: { style: 'black', colors: ['#111'], opacity: 1, text: '' }, weight: 140, packaging: 'single', inner: 'white', notes, sides: [], shots: l, ...x }) as Pressing;
test('第二张不一定是封底：拍全了、大小又对得上才用', () => {
  const good = shots('597x600', '597x600', '600x571', '600x520'); expect(backIn(good)).toBe(good[1]); const sq = shots('600x600', '600x600', '600x600', '600x600'); expect(backIn(sq)).toBe(sq[1]);
  // ZARD 35 周年：第二张是摆在架子上的实拍
  expect(backIn(shots('595x600', '600x600', '573x600', '600x600', '600x600', '600x600', '600x295', '600x297', '600x400', '600x403'))).toBeUndefined();
  expect(backIn(shots('600x600', '600x296', '600x599', '600x585'))).toBeUndefined(); // 折页内侧
  expect(backIn(shots('200x198', '593x600', '589x600', '597x600'))).toBeUndefined(); // 封面是小图，第二张是标芯
  expect(backIn(shots('600x593', '600x597'))).toBeUndefined(); expect(backIn(shots('600x600'))).toBeUndefined(); expect(backIn()).toBeUndefined();
});
test('带侧标的：第二张常是拿掉侧标的正面，不当封底；没有侧标的日版七寸照旧', () => {
  const l = shots('597x600', '597x600', '600x571', '600x520'), jp = { country: 'Japan' }; expect(facesOf(p(l)).backUrl).toBeTruthy(); expect(facesOf(p(l, 'LP, Album', jp)).backUrl).toBeUndefined(); expect(facesOf(p(l, 'LP, Album', { obi: true })).backUrl).toBeUndefined(); expect(facesOf(p(l, '7", 45 RPM, Single', jp)).backUrl).toBeTruthy(); expect(facesOf(p(l, 'LP, Album', { ...jp, obi: false })).backUrl).toBeTruthy();
  pickFace('p1', 'rear', shotKey(l[2].u)); expect(facesOf(p(l, 'LP, Album', jp)).backUrl).toBe(l[2].u);
});
test('只拍了 A、B 两面标芯的单曲：装进纸袋，不把标芯贴成封面', () => {
  const l = shots('600x600', '600x600'), x = p(l, '7", 45 RPM, Single'); expect(labelsOnly(x)).toBe(true); const f = facesOf(x); expect(f).toEqual({ coverUrl: undefined, backUrl: undefined, bare: true }); expect(bagged({ source: 'discogs' }, { ...x, ...f }, true)).toBe('likely');
  for (const [notes, country, want] of [['7", 45 RPM, Single', 'Germany', false], ['7", 45 RPM, Single, Picture Sleeve', 'UK', false], ['LP, Album', 'US', false], ['LP, Album, Test Pressing', 'US', true], ['12", 33 ⅓ RPM, Promo', 'Italy', true]] as const) expect(labelsOnly(p(l, notes, { country })), notes + country).toBe(want);
  expect(labelsOnly(p(shots('600x588', '600x600'), '10", 78 RPM', { country: 'Denmark', rpm: 78 }))).toBe(true); expect(facesOf(p(shots('600x600', '595x600', '600x600'), '7", 45 RPM, Single')).coverUrl).toBeTruthy();
});
test('封面用这一版自己的照片时不再画侧标：照片里多半已经有真的；换成专辑封面就照画', () => {
  const l = shots('597x600', '597x600', '600x571', '600x520'), x = p(l, 'LP, Album', { country: 'Japan' }); expect(obiOf({ ...x, ...facesOf(x) })).toBe(false); pickFace('p1', 'front', '='); expect(obiOf({ ...x, ...facesOf(x) })).toBe(true); expect(obiOf({ ...x, shots: undefined, coverUrl: 'https://coverartarchive.org/x' })).toBe(true);
});
test('封面照片长宽差得多，多半带着背景：换成专辑的封面', () => { const l = shots('500x430', '600x442', '600x200', '600x600'); expect(facesOf(p(l)).coverUrl).toBeUndefined(); expect(facesOf(p(shots('600x588', '600x588', '596x600', '596x600'))).coverUrl).toBeTruthy(); });
test('自己挑的算数，地址的签名换了也认得；改回来就照规矩', () => {
  const l = shots('595x600', '600x600', '573x600', '600x600'), x = p(l), k = shotKey(l[2].u); pickFace('p1', 'rear', k); expect(facesOf(x).backUrl).toBe(l[2].u); expect(facesOf(x).coverUrl).toBe(l[0].u);
  const moved = l.map(s => ({ ...s, u: s.u.replace(/sig\d+/, 'other') })); expect(facesOf(p(moved)).backUrl).toBe(moved[2].u); pickFace('p1', 'rear', '-'); expect(facesOf(x).backUrl).toBeUndefined(); pickFace('p1', 'rear', 0); expect(kept.get('vinyl-faces')).toBe('{"p":{},"q":{}}');
  const s = shots('600x600', '600x600'), one = p(s, '7", 45 RPM'); expect(facesOf(one).bare).toBe(true); pickFace('p1', 'front', shotKey(s[1].u)); expect(facesOf(one)).toEqual({ coverUrl: s[1].u, backUrl: undefined, bare: undefined }); pickFace('p1', 'front', '-'); expect(facesOf(one).bare).toBe(true);
  pickFace('p1', 'front', '='); expect(facesOf(x).coverUrl).toBeUndefined(); expect(facesOf(x).bare).toBeUndefined();
});
test('裁背景：四个角拉成正方形；不成样子的不收，存坏了当没有', () => {
  const q = [0.06, 0.08, 0.99, 0.09, 0.98, 0.95, 0.08, 0.94], m = toSquare(q); [[0, 0], [1, 0], [1, 1], [0, 1]].forEach((c, i) => { const r = through(m, q[i * 2], q[i * 2 + 1]); expect(r[0]).toBeCloseTo(c[0], 9); expect(r[1]).toBeCloseTo(c[1], 9); });
  const id = toSquare(WHOLE); expect(through(id, 0.3, 0.7)[0]).toBeCloseTo(0.3); expect(fair(q)).toBe(true); expect(fair([0.5, 0.5, 0.4, 0.1, 1, 1, 0, 1])).toBe(false); expect(fair([0, 0, 0.1, 0, 0.1, 0.1, 0, 0.1])).toBe(false); expect(fair([0, 0, 1, 0, 1, 1])).toBe(false);
  const [s] = shots('600x600'); setQuad(s.u, q); expect(quadOf(s.u.replace(/sig\d+/, 'z'))).toEqual(q); setQuad(s.u, WHOLE); expect(quadOf(s.u)).toBeUndefined();
  kept.set('vinyl-faces', '{"p":{"p1":7},"q":{"a":[1,2],"b":"x"}}'); expect(facesOf(p(shots('600x600'))).coverUrl).toBeTruthy(); kept.set('vinyl-faces', '[]'); expect(quadOf('x')).toBeUndefined(); kept.set('vinyl-faces', '{oops'); expect(quadOf('x')).toBeUndefined();
});
