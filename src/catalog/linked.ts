// 自己贴的 YouTube 链接：哪张唱片的哪首放哪个视频。只记在这台设备上
import { plain } from './deep';
type Clip = { id: string; len: number };
/** 从链接、或者分享出来的一段话里认出视频编号；不是 YouTube 的视频就没有 */
export function videoIn(text: string): string | undefined {
  for (const [s] of text.matchAll(/(?<![\w.-])(?:https?:\/\/)?(?:[\w-]+\.)*(?:youtube(?:-nocookie)?\.com|youtu\.be)\/[\w\-.~:/?#@!$&*+,;=%]*/gi)) {
    let u: URL; try { u = new URL(/^https?:/i.test(s) ? s : 'https://' + s); } catch { continue; }
    // 别的网站把 youtube.com 夹在自己域名里的不算
    if (!/^(?:(?:www|m|music)\.)?(?:youtube(?:-nocookie)?\.com|youtu\.be)$/i.test(u.hostname)) continue;
    const id = /youtu\.be$/i.test(u.hostname) ? u.pathname.slice(1) : u.searchParams.get('v') ?? /^\/(?:shorts|embed|live|v)\/([^/]+)/.exec(u.pathname)?.[1]; if (id && /^[\w-]{11}$/.test(id)) return id;
  }
}
/** 去 YouTube 找这首 */
export const searchFor = (artist: string, title: string) => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(`${artist} ${title}`.trim());

const KEY = 'vinyl-links', read = (): Record<string, Record<string, string>> => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as unknown; return v && typeof v === 'object' ? v as Record<string, Record<string, string>> : {}; } catch { return {}; } };
/** album 是“来源/编号”；同一张专辑的各个版本共用 */
export const linkOf = (album: string, title: string): string | undefined => read()[album]?.[plain(title)];
/** 配上一个视频；不给编号就去掉。存不下返回 false */
export function setLink(album: string, title: string, id?: string): boolean {
  const all = read(), l = { ...all[album] }, k = plain(title); if (id) l[k] = id; else delete l[k]; if (Object.keys(l).length) all[album] = l; else delete all[album];
  try { localStorage.setItem(KEY, JSON.stringify(all)); return true; } catch { return false; }
}
/** 自己贴的优先，没有再用资料里配好的。自己贴的不知道多长，len 是 0 */
export function withLinks(album: string, find?: (title: string) => Clip | undefined): (title: string) => Clip | undefined {
  const mine = read()[album]; return title => { const id = mine?.[plain(title)]; return id ? { id, len: 0 } : find?.(title); };
}
