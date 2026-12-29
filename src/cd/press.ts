import { FIND } from '../medium';
import { own } from '../again';
import code from './press.wasm?url';

/** CD 的切片是自家压的（tools/press.mjs）。在 Worker 里解，不卡画面；一台电脑上解一片几十毫秒 */
const wait = new Map<number, (t?: string) => void>(); let id = 0, job: Promise<{ w: Worker; tag: number }> | undefined;
/** 字典的校验，和每片开头写的一样才用得上 */
const crc = (b: Uint8Array) => { let h = 7; for (const x of b) h = h * 31 + x & 0xffff; return h; };
async function start(fresh = false) {
  const [c, d] = await Promise.all([own(code).then(r => r.arrayBuffer()), (fresh ? fetch(`${FIND}a/words.z`, { cache: 'reload' }) : own(`${FIND}a/words.z`)).then(async r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return new Uint8Array(await new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); })]);
  const w = new Worker(new URL('./press.worker.ts', import.meta.url), { type: 'module' }), tag = crc(d); w.onmessage = (e: MessageEvent<{ id: number; text?: string }>) => { wait.get(e.data.id)?.(e.data.text); wait.delete(e.data.id); };
  w.onerror = () => { for (const f of wait.values()) f(); wait.clear(); job = undefined; }; w.postMessage({ code: c, dict: d }); return { w, tag };
}
/** 先把程序和字典准备好，点开专辑时就不用等 */
export const warmPress = () => { const p = job ??= start(); p.catch(() => { if (job === p) job = undefined; }); return p; };
export async function unpress(b: Uint8Array): Promise<string> {
  let g = await warmPress(); const tag = b[1] | b[2] << 8; /* 资料刚换过一期，手里的字典还是旧的：重新取一次 */ if (g.tag !== tag) { g.w.terminate(); job = start(true); g = await warmPress(); if (g.tag !== tag) throw new Error('HTTP 409'); }
  const t = await new Promise<string | undefined>(ok => { wait.set(++id, ok); const x = b.slice(3); g.w.postMessage({ id, bytes: x }, [x.buffer]); }); if (t === undefined) throw new Error('HTTP 500'); return t;
}
