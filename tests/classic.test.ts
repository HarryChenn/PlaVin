import { describe, expect, it } from 'vitest';
import { castOf, movement, pickWork, sameWork, workOf, worksOn } from '../src/catalog/classic';
describe('古典唱片去 Apple 上怎么找', () => {
  it('署名分成作曲家和演奏的人，独奏、指挥排在乐团前面', () => {
    expect(castOf('Beethoven – Herbert von Karajan, Berliner Philharmoniker')).toEqual({ composers: ['Beethoven'], players: ['Herbert von Karajan', 'Berliner Philharmoniker'] });
    expect(castOf('Sviatoslav Richter ∙ Herbert von Karajan, Tschaikowsky, Wiener Symphoniker')).toEqual({ composers: ['Tchaikovsky'], players: ['Sviatoslav Richter', 'Herbert von Karajan', 'Wiener Symphoniker'] });
    expect(castOf('Rimsky-Korsakoff, Reiner, Chicago Symphony Orchestra').composers).toEqual(['Rimsky-Korsakov']); expect(castOf('Dvořák / Boston Symphony Orchestra Conducted By Charles Munch')).toEqual({ composers: ['Dvorak'], players: ['Charles Munch', 'Boston Symphony Orchestra'] }); expect(castOf('George Winston')).toEqual({ composers: [], players: ['George Winston'] });
  });
  it('各国写法认成同一部作品，乐章也对得上', () => {
    const same = (a: string, b: string) => sameWork(workOf(a), workOf(b)); expect(same('Symphonie Nr. 3 Es-dur Op. 55', 'Symphony No. 3 in E-Flat Major, Op. 55 "Eroica": I. Allegro')).toBe(true); expect(same('Klavierkonzert Nr. 1', 'Piano Concerto No. 1 in B-Flat Minor')).toBe(true); expect(same('Klavierkonzert Nr. 1', 'Violin Concerto No. 1')).toBe(false);
    expect(same('Symphony No. 5', 'Symphony No. 6')).toBe(false); expect(same('Sonata Op. 27 No. 1', 'Piano Sonata No. 14, Op. 27 No. 2')).toBe(false); expect(workOf('Finlandia, Symphonic Poem Op. 26').kind).toBe(''); expect(same('BWV 988', 'Goldberg Variations, BWV 988: Aria')).toBe(true); expect(same('Violin Concerto In D Major', 'Violin Concerto in D Major, Op. 35: I. Allegro')).toBe(true);
    expect(['3. Satz: Scherzo', 'Op. 55: III. Scherzo', 'Third Movement: Scherzo', 'IV. Finale', 'Scherzo'].map(movement)).toEqual([3, 3, 3, 4, 0]);
  });
  it('一套里几部作品分开找；搜人只用姓，乐团用全名', () => {
    const p = (head: string, ...t: string[]) => t.map(title => ({ head, title })), a = { title: '9 Symphonien', artist: 'Beethoven – Herbert von Karajan, Berliner Philharmoniker' };
    expect(worksOn(a, [...p('Symphonie Nr. 1 C-dur Op. 21', '1. Satz', '2. Satz'), ...p('Symphonie Nr. 2 D-dur Op. 36', '1. Satz')]).map(g => [g.term, g.at])).toEqual([['karajan Beethoven symphony 1', [0, 1]], ['karajan Beethoven symphony 2', [2]]]);
    expect(worksOn({ title: 'Concerto No. 1', artist: 'Tchaikovsky / Van Cliburn' }, [{ title: 'First Movement: Allegro' }]).map(g => g.term)).toEqual(['cliburn Tchaikovsky concerto 1']); expect(worksOn({ title: 'The Planets', artist: 'Holst, The Chicago Symphony Orchestra' }, [{ title: 'Mars' }]).map(g => g.term)).toEqual(['chicago symphony orchestra Holst planets']);
    expect(worksOn({ title: 'Carmina Burana', artist: 'Carl Orff – Gundula Janowitz ∙ Eugen Jochum' }, ['Fortuna', 'Primo Vere', 'Uf Dem Anger'].map(head => ({ head, title: 'x' }))).map(g => g.term)).toEqual(['janowitz Orff carmina burana']);
  });
  it('几张唱片都有的，要年份最近的那次录音；年份差得远就标明是另一个版本', () => {
    const song = (trackName: string, y: number, c: number, artistName = 'Berlin Philharmonic & Herbert von Karajan', collectionName = 'Beethoven: Symphonies') => ({ trackName, artistName, collectionName, collectionId: c, collectionViewUrl: '', previewUrl: 'u', releaseDate: `${y}-01-01` });
    const a = { title: 'Symphonie Nr. 5', artist: 'Beethoven, Herbert von Karajan', year: '1963' }, parts = [{ title: '1. Allegro Con Brio' }, { title: '2. Andante' }], g = worksOn(a, parts)[0], both = (y: number, c: number, who?: string, l?: string) => [song('Symphony No. 5 in C Minor, Op. 67: I. Allegro con brio', y, c, who, l), song('Symphony No. 5 in C Minor, Op. 67: II. Andante con moto', y, c, who, l)];
    const all = [...both(1977, 1), ...both(1963, 2), ...both(1963, 3, 'Carlos Kleiber'), ...both(1963, 4, undefined, 'Tchaikovsky: Symphonies').map(s => ({ ...s, trackName: s.trackName.replace(', Op. 67', '') }))];
    expect(pickWork(all, a, parts, g).map(x => [x.at, x.song.collectionId, x.other])).toEqual([[0, 2, false], [1, 2, false]]); // 只知道上架年份晚：可能是再版，说不准；写明了哪年录的、时长对得上的，就说得准
    const flags = (l: Parameters<typeof pickWork>[0], p: Parameters<typeof pickWork>[2] = parts) => pickWork(l, a, p, g).map(x => x.other); expect(flags(both(1984, 9))).toEqual(['maybe', 'maybe']); expect(flags(both(1950, 9))).toEqual([true, true]); expect(flags(both(2014, 9, undefined, 'Beethoven: 9 Symphonies (Recordings from 1961-62)'))).toEqual([false, false]); expect(flags(both(1987, 9, undefined, 'Beethoven: Symphony No. 5 (Recorded 1977)'))).toEqual([true, true]);
    const timed = both(1984, 9).map((s, i) => ({ ...s, trackTimeMillis: [440000, 600000][i] })); expect(flags(timed, [{ ...parts[0], duration: 438 }, { ...parts[1], duration: 520 }])).toEqual([false, true]);
    // 这张缺一个乐章，从别张补
    expect(pickWork([both(1963, 2)[0], ...both(1984, 9)], a, parts, g).map(x => [x.song.collectionId, x.other])).toEqual([[2, false], [9, 'maybe']]); expect(pickWork(all.slice(4), a, parts, g)).toEqual([]);
    // 整部作品登记成一首的，放第一乐章
    const whole = [{ title: 'Symphonie Nr. 5 C-moll' }]; expect(pickWork(all, a, whole, worksOn(a, whole)[0]).map(x => x.song.trackName)).toEqual(['Symphony No. 5 in C Minor, Op. 67: I. Allegro con brio']);
  });
});
