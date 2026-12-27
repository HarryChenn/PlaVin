// 给热门的专辑配上 Apple 的专辑编号：首页一个请求就能取回整屏封面，不用一张张等 archive.org。只存编号，封面仍在运行时取。
// 用法：node tools/fetch-apple.mjs 缓存目录 [总榜前几名=2000] [每个分类前几张=144]；可以中断，再跑接着来。只重新配对、不联网：加 --offline
// Apple 规定一分钟二十次以内，所以 3.2 秒问一次；被拒就歇一分钟，连着五次就停。
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
const [dir, top = 2000, per = 144] = process.argv.slice(2).filter(x => x[0] !== '-').map((x, i) => i ? +x : x), offline = process.argv.includes('--offline'); if (!dir) throw new Error('缺缓存目录'); mkdirSync(dir, { recursive: true });
const srv = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } }), { fold, tongues, dubsOf, kindFirst } = { ...await srv.ssrLoadModule('/src/catalog/nick.ts'), ...await srv.ssrLoadModule('/src/catalog/all.ts'), ...await srv.ssrLoadModule('/src/catalog/words.ts') };
const all = ['top', 'rest', 'more'].flatMap(n => JSON.parse(readFileSync(`public/catalog/${n}.json`, 'utf8'))), want = new Set(all.slice(0, top)); for (let g = 0; g < 17; g++) kindFirst(all, g, r => r[4]).slice(0, per).forEach(r => want.add(r));
const who = r => tongues(r[2])[0], storeOf = r => r[4] >> 15 & 1 ? ['hk', 'tw'] : r[4] >> 16 & 1 || /[\u3040-\u30ff]/.test(r[1] + r[2]) ? ['jp'] : ['us'];
const by = new Map(); for (const r of all) if (want.has(r) && !/^(various|群星|unknown)/i.test(r[2])) { const k = `${storeOf(r)[0]}|${who(r)}`; by.set(k, [...by.get(k) ?? [], r]); }
const file = `${dir}/apple-cache.json`, cache = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}, save = () => writeFileSync(file, JSON.stringify(cache)), sleep = ms => new Promise(r => setTimeout(r, ms));
const keep = l => l.filter(x => x.collectionId && x.collectionName).map(x => [x.collectionId, x.collectionName, x.artistName, x.trackCount, +String(x.releaseDate).slice(0, 4), x.artistId]);
/** 一个一个慢慢问；todo 是 [存在缓存里的名字, 地址, 怎么记] */
async function run(todo, say) {
  let bad = 0, n = 0; todo = todo.filter(x => !cache[x[0]]); console.log(say, todo.length, '次');
  for (let i = 0; i < todo.length;) { const [k, path, f] = todo[i], t = Date.now(), r = await fetch('https://itunes.apple.com/' + path).catch(e => e);
    if (r.ok) { cache[k] = f((await r.json()).results); bad = 0; i++; if (++n % 20 === 0) { save(); console.log(i, k); } await sleep(Math.max(0, 3200 - (Date.now() - t))); }
    else { console.log('被拒', r.status ?? r.message); if (++bad >= 5) { save(); return false; } await sleep(60000 * bad); } } save(); return true;
}
// 配对：艺人一样、名字一样（不计较 & 和 And、有没有 The）；多出来的括号里只许写重制、豪华版这类；单曲、EP 不要。同一位艺人有几张同名的，或者名字是“精选”“现场”这种，年份要对得上
const tight = s => fold(s.replace(/[&+]/g, ' and ')).split(' ').filter(w => w !== 'the' && w !== 'and').join(''), person = s => tight(s.replace(/(?<=[\u3040-\u30ff\u3400-\u9fff々])[ \u3000](?=[\u3040-\u30ff\u3400-\u9fff々])/g, '')), parens = t => [...t.matchAll(/[([](.*?)[)\]]/g)].map(m => m[1]);
const EAST = /[\u3040-\u30ff\u3400-\u9fff]/, called = new Map([['ymo', new Set(['yellowmagicorchestra'])]]), learn = (a, b) => { for (const [x, y] of [[a, b], [b, a]]) if (x && y && x !== y) (called.get(x) ?? called.set(x, new Set()).get(x)).add(y); };
// 同一位艺人的两种写法：目录里写着“Ryo Fukui = 福居良”的
for (const r of all) { const t = tongues(r[2]); if (t.length > 1 && EAST.test(t[0]) !== EAST.test(t[1]) && !/ [&+/] | with /i.test(t[0] + t[1])) learn(person(t[0].split(/, | \/ /)[0]), person(t[1].split(/, |、| \/ /)[0])); }
const persons = r => { const l = tongues(r[2]).flatMap(x => [x, x.split(/ (?:featuring|feat\.?|ft\.?) /i)[0], ...EAST.test(r[2]) ? x.split(/, | & | \/ /).slice(0, 1) : []]).map(person).filter(Boolean); return [...new Set([...l, ...l.flatMap(x => [...called.get(x) ?? []])])]; }, forms = (t0, as) => new Set([t0, t0.replace(/^(復黑王|复黑王|K2HD|SACD|XRCD)\s*[:：]\s*/, '') /* 再版系列的名字 */].flatMap(t => [t.replace(/\(.*?\)|\[.*?\]/g, ''), t]).map(tight).map(x => /^.*同名专辑$/.test(x) && as.length ? as[0] : x).flatMap(x => [x, ...as.filter(a => x.startsWith(a) && x.length > a.length + 3).map(a => x.slice(a.length))]).filter(Boolean));
const FINE = /^(?!.*(カラオケ|伴奏|ライ[ブヴ]|現場|现场|インスト|オルゴール|トリビュート|致敬))[^a-z]*((\d+(st|nd|rd|th)?|super|deluxe|expanded|(re)?-?master(ed|ing)?|bob ludwig|digital(ly)?|anniversary|edition|version|bonus|tracks?|original|recording|album|stereo|mono|(re)?mix(ed)?|the|with|and|special|legacy|collectors?|collector's|reissue|us|uk|hi|res)[^a-z]*)*$/i, LOOSE = /\b(hits|best of|live|anthology|collection|singles|essential|gold)\b|精选|精選|ベスト/i;
const twins = new Map(); for (const r of all) { const k = `${persons(r)[0]}|${[...forms(tongues(r[1])[0], [])][0]}`; twins.set(k, (twins.get(k) ?? 0) + 1); }
// 艺人的写法不同：一边是罗马字一边是汉字假名（Hiroshi Suzuki、鈴木 弘），或者一边写得全（Tomita、Isao Tomita）。名单是搜这个名字来的，专辑名一字不差、年份差一年以内，就是同一位
const wordsIn = s => fold(s).split(' ').filter(w => w !== 'the' && w !== 'and'), within = (a, b) => a.length > 0 && a.every(w => b.includes(w));
// 中英文写在一起的名字（Jinji Kikko 金桔希子）：年份一样时，对上一半也算
const halves = (r, as) => { const t = tongues(r[1]); return t.length === 1 && EAST.test(t[0]) && /[a-z]{3}/i.test(t[0]) ? [t[0].replace(/[^\x00-\x7f\u00c0-\u024f]+/g, ' '), t[0].replace(/[\x00-\x7f]+/g, '')].filter(x => tight(x).length > 2).flatMap(x => [...forms(x, as)]) : []; };
const kin = (r, x) => r[3] > 0 && x[3] >= 4 && Math.abs(x[4] - r[3]) <= 1 && tongues(r[2]).some(t => EAST.test(t) !== EAST.test(x[2]) ? tongues(r[2]).length < 2 : within(wordsIn(t), wordsIn(x[2])) || within(wordsIn(x[2]), wordsIn(t)));
function match(r, l) {
  const as = persons(r), ts = new Set([...tongues(r[1]), ...dubsOf(String(r[0])) ?? []].flatMap(t => [...forms(t, as)])), half = new Set(halves(r, as)), strict = LOOSE.test(r[1]) || twins.get(`${as[0]}|${[...forms(tongues(r[1])[0], [])][0]}`) > 1, live = /live|unplugged|concert/i.test(r[1]), said = tight(r[1]);
  return l.filter(x => (as.includes(person(x[2])) || kin(r, x)) && (!/ - (Single|EP)$/i.test(x[1]) || EAST.test(r[1] + x[2]) && x[4] === r[3] && x[3] > 1) && [...forms(x[1].replace(/ - (Single|EP)$/i, ''), as)].some(t => ts.has(t) || half.has(t) && (r[3] < 1 || Math.abs(x[4] - r[3]) <= 1))).map(x => { const extra = parens(x[1]).filter(e => tight(e) && !said.includes(tight(e))), far = Math.abs(x[4] - r[3]) > 1; if (far && (strict || x[3] < 5) || extra.some(e => !FINE.test(live || x[4] === r[3] ? e.replace(/live|acoustic/gi, '') || '1' : e))) return; return [extra.length + (far ? 0.5 : 0) + (/ - (Single|EP)$/i.test(x[1]) ? 9 : 0), x]; }).filter(Boolean).sort((x, y) => x[0] - y[0])[0]?.[1];
}
// 群星的原声和合辑没有艺人可找，按名字找：去掉“电影原声”这类字眼以后要一字不差，原声只认写明是原声的，翻唱、伴奏、“灵感来自”的不要
const mixes = all.filter(r => /^(various|群星)/i.test(r[2]) && (want.has(r) || storeOf(r).some(s => cache[`mix|${s}|${r[0]}`]))), SOUND = /sound ?track|motion picture|\bfilm|\bmovie|\bscore\b|\bcast\b|\bost\b|music from|原声|原聲|サウンド|サントラ/i, core = t => tight(t.replace(/\b(original|motion|picture|movie|film|sound ?track|sound|track|music|from|the|of|and|selections?|excerpts|recording|album|score|ost|television|tv|series|netflix|cast|deluxe|edition|version|expanded|remastered|anniversary|\d+th)\b|原声|原聲|電影|电影|大碟|帶|带/gi, ' ')), FAKE = /karaoke|tribute|cover|piano|lullab|made famous|inspired|remix|8-?bit|orchestra version|sing.?along/i;
function mix(r, l) {
  const names = new Set(tongues(r[1]).flatMap(t => [core(t), core(t.replace(/\(.*?\)|\[.*?\]/g, '')), ...EAST.test(t) ? [core(t.replace(/\(.*?\)/g, '').replace(/[\x00-\x7f]+/g, ''))] : []]).filter(x => x.length > 2)), film = r[4] >> 11 & 1 || SOUND.test(r[1]);
  return l.filter(x => x[3] >= 6 && !(FAKE.test(x[1]) && !FAKE.test(r[1])) && (film ? SOUND.test(x[1]) || /various|soundtrack|cast/i.test(x[2]) : /^various|群星|華語群星/i.test(x[2])) && [core(x[1]), core(x[1].replace(/\(.*?\)|\[.*?\]/g, ''))].some(t => names.has(t)) && (r[3] < 1 || film && (Math.abs(x[4] - r[3]) <= 3 || /群星/.test(x[2]) && /電影原聲/.test(x[1]) /* 华语电影原声在 Apple 上写的是重新上架那年 */) || Math.abs(x[4] - r[3]) <= 1)).sort((a, b) => Math.abs(a[4] - r[3]) - Math.abs(b[4] - r[3]) || a[1].length - b[1].length)[0];
}
const lists = (s, w) => [...cache[`${s}|${w}`] ?? [], ...cache[`all|${s}|${w}`] ?? []];
if (!offline) {
  const ok = await run([...by].flatMap(([k, l]) => storeOf(l[0]).map(s => { const w = k.split('|')[1]; return [`${s}|${w}`, `search?term=${encodeURIComponent(w)}&entity=album&attribute=artistTerm&limit=200&country=${s}`, keep]; })), `${by.size} 位艺人，还差`);
  // 搜索会漏掉一些大牌专辑（前两百张里塞满了翻唱和伴奏）：还缺的，按艺人编号把他的专辑全列出来
  if (ok) { const need = [...by].flatMap(([k, rows]) => { const w = k.split('|')[1]; if (rows.every(r => storeOf(r).some(s => match(r, lists(s, w))))) return []; return storeOf(rows[0]).flatMap(s => { const x = (cache[`${s}|${w}`] ?? []).find(x => persons(rows[0]).includes(person(x[2]))); return x ? [[s, w, x]] : []; }); });
    for (const s of new Set(need.map(x => x[0]))) { const l = need.filter(x => x[0] === s && !x[2][5]); for (let i = 0; i < l.length; i += 150) { const part = l.slice(i, i + 150); await run([[`who|${s}|${part[0][2][0]}|${part.length}`, `lookup?id=${part.map(x => x[2][0]).join(',')}&country=${s}`, r => r.map(x => [x.collectionId, x.artistId])]], '查艺人编号'); const at = new Map(cache[`who|${s}|${part[0][2][0]}|${part.length}`]); for (const x of part) x[2][5] = at.get(x[2][0]); } }
    await run(need.filter(x => x[2][5]).map(([s, w, x]) => [`all|${s}|${w}`, `lookup?id=${x[5]}&entity=album&limit=200&country=${s}`, keep]), '还缺专辑的艺人'); }
  await run(mixes.flatMap(r => storeOf(r).map(s => [`mix|${s}|${r[0]}`, `search?term=${encodeURIComponent(tongues(r[1])[0].replace(/\(.*?\)|\[.*?\]/g, ' ').trim() || r[1])}${r[4] >> 11 & 1 || SOUND.test(r[1]) ? '+soundtrack' : ''}&entity=album&limit=50&country=${s}`, keep])), '群星的原声和合辑');
}
// 查过的艺人，他在目录里的专辑全都配，不只是排在前面的；本地区的店里没有就看美国的
// 靠“专辑名、年份都一样”对上的，也说明是同一位
for (const r of all) if (!EAST.test(r[2]) && storeOf(r)[0] !== 'us') for (const s of storeOf(r)) for (const x of lists(s, who(r))) if (EAST.test(x[2]) && !/[&、,]| 他$/.test(x[2]) && tight(x[1]).length > 4 && [tight(tongues(r[1])[0]), ...halves(r, [])].includes(tight(x[1])) && kin(r, x)) learn(person(who(r)), person(x[2]));
const out = {}; let hit = 0; const done = new Set(); for (const r of all) if (!/^(various|群星|unknown)/i.test(r[2])) for (const s of new Set([...storeOf(r), 'us'])) { if (done.has(r[0])) continue; const x = match(r, lists(s, who(r))); if (x) { (out[s] ??= new Map()).set(r[0], x[0]); done.add(r[0]); hit++; } }
for (const r of mixes) for (const s of storeOf(r)) { if (done.has(r[0])) continue; const x = mix(r, cache[`mix|${s}|${r[0]}`] ?? []); if (x) { (out[s] ??= new Map()).set(r[0], x[0]); done.add(r[0]); hit++; } }
const rank = new Map(all.map((r, i) => [r[0], i])); writeFileSync('public/catalog/apple.json', JSON.stringify(Object.fromEntries(Object.entries(out).map(([s, m]) => [s, [...m].sort((x, y) => rank.get(x[0]) - rank.get(y[0])).flat()])))); console.log('配上', hit, '张，其中要的', [...want].filter(r => done.has(r[0])).length, '/', want.size); await srv.close();
