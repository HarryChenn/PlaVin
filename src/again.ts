import { CD, FIND } from './medium';
/** 取自家网站的文件：托管偶尔会回 503 或断一下，隔一会儿自动再取，最多四次 */
export async function again<T>(f: () => Promise<T>, gap = 500, times = 4): Promise<T> {
  for (let n = 1; ; n++) try { return await f(); } catch (e) { if (n >= times || (e as Error).name === 'AbortError') throw e; await new Promise(ok => setTimeout(ok, gap * 2 ** (n - 1) * (0.75 + Math.random() / 2))); }
}
/** 服务器一时忙（5xx、429）就再取；404 这类直接交回去 */
export const own = (url: string, gap?: number) => again(async () => { const r = await fetch(url); if (r.status >= 500 || r.status === 429) throw new Error(`HTTP ${r.status}`); return r; }, gap);
/** 目录里的大名单（CD 的放在 PlaVin-data，都是压好的）：发布时压成 .z（vite.config.ts 的 PACKED），整个网站只有 1 GB 的地方 */
export async function packed<T>(name: string): Promise<T> {
  const z = import.meta.env.PROD || CD, r = await own(CD ? `${FIND}catalog/${name}.z` : `catalog/${name}.${z ? 'z' : 'json'}`); if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return (z ? new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))) : r).json() as Promise<T>;
}
