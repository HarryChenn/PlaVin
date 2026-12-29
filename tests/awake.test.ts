import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { awake } from '../src/ui/awake';

const world = (deny = false) => {
  const seen = new Set<() => void>(), page = { visibilityState: 'visible', addEventListener: (_: string, f: () => void) => { seen.add(f); }, removeEventListener: (_: string, f: () => void) => { seen.delete(f); } };
  const held = new Set<object>(); let asked = 0;
  const ask = { request: async () => { asked++; if (deny) throw new Error('NotAllowedError'); const subs: (() => void)[] = [], l = { release: async () => { if (held.delete(l)) subs.forEach(f => f()); }, addEventListener: (_: 'release', f: () => void) => { subs.push(f); } }; held.add(l); return l; } };
  const go = async (v: string) => { page.visibilityState = v; if (v === 'hidden') for (const l of [...held]) await (l as { release(): Promise<void> }).release(); seen.forEach(f => f()); await vi.advanceTimersByTimeAsync(0); };
  return { page, ask, held, seen, go, asked: () => asked };
};
beforeEach(() => { vi.useFakeTimers(); }); afterEach(() => { vi.useRealTimers(); });

test('放着就不熄屏，停了几秒才放开；两首之间不断', async () => {
  const w = world(), a = awake(w.ask, w.page, 5000); a.set(false); await vi.advanceTimersByTimeAsync(0); expect(w.asked()).toBe(0);
  a.set(true); await vi.advanceTimersByTimeAsync(0); expect(w.held.size).toBe(1); a.set(false); await vi.advanceTimersByTimeAsync(3000); a.set(true); await vi.advanceTimersByTimeAsync(9000); expect([w.held.size, w.asked()]).toEqual([1, 1]);
  a.set(false); await vi.advanceTimersByTimeAsync(5001); expect(w.held.size).toBe(0);
});
test('切走再回来重新要；离开页面就收掉', async () => {
  const w = world(), a = awake(w.ask, w.page); a.set(true); await vi.advanceTimersByTimeAsync(0); await w.go('hidden'); expect(w.held.size).toBe(0); await w.go('visible'); expect(w.held.size).toBe(1);
  a.end(); await vi.advanceTimersByTimeAsync(0); expect([w.held.size, w.seen.size]).toEqual([0, 0]);
});
test('还没要到就停了、就走了，要到以后马上放开', async () => {
  const w = world(), a = awake(w.ask, w.page); a.set(true); a.end(); await vi.advanceTimersByTimeAsync(0); expect([w.asked(), w.held.size]).toEqual([1, 0]);
});
test('系统不给、浏览器没有这个功能，都不出错', async () => {
  const w = world(true), a = awake(w.ask, w.page); a.set(true); await vi.advanceTimersByTimeAsync(0); expect(w.held.size).toBe(0); a.end(); const b = awake(undefined, w.page); b.set(true); b.set(false); b.end();
});
