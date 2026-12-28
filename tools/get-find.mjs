// 构建前确认 public/find 在：整份名单、版本、曲目和曲名索引太大，不进代码分支，打成包（切成几段，按顺序接起来）放在 tools/find.json 的 urls 写的地方，取来解开。
// 包由 tools/dump（提取）、tools/pack-find.mjs（切片）、tools/pack-songs.mjs（曲名）、tools/pack-codes.mjs（编号）、tools/pack-labels.mjs（厂牌）、tools/pack-styles.mjs（风格）、tools/pack-bars.mjs（条码）、tools/pack-videos.mjs（整首视频的补丁）和 tools/pack-notes.mjs（备注的补丁）做出来；换新的时候改 find.json。解开哪一包，就在那个文件夹里留下它的校验码，一样就不用再取。
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { readFile, rename, writeFile } from 'node:fs/promises';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { gunzip, gzip } from 'node:zlib';
/** 数据放在本仓库的 data 分支。仓库改过名：在 Actions 里用眼下的名字，别处先试新名字再试旧的 */
const HOMES = [...new Set([process.env.GITHUB_REPOSITORY, 'HarryChenn/Plavin', 'HarryChenn/Vinyl_Player_Simulator'])].filter(Boolean).map(r => `https://raw.githubusercontent.com/${r}/data/`);
/** 切片里从第几列起是视频，和 tools/dump/pack.go 一致 */
export const VIDEO = 16;
const zip = promisify(gzip), unzip = promisify(gunzip);
/** 把补丁里的视频几列换进切片 */
export async function patch(from, into) {
  const l = readdirSync(from).filter(f => f.endsWith('.z')); let k = 0;
  await Promise.all(Array.from({ length: 8 }, async () => { for (let f; f = l[k++];) { const [a, v] = await Promise.all([`${into}/${f}`, `${from}/${f}`].map(async x => (await unzip(await readFile(x))).toString())); await writeFile(`${into}/${f}.new`, await zip([...a.split('\x02').slice(0, VIDEO), v].join('\x02'), { level: 9 })); /* 写全了再换上，中途断了不留半截 */ await rename(`${into}/${f}.new`, `${into}/${f}`); } })); return l.length;
}
/** 切片里备注是第几列 */
const NOTES = 10;
/** 把补好的备注换进切片。一行一条：第几片、片里第几版、整条备注 */
export async function annotate(from, into) {
  const by = new Map(); for (const l of (await unzip(await readFile(`${from}/notes.z`))).toString().split('\n')) { const [f, k, t] = l.split('\t'), v = by.get(f); if (v) v.push([+k, t]); else by.set(f, [[+k, t]]); }
  const l = [...by]; let i = 0; await Promise.all(Array.from({ length: 8 }, async () => { for (let x; x = l[i++];) { const f = `${into}/${x[0]}.z`, c = (await unzip(await readFile(f))).toString().split('\x02'), n = c[NOTES].split('\n'); for (const [k, t] of x[1]) { if (!(k < n.length)) throw new Error(`第 ${x[0]} 片没有第 ${k} 版，不是同一期`); n[k] = t; } c[NOTES] = n.join('\n'); await writeFile(`${f}.new`, await zip(c.join('\x02'), { level: 9 })); await rename(`${f}.new`, f); } })); return l.length;
}
async function main() {
const { packs } = JSON.parse(readFileSync('tools/find.json', 'utf8')); const fresh = new Set();
for (const [i, { into, urls, sha256, videos, notes }] of packs.entries()) {
  const fix = videos ? '的视频' : notes ? '的备注' : '', mark = `${into}/${videos ? 'videos' : notes ? 'notes' : 'pack'}.txt`, tmp = `public/.find${i}`, t = Date.now(); if (!(fix && fresh.has(into)) && existsSync(mark) && readFileSync(mark, 'utf8') === sha256) { console.log(`${into}${fix && ' ' + fix}：已经在了`); continue; }
  if (!urls.length) throw new Error('tools/find.json 还没写数据包放在哪里'); rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });
  const tar = spawn('tar', ['-x', '-C', tmp], { stdio: ['pipe', 'inherit', 'inherit'] }), end = once(tar, 'close'), h = createHash('sha256'); let n = 0;
  // 一段收全了才往下交，中途断了重取这一段
  const get = async (u, left = 3) => { try { let r; for (const h of /^https?:/.test(u) ? [''] : HOMES) { r = await fetch(h + u); if (r.status !== 404) break; } if (!r.ok) throw new Error(`HTTP ${r.status}`); return Buffer.from(await r.arrayBuffer()); } catch (e) { if (!left) { tar.kill(); throw new Error(`取不到：${u} ${e.message}`); } await new Promise(f => setTimeout(f, (4 - left) * 5000)); return get(u, left - 1); } };
  for (const u of urls) { const b = await get(u); h.update(b); n += b.length; if (!tar.stdin.write(b)) await once(tar.stdin, 'drain'); } tar.stdin.end(); const [code] = await end;
  if (code || h.digest('hex') !== sha256) { rmSync(tmp, { recursive: true, force: true }); throw new Error(`${into} 不完整，校验没通过`); }
  if (fix) { rmSync(mark, { force: true }); await (videos ? patch : annotate)(tmp, `${into}/a`); rmSync(tmp, { recursive: true, force: true }); } else { rmSync(into, { recursive: true, force: true }); renameSync(tmp, into); fresh.add(into); } writeFileSync(mark, sha256); console.log(`${into}${fix && ' ' + fix}：取来 ${(n / 1e6).toFixed(0)} MB，${((Date.now() - t) / 1000).toFixed(0)} 秒`);
}
squeeze(packs.map(p => p.sha256).join('\n'));
}
/** 全部重压一遍，压过的不再压。用 Python 的 deflate 包（libdeflate），装在临时环境里；装不上、又大得放不下的，不如停在这里：网站留着上一版 */
function squeeze(all) {
  const mark = 'public/find/squeezed.txt', t = Date.now(); if (existsSync(mark) && readFileSync(mark, 'utf8') === all) return; const env = mkdtempSync(`${tmpdir()}/squeeze-`), run = (c, ...a) => spawnSync(c, a, { stdio: 'inherit' }).status === 0;
  const ok = run('python3', '-m', 'venv', env) && run(`${env}/bin/pip`, 'install', '-q', '--disable-pip-version-check', 'deflate==0.9.0') && run(`${env}/bin/python`, 'tools/squeeze.py', 'public/find'); rmSync(env, { recursive: true, force: true });
  if (ok) { writeFileSync(mark, all); console.log(`重压用了 ${((Date.now() - t) / 1000).toFixed(0)} 秒`); } else { const size = readdirSync('public/find', { recursive: true, withFileTypes: true }).reduce((n, f) => n + (f.isFile() ? statSync(`${f.parentPath}/${f.name}`).size : 0), 0); if (size > 970e6) throw new Error(`没能重压，数据有 ${(size / 1e6).toFixed(0)} MB，网站会超过 1 GB`); console.warn('没能重压'); }
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
