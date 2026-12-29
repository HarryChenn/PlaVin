// CD 的搜索索引：和黑胶同一套做法（tools/pack-find.mjs），名单换成出过 CD 的专辑，放进 PlaVin-data 的 cd/。
// 用法：node --max-old-space-size=12000 tools/pack-cd.mjs 工作目录 缓存目录 期号 输出目录
// 工作目录是 `go run tools/dump/*.go … cd` 产出的；版本切片 a/ 另由 tools/press.mjs 压。
import { mkdirSync, readFileSync } from 'node:fs';
import { load, pack, spell } from './pack-find.mjs';
const [, , work, cache, date = '', out] = process.argv; if (!out) throw new Error('要写工作目录、缓存目录、期号和输出目录');
const list = await load(work, cache), names = await spell(work, list); mkdirSync(out, { recursive: true });
const s = pack(list, out, JSON.parse(readFileSync('src/catalog/t2s.json', 'utf8')), 0, { albums: 16384, date }, names);
console.log(`${s.rows} 张，${s.words} 个词，${s.hits} 处，索引 ${(s.bytes / 1e6).toFixed(0)} MB`);
