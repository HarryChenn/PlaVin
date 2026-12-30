import { describe, expect, it } from 'vitest';
import { cdFromDump, discsOf, sec, specOf } from '../src/cd/parse';
import { cdFacts, cdNotes } from '../src/cd/words';
import { setLang } from '../src/i18n';
import * as THREE from 'three';
import { cdPose, HAND, LIFT, NEAR, setDown, type CdInput } from '../src/cd/ritual';
import { shellOf, sizeOf } from '../src/cd/case';
import { bandOf } from '../src/cd/strip';
const at = (...l: string[]) => l.map(x => { const [a, t = 'x', d = '3:00'] = x.split('|'); return [a, t, d, '']; }), counts = (l: string[][], n = 1) => discsOf(l, n).filter((_, i) => i % 2 === 0).map(s => s.tracks.length);
describe('CD 的规格', () => {
  it('盒子', () => {
    expect(specOf('1||Album').cd).toEqual({ kind: 'cd', case: 'jewel' }); expect(specOf('1||Album').assumed).toEqual(['包装']);
    expect(specOf('1|Digipak|Album').cd.case).toBe('digipak'); expect(specOf('1|Gatefold Cardboard Sleeve|Album').cd).toMatchObject({ case: 'card', fold: true });
    expect(specOf('1|Mini-LP Sleeve, SHM-CD|Album,Reissue').cd).toMatchObject({ case: 'mini', tech: ['SHM-CD'] }); expect(specOf('1||Mini,Single').cd).toMatchObject({ case: 'snap', small: true }); expect(specOf('1|Paper Sleeve|Album').cd.case).toBe('mini'); expect(specOf('1|Paper Sleeve|Single,Promo', '', 1998, 'UK').cd.case).toBe('paper'); expect(specOf('1||Mini,Single', '', 1989, 'UK').cd).toMatchObject({ case: 'jewel', small: true });
    expect(specOf('1||Maxi-Single').cd.case).toBe('slim'); expect(specOf('3||Compilation').cd.case).toBe('fat'); expect(specOf('6||Compilation;+1|Box Set||').cd.case).toBe('box');
    expect(specOf('1||Album', 'standard jewel case,clear tray,16-page booklet')).toMatchObject({ cd: { case: 'jewel', tray: 'clear', pages: 16 }, assumed: [] });
  });
  it('长条外盒里头是塑料盒；只写了一个字的也认', () => { expect(specOf('1|Longbox|Album')).toMatchObject({ cd: { case: 'jewel' }, assumed: [] }); expect(specOf('3|Long Box|').cd.case).toBe('fat'); expect(specOf('1|Cardboard|Album').cd.case).toBe('card'); expect(specOf('1|Digi|').cd.case).toBe('digipak'); expect(specOf('1|Cardboard Slipcase|Album').assumed).toEqual(['包装']); });
  it('格子上写过的不重复，别的说中文', () => {
    const say = (f: string, year = '1999') => cdNotes(cdFromDump(['1', year, 'Germany', 'X', 'Y', f, '0', ''])); setLang('zh');
    expect(say('1|Digipak|Album,Reissue')).toEqual(['再版']); expect(say('1|Paper Sleeve, SHM-CD|Album,Limited Edition')).toEqual(['限量版']); expect(say('$1||Hybrid,Multichannel')).toEqual(['多声道']); expect(say('1|Longbox|Album')).toEqual(['长条外盒']); expect(say('1|PDO, Germany|Album')).toEqual(['PDO 压制', '德国']); expect(say('1|PMDC Pressing|Copy Protected')).toEqual(['防拷', 'PMDC 压制']);
    expect(say('1|Target|Album', '1985')).toEqual(['靶心盘面']); expect(say('1|Picture Disc|')).not.toEqual([]); expect(say('1|CBS/Sony Records, Inc.|Album')).toEqual(['CBS/Sony Records Inc.']); expect(cdFacts(cdFromDump(['1', '2013', 'US', 'X', 'Y', '4||Album;+1|DVD||;+2|Vinyl||', '0', '']))).toEqual(['4 张 + DVD + 2 × 黑胶']); setLang('en'); expect(say('1|Digipak|Album,Reissue')).toEqual(['Reissue']); setLang('zh');
  });
  it('SACD、附带的碟', () => { expect(specOf('$1||Hybrid,Album').cd.kind).toBe('hybrid'); expect(specOf('$1||Album').cd.kind).toBe('sacd'); expect(specOf('1||Album;+1|DVD||NTSC').cd.extra).toEqual(['DVD']); expect(specOf('1|2CD|Album').discs).toBe(2); });
});
describe('CD 的曲目', () => {
  it('一张', () => { expect(counts(at('1', '2', '3'))).toEqual([3]); expect(counts(at('1-1', '1-2'))).toEqual([2]); });
  it('几张', () => { expect(counts(at('1-1', '1-2', '2-1'), 2)).toEqual([2, 1]); expect(counts(at('CD1-1', 'CD2-1', 'CD2-2'), 2)).toEqual([1, 2]); expect(counts(at('1', '2', '1', '2', '3'), 2)).toEqual([2, 3]); expect(counts(at('1.01', '1.02', '2.01'), 2)).toEqual([2, 1]); });
  it('接着往下数的按时长分', () => expect(counts(at('1', '2', '3', '4'), 2)).toEqual([2, 2]));
  it('几段的曲子', () => {
    expect(counts([['', 'Symphony', '', ''], ['>1', 'I', '5:00', ''], ['>2', 'II', '6:00', ''], ['3', 'Encore', '2:00', '']])).toEqual([3]); expect(discsOf([['', 'Symphony', '', ''], ['>1', 'I', '5:00', '']])[0].tracks[0].head).toBe('Symphony');
    expect(discsOf([['1', 'Medley', '', ''], ['>', 'A', '2:00', ''], ['>', 'B', '3:00', '']])[0].tracks).toMatchObject([{ title: 'Medley', duration: 300 }]);
  });
  it('小标题管着下面几首；录像、DVD 上的不算', () => { expect(discsOf(at('|Live|', '1', '2'))[0].tracks[1].head).toBe('Live'); expect(counts(at('1', '2', 'Video 1', 'DVD-1'))).toEqual([2]); });
  it('时长', () => { expect(sec('3:45')).toBe(225); expect(sec('1:02:03')).toBe(3723); expect(sec('')).toBe(0); expect(sec('abc')).toBe(0); });
});
it('日本版有侧标', () => { const p = (land: string) => cdFromDump(['1', '1990', land, 'EMI', 'TOCP-1', '1||Album', '0', ''], at('1')); expect(p('Japan').obi).toBe(true); expect(p('UK').obi).toBe(false); expect(p('UK').notes).toBe('Album'); });
describe('放 CD 的动作', () => {
  const input = (shell: CdInput['shell'], T: number): CdInput => ({ T, flip: 0, yaw: 0, pitch: 0, shell, w: 0.71, h: 0.65, seat: new THREE.Matrix4().makeRotationX(Math.PI / 2), r: 0.6, bed: { p: new THREE.Vector3(0, 0.5, 0), q: new THREE.Quaternion() }, shift: [0, 0], raise: 0.12 });
  it('翻开以后两半左右居中，手机上也不出屏幕', () => { for (const shell of ['hinge', 'digi', 'box'] as const) expect(cdPose(input(shell, 1)).box.p.x - input(shell, 1).w).toBeCloseTo(HAND.x); });
  it('四种盒子，一路上都不跳', () => {
    for (const shell of ['hinge', 'digi', 'slip', 'box'] as const) { let a = cdPose(input(shell, 0)); for (let T = 0.005; T <= 3; T += 0.005) { const b = cdPose(input(shell, T)); expect(b.disc.p.distanceTo(a.disc.p), `${shell} 碟 ${T.toFixed(3)}`).toBeLessThan(0.08); expect(b.box.p.distanceTo(a.box.p), `${shell} 盒 ${T.toFixed(3)}`).toBeLessThan(0.08); expect(Math.abs(b.lid - a.lid), `${shell} 盖 ${T.toFixed(3)}`).toBeLessThan(0.3); expect(Math.abs(b.wallet - a.wallet)).toBeLessThan(0.01); a = b; } }
  });
  it('每台机器碟停的地方不一样，一路上照样不跳；手指的偏移一直跟到碟位跟前，放好时归零', () => {
    for (const [lean, hold, bed] of [[0, [0.5, 1.9, 1], [0.5, 0.85, 0]], [Math.PI / 2, [2.2, 2.4, 1.6], [0.5, 2.42, 0.4]]] as const) { const at = (T: number, shift: [number, number] = [0, 0]) => cdPose({ ...input('hinge', T), lean, shift, hold: { p: new THREE.Vector3(...hold), tilt: -0.3 }, bed: { p: new THREE.Vector3(...bed), q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), lean) } }); let a = at(1); for (let T = 1.005; T <= 3; T += 0.005) { const b = at(T); expect(b.disc.p.distanceTo(a.disc.p), T.toFixed(3)).toBeLessThan(0.08); a = b; }
      expect(at(2).disc.p.distanceTo(new THREE.Vector3(...hold))).toBeLessThan(1e-6); expect(at(3, [0.4, 0.4]).disc.p.distanceTo(new THREE.Vector3(...bed))).toBeLessThan(1e-6); expect(at(2 + NEAR - 0.05, [0.4, 0.2]).disc.p.sub(at(2 + NEAR - 0.05).disc.p).x).toBeCloseTo(0.4, 2); }
  });
  it('套装盒：翻开时纸套抬出来，碟整张离开纸套以前不往前挪；拿走以后落回去', () => {
    const at = (T: number) => cdPose(input('box', T)); expect(at(0).wallet).toBe(0); expect(at(1).wallet).toBeCloseTo(0.12); expect(at(1).disc.p.y - at(1).box.p.y).toBeGreaterThan(0.25); expect(at(2).wallet).toBe(0); expect(at(2).lid).toBe(0); expect(cdPose(input('hinge', 1)).wallet).toBe(0);
    for (let T = 1; T < 1 + LIFT; T += 0.01) { const q = at(T), o = q.disc.p.clone().sub(q.box.p).applyQuaternion(q.box.q.clone().invert()); if (o.y < 0.65) expect(o.z, T.toFixed(2)).toBeLessThan(0.125); } expect(setDown(input('box', 1), at(1), 1).wallet).toBe(0);
  });
  it('塑料盒三种厚；短冊窄长、照折页开', () => {
    const at = (f: string, land = 'UK') => cdFromDump(['1', '1993', land, 'X', 'Y', f, '', '']), d = (f: string) => sizeOf(at(f)).d; expect(d('1||Maxi-Single')).toBeLessThan(d('1||Album')); expect(d('4||Compilation')).toBeGreaterThan(d('1||Album') * 2); expect(d('2||Album')).toBe(d('1||Album'));
    const s = at('1||Mini,Single', 'Japan'); expect(s.cd).toMatchObject({ case: 'snap', tray: 'white' }); expect(shellOf(s)).toBe('digi'); expect(sizeOf(s).h / sizeOf(s).w).toBeCloseTo(1.98, 1); expect(at('1||Mini,Single').cd!.case).not.toBe('snap');
  });
  it('短冊：方图里两边留白的，认出中间那一条', () => {
    const n = 32, px = (ink: (x: number, y: number) => boolean) => Array.from({ length: n * n }, (_, i) => ink(i % n, i / n | 0) ? [20, 90, 160, 255] : [250, 251, 252, 255]).flat();
    expect(bandOf(px(x => x > 7 && x < 24), n)).toEqual([8 / 32, 24 / 32]); expect(bandOf(px(() => true), n)).toBeUndefined(); expect(bandOf(px(x => x > 1 && x < 30), n)).toBeUndefined(); expect(bandOf(px(x => x > 15), n)).toBeUndefined(); expect(bandOf(px((x, y) => x > 7 && x < 24 || y === 3), n)).toBeUndefined();
  });
  it('套装盒有多厚看几张', () => {
    const p = (n: number) => cdFromDump(['1', '2013', 'US', 'X', 'Y', `${n}|Box Set|`, Array.from({ length: n }, (_, i) => `${i + 1}-1|a|3:00`).join(';'), '']), d = (n: number) => sizeOf({ ...p(n), sides: Array.from({ length: n * 2 }, () => ({ name: '', tracks: [] })) }).d; expect(shellOf(p(5))).toBe('box'); expect(d(4)).toBeLessThan(d(8)); expect(d(60)).toBe(0.24);
  });
});
