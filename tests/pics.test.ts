import { beforeEach, expect, test, vi } from 'vitest';

// 假的图片：地址里带 ok 的马上到，slow 的要等人放行，bad 的打不开
let gates: (() => void)[] = [];
class Img { onload?: () => void; onerror?: () => void; crossOrigin = ''; private u = ''; get src() { return this.u; } set src(u: string) { this.u = u; if (/ok/.test(u)) setTimeout(() => this.onload?.(), 10); else if (/bad/.test(u)) setTimeout(() => this.onerror?.(), 10); else gates.push(() => this.onload?.()); } }
beforeEach(() => { gates = []; vi.resetModules(); vi.useFakeTimers(); vi.stubGlobal('Image', Img); });
const A = 'https://coverartarchive.org/release-group/', none = async () => undefined, load = () => import('../src/pics'), src = (i?: HTMLImageElement) => i?.src;

test('封面马上到就用它，不去问备用的', async () => { const { cover } = await load(), spare = vi.fn(none), p = cover(A + 'ok', spare); await vi.advanceTimersByTimeAsync(20); expect(src((await p).now)).toBe(A + 'ok'); expect(spare).not.toHaveBeenCalled(); });
test('打不开就换备用的；都没有就是没有，不再等', async () => {
  const { cover } = await load(), p = cover(A + 'bad', async () => 'https://x/ok'); await vi.advanceTimersByTimeAsync(40); expect(src((await p).now)).toBe('https://x/ok');
  const q = cover(A + 'bad2', none); await vi.advanceTimersByTimeAsync(40); expect(await q).toEqual({ now: undefined }); const r = cover(undefined, none); await vi.advanceTimersByTimeAsync(1); expect(await r).toEqual({ now: undefined });
});
test('一直没回音：到时限就放行，真的到了还能换上', async () => {
  const { cover } = await load(); let done: Awaited<ReturnType<typeof cover>> | undefined; void cover(A + 'slow', none).then(r => { done = r; }); await vi.advanceTimersByTimeAsync(3400); expect(done).toBeUndefined(); await vi.advanceTimersByTimeAsync(1700); expect(done!.now).toBeUndefined(); expect(done!.soon).toBeDefined(); gates.forEach(g => g()); await vi.advanceTimersByTimeAsync(1); expect(src(await done!.soon)).toBe(A + 'slow');
});
test('等过一次的不再等；连着三张没到的，这个源当作连不上；到过一张就恢复', async () => {
  const { patience, note } = await load(); expect(patience(A + '1')).toBe(3500); note(A + '1', false); expect(patience(A + '1')).toBe(200); expect(patience(A + '9')).toBe(3500); note(A + '2', false); note(A + '3', false); expect(patience(A + '9')).toBe(200); expect(patience('https://is1-ssl.mzstatic.com/x')).toBe(3500); note(A + '4', true); expect(patience(A + '9')).toBe(3500);
});
test('早点叫一声先取着，等的时间从那时算起', async () => { const { cover, pic } = await load(); void pic(A + 'slow'); await vi.advanceTimersByTimeAsync(3000); let done = false; void cover(A + 'slow', none).then(() => { done = true; }); await vi.advanceTimersByTimeAsync(2100); expect(done).toBe(true); expect(gates.length).toBe(1); });
test('没有第一选择时，多等一会儿备用的；晚到的也还能换上', async () => {
  const { cover } = await load(); let done: Awaited<ReturnType<typeof cover>> | undefined, give = (_: string) => {}; void cover(undefined, () => new Promise(ok => { give = ok; })).then(r => { done = r; }); await vi.advanceTimersByTimeAsync(3300); expect(done).toBeUndefined(); await vi.advanceTimersByTimeAsync(300); expect(done!.now).toBeUndefined(); give('https://x/ok'); await vi.advanceTimersByTimeAsync(20); expect(src(await done!.soon)).toBe('https://x/ok');
});
