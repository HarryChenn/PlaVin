import { getLang } from '../i18n';
import type { Album } from './types';
import { credits, nobody, tongues } from './words';

/** 资料里把一个名字的两种写法记成 “Anri = 杏里”。给人看的只写一个，另一个用浅色跟在后面 */
/* 中点和长音符不算，拉丁字母的名字里也有 */ const CJK = /[\u3041-\u30fa\u3400-\u9fff\uac00-\ud7af]/, HAN = /[\u3400-\u9fff]/, LATIN = /[a-z\u00c0-\u024f]/i, /* 有假名的是日文，和中文算两种 */ kind = (x: string) => CJK.test(x) ? /[\u3041-\u30fa]/.test(x) ? 'k' : 'c' : LATIN.test(x) ? 'l' : 'o';
/** 括号没配上对，说明等号在括号里头；带加号、乘号的是真等式（Genius + Soul = Jazz），都不拆 */
const whole = (l: string[]) => l.every(x => (x.match(/[([「（]/g)?.length ?? 0) === (x.match(/[)\]」）]/g)?.length ?? 0) && /\p{L}/u.test(x)) && !/[+×*÷]/.test(l[0]);
/** 汉字比假名多，不懂日文也看得出是什么 */
const plain = (x: string) => (x.match(/[\u3400-\u9fff]/g)?.length ?? 0) >= Math.max(1, x.match(/[\u3041-\u30fa]/g)?.length ?? 0), hasHan = (x: string) => HAN.test(x);
/** [先写的, 另一种]。zh：中文界面；good：中文界面里哪种写法排前面；loose：同一种文字的也拆（曲名后面跟的是译名） */
export function spell(s: string, zh: boolean, good?: ((x: string) => boolean) | false, loose = false): [string, string?] {
  const l = tongues(s); if (l.length < 2 || !whole(l)) return [s]; const k = l.map(kind); /* 两边都是拉丁字母的分不清是译名还是等式（Human = Garbage），照原样；写了三遍的一定是译名 */ if (!loose && l.length < 3 && new Set(k).size < 2) return [s];
  const want = zh ? good ? l.findIndex(good) : -1 : k.indexOf('l'), i = want >= 0 ? want : k[0] === 'o' ? Math.max(0, k.indexOf('l')) : 0;
  return [l[i], l.filter((x, j) => j !== i && x !== l[i]).join(' / ') || undefined];
}
/** 中日韩的艺人，专辑名有汉字的写法排前面；外国人的专辑，日本版另起的汉字名不顶掉原名 */
const zh = () => getLang() === 'zh', native = (artist: string) => hasHan(artist) && plain;
type Who = Pick<Album, 'title' | 'artist'>;
export const titleOf = (a: Who) => spell(a.title, zh(), native(a.artist))[0];
export const otherTitle = (a: Who) => spell(a.title, zh(), native(a.artist))[1];
/** 不是一个人的署名怎么写。show 为空是印在唱片上的，查不到是谁就不印 */
const crowd = (x: string, z: boolean, show = true) => /^(various|群星)/i.test(x.trim()) ? show && z ? '群星' : 'Various Artists' : !show ? '' : /^no/i.test(x.trim()) ? z ? '没有署名' : 'No artist listed' : x.trim() && (z ? '佚名' : 'Unknown artist');
/** 署名拆成一个个名字：raw 是资料里的原样，拿去找这个人；中间的连接词没有 raw */
export function creditOf(artist: string, z = zh(), han: typeof hasHan | false = hasHan): { name: string; raw?: string; also?: string }[] {
  const l = credits(artist), one = (x: string) => { if (nobody(x)) return { name: crowd(x, z, !!han) }; const [name, also] = spell(x, z, han, true); return { name: name.replace(/^various(?=\s*,)/i, crowd('various', z, !!han)), also, raw: x.trim() }; };
  // 几个人合着写两遍的（A, B = 甲, 乙）：等号管的是整串
  const [x, y, more] = tongues(artist), joints = (s: string) => s.match(/[&＆,、/]|と(?=[\u30a1-\u30fa])/g)?.length ?? 0; if (l.length > 1 && y && !more && joints(x) === joints(y)) { const [name, also] = spell(artist, z, han, true); if (also) return credits(name).map((x, i, m) => ({ name: x, raw: i % 2 || nobody(x) ? undefined : x.trim(), also: i === m.length - 1 ? also : undefined })); }
  return l.map((x, i) => i % 2 ? { name: x } : one(x));
}
export const artistOf = (artist: string) => creditOf(artist).map(x => x.name).join('');
export const songOf = (title: string) => spell(title, zh(), false, true)[0];
export const otherSong = (title: string) => spell(title, zh(), false, true)[1];
/** 印在封套、标芯上的：不随界面语言变，写在前面的那个 */
export const printed = (title: string, loose = false) => spell(title, true, false, loose)[0];
export const printedBy = (artist: string) => creditOf(artist, true, false).map(x => x.name).join('');
