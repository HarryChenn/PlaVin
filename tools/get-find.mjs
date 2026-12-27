// 构建前确认 public/find 在：整份名单、版本、曲目和曲名索引太大，不进代码分支，打成包（切成几段，按顺序接起来）放在 tools/find.json 的 urls 写的地方，取来解开。
// 包由 tools/dump（提取）、tools/pack-find.mjs（切片）、tools/pack-songs.mjs（曲名）、tools/pack-codes.mjs（编号）、tools/pack-labels.mjs（厂牌）、tools/pack-styles.mjs（风格）和 tools/pack-videos.mjs（整首视频的补丁）做出来；换新的时候改 find.json。解开哪一包，就在那个文件夹里留下它的校验码，一样就不用再取。
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { readFile, rename, writeFile } from 'node:fs/promises';
import { once } from 'node:events';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { gunzip, gzip } from 'node:zlib';
/** 切片里从第几列起是视频，和 tools/dump/pack.go 一致 */
export const VIDEO = 16;
const zip = promisify(gzip), unzip = promisify(gunzip);
/** 把补丁里的视频几列换进切片 */
export async function patch(from, into) {
  const l = readdirSync(from).filter(f => f.endsWith('.z')); let k = 0;
  await Promise.all(Array.from({ length: 8 }, async () => { for (let f; f = l[k++];) { const [a, v] = await Promise.all([`${into}/${f}`, `${from}/${f}`].map(async x => (await unzip(await readFile(x))).toString())); await writeFile(`${into}/${f}.new`, await zip([...a.split('\x02').slice(0, VIDEO), v].join('\x02'), { level: 9 })); /* 写全了再换上，中途断了不留半截 */ await rename(`${into}/${f}.new`, `${into}/${f}`); } })); return l.length;
}
async function main() {
const { packs } = JSON.parse(readFileSync('tools/find.json', 'utf8')); const fresh = new Set();
for (const [i, { into, urls, sha256, videos }] of packs.entries()) {
  const mark = `${into}/${videos ? 'videos' : 'pack'}.txt`, tmp = `public/.find${i}`, t = Date.now(); if (!(videos && fresh.has(into)) && existsSync(mark) && readFileSync(mark, 'utf8') === sha256) { console.log(`${into}${videos ? ' 的视频' : ''}：已经在了`); continue; }
  if (!urls.length) throw new Error('tools/find.json 还没写数据包放在哪里'); rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });
  const tar = spawn('tar', ['-x', '-C', tmp], { stdio: ['pipe', 'inherit', 'inherit'] }), end = once(tar, 'close'), h = createHash('sha256'); let n = 0;
  // 一段收全了才往下交，中途断了重取这一段
  const get = async (u, left = 3) => { try { const r = await fetch(u); if (!r.ok) throw new Error(`HTTP ${r.status}`); return Buffer.from(await r.arrayBuffer()); } catch (e) { if (!left) { tar.kill(); throw new Error(`取不到：${u} ${e.message}`); } await new Promise(f => setTimeout(f, (4 - left) * 5000)); return get(u, left - 1); } };
  for (const u of urls) { const b = await get(u); h.update(b); n += b.length; if (!tar.stdin.write(b)) await once(tar.stdin, 'drain'); } tar.stdin.end(); const [code] = await end;
  if (code || h.digest('hex') !== sha256) { rmSync(tmp, { recursive: true, force: true }); throw new Error(`${into} 不完整，校验没通过`); }
  if (videos) { rmSync(mark, { force: true }); await patch(tmp, `${into}/a`); rmSync(tmp, { recursive: true, force: true }); } else { rmSync(into, { recursive: true, force: true }); renameSync(tmp, into); fresh.add(into); } writeFileSync(mark, sha256); console.log(`${into}：取来 ${(n / 1e6).toFixed(0)} MB，${((Date.now() - t) / 1000).toFixed(0)} 秒`);
}
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
