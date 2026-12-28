import { beforeEach, expect, test } from 'vitest';
import { backIn, facesOf, fair, labelsOnly, pickFace, planOf, quadOf, setQuad, shotKey, spreadIn, spreads, WHOLE } from '../src/catalog/faces';
import { obiOf, picturedIn } from '../src/catalog/remarks';
import { bagged } from '../src/scene/house';
import { halfOf, through, toSquare } from '../src/scene/warp';
import type { Pressing, Shot } from '../src/catalog/types';
const kept = new Map<string, string>(); beforeEach(() => { kept.clear(); (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) }; });
let n = 0; const shots = (...l: string[]): Shot[] => l.map(x => { const [w, h] = x.split('x').map(Number), u = `https://i.discogs.com/sig${n}/rs:fit/g:sm/q:90/h:${h}/w:${w}/czM6Ly9kaXNjb2dz/LWltYWdlcy9SLTM2/pic${n++}.jpeg`; return { u, t: u, w, h }; });
const p = (l: Shot[], notes = 'LP, Album', x: Partial<Pressing> = {}) => ({ id: 'p1', year: '1980', country: 'UK', label: 'X', catno: '1', size: notes.includes('7"') ? 7 : 12, rpm: 33, look: { style: 'black', colors: ['#111'], opacity: 1, text: '' }, weight: 140, packaging: 'single', inner: 'white', notes, sides: [], shots: l, ...x }) as Pressing;
const near = (a: number[], b: number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 6));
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
  const l = shots('600x600', '600x600'), x = p(l, '7", 45 RPM, Single'); expect(labelsOnly(x)).toBe(true); const f = facesOf(x); expect(f).toEqual({ bare: true, labels: [l[0].u, l[1].u] }); expect(bagged({ source: 'discogs' }, { ...x, ...f }, true)).toBe('likely');
  for (const [notes, country, want] of [['7", 45 RPM, Single', 'Germany', false], ['7", 45 RPM, Single, Picture Sleeve', 'UK', false], ['LP, Album', 'US', false], ['LP, Album, Test Pressing', 'US', true], ['12", 33 ⅓ RPM, Promo', 'Italy', true]] as const) expect(labelsOnly(p(l, notes, { country })), notes + country).toBe(want);
  expect(labelsOnly(p(shots('600x588', '600x600'), '10", 78 RPM', { country: 'Denmark', rpm: 78 }))).toBe(true);
});
test('标芯是哪两张：四张的在后面，老单曲在前面、后头是装它的纸袋；拿不准就不贴', () => {
  const four = shots('597x600', '597x600', '600x600', '600x599'), three = shots('600x600', '598x600', '596x600'), at = (l: Shot[], notes: string, x: Partial<Pressing> = {}) => planOf(p(l, notes, x)), one = '7", 45 RPM, Single';
  expect(facesOf(p(four)).labels).toEqual([four[2].u, four[3].u]); expect(at(four, one, { country: 'France', year: '1970' })).toEqual({ tag: 2 }); expect(at(four, one, { year: '1985' })).toEqual({ tag: 2 }); expect(at(four, '7", 45 RPM, EP', { year: '1965' })).toEqual({ tag: 2 });
  expect(at(four, one, { year: '1968' })).toEqual({ tag: 0, bag: 2 }); expect(at(four, one, { year: '1968', country: 'US' })).toEqual({}); expect(at(four, one + ', Company Sleeve', { year: '1979' })).toEqual({ tag: 0, bag: 2 }); expect(at(four, one, { year: '1968', country: 'US', pictured: true })).toEqual({ tag: 2 });
  expect(at(four, '12", 33 ⅓ RPM', { year: '1982' })).toEqual({ tag: 2 }); expect(at(four, '12", 33 ⅓ RPM', { year: '1998' })).toEqual({}); expect(at(four, 'LP, Album, Red', { year: '2015', look: { style: 'solid', colors: ['#a00'], opacity: 1, text: 'Red' } })).toEqual({}); expect(at(shots('597x600', '597x600', '600x300', '600x300'), 'LP, Album')).toEqual({});
  expect(at(three, one, { year: '1972', country: 'US' })).toEqual({ tag: 0, bag: 2 }); expect(at(three, one, { year: '1973', country: 'Jamaica' })).toEqual({ tag: 0, bag: undefined }); for (const x of [{ country: 'Japan' }, { year: '2012', country: 'US' }, { year: '1964', country: 'US', pictured: true as const }, { year: '1972', packaging: 'box' as const }]) expect(at(three, one, x)).toEqual({});
  const s = { ...p(three, one, { year: '1972', country: 'US' }) }; expect(facesOf(s)).toEqual({ bare: true, labels: [three[0].u, three[1].u], bagUrl: three[2].u }); expect(facesOf(p(four, one, { year: '1968' }))).toEqual({ bare: true, labels: [four[0].u, four[1].u], bagUrl: four[2].u, bagBack: four[3].u });
  // 五张以上不猜
  expect(facesOf(p(shots('600x600', '600x600', '600x600', '600x600', '600x600'))).labels).toBeUndefined();
});
test('标芯自己挑：一面一张，记在封面封底后面；改回画的、改回照规矩都行', () => {
  const l = shots('597x600', '597x600', '600x600', '600x599', '600x598'), x = p(l); pickFace('p1', 1, shotKey(l[4].u)); expect(facesOf(x).labels).toEqual([undefined, l[4].u]); pickFace('p1', 0, shotKey(l[3].u)); expect(facesOf(x).labels).toEqual([l[3].u, l[4].u]); expect(facesOf(x).coverUrl).toBe(l[0].u);
  pickFace('p1', 1, 0); pickFace('p1', 0, 0); expect(kept.get('vinyl-faces')).toBe('{"p":{},"q":{}}'); const four = p(l.slice(0, 4)); pickFace('p1', 0, '-'); expect(facesOf(four).labels).toEqual([undefined, l[3].u]);
  // 老单曲：挑后面的纸袋，中间还是开孔的；挑别的当封面，就没有孔；'-' 是画的纸袋
  const s = shots('600x600', '598x600', '596x600'), one = p(s, '7", 45 RPM, Single', { id: 'p2', year: '1972' }); pickFace('p2', 'front', '-'); expect(facesOf(one)).toEqual({ bare: true, labels: [s[0].u, s[1].u] }); pickFace('p2', 'front', shotKey(s[2].u)); expect(facesOf(one).bagUrl).toBe(s[2].u); expect(facesOf(one).coverUrl).toBeUndefined(); pickFace('p2', 'front', shotKey(s[0].u)); expect(facesOf(one).coverUrl).toBe(s[0].u); expect(facesOf(one).bagUrl).toBeUndefined();
});
test('折门里面的照片：排在第 2、3 张、宽是高两倍上下的才自动用；自己挑的另记一条', () => {
  const l = shots('600x600', '597x600', '600x300', '600x600', '600x310'), g = p(l, 'LP, Album', { packaging: 'gatefold' }); expect(facesOf(g).gateUrl).toBe(l[2].u); expect(facesOf(p(l)).gateUrl).toBeUndefined();
  for (const x of [['600x600', '600x300'], ['600x600', '600x600', '600x311']]) expect(spreadIn(shots(...x))).toBeTruthy(); for (const x of [['600x300', '600x600'], ['600x600', '600x600', '600x600', '600x300'], ['600x600', '600x400'], ['600x600', '600x200']]) expect(spreadIn(shots(...x))).toBeUndefined();
  pickFace('p1', 'gate', '-'); expect(facesOf(g).gateUrl).toBeUndefined(); pickFace('p1', 'gate', shotKey(l[4].u)); expect(facesOf(g).gateUrl).toBe(l[4].u); expect(facesOf(g).coverUrl).toBe(l[0].u); pickFace('p1', 'front', '-'); pickFace('p1', 'gate', 0); expect(kept.get('vinyl-faces')).toBe('{"p":{"p1":["-"]},"q":{}}');
  expect(spreads(p(shots('600x600', '600x450', '600x300', '600x100'), 'LP', { packaging: 'gatefold' })).map(s => s.w / s.h)).toEqual([600 / 450, 2]);
});
test('折页的照片从中缝分两半，斜着拍的按透视分', () => {
  expect(halfOf(WHOLE, 0)).toEqual([0, 0, 0.5, 0, 0.5, 1, 0, 1]); expect(halfOf(WHOLE, 1)).toEqual([0.5, 0, 1, 0, 1, 1, 0.5, 1]);
  const q = [0.1, 0.1, 0.9, 0.25, 0.9, 0.75, 0.1, 0.9], a = halfOf(q, 0), b = halfOf(q, 1); near(a.slice(0, 2), [0.1, 0.1]); near(b.slice(2, 6), [0.9, 0.25, 0.9, 0.75]); near(a.slice(2, 6), [...b.slice(0, 2), ...b.slice(6)]); /* 右边离得远，中缝在照片上偏右 */ expect(a[2]).toBeGreaterThan(0.55); near(through(toSquare(q), a[2], a[3]), [0.5, 0]);
});
test('备注里写明有图片封套', () => {
  for (const t of ['SP etched in the run-outs), issued with picture sleeve', 'Same label as [r4409393] but issued with Picture sleeve', 'Red picture sleeve. 4-prong push-out centre']) expect(picturedIn(t), t).toBe(true);
  for (const t of ['[r=655960] came in a picture sleeve.', 'Issued without picture sleeve', 'Also issued in a picture sleeve', 'Company sleeve', '']) expect(picturedIn(t), t).toBe(false);
});
test('封面用这一版自己的照片时不再画侧标：照片里多半已经有真的；换成专辑封面就照画', () => {
  const l = shots('597x600', '597x600', '600x571', '600x520'), x = p(l, 'LP, Album', { country: 'Japan' }); expect(obiOf({ ...x, ...facesOf(x) })).toBe(false); pickFace('p1', 'front', '='); expect(obiOf({ ...x, ...facesOf(x) })).toBe(true); expect(obiOf({ ...x, shots: undefined, coverUrl: 'https://coverartarchive.org/x' })).toBe(true);
});
test('封面照片长宽差得多，多半带着背景：换成专辑的封面', () => { const l = shots('500x430', '600x442', '600x200', '600x600'); expect(facesOf(p(l)).coverUrl).toBeUndefined(); expect(facesOf(p(shots('600x588', '600x588', '596x600', '596x600'))).coverUrl).toBeTruthy(); });
test('自己挑的算数，地址的签名换了也认得；改回来就照规矩', () => {
  const l = shots('595x600', '600x600', '573x600', '600x600'), x = p(l), k = shotKey(l[2].u); pickFace('p1', 'rear', k); expect(facesOf(x).backUrl).toBe(l[2].u); expect(facesOf(x).coverUrl).toBe(l[0].u);
  const moved = l.map(s => ({ ...s, u: s.u.replace(/sig\d+/, 'other') })); expect(facesOf(p(moved)).backUrl).toBe(moved[2].u); pickFace('p1', 'rear', '-'); expect(facesOf(x).backUrl).toBeUndefined(); pickFace('p1', 'rear', 0); expect(kept.get('vinyl-faces')).toBe('{"p":{},"q":{}}');
  const s = shots('600x600', '600x600'), one = p(s, '7", 45 RPM'); expect(facesOf(one).bare).toBe(true); pickFace('p1', 'front', shotKey(s[1].u)); expect(facesOf(one)).toEqual({ coverUrl: s[1].u, labels: [s[0].u, s[1].u] }); pickFace('p1', 'front', '-'); expect(facesOf(one).bare).toBe(true);
  pickFace('p1', 'front', '='); expect(facesOf(x).coverUrl).toBeUndefined(); expect(facesOf(x).bare).toBeUndefined();
});
test('裁背景：四个角拉成正方形；不成样子的不收，存坏了当没有', () => {
  const q = [0.06, 0.08, 0.99, 0.09, 0.98, 0.95, 0.08, 0.94], m = toSquare(q); [[0, 0], [1, 0], [1, 1], [0, 1]].forEach((c, i) => { const r = through(m, q[i * 2], q[i * 2 + 1]); expect(r[0]).toBeCloseTo(c[0], 9); expect(r[1]).toBeCloseTo(c[1], 9); });
  const id = toSquare(WHOLE); expect(through(id, 0.3, 0.7)[0]).toBeCloseTo(0.3); expect(fair(q)).toBe(true); expect(fair([0.5, 0.5, 0.4, 0.1, 1, 1, 0, 1])).toBe(false); expect(fair([0, 0, 0.1, 0, 0.1, 0.1, 0, 0.1])).toBe(false); expect(fair([0, 0, 1, 0, 1, 1])).toBe(false);
  const [s] = shots('600x600'); setQuad(s.u, q); expect(quadOf(s.u.replace(/sig\d+/, 'z'))).toEqual(q); setQuad(s.u, WHOLE); expect(quadOf(s.u)).toBeUndefined();
  kept.set('vinyl-faces', '{"p":{"p1":7},"q":{"a":[1,2],"b":"x"}}'); expect(facesOf(p(shots('600x600'))).coverUrl).toBeTruthy(); kept.set('vinyl-faces', '[]'); expect(quadOf('x')).toBeUndefined(); kept.set('vinyl-faces', '{oops'); expect(quadOf('x')).toBeUndefined();
});
