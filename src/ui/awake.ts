type Lock = { release(): Promise<void>; addEventListener(k: 'release', f: () => void): void };
type Ask = { request(k: 'screen'): Promise<Lock> };
type Page = { visibilityState: string; addEventListener(k: string, f: () => void): void; removeEventListener(k: string, f: () => void): void };

/**
 * 放着的时候屏幕别自己黑。切到别的页面时浏览器会自己收回，回来再要一次；
 * 两首之间停几秒不算停；电量低、系统不给就算了，不提示。
 */
export function awake(ask: Ask | undefined, page: Page, grace = 8000) {
  let want = false, dead = false, asking = false, lock: Lock | undefined, off: ReturnType<typeof setTimeout> | undefined;
  const drop = () => { const l = lock; lock = undefined; void l?.release().catch(() => 0); };
  const take = async () => {
    if (!ask || !want || lock || asking || page.visibilityState !== 'visible') return; asking = true;
    try { const l = await ask.request('screen'); if (!want || dead) void l.release().catch(() => 0); else { lock = l; l.addEventListener('release', () => { if (lock === l) lock = undefined; }); } } catch { /* 不给就算了 */ } finally { asking = false; }
  };
  const back = () => void take(); page.addEventListener('visibilitychange', back);
  return {
    set(on: boolean) { clearTimeout(off); if (on) { want = true; void take(); } else if (want) off = setTimeout(() => { want = false; drop(); }, grace); },
    end() { dead = true; want = false; clearTimeout(off); page.removeEventListener('visibilitychange', back); drop(); },
  };
}
