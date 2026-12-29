// 把整理好的 CD 资料打成包，放进 PlaVin-data 的 cd/（一个文件最多 100 MB，切成几段），再写 PlaVin-data 主分支的 cd.json：那边的 publish.yml 照着它取包、核对、发布。
// 用法：node tools/ship-cd.mjs 资料目录 PlaVin-data里某一期的cd目录 期号 PlaVin-data/cd.json [names]
import { spawn } from 'node:child_process'; import { createHash } from 'node:crypto'; import { createWriteStream, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { once } from 'node:events';
const [from, to, date, conf] = process.argv.slice(2), CUT = 95e6; mkdirSync(to, { recursive: true });
/** 打包：文件按名字排、时间和主人都抹掉，内容一样包就一样 */
async function ship(name, dirs) {
  for (const f of readdirSync(to)) if (f.startsWith(`${name}-`)) rmSync(`${to}/${f}`); const t = spawn('tar', ['-chf', '-', '--sort=name', '--mtime=2000-01-01', '--owner=0', '--group=0', '--numeric-owner', '--mode=u=rwX,go=rX', '-C', from, ...dirs], { stdio: ['ignore', 'pipe', 'inherit'] }), end = once(t, 'close'), h = createHash('sha256'), files = []; let o, left = 0, size = 0;
  for await (let b of t.stdout) { h.update(b); size += b.length; while (b.length) { if (!left) { if (o) { o.end(); await once(o, 'finish'); } const f = `${name}-${date}.tar.${String(files.length).padStart(2, '0')}`; files.push(f); o = createWriteStream(`${to}/${f}`); left = CUT; } const x = b.subarray(0, left); left -= x.length; b = b.subarray(x.length); if (!o.write(x)) await once(o, 'drain'); } }
  o.end(); await once(o, 'finish'); if ((await end)[0]) throw new Error('tar 没打成'); console.log(name, `${(size / 1e6).toFixed(0)} MB，${files.length} 段`); return { sha256: h.digest('hex'), into: '.', files };
}
if (!JSON.parse(readFileSync(`${from}/meta.json`, 'utf8')).albums) throw new Error('meta.json 不对');
// 名单、目录、风格（names）单独一包，排在最后解开：只改了年份、流派这些的，最后加一个 names 就只重打这一包
const NAMES = ['catalog', 'r', 'y'], names = () => ship('names', NAMES), packs = process.argv[6] === 'names' ? [...JSON.parse(readFileSync(conf, 'utf8')).packs.filter(p => !p.files[0].startsWith('names-')), await names()]
  : [await ship('index', readdirSync(from).filter(f => f !== 'a' && !NAMES.includes(f)).sort()), await ship('albums', ['a']), await names()];
writeFileSync(conf, JSON.stringify({ date, branch: `discogs-${date}`, packs }, null, 2) + '\n');
