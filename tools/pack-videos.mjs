// 只换整首视频的配法时，不用重推整个数据包：从 tools/dump 的产出里抽出视频那四列，打成一个补丁包，构建时 tools/get-find.mjs 合进切片。
// 用法：node tools/pack-videos.mjs 工作目录 输出.tar   （工作目录里的 a/ 要和线上数据包是同一期；先逐片核对其余各列完全一样）
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { VIDEO } from './get-find.mjs';
const [dir, out] = process.argv.slice(2), tmp = `${dir}/v`, { albums } = JSON.parse(readFileSync('public/find/meta.json', 'utf8')); rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp);
let n = 0, had = 0, has = 0, size = 0; const cols = f => gunzipSync(readFileSync(f)).toString().split('\x02'), some = c => { let k = 0; for (const x of c.split('\n')) if (x) k++; return k; };
for (let i = 0; i < albums; i++) {
  const a = cols(`public/find/a/${i}.z`), b = cols(`${dir}/a/${i}.z`); if (a.length !== b.length || a.some((c, k) => k < VIDEO && c !== b[k])) throw new Error(`第 ${i} 片除了视频还有别的不一样，要整包重打`);
  const z = gzipSync(b.slice(VIDEO).join('\x02'), { level: 9 }); writeFileSync(`${tmp}/${i}.z`, z); size += z.length; had += some(a[19]); has += some(b[19]); n++;
}
const r = spawnSync('tar', ['--sort=name', '--mtime=@0', '--owner=0', '--group=0', '-cf', out, '-C', tmp, '.'], { stdio: 'inherit' }); if (r.status) process.exit(1); console.log(`${n} 片，配上的曲目 ${had} → ${has}，${(size / 1e6).toFixed(0)} MB`);
