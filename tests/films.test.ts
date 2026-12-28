import { expect, test } from 'vitest';
import { type Entry, GENRES, toEntry } from '../src/catalog/all';
import { aboutFilm, filmOf } from '../src/catalog/films';
import { merge } from '../src/catalog/seek';

test('认得出打的是哪部片子：中文片名，或后面带着原声、ost', () => {
  for (const [q, to] of [['教父', 'The Godfather'], ['龙猫 原声', 'My Neighbor Totoro'], ['龍貓', 'My Neighbor Totoro'], ['你的名字 ost', '君の名は'], ['ost 你的名字', '君の名は'], ['千与千寻原声带', 'Spirited Away'], ['铁达尼号', 'Titanic'], ['权力的游戏', 'Game Of Thrones'], ['天堂电影院 原声', 'Cinema Paradiso'], ['titanic ost', 'titanic'], ['Star Wars soundtrack', 'star wars'], ['Studio Ghibli', 'となりのトトロ'], ['宫崎骏 原声', 'となりのトトロ'], ['Akira サウンドトラック', 'akira']]) expect(filmOf(q)[0], q).toBe(to);
  for (const q of ['titanic', 'soundtrack', '原声', 'miles davis', '周杰伦', 'ghost', '']) expect(filmOf(q), q).toEqual([]);
});
test('唱片名里写的是不是这部片子', () => {
  expect(aboutFilm('The Godfather (Original Soundtrack Recording)', 'The Godfather')).toBe(2); expect(aboutFilm('Music From The Godfather Part II', 'The Godfather')).toBe(1); expect(aboutFilm('Rocky IV (Original Motion Picture Soundtrack)', 'Rocky')).toBe(2); expect(aboutFilm('となりのトトロ (サウンドトラック集)', 'となりのトトロ')).toBe(2);
  expect(aboutFilm('The Rocky Horror Picture Show', 'Rocky')).toBe(0); expect(aboutFilm('22° Lunar Halo', 'Halo')).toBe(0); expect(aboutFilm('Popcorn & Paprika (Soundtrack Zum Film)', 'Paprika')).toBe(0); expect(aboutFilm('Songs From Mulan', 'Mulan')).toBe(1); expect(aboutFilm('A Warm Shade Of Ivory (The Piano, Orchestra And Chorus)', 'The Piano')).toBe(0);
});
test('原声排在最前，歌手的卡片不从碰巧同名的里面认', () => {
  const e = (id: number, artist: string, title: string, g: string): Entry => toEntry([id, title, artist, 1972, 1 << GENRES.indexOf(g), 0] as never), score = e(1, 'Nino Rota', 'The Godfather (Original Soundtrack Recording)', '影视与舞台'), rap = e(2, 'Spoonie Gee', 'The Godfather', '嘻哈');
  const r = merge('教父', { pk: [], more: [], old: [], all: [rap, score], deep: [], film: [score], fix: { of: '教父', to: 'The Godfather', same: false, also: false, han: true, rows: [rap] } }); expect(r.list.map(a => a.id)).toEqual(['1', '2']); expect(r.guess).toBe(false); expect(r.named).toEqual([]);
});
