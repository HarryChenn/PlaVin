// CD 的版本和曲目（工作目录/a，go run tools/dump/*.go … cd 产出）压成网站用的：gzip 要一千多兆，一个 Pages 网站最多 1 GB，换成 tools/press/cm.c 那种压法，小三分之一。
// 用法：node tools/press.mjs 工作目录 输出目录 [只数不压]。四个线程，约十五分钟。产出：输出目录/a/<n>.z 和 a/words.z（公用字典，gzip）；切成几片写进输出目录/meta.json 的 albums。
// 每一片开头一个字节说明怎么压的：0x1f 是普通 gzip（专辑版本特别多的那几片，自家的解起来慢，就不省这点了），0x50 是自家的，后面两个字节是字典的校验，再往后是压好的内容。读法在 src/catalog/deep.ts 和 src/cd/press.ts。
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';

/** 原来几片，一片再分成几片；解开以后超过这么长的用 gzip */
const BINS = 16384, SPLIT = 4, BIG = 70_000, DICT = 300_000;
const load = (dir, n) => gunzipSync(readFileSync(`${dir}/a/${n}.z`)).toString('latin1').split('\x02').map(x => x.split('\n'));
/** 一片拆成一张张专辑：每列各取哪几行（写法见 tools/dump/pack.go） */
function* albums(c) { let v = 0, l = 0, t = 0, u = 0; for (let i = 0; i < c[0].length; i++) { const nv = +c[1][i], nl = +c[2][i], nu = +c[16][i]; let nt = 0; for (let j = 0; j < nl; j++) nt += +c[11][l + j]; yield [[i, i + 1], [v, v + nv], [l, l + nl], [t, t + nt], [u, u + nu]]; v += nv; l += nl; t += nt; u += nu; } }
/** 第几列归哪一种 */
const KIND = [0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 2, 3, 3, 3, 3, 0, 4, 4, 3];
const take = (c, l) => KIND.map((k, i) => l.flatMap(a => c[i].slice(...a[k])));
const text = cols => cols.map(x => x.join('\n')).join('\x02');
const crc = b => { let h = 7; for (const x of b) h = h * 31 + x & 0xffff; return h; };

if (!isMainThread) {
  const { dir, out, dict, count } = workerData; let w, at, tag;
  if (dict) { w = new WebAssembly.Instance(new WebAssembly.Module(readFileSync(new URL('../src/cd/press.wasm', import.meta.url)))).exports; at = p => new Uint8Array(w.memory.buffer, p, w.room()); at(w.input()).set(dict); w.learn(dict.length); tag = crc(dict); }
  parentPort.on('message', n => {
    if (n < 0) return process.exit(0);
    if (count) { // 数曲名、词、艺人、厂牌各出现在几张专辑里
      const T = [new Map(), new Map(), new Map(), new Map()], add = (m, k) => m.set(k, (m.get(k) ?? 0) + 1), c = load(dir, n);
      for (const [, v, , t] of albums(c)) { for (const x of new Set(c[13].slice(...t))) { add(T[0], x); for (const y of x.split(' ')) add(T[1], y); } for (const x of new Set(c[15].slice(...t))) add(T[2], x); for (const x of new Set(c[6].slice(...v))) add(T[3], x); } return parentPort.postMessage(T);
    }
    const c = load(dir, n), parts = Array.from({ length: SPLIT }, () => []); for (const a of albums(c)) parts[Math.floor(+c[0][a[0][0]].replace('r', '') / BINS) % SPLIT].push(a); const r = { raw: 0, z: 0, big: 0, bigz: 0 };
    parts.forEach((l, q) => {
      const cols = take(c, l); /* 编号除以片数的余数就是文件名，只留商 */ cols[0] = cols[0].map(x => (x[0] === 'r' ? 'r' : '') + Math.floor(+x.replace('r', '') / (BINS * SPLIT)));
      const b = Buffer.from(text(cols), 'latin1'); let z; r.raw += b.length;
      if (b.length > BIG) { z = gzipSync(b, { level: 9 }); r.big++; r.bigz += z.length; }
      else if (!dict) return;
      else { at(w.input()).set(b); const k = w.pack(b.length); z = Buffer.concat([Buffer.from([0x50, tag & 255, tag >> 8]), at(w.output()).subarray(0, k)]); /* 解一遍对得上才写 */ at(w.input()).set(z.subarray(3)); if (w.unpack(k) !== b.length || !b.equals(at(w.output()).subarray(0, b.length))) throw new Error(`第 ${n} 片解出来不一样`); }
      r.z += z.length; if (out) writeFileSync(`${out}/a/${n + BINS * q}.z`, z);
    }); parentPort.postMessage(r);
  });
} else {
  const [dir, out, dry] = process.argv.slice(2), t0 = Date.now(), all = Array.from({ length: BINS }, (_, i) => i).filter(i => !process.env.ONLY || i % +process.env.ONLY === 1);
  const run = (l, data, got) => Promise.all(Array.from({ length: 4 }, () => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { dir, out: dry ? '' : out, ...data } }), next = () => { const n = l.shift(); if (n === undefined) { w.postMessage(-1); ok(); } else w.postMessage(n); }; w.on('message', r => { got(r); next(); }); w.on('error', no); next(); })));
  // 字典：抽几百片，数哪些字串最常见，按省下的多少排；前面放样子（几列怎么排），后面放词、曲名、艺人、厂牌，越常见越靠后，离用的地方近
  const T = [0, 1, 2, 3].map(() => new Map()); let dict;
  if (!dry) {
    await run(all.filter((_, i) => i % Math.ceil(all.length / 364) === 0), { count: true }, r => r.forEach((m, i) => { for (const [k, v] of m) T[i].set(k, (T[i].get(k) ?? 0) + v); }));
    const top = (m, room) => { const o = []; let n = 0; for (const [k] of [...m].filter(([k, v]) => v > 1 && k.length > 1).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))) { if (n + k.length + 1 > room) break; o.push(k); n += k.length + 1; } return o.reverse(); }, l = [];
    for (let i = 0; i < 12; i++) { const c = load(dir, all[(i * 1361 + 17) % all.length]); let k = 0; for (const a of albums(c)) if (k++ % 9 === 0) l.push(take(c, [a])); }
    const cols = KIND.map(() => []); let size = 0; for (let i = 0; i < l.length; i++) { const a = l[(i * 97) % l.length], n = text(a).length; if (size + n > DICT / 3) continue; size += n; a.forEach((x, k) => { for (const y of k ? x : [(x[0][0] === 'r' ? 'r' : '') + Math.floor(+x[0].replace('r', '') / (BINS * SPLIT))]) cols[k].push(y); }); }
    const words = top(T[1], DICT * 0.27), mixed = words.map((_, i) => words[(i * 7919) % words.length]), rows = []; for (let i = 0; i < mixed.length; i += 4) rows.push(mixed.slice(i, i + 4).join(' ')); cols[13] = [...rows, ...top(T[0], DICT * 0.27), ...cols[13]]; cols[15] = [...top(T[2], DICT * 0.085), ...cols[15]]; cols[6] = [...top(T[3], DICT * 0.05), ...cols[6]];
    dict = Buffer.from(text(cols), 'latin1'); rmSync(`${out}/a`, { recursive: true, force: true }); mkdirSync(`${out}/a`, { recursive: true }); writeFileSync(`${out}/a/words.z`, gzipSync(dict, { level: 9 })); console.log(`字典 ${dict.length} 字节，${(Date.now() - t0) / 1000 | 0} 秒`);
  }
  const s = { raw: 0, z: 0, big: 0, bigz: 0 }; let done = 0; await run([...all], { dict }, r => { for (const k in s) s[k] += r[k]; if (++done % 2000 === 0) console.log(`${done} 片，${s.z / 1e6 | 0} MB，${(Date.now() - t0) / 1000 | 0} 秒`); });
  console.log(`原文 ${s.raw / 1e6 | 0} MB → ${(s.z / 1e6).toFixed(1)} MB；太大用 gzip 的 ${s.big} 片，${(s.bigz / 1e6).toFixed(1)} MB；${(Date.now() - t0) / 1000 | 0} 秒`);
  if (!dry) { const f = `${out}/meta.json`, m = JSON.parse(readFileSync(f, 'utf8')); m.albums = BINS * SPLIT; writeFileSync(f, JSON.stringify(m)); }
}
