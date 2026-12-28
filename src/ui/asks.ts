/** 最近搜过的词，留在这台设备上：搜完点开了结果、或按了回车的才记 */
const KEY = 'vinyl-asked', MOST = 8;
export const asks = (): string[] => { try { const l = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(l) ? l.filter(x => typeof x === 'string').slice(0, MOST) : []; } catch { return []; } };
const save = (l: string[]) => { try { localStorage.setItem(KEY, JSON.stringify(l.slice(0, MOST))); } catch { /* 存不下就算了 */ } };
const low = (s: string) => s.trim().toLowerCase();
export const remember = (q: string) => { if (q.trim().length > 60 || !low(q)) return; save([q.trim(), ...asks().filter(x => low(x) !== low(q))]); };
export const forget = (q: string) => save(asks().filter(x => x !== q));
