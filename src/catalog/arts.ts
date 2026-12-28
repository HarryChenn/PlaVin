/** 问到过的 Apple 封面地址记在这台设备上：下次打开不用再问，马上有图，也不容易被说问得太勤。一个月后重问，最多记两千张 */
const KEY = 'vinyl-art-1', MOST = 2000, DAYS = 30, APPLE = /^https:\/\/is\d-ssl\.mzstatic\.com\//;
let all: Map<string, [url: string, day: number]> | undefined, timer = 0;
const today = () => Math.floor(Date.now() / 864e5);
function kept() {
  if (all) return all; all = new Map(); try { for (const [k, u, d] of JSON.parse(localStorage.getItem(KEY) ?? '[]') as [string, string, number][]) if (APPLE.test(u) && Math.abs(today() - d) < DAYS) all.set(k, [u, d]); } catch { /* 存坏了、禁用存储：当作没有 */ } return all;
}
const save = () => { timer = 0; try { localStorage.setItem(KEY, JSON.stringify([...kept()].slice(-MOST).map(([k, v]) => [k, ...v]))); } catch { /* 存不下就算了 */ } }, later = () => { timer ||= setTimeout(save, 1200) as unknown as number; };
/** key：q 加专辑号是按编号取的，s 是按艺人找来的，p 是精选里的 */
export const artOf = (key: string) => kept().get(key)?.[0];
export function keepArt(key: string, url?: string) { if (!url || !APPLE.test(url) || artOf(key) === url) return; kept().delete(key); kept().set(key, [url, today()]); later(); }
/** 这个地址打不开了：忘掉，下次重新问 */
export function dropArt(url: string) { if (!APPLE.test(url) || /* 断网了，不是地址坏了 */ globalThis.navigator?.onLine === false) return; for (const [k, [u]] of kept()) if (u === url) { kept().delete(k); later(); } }
