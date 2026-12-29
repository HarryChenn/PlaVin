import { CD } from '../medium';
import { fold, keyOf, type Entry } from './all';
import { alone } from './artists';
import type { Album } from './types';
import { aka } from './words';

/** 歌手的圆像用哪张唱片：目录按收藏人数排，取只署他一个人的第一张。和这次搜的是什么、搜出来怎么排都没关系，同一位歌手到哪里都是同一张 */
export function emblem(raw: string, list: Entry[]): Album | undefined {
  // 先看开头几个字母对不对得上，七万张里只有几十张要细看
  const heads = [...new Set([raw, ...aka(raw)].map(fold))].filter(Boolean).flatMap(f => [f, `the ${f}`, f.replace(/^the /, '')]);
  return list.find(e => { const k = e.key ||= keyOf(e.a); return heads.some(h => k.startsWith(h)) && alone(e.a, raw); })?.a;
}
type Kept = [name: string, a: Album]; const KEY = CD ? 'cd-emblems' : 'vinyl-emblems', MOST = 300, now = new Map<string, Album>(); let had: Map<string, Album> | undefined;
const kept = () => { if (had) return had; had = new Map(); try { for (const [k, a] of JSON.parse(localStorage.getItem(KEY) ?? '[]') as Kept[]) if (typeof k === 'string' && a?.id && a.title) had.set(k, a); } catch { /* 禁用存储，或者写坏了：重新认 */ } return had; };
/** 目录里没有他单独署名的唱片：第一次见到时用的是哪张，就记在这台设备上，以后都用它 */
export function emblemOf(raw: string, list: Entry[], seen: Album | undefined): Album | undefined {
  const names = [...new Set([raw, ...aka(raw)].map(fold))].filter(Boolean), old = names.map(n => now.get(n) ?? kept().get(n)).find(Boolean); if (old) return old;
  const top = emblem(raw, list), a = top ?? seen; if (!a) return; for (const n of names) now.set(n, a); if (top) return a;
  const { id, source, title, artist, year, genre, mb, coverUrl, home } = a, m = kept(); for (const n of names) m.set(n, { id, source, title, artist, year, genre, mb, coverUrl, home, pressings: [] });
  try { localStorage.setItem(KEY, JSON.stringify([...m].slice(-MOST))); } catch { /* 存不下：这次打开期间还是同一张 */ } return a;
}
