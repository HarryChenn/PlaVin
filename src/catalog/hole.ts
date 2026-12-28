import type { Pressing } from './types';
import { type Hub, tagOf } from './tag';

/** 资料没写中孔的七寸 45 转，按哪国、哪年做的猜。对着 Discogs 上约一千七百版的标芯照片，一国一国、一段一段看出来的。
 *  [国家, [从哪年起, 哪种]…]，年份从早到晚；不在表里的是实心小孔 */
const W = 'wide', F = 'four', S = 'solid', T = 'tri', LATE = 1995;
const HOLES: [RegExp, ...[number, Hub][]][] = [
  // 近年合在一起出的，多是小孔
  [/^USA.*Europe$/, [0, W], [2000, S]],
  // 一直是大孔
  [/^(US|USA.*|Canada|France|Spain|Belgium|Mexico|Jamaica|Peru|Ecuador|Colombia|Venezuela|Panama|Costa Rica|Guatemala|Cuba|Barbados|Trinidad & Tobago|Philippines|Thailand|Lebanon|Iran|Morocco|Algeria|Madagascar|Yugoslavia|Hungary|German Democratic Republic.*)$/, [0, W]],
  [/^(El Salvador|Honduras|Nicaragua|Puerto Rico|Dominican Republic|Bahamas, The|Curaçao|Guadeloupe|Martinique|Suriname|Zaire|Congo, .*|Ivory Coast|Cameroon|Angola|Reunion|Egypt|Sudan|Libya|Syria|Kuwait|Iraq|Cyprus|Luxembourg|South Vietnam)$/, [0, W]],
  [/^Mozambique$/, [0, W], [1976, S]], [/^Indonesia$/, [0, W], [1971, S]], [/^Bulgaria$/, [0, S], [1970, W], [LATE, S]],
  // 单曲唱片停产以后，零星做的多是小孔
  [/^(Germany.*|Austria|Switzerland|Italy|Portugal|Europe)$/, [0, W], [LATE, S]], [/^Japan$/, [0, W], [1991, S], [2000, W]],
  // 先是能推出来的四爪，后来直接做成大孔
  [/^(Netherlands|Benelux|Poland)$/, [0, F], [1970, W], [LATE, S]], [/^Finland$/, [0, F], [1972, W], [LATE, S]], [/^(Norway|Scandinavia)$/, [0, F], [1973, W], [LATE, S]], [/^Czechoslovakia$/, [0, F], [1975, W], [LATE, S]], [/^Denmark$/, [0, F], [1977, W], [LATE, S]],
  [/^Sweden$/, [0, F], [1975, W], [1981, S]], [/^Greece$/, [0, W], [1972, F], [LATE, S]], [/^Turkey$/, [0, F], [1977, W], [LATE, S]],
  // 先是四爪，后来是实心的
  [/^UK( & Europe)?$/, [0, F], [1978, S]], [/^(UK & )?Ireland$/, [0, F], [1974, S]], [/^India$/, [0, F], [1978, S]], [/^(Pakistan|Kenya|Nigeria|Ghana|Dahomey|Benin|Ethiopia|Tunisia|Mauritius|Saudi Arabia)$/, [0, F]],
  // 罗得西亚用英国那种三角的
  [/^Southern Rhodesia$/, [0, T]], [/^Rhodesia$/, [0, T], [1970, S]],
];
/** 英国 Decca 一系早年是三角的 */
const TRI = /^(Decca|London|Brunswick|RCA)\b/i;
export function holeOf(country: string, year = '', label = ''): Hub {
  const y = +year.slice(0, 4) || 1970, l = HOLES.find(([r]) => r.test(country))?.slice(1) as [number, Hub][] | undefined;
  return country === 'UK' && y < 1958 && TRI.test(label) ? 'tri' : l?.filter(([from]) => y >= from).at(-1)?.[1] ?? S;
}
type Made = Pick<Pressing, 'size' | 'rpm' | 'inch' | 'shape' | 'notes' | 'country' | 'year' | 'label'>;
/** 这张碟的中孔：写明的照写的，没写的七寸 45 转照上面的表；别的都是普通小孔 */
export const centreOf = (p: Made): Hub => p.size !== 7 || p.inch || p.shape ? S : tagOf(p.notes).hub ?? (p.rpm === 45 ? holeOf(p.country, p.year, p.label) : S);
