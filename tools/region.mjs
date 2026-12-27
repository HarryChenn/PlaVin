// 给轻目录里的唱片标上“华语”“日本”：Discogs 只有 J-pop、Cantopop 这类风格，久石让、YMO、王家卫的原声都不算，倒把意大利的创作歌手算成了 Cantopop。
// 这里按艺人是哪里人来定：先看他在整份数据里的唱片多半在哪里发行（public/find），说不准的再按编号去 MusicBrainz 查国家。改写 public/catalog/{top,rest,more}.json 的第 15、16 位。
// 用法：node tools/region.mjs 缓存目录 [--offline] [--dry]；fetch-index 重跑以后接着跑它（Discogs 原来的标签记在缓存目录里）。
// 查到的国家记在 tools/region.json（MusicBrainz 的核心资料是 CC0），查过的不再问。一秒问一次；可以中断，再跑接着来。
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { folder, tongues } from '../src/catalog/words.ts';
const dir = process.argv[2], offline = process.argv.includes('--offline'), dry = process.argv.includes('--dry'); if (!dir) throw new Error('缺缓存目录'); mkdirSync(dir, { recursive: true });
const json = (f, or) => existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : or, fold = folder(json('src/catalog/t2s.json')), files = ['top', 'rest', 'more'], parts = files.map(n => json(`public/catalog/${n}.json`)), all = parts.flat();
const CN = /Hong Kong|Taiwan|China|Singapore|Malaysia|Macau/, JP = /Japan/, KANA = /[\u3040-\u30fa\u30fc-\u30ff]/, HAN = /[\u3400-\u9fff々]/, VARIOUS = /^(various|群星|unknown)/i, TAG = 3 << 15;
// Discogs 原来标的 J-pop、Cantopop：第一次跑时记下来，以后按它重算
const said = json(`${dir}/tags.json`, {}); for (const r of all) if (!(r[0] in said)) said[r[0]] = r[4] >> 15 & 3; writeFileSync(`${dir}/tags.json`, JSON.stringify(said));

// 1. 每张、每位艺人的唱片有几成在华语地区、在日本发行
const keys = a => [...new Set(tongues(a).map(x => fold(x.replace(/\(\d+\)|\*/g, '')).replace(/ /g, '')).filter(Boolean))], m = json('public/find/meta.json'), rows = new Map(all.map(r => [String(r[0]), undefined])), want = new Set(all.flatMap(r => keys(r[2]))), of = new Map(), memo = new Map(), who = new Map();
for (let n = 0; n * m.per < m.rows; n++) { let a = ''; for (const l of gunzipSync(readFileSync(`public/find/r/${n}.z`)).toString().split('\n')) { const x = l.split('\t'); a = x[2] || a; let k = memo.get(a); if (!k) { if (memo.size > 5e4) memo.clear(); memo.set(a, k = keys(a).filter(y => want.has(y))); } if (k.length) of.set(x[0], k); } }
for (let n = 0; n < m.albums; n++) { const c = gunzipSync(readFileSync(`public/find/a/${n}.z`)).toString().split('\x02', 6).map(x => x.split('\n')); let v = 0; c[0].forEach((id, i) => { const l = c[5].slice(v, v += +c[1][i]).filter(Boolean); if (!l.length) return; const cn = l.filter(x => CN.test(x)).length / l.length, jp = l.filter(x => JP.test(x)).length / l.length; if (rows.has(id)) rows.set(id, { cn, jp }); for (const y of of.get(id) ?? []) { const t = who.get(y) ?? who.set(y, { n: 0, cn: 0, jp: 0 }).get(y); t.n++; t.cn += cn; t.jp += jp; } }); }
for (const t of who.values()) { t.cn /= t.n; t.jp /= t.n; }
const NONE = { n: 0, cn: 0, jp: 0 }, artist = r => keys(r[2]).map(k => who.get(k)).filter(Boolean).sort((a, b) => b.n - a.n)[0] ?? NONE, row = r => rows.get(String(r[0])) ?? NONE;

/** 罗马字写的日本姓名：至少两个词，每个都拆得成日文音节 */
const ROMAJI = /^(?:(?:[kgsztdnhbpmrjfwy]|sh|ch|ts|[kgnhbpmrj]y)?[aeiouāīūēō]h?|n(?![aeiouy])|[ksptc](?=[ksptc]))+$/i, romaji = s => s.split(/ = |, | [/&] | feat\.? /i).some(x => { const w = x.trim().split(/[\s.-]+/); return w.length > 1 && x.length > 6 && w.every(y => y.length > 1 && ROMAJI.test(y)); });
// 2. 说不准的艺人去 MusicBrainz 查国家，一位查一次
const FILE = 'tools/region.json', cache = json(FILE, { who: {}, rows: {} }), born = cache.who, exact = cache.rows, store = () => writeFileSync(FILE, `{\n"who": ${JSON.stringify(born)},\n"rows": ${JSON.stringify(exact)}\n}\n`), uuid = s => Buffer.from(s, 'base64url').toString('hex').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-'), sleep = ms => new Promise(r => setTimeout(r, ms)), first = r => keys(r[2])[0];
const unsure = new Map(); for (const r of all) { const a = artist(r), x = row(r), top = Math.max(a.cn, a.jp); if (r[5] && !VARIOUS.test(r[2]) && !(first(r) in born) && !unsure.has(first(r)) && (said[r[0]] || Math.max(x.cn, x.jp) >= 0.5 || top >= 0.15) && (top < 0.7 || a.n < 4 || !HAN.test(r[2]) && !KANA.test(r[2]) && !romaji(r[2])) && (said[r[0]] || !(a.n >= 60 && top < 0.35) && !(a.n >= 10 && top < 0.15)) /* 唱片很多、当地却没出过几张的，是外国大牌 */) unsure.set(first(r), [r[5], said[r[0]] || top >= 0.4 ? 0 : 1]); }
/** 一张专辑的艺人是哪国的；空串是没写，undefined 是没问到 */
async function ask(id, note) { for (let i = 0; i < 8; i++) { const r = await fetch(`https://musicbrainz.org/ws/2/release-group/${uuid(id)}?inc=artist-credits&fmt=json`, { headers: { 'User-Agent': 'record-catalog/1.0', Accept: 'application/json' }, signal: AbortSignal.timeout(30000) }).catch(e => e); await sleep(1200); if (r.ok) return (await r.json())['artist-credit']?.[0]?.artist.country ?? ''; if (r.status === 404) return ''; if (process.env.LOUD) console.log(note, r.status ?? r.message); await sleep(2000); } }
async function askAll(list, to) { let n = 0; if (!offline) for (const [k, id] of list) { const c = await ask(id, k); if (c !== undefined) to[k] = c; if (++n % 25 === 0) { console.log(n); store(); } } store(); }
console.log('要查的艺人', unsure.size); await askAll([...unsure].sort((x, y) => x[1][1] - y[1][1] /* 先查最可能是的 */).map(([k, [id]]) => [k, id]), born);

const EAST = /japan|nippon|\btokyo|kay[oō]|anime|evangelion|naruto|dragon ball|yakuza|hosono|hyde ?out|studio ghibli|\btoho\b/i, SINO = /chinese|china\b|singapore|hong kong|taiwan|shanghai|canto|mandarin/i;
/** 同一个拉丁字母的名字可能是好几个人（日本的 Sugar 和 Bob Mould 的 Sugar）：逐张查过的按这张的；没编号、查不了的，同名的都一样才算 */
const same = new Map(), latin = r => !HAN.test(r[2]) && !KANA.test(r[2]) && !romaji(r[2]), alone = r => latin(r) && !(said[r[0]] & 2) && row(r).jp < 0.5 && artist(r).jp < 0.45 && !KANA.test(r[1]) && !HAN.test(r[1]) && !EAST.test(r[1]) /* 除了名字，没有别的像日本的地方 */, home = r => { const k = first(r), s = same.get(k); return exact[r[0]] ?? ((s ? s.size > 1 || !s.has(born[k]) : born[k] === 'JP' && alone(r)) ? '' : born[k] ?? ''); };

// 3. 定
/** 看名字、看发行地都会认错的，人工定：0 都不是，1 华语，2 日本。多是外国乐队在中国发行时用的译名 */
const SAY = new Map(Object.entries({ 野兽男孩: 0, 撒旦的战争大师: 0, '东阿古扎矮人 = The Dwarfs Of East Agouza': 0, 'Senyawa = 靈魂混合': 0, 'Faust Feat. 灰野敬二 = Keiji Haino': 0, 'Future Girlfriend 音楽': 0, 冥丁: 2, Asunojokei: 2, Nemophila: 2, Zoobombs: 2, Nelories: 2, 'Mai K.': 2, 'the band apart, Mock Orange': 2, 'AOKI Takamasa + Tujiko Noriko': 2, 'Tyme. x Tujiko': 2, 東京酒吐座: 2, 'Jackie Chan & Anita Mui': 1, YMO: 2, 'Y.M.O.': 2,
  'ザ・フー': 0, 'Jaco Pastorius Big Band = ジャコ・パストリアス・ビッグ・バンド': 0, 疯狂: 0, 高耀太: 0, 'Bossa Rio': 0, 'Mono Fontana': 0, 'Jaime Pina': 0, 'Jennifer Lara / Jackie Mittoo & Sound Dimension': 0, 'The Jamaicans / Jackie Mittoo & The Soul Bros.': 0, 'Half Pint / Tonto Irie': 0, "Kahil El'Zabar & David Murray": 0, '阿科什·S三重奏 = Akosh S. Trio': 0, 李志: 1, 透明雜誌: 1, '落差草原 WWWW / Prairie WWWW': 1, '灰野敬二 = Keiji Haino': 2 }));
/** 写过中文名、中文专辑名的艺人 */
const writes = new Set(all.filter(r => HAN.test(r[1] + r[2]) && !KANA.test(r[1] + r[2])).flatMap(r => keys(r[2])));
function decide(r) {
  const tag = said[r[0]] ?? 0, a = artist(r), x = row(r), c = home(r), text = r[2] + r[1], han = HAN.test(r[2]) && !/[\u3400-\u9fff]·[\u3400-\u9fff]/.test(r[2]) /* 彼得·布勒茨曼：外国人的译名 */, kana = KANA.test(r[2]), plain = !/[a-z]{2}/i.test(r[2]);
  if (SAY.has(r[2])) return SAY.get(r[2]);
  if (VARIOUS.test(r[2])) { const cn = tag & 1 ? x.cn >= 0.3 || HAN.test(r[1]) || SINO.test(r[1]) : x.cn >= 0.5 && (HAN.test(r[1]) && !KANA.test(r[1]) || SINO.test(r[1]) || r[4] >> 11 & 1), jp = tag & 2 ? x.jp >= 0.3 || KANA.test(r[1]) || HAN.test(r[1]) || EAST.test(r[1]) : x.jp >= 0.5 && (KANA.test(r[1]) || HAN.test(r[1]) || EAST.test(r[1])) || x.jp < 0.5 && EAST.test(r[1]) && /pacific breeze|nippon|kay[oō]kyoku/i.test(r[1]); return (cn ? 1 : 0) | (jp && !cn ? 2 : 0); }
  const cnHome = /^(CN|HK|TW|MO)$/.test(c), jpHome = c === 'JP', away = c && !cnHome && !jpHome && !/^(SG|MY|XW|XE)$/.test(c), sing = tag & 1 || HAN.test(text) && !KANA.test(text) || writes.has(first(r));
  let cn = cnHome ? sing : away || jpHome ? false : han && !kana ? a.cn > a.jp || x.cn >= 0.5 && a.jp < 0.2 : tag & 1 ? x.cn >= 0.3 || a.cn >= 0.4 || SINO.test(text) : sing && a.cn >= 0.6;
  if (!cn && tag & 1 && !away && (han || kana || HAN.test(text)) && !jpHome) cn = true;
  let jp = jpHome || !cnHome && !away && (han || /[\u3040-\u309f]/.test(r[2]) && plain ? a.jp >= a.cn : /* 全是片假名的可能是外国人的译名 */ kana && plain ? a.jp >= 0.5 || tag & 2 : tag & 2 ? (a.n >= 2 ? a.jp : Math.max(a.jp, x.jp)) >= 0.3 || KANA.test(text) || HAN.test(text) || EAST.test(text) || romaji(r[2]) : (kana || han || romaji(r[2])) && (a.n >= 2 ? a.jp >= 0.6 : x.jp >= 0.9));
  if (cn && jp && !(tag & 2)) jp = false; // 邓丽君、王菲在日本出的日文唱片，两边都留着
  if (tag & 2 && x.jp >= 0.5) jp = true; // 标着 J-pop、又多半在日本发行：韩国组合的日文专辑这类
  return (cn ? 1 : 0) | (jp ? 2 : 0);
}
const shared = all.filter(r => { const c = born[first(r)], t = said[r[0]]; if (!c || !r[5] || r[0] in exact || !latin(r) || SAY.has(r[2])) return false; return c === 'JP' ? alone(r) : t && !(decide(r) & t); });
console.log('同名要逐张查的', shared.length); await askAll(shared.map(r => [r[0], r[5]]), exact);
for (const r of all) if (r[0] in exact) (same.get(first(r)) ?? same.set(first(r), new Set()).get(first(r))).add(exact[r[0]]);
const ch = [[], [], [], []]; for (const r of all) { const t = decide(r), was = said[r[0]] ?? 0; r[4] = r[4] & ~TAG | t << 15; [1, 2].forEach((b, i) => { if ((t & b) && !(was & b)) ch[i * 2].push(r); if (!(t & b) && was & b) ch[i * 2 + 1].push(r); }); }
['华语 加', '华语 去', '日本 加', '日本 去'].forEach((s, i) => console.log(`\n${s} ${ch[i].length}：`, ch[i].slice(0, +(process.env.SHOW ?? 60)).map(r => `${r[2]} · ${r[1].slice(0, 26)}`).join(' | ')));
console.log('\n华语', all.filter(r => r[4] >> 15 & 1).length, '日本', all.filter(r => r[4] >> 16 & 1).length); if (!dry) files.forEach((n, i) => writeFileSync(`public/catalog/${n}.json`, '[\n' + parts[i].map(r => JSON.stringify(r)).join(',\n') + '\n]\n'));
