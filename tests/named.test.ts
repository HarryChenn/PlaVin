import { afterAll, describe, expect, it } from 'vitest';
import { artistOf, creditOf, otherSong, otherTitle, printed, printedBy, songOf, titleOf } from '../src/catalog/named';
import { setLang } from '../src/i18n';

describe('一个名字的两种写法', () => {
  const both = (f: () => unknown) => (['zh', 'en'] as const).map(l => { setLang(l); return f(); }); afterAll(() => setLang('zh'));
  it('中文界面先写汉字的名字，英文界面先写拉丁字母的', () => {
    expect(both(() => artistOf('Tatsuro Yamashita = 山下達郎'))).toEqual(['山下達郎', 'Tatsuro Yamashita']); expect(both(() => artistOf('Miles Davis = マイルス・デイビス'))).toEqual(['Miles Davis', 'Miles Davis']);
    const a = { title: 'Fuyü-Kükan = 浮遊空間', artist: 'Tomoko Aran = 亜蘭知子' }; expect(both(() => [titleOf(a), otherTitle(a)])).toEqual([['浮遊空間', 'Fuyü-Kükan'], ['Fuyü-Kükan', '浮遊空間']]);
    // 外国人的专辑，日本版另起的汉字名不顶掉原名
    const f = { title: 'The Dark Side Of The Moon = 狂気', artist: 'Pink Floyd = ピンク・フロイド' }; expect(both(() => titleOf(f))).toEqual(['The Dark Side Of The Moon', 'The Dark Side Of The Moon']);
    expect(both(() => titleOf({ title: 'Bi・Ki・Ni = ビ・キ・ニ', artist: 'Anri = 杏里' }))).toEqual(['Bi・Ki・Ni', 'Bi・Ki・Ni']);
    expect(both(() => titleOf({ title: 'שירי תימן = Yemenite Songs', artist: 'x' }))).toEqual(['Yemenite Songs', 'Yemenite Songs']);
  });
  it('真的带等号的、分不清的，照原样', () => {
    for (const t of ['Genius + Soul = Jazz', 'E=MC²', 'Violinkonzerte = Violin Concertos (No.3 G-dur = G Major)', 'The Four Seasons = Le Quattro Stagioni', '= (Equals)', 'Kind Of Blue']) expect(both(() => titleOf({ title: t, artist: 'x' }))).toEqual([t, t]);
  });
  it('写了三种以上语言的，一定是译名', () => { expect(both(() => titleOf({ title: 'Le Quattro Stagioni = The Four Seasons = Die Vier Jahreszeiten', artist: 'x' }))).toEqual(['Le Quattro Stagioni', 'Le Quattro Stagioni']); });
  it('中文界面不拿一长串假名顶掉看得懂的原名', () => { expect(both(() => titleOf({ title: 'Tropic Of Capricorn =トロピック・オブ・カプリコーン 南回帰線', artist: 'Kikuchi Momoko = 菊池桃子' }))[0]).toBe('Tropic Of Capricorn'); });
  it('曲名后面跟着译名的也拆', () => {
    expect(both(() => [songOf('Sunrise = サンライズ'), otherSong('Sunrise = サンライズ')])).toEqual([['Sunrise', 'サンライズ'], ['Sunrise', 'サンライズ']]); expect(both(() => songOf('A Love At First Sight = Amor A Primera Vista'))).toEqual(['A Love At First Sight', 'A Love At First Sight']);
    expect(both(() => songOf('春よ、来い = Haru Yo, Koi'))).toEqual(['春よ、来い', 'Haru Yo, Koi']); expect(both(() => songOf('1+1 = 3'))).toEqual(['1+1 = 3', '1+1 = 3']);
  });
  it('几个人合作的各拆各的，找这个人还用原样', () => {
    setLang('zh'); expect(creditOf('Anri = 杏里 / Miles Davis')).toEqual([{ name: '杏里', raw: 'Anri = 杏里', also: 'Anri' }, { name: ' / ' }, { name: 'Miles Davis', raw: 'Miles Davis', also: undefined }]);
    expect(creditOf('Hibari Misora & Koji Tsuruta = 美空ひばり & 鶴田浩二').map(x => x.name).join('')).toBe('美空ひばり & 鶴田浩二');
    expect(['ジャッキー・リン＆パラビオン = Jackie Lin & Par Avion', 'T. Inomata & Sound L.T.D. = 猪俣猛とサウンド・リミテッド', 'Ryo Fukui = 福居良, 福居良トリオ', 'Asei Kobayashi = 小林亜星, Micky Yoshino = ミッキー吉野'].map(artistOf)).toEqual(['ジャッキー・リン＆パラビオン', '猪俣猛とサウンド・リミテッド', '福居良, 福居良トリオ', '小林亜星, ミッキー吉野']);
    expect(['Various', 'Unknown Artist', 'No Artist', 'Various / Paul Oliver', 'Various, Akina Nakamori'].map(artistOf)).toEqual(['群星', '佚名', '没有署名', '群星 / Paul Oliver', '群星, Akina Nakamori']); expect([printedBy('Various'), printedBy('Unknown Artist')]).toEqual(['Various Artists', '']); expect(creditOf('Various')[0].raw).toBeUndefined();
  });
  it('印在封套和标芯上的不随界面语言变', () => { expect(both(() => [printed('Ride On Time = ライド・オン・タイム'), printedBy('Tatsuro Yamashita = 山下達郎')])).toEqual([['Ride On Time', 'Tatsuro Yamashita'], ['Ride On Time', 'Tatsuro Yamashita']]); });
});
