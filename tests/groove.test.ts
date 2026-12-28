import { describe, expect, it } from 'vitest';
import { Deck, REST_R } from '../src/audio/deck';
import { advance, aheadOf, buildGroove, dropFor, pastOf, radiusFor, spotAt } from '../src/audio/groove';

const side = (out: boolean, n = 3) => ({ name: 'A', tracks: Array.from({ length: n }, (_, i) => ({ id: `${i}`, title: `${i}`, duration: 200 + i * 60 })), ...(out ? { out: true as const } : {}) });
describe('从里往外刻的一面', () => {
  const g = buildGroove(side(true), 12), plain = buildGroove(side(false), 12);
  it('占的还是外面那一圈，第一首在最里面', () => { expect(g.way).toBe(1); expect(g.end).toBeCloseTo(plain.end, 9); expect(g.bands[0].r0).toBe(g.end); expect(g.bands[2].r1).toBe(g.dims.outer); expect(g.bands.every((b, i) => b.r1 > b.r0 && (!i || b.r0 > g.bands[i - 1].r1))).toBe(true); });
  it('半径和时间对得上，往外走', () => { for (const i of [0, 1, 2]) for (const t of [0, 57, 199]) { const s = spotAt(g, radiusFor(g, i, t) + 1e-9); expect(s.track).toBe(i); expect(s.time).toBeCloseTo(t, 2); } expect(advance(g, radiusFor(g, 1, 10), 25)).toBeCloseTo(radiusFor(g, 1, 35), 9); });
  it('标芯旁边是引入槽，最外沿才是收尾', () => { expect([0.45, 0.6, g.end - 0.01, 1.47, 1.49, 1.6].map(r => spotAt(g, r).zone)).toEqual(['label', 'leadIn', 'leadIn', 'runOut', 'locked', 'off']); expect(spotAt(plain, 1.49).zone).toBe('leadIn'); });
  it('下一首是谁、落在哪儿', () => { for (const x of [g, plain]) { for (const i of [0, 1, 2]) { expect(aheadOf(x, dropFor(x, i))).toBe(i); expect(spotAt(x, advance(x, dropFor(x, i), 2)).track).toBe(i); expect(aheadOf(x, pastOf(x, i))).toBe(i < 2 ? i + 1 : -1); } } });
  it.each([12, 10, 7] as const)('%i 寸从头放到锁槽，不会卡住', size => { const m = buildGroove(side(true, size === 7 ? 1 : 4), size); let r = dropFor(m, 0), n = 0; const seen: string[] = []; while (spotAt(m, r).zone !== 'locked' && n++ < 4000) { const z = spotAt(m, r), k = z.zone + (z.track < 0 ? '' : z.track); if (seen.at(-1) !== k) seen.push(k); r = advance(m, r, 0.5); } expect(spotAt(m, r).zone).toBe('locked'); expect(seen[0]).toBe('leadIn'); expect(seen.filter(x => /track/.test(x))).toEqual(m.bands.map((_, i) => `track${i}`)); expect(advance(m, r, 5)).toBe(r); });
  it('唱臂：摆到里面落针，一路往外，放完算到头', () => { const d = new Deck(), m = buildGroove(side(true, 1), 7); d.groove = m; d.motor = true; d.speed = 45; expect(d.armR).toBe(REST_R); d.moveTo(dropFor(m, 0), true); for (let i = 0; i < 600; i++) d.step(1 / 60); const r = d.armR; expect(d.spot.zone).toBe('track'); expect(r).toBeLessThan(m.end + 0.02); for (let i = 0; i < 60 * 230; i++) d.step(1 / 60); expect(d.armR).toBeGreaterThan(m.dims.outer); expect(d.ended).toBe(true); });
  it('空白的一面照旧', () => { const x = buildGroove({ name: 'B', tracks: [], out: true }, 12); expect(x.way).toBe(-1); expect(x.end).toBe(x.dims.outer); });
});
