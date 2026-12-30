import * as THREE from 'three';
import { REST_R } from '../audio/deck';
import { dimsOf, dropFor, type GrooveMap } from '../audio/groove';
import type { Album, Pressing } from '../catalog/types';
import { L } from '../i18n';
import { pic } from '../pics';
import { contactShadow } from '../scene/extras';
import type { RoomSpec } from '../scene/rooms';
import { type Cue, type Grip, Stage, type StageState, type View } from '../scene/stage';
import type { TurntableSpec } from '../scene/turntables';
import { clear } from './clear';
import { buildCase, caseReady, sizeOf } from './case';
import { CdDeck, cdGroove } from './deck';
import { type Again, dial, nextOf, prevOf, shuffled } from './order';
import { buildDisc, cdR } from './disc';
import { cropDisc, type Scans } from './scans';
import { Booklet, lay, PAGE, type Paint } from './booklet';
import { drawCover, drawGate, drawPlate } from '../scene/art';
import { buildPlayer, playerOf, type PlayerRig, type PlayerSpec } from './players';
import type { Readout } from './screens';
import { cdPose, HAND, type CdInput, lifted, LIFT, NEAR, REST, REST_TILT, REST_TURN, setDown, type Spot } from './ritual';
import { unease } from '../scene/ritual';
import { CdAudio } from './sound';

const sm = THREE.MathUtils.smoothstep;
/** 放 CD：房间、镜头、声音都用唱机那一套（scene/stage.ts），盒子、碟、机器和动作换成 CD 的 */
export class CdStage extends Stage {
  declare readonly deck: CdDeck; declare readonly audio: CdAudio;
  constructor(el: HTMLElement) { super(el); this.settle(); this.deck.onDrop = undefined; this.deck.onward = i => { if (this.again === 'one') return this.plays(this.songs[i]) ? i : undefined; const n = this.after(i); return this.mix || n >= 0 && n <= i ? n : undefined; }; this.scene.add(this.easel); this.stain.on(this.easel); }
  protected engine() { return new CdDeck(); }
  protected sound() { return new CdAudio(); }
  protected stock(room: RoomSpec): TurntableSpec { return playerOf(room.deck); }
  protected make(s: TurntableSpec): PlayerRig { const rig = buildPlayer(s as PlayerSpec), own = rig.ready; rig.ready = Promise.all([own, caseReady()]).then(() => {}); return rig; }
  protected casing(a: Album, p: Pressing, _bare: boolean, back?: HTMLImageElement) { const s = buildCase(a, p, this.cover, back, this.tray?.p === p ? this.tray.i : undefined); s.userData.deal?.(this.discIndex); this.prop(s.userData.depth / 2); return s; }
  protected disc(a: Album, _g: [GrooveMap, GrooveMap]) { const k = this.discIndex, w = this.faces; this.sleeve?.userData.deal?.(k); const f = w && w.p === this.pressing ? w.l[k] : undefined; return buildDisc(a, this.plate!, k, this.cover, f); }
  /** 这一版真的盘面、碟托底下的纸，按哪一版记着 */
  private faces?: { p: Pressing; l: (HTMLCanvasElement | undefined)[] }; private tray?: { p: Pressing; i: HTMLImageElement };
  /** 找到了扫描图：盘面、碟托底下的纸换成真的。封底由 reface 换 */
  async wear(s: Scans) {
    const p = this.pressing!, id = this.loadId, on = () => id === this.loadId && !this.dead; this.inside = { p, urls: s.pages, faces: s.discs.filter(Boolean).length }; const clear = p.cd?.tray === 'clear' && s.tray; if (clear) void pic(s.tray!).then(i => { if (!i || !on()) return; this.tray = { p, i }; this.rewrap?.(); this.stir(); });
    const l = (await Promise.all(s.discs.map(u => u ? pic(u) : undefined))).map(i => i && cropDisc(i, 1024)); if (!on() || !l.some(Boolean)) return; this.faces = { p, l }; this.makeRecord();
  }
  protected groove(n: number) { return cdGroove(this.pressing!.sides[n] ?? { name: '', tracks: [] }); }
  /** 没有内袋 */
  protected bag(_i: number) { const g = new THREE.Group(); g.userData = { w: 1, r: dimsOf(this.pressing!).far }; return g; }
  protected sayFit() {} protected sayWay() {} protected shiftBelt() {} protected ride() { return 0; }
  setSpeed() {} toggleGate() {}
  private get player() { return this.rig as PlayerRig; }
  private get machine() { return this.spec as PlayerSpec; }

  /** 看显示屏时对焦在屏上，别的时候对在碟和仓门那里 */
  protected sharp() { if (this.book && this.read > 0.4) return this.tip.copy(this.book.root.position); const s = this.view === 'needle' && this.machine.screen; return s ? this.tip.set(...s.at) : super.sharp(); }
  // ---------- 歌词本 ----------
  /** 拿到面前几成（0 在盒子里，1 在面前）；拿着的那本；这一版内页的扫描图 */
  private read = 0; private readGoal = 0; private book?: Booklet; private inside?: { p: Pressing; urls: string[]; /** 有几张盘面照片（线上实看时用） */ faces: number }; /** 竖屏一次看一页：-1 看左页，1 看右页 */ private leaning = 1; private halfway = 1;
  /** 盒子打开了、还没拿碟的时候，左边那本能拿出来看 */
  protected get bookish() { return !!this.sleeve?.userData.book && this.T > 0.96 && this.T < 1.02; }
  private painters(mine: { img: HTMLImageElement; wide: boolean }[] = []): Paint[] {
    const a = this.album!, p = this.pressing!, c = this.cover, blank: Paint = (g, s) => { g.fillStyle = '#f3f1ea'; g.fillRect(0, 0, s, s); }, cut = (img: HTMLImageElement, half: -1 | 0 | 1): Paint => (g, s) => { const W = img.naturalWidth, H = img.naturalHeight, w = half ? W / 2 : W; g.drawImage(img, half > 0 ? W / 2 : 0, 0, w, H, 0, 0, s, s); };
    const front: Paint = (g, s) => { if (c) g.drawImage(c, 0, 0, s, s); else drawCover(g, s, a); }, last: Paint = (g, s) => drawGate(g, s, a, p, true, c), real = lay(mine.map(x => ({ img: x.img, wide: x.wide }))).map(x => x.img ? cut(x.img, x.half) : blank);
    // 没有扫描图：照资料画一个对开，左边是一整幅封面，四周留白，右边是曲目和版权
    return [front, ...real.length ? real : [((g, s) => drawPlate(g, s, a, c)) as Paint, ((g, s) => drawGate(g, s, a, p, false, c)) as Paint], last];
  }
  private openBook() {
    if (!this.bookish || this.readGoal) return; this.stopAuto(); this.readGoal = 1; this.leaning = this.halfway = 1; this.book?.dispose(); const b = this.book = new Booklet(this.painters()), p = this.pressing!, urls = this.inside?.p === p ? this.inside.urls.slice(0, 48) : []; this.scene.add(b.root); b.goal = 1; this.emit(); const got: { img: HTMLImageElement; wide: boolean }[] = [];
    // 内页一张张取，取到了接在后面；翻着的那一页不动
    void (async () => { for (let i = 0; i < urls.length && this.book === b; i += 2) { const l = await Promise.all(urls.slice(i, i + 2).map(u => pic(u))); if (this.book !== b) return; for (const img of l) if (img) got.push({ img, wide: img.naturalWidth > img.naturalHeight * 1.45 }); if (got.length) { b.fill(this.painters(got)); this.stir(); } } })();
  }
  closeBook() { if (!this.readGoal) return; this.readGoal = 0; if (this.book) this.book.goal = 0; this.emit(); }
  /** 往后（1）或往前（-1）翻一页；竖屏先挪到同一个对开的另一页 */
  turnPage(d: 1 | -1) {
    const b = this.book; if (!b || !this.readGoal) return; if (this.slim > 0.5) { const inner = b.goal > 0 && b.goal < b.count; if (inner && this.leaning !== d) { this.leaning = d; this.stir(); return; } this.leaning = -d; if (b.goal + d <= 0) this.leaning = 1; if (b.goal + d >= b.count) this.leaning = -1; }
    const to = b.goal + d; if (to < 0 || to > b.count) return this.closeBook(); b.goal = to; this.stir(); this.emit();
  }
  private flick(dt: number) {
    const b = this.book; if (!b) return; const from = b.at, r0 = this.read, k = this.calm ? 1 : 0.75; if (this.read !== this.readGoal) this.read = this.readGoal ? Math.min(1, this.read + dt / k) : Math.max(0, this.read - dt / k); this.halfway += (this.leaning - this.halfway) * (1 - Math.exp(-dt * 8)); if (Math.abs(this.leaning - this.halfway) < 0.003) this.halfway = this.leaning;
    if (this.drag?.id !== 'page' || !this.drag.moved) { const d = b.goal - b.at, v = Math.sign(d) * Math.min(Math.abs(d), dt * Math.max(1.5, Math.abs(d) * 4.2)); b.at = Math.abs(d) < 0.001 ? b.goal : b.at + v; }
    this.audio.page(this.calm ? 0 : (Math.abs(b.at - from) + Math.abs(this.read - r0)) / Math.max(dt, 0.001)); if (!this.read && !this.readGoal) { this.audio.page(0); b.dispose(); this.book = undefined; const l = this.sleeve?.userData.book as THREE.Object3D | undefined; if (l) l.visible = true; this.emit(); }
  }
  /** 照 read 摆：从盒盖里抽出来，翻个面朝着人，停在镜头前正好看全的地方 */
  private hang() {
    const b = this.book, u = this.sleeve?.userData, own = u?.book as THREE.Object3D | undefined; if (!b || !own) return; own.visible = this.read <= 0; b.root.visible = this.read > 0; if (this.read <= 0) return; const k = sm(this.read, 0, 1), c = this.cam, lid = u!.lid as THREE.Object3D; lid.updateWorldMatrix(true, false);
    const from = new THREE.Vector3(), q0 = new THREE.Quaternion(), one = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0); lid.matrixWorld.decompose(from, q0, one); from.set(...u!.spine as [number, number, number]).applyMatrix4(lid.matrixWorld);
    const t = Math.tan(c.fov * Math.PI / 360) / c.zoom, { x: W, y: H } = this.span, tall = Math.max(0.3, 1 - 2 * Math.abs(this.pad.y) / H), slim = this.slim, /* 矮屏上书页顶到上沿：左右让开返回键和右上角那排图标（像素） */ low = (1 - sm(H, 620, 760)) * (1 - slim), [l, e] = [72 * low, Math.max(0, 204 * low - 2 * this.pad.x)], wide = Math.max(0.3, 1 - (2 * Math.abs(this.pad.x) + l + e) / W), need = Math.max(PAGE / 2 * 1.16 / (t * tall), (PAGE * (1 - slim * 0.5)) * (1.09 - 0.07 * low) / (t * c.aspect * wide)), fwd = c.getWorldDirection(new THREE.Vector3()), right = new THREE.Vector3(1, 0, 0).applyQuaternion(c.quaternion);
    // 合着的时候只有半边：整本挪到正中
    const shut = b.at < 1 ? -(1 - b.at) : b.at > b.count - 1 ? b.at - b.count + 1 : 0, x = shut * PAGE / 2 * (1 - slim) - this.halfway * PAGE / 2 * slim, /* 面板挡住的那一边，镜头已经整个挪开了，这里不用再挪 */ to = c.position.clone().addScaledVector(fwd, need).addScaledVector(right, x + (l - e) / H * need * t);
    const half = new THREE.Quaternion().setFromAxisAngle(Y, Math.PI), spin = new THREE.Quaternion().setFromAxisAngle(Y, -Math.PI * (1 - k)), face = q0.multiply(half).slerp(c.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.05)), k);
    b.root.position.lerpVectors(from, to, k); b.root.quaternion.copy(face.multiply(spin)); b.pose();
  }
  // ---------- 仓门 ----------
  /** 开着也照样放：没有门的，和两扇玻璃只是遮一遮的 */
  private get airy() { return this.machine.door === 'none' || this.machine.door === 'glass'; }
  /** 碟放进去以后，过这么久仓门自己关上；-1 是不关 */
  private closing = -1; private wasDoor = 0;
  protected more(): Partial<StageState> { return { open: this.deck.doorGoal > 0.5 && !this.airy, book: this.readGoal > 0, reading: this.T >= 3 && this.deck.toc > 0, again: this.again, mix: this.mix }; }
  // ---------- 重复、随机 ----------
  private again: Again = ''; private mix = false; /** 随机时这张碟发好的次序 */ private dealt?: { p: Pressing; side: number; l: number[] };
  private order(side = this.side): number[] { const p = this.pressing!, l = (p.sides[side]?.tracks ?? []).map((_, i) => i); if (!this.mix) return l; const d = this.dealt; if (d?.p === p && d.side === side) return d.l; const now = side === this.side && this.T >= 3 && !this.deck.atRest ? this.audio.ahead(this.deck) : -1; return (this.dealt = { p, side, l: shuffled(l, now) }).l; }
  setAgain(v: Again) { this.again = v; this.stir(); this.emit(); }
  /** 点名放这一首：开着随机的，从它开始重洗，不然洗在它前面的就放不到了 */
  private lead(side: number, i: number) { const l = this.pressing?.sides[side]?.tracks; if (this.mix && l?.[i] && this.order(side)[0] !== i) this.dealt = { p: this.pressing!, side, l: shuffled(l.map((_, k) => k), i) }; }
  playAt(side: number, track = 0, quick = false) { /* 仓门还开着就按了播放：自己关上再放 */ if (this.T >= 3 && this.deck.doorGoal && !this.airy) this.setDoor(false); this.lead(side, track); return super.playAt(side, track, quick); }
  setMix(v: boolean) { this.mix = v; this.dealt = undefined; this.stir(); this.emit(); }
  protected after(i: number) { return i < 0 ? -1 : nextOf(this.order(), i, k => this.plays(this.songs[k]), this.again); }
  protected opener(side: number) { return this.order(side)[0] ?? 0; }
  prevTrack() { const a = this.audio, d = this.deck; if (!this.mix && this.again !== 'all' || !d.groove || a.ahead(d) < 0) return super.prevTrack(); const i = a.ahead(d), t = a.heard(d)?.at ?? d.spot.time; this.stopAuto(); this.cueTrack(d.down && t > 3 ? i : prevOf(this.order(), i, k => this.plays(this.songs[k]), this.again)); }
  nextTrack() { const n = this.onward; if (this.mix && n >= 0 && this.after(this.audio.ahead(this.deck)) < 0) void this.playAt(n, this.opener(n)); else super.nextTrack(); }
  /** 点一下显示屏，换成这首还剩多久 */
  private left = false;
  protected tapScreen() { this.audio.click(); this.left = !this.left; this.stir(); }
  // ---------- 数字键和转盘 ----------
  private typed = ''; private typing = 0;
  /** 按数字选曲：两位的曲号按两下，只按一下的等一秒多再走 */
  digit(c: string) { if (!this.deck.groove) return; this.typed = this.typing > 0 ? this.typed + c : c; this.typing = 1.3; const n = dial(this.typed, this.songs.length); if (n < 0) { this.typing = 0; this.say(L(`这张只有 ${this.songs.length} 首`, `This disc has ${this.songs.length} tracks`)); } else if (n) this.typing = 1e-6; }
  private dialled(dt: number) { if (this.typing <= 0 || (this.typing -= dt) > 0) return; this.typing = 0; const n = +this.typed; if (!n) return; this.stopAuto(); this.cont = true; this.lead(this.side, n - 1); this.cueTrack(n - 1); }
  /** 转盘拧了多少弧度；手指上一下在哪个方向 */
  private twist = 0; private grip = NaN;
  private rotate(e: PointerEvent) {
    const v = this.rig.controls.dial.getWorldPosition(new THREE.Vector3()).project(this.cam), b = this.el.getBoundingClientRect(), cx = b.left + (v.x + 1) / 2 * b.width, cy = b.top + (1 - v.y) / 2 * b.height, d = this.deck; let sum = 0;
    if (isNaN(this.grip)) { this.grip = Math.atan2(this.drag!.y - cy, this.drag!.x - cx); if (d.groove && d.motor && !d.atRest) { this.stopAuto(); d.grab(); } }
    /* 画得慢的时候浏览器把几下移动并成一下：逐个算，不然转得快会少算圈数 */ const l = e.getCoalescedEvents?.() ?? [];
    for (const p of l.length ? l : [e]) { const a = Math.atan2(p.clientY - cy, p.clientX - cx), k = a - this.grip; sum += Math.atan2(Math.sin(k), Math.cos(k)); this.grip = a; }
    this.twist -= sum; this.player.turn(this.twist); /* 一圈三十秒 */ if (d.held) d.seek(sum / (Math.PI * 2) * 30);
  }
  private setDoor(open: boolean, press = false) { const d = this.deck; if (press) { this.audio.click(); this.rig.press('open'); } if (d.doorGoal === +open) return; d.doorGoal = +open; this.closing = -1; if (open && !this.airy) this.halt(); if (open && this.machine.door === 'glass' && this.T >= 3) this.closing = 5; this.emit(); }
  /** 停下来，这张的目录也不算数了 */
  private halt() { const d = this.deck; d.park(); d.armR = REST_R; d.motor = false; d.groove = null; d.toc = 0; this.audio.loadSide(null, () => {}); }
  protected get settled() { return super.settled && this.read === this.readGoal && this.halfway === this.leaning && (!this.book || this.book.at === this.book.goal) && (this.airy || this.deck.door <= 0) && this.deck.toc <= 0; }
  /** 仓门全开着，碟才能进出 */
  protected bound(T: number, was: number) { if (this.deck.door >= 1) return T; if (was >= 3 && T < 3) return 3; return was <= 2.3 && T > 2.3 ? 2.3 : was > 2.3 && T > was ? was : T; }
  protected step(dt: number) {
    const d = this.deck, was = this.T; if (this.T >= 1.8 && this.T < 3 && this.Tgoal >= 2 || this.T >= 2.9 && this.Tgoal < 3) { if (d.doorGoal !== 1) this.setDoor(true); } else if (this.T < 1.6 && d.doorGoal && this.T !== 3) this.setDoor(false);
    const glass = this.machine.door === 'glass', none = this.machine.door === 'none'; if (glass && this.T >= 3 && d.doorGoal && this.closing < 0 && d.down) this.closing = 2.2; if (this.T >= 3 && this.closing > 0 && (this.closing -= dt) <= 0) this.setDoor(false);
    const k = this.drag?.id === 'door' && this.drag.moved ? 0 : dt / (this.calm || none ? 0.2 : 1.05); if (k) d.door = d.doorGoal ? Math.min(1, d.door + k) : Math.max(0, d.door - k);
    if (this.wasDoor !== d.door && (d.door === 0 || d.door === 1)) { if (!none && !glass) this.audio.latch(); if (!this.airy && !d.door && this.T >= 3) d.toc = this.calm ? 0.4 : 1.9; } this.wasDoor = d.door; if (this.T >= 3 && (this.airy || !d.door) && d.toc > 0) d.toc = Math.max(0, d.toc - dt); d.reading = this.T >= 3 && d.toc > 0;
    this.tick = dt; super.step(dt); if (was < 3 && this.T >= 3) { if (this.machine.hub) this.audio.pop(); /* 用手放进去的，盖子、托盘也留给手来关 */ this.closing = glass || this.byHand ? -1 : 0.4; this.byHand = false; if (this.airy) d.toc = this.calm ? 0.4 : 1.9; }
    const hard = this.sleeve?.userData.shell === 'hinge'; if (was < 0.02 !== this.T < 0.02) hard ? this.audio.snap() : this.audio.card(); if (was < 1.04 && this.T >= 1.04 || was >= 1.04 && this.T < 1.04) hard || this.sleeve?.userData.shell === 'digi' ? this.audio.pop() : this.audio.card();
    this.dialled(dt); this.flick(dt); this.player.show({ ...this.readout(), again: this.again, mix: this.mix });
  }
  /** 显示屏上写什么 */
  private readout(): Readout {
    const d = this.deck, s = d.spot, l = this.songs, beat = d.time, base = { track: 0, sec: 0, of: l.length, beat }; if (!this.power) return { ...base, mode: 'off' }; if (d.door > 0 && !this.airy) return { ...base, mode: 'open' }; if (this.T < 3) return { ...base, mode: 'empty' }; if (d.toc > 0 || !d.groove) return { ...base, mode: 'read' }; if (this.typing > 0) return { ...base, track: +this.typed, mode: 'play' };
    // 激光头还在路上：直接写要去的那首，不闪过沿途的曲号
    if (d.job && d.motor) { const i = this.audio.ahead(d); if (i >= 0 && d.job.r < REST_R) return { track: i + 1, left: this.left, sec: this.left ? d.groove.bands[i].play : 0, of: l.length, beat, mode: d.job.lower ? 'play' : 'pause' }; }
    if (!d.motor || d.atRest || s.track < 0) return { track: d.atRest || !d.motor ? l.length : this.audio.ahead(d) + 1, sec: d.atRest || !d.motor ? l.reduce((n, t) => n + t.duration, 0) : 0, of: l.length, beat, mode: d.atRest || !d.motor ? 'total' : 'play' };
    return { track: s.track + 1, left: this.left, sec: this.left ? Math.max(0, d.groove.bands[s.track].play - s.time) : s.time, of: l.length, beat, mode: d.cueUp ? 'pause' : 'play' };
  }

  // ---------- 动作 ----------
  goto(T: number) { this.closeBook(); if (this.roaming) this.setView('auto'); if (this.T > 2.5 && T < 2.98) this.halt(); /* 翻过来看着彩虹面的，放进去之前翻回来 */ if (T === 3 && Math.round(this.flipGoal / Math.PI) % 2) this.flipGoal += Math.PI; if (T > 0) { this.yawGoal = 0; this.pitchGoal = 0; } this.Tgoal = T; return true; }
  /** 一张 CD 只有一面有曲目，翻过来只是看看彩虹 */
  protected faceUp() { this.side = this.discIndex * 2; }
  flipDisc() { if (this.T < 1.9 || this.T > 2.05 || this.flip !== this.flipGoal) return false; this.flipGoal += Math.PI; return true; }
  async turnOver() { this.flipDisc(); }
  /** 开始放：没读完目录就等读完 */
  private play() { const d = this.deck; if (!d.groove) { if (this.T >= 3 && d.doorGoal && !this.airy) this.setDoor(false); void this.autoplay(); return; } if (d.atRest || !d.motor) { this.cont = true; this.cueTrack(this.opener(this.side)); } else if (d.cueUp) this.toggleCue(); /* 播放和暂停是同一个键的；拉绳是拉一下放、再拉一下停 */ else if (this.machine.door === 'none') this.stop(); else if (!this.machine.keys.pause) this.toggleCue(); }
  toggleMotor() { this.unlock(); this.rig.press('play'); this.power = true; this.deck.motor = true; }
  toggleCue() { this.unlock(); this.rig.press('pause'); this.deck.setCue(!this.deck.cueUp); }
  /** 跳到第几首 */
  cueTrack(i: number) { this.unlock(); const d = this.deck, g = d.groove; if (!g) return; if (!g.bands[i]) i = 0; if (!d.motor) this.toggleMotor(); d.ended = false; d.moveTo(dropFor(g, i), true); }
  stop() { this.stopAuto(); this.cont = false; this.deck.goHome(); }
  protected still(until: (f: () => boolean) => Promise<boolean>) { if (this.T > 2.5) { this.deck.park(); this.deck.motor = false; } return until(() => this.flip === this.flipGoal); }
  setView(v: View) { super.setView(v); if (/靠墙|set aside/.test(this.message)) this.say(L('CD 先放在桌上，选“自动”再拿起来', 'The CD is on the table. Choose Auto to pick it up again')); }

  // ---------- 指针 ----------
  protected isKey(id: string) { return id in this.machine.keys || super.isKey(id); }
  protected pick(e: PointerEvent): string {
    if (this.held < 1) return ''; this.aim(e); if (this.book && this.readGoal) { const h = this.ray.intersectObject(this.book.root, true)[0]; return !h ? 'shut' : this.book.root.worldToLocal(h.point.clone()).x > 0 ? 'fore' : 'aft'; } const T = this.T, inside = T >= 3 && this.deck.door < 0.4 && this.machine.door !== 'none', h = this.ray.intersectObjects([...this.rig.hits, this.hifi.knob, this.sleeve, inside ? undefined : this.record].filter((o): o is THREE.Group => !!o), true), hit = h.find(x => x.object.visible), id = (hit?.object.userData.hit as string) ?? '';
    if (id === 'door' && hit) this.gateGrip = this.player.onGate(hit.point); if (this.laid > 0 && (id === 'sleeve' || id === 'disc')) return 'hold';
    // 键在烟灰玻璃后面看得见，点得着就算点着了；手一靠近，玻璃自己滑开
    if (id === 'door' && this.machine.door === 'glass' && this.deck.door < 0.6 && T >= 3) { const k = h.map(x => x.object.userData.hit as string).find(n => n in this.machine.keys || n === 'screen') || this.nearKey(e); if (k) return k; }
    // 碟的正中是孔，点那里也算碟
    if (T >= 3 && !inside && id !== 'door' && !(id in this.machine.keys) && this.overHub()) return 'lift'; if (T > 0.6 && T < 2.9 && this.record && this.overHub()) return 'disc';
    if (T < 0.05) { if (id === 'disc') return 'leaf'; if (id === 'sleeve') return Math.abs(this.yaw) < 0.35 && this.sleeve!.worldToLocal(hit!.point.clone()).x > 0.05 ? 'leaf' : 'sleeve'; }
    else if (T < 1.9) { if (id === 'disc') return T > 0.6 ? 'disc' : 'leaf'; if (id === 'sleeve') { if (this.bookish && this.sleeve!.worldToLocal(hit!.point.clone()).x < -(this.sleeve!.userData.w as number) / 2) return 'book'; if (hit!.object.userData.wallet) return T > 0.6 ? 'disc' : 'leaf'; /* 正中间是孔和卡扣，点那里也是拿碟 */ const q = this.record!.worldToLocal(hit!.point.clone()); return T > 0.6 && Math.hypot(q.x, q.z) < cdR(this.pressing!) * 0.4 ? 'disc' : 'leaf'; } }
    else if (id === 'sleeve') return 'store'; else if (id === 'disc') return T >= 3 ? 'lift' : 'disc';
    // 碟拿在手里时，点机器就是放进去
    if (T < 2.9 && this.rig.hits.some(o => o.userData.hit === id)) return T >= 1.9 ? 'deck' : ''; if (T >= 3 && id === 'door' && this.deck.door > 0.4) return 'door'; if (!id) { const k = this.nearKey(e); if (k) return k; }
    if (!id && !this.close) { const w = this.ray.intersectObjects(this.wall.hits.filter(o => o.visible), false)[0]; if (w) return w.object.userData.hit; } if (!id && (this.view === 'free' || this.view === 'room')) return this.ray.intersectObjects(this.spots, false)[0]?.object.userData.hit ?? '';
    return id;
  }
  /** 指针是不是落在碟心那个孔里 */
  private overHub() { const r = this.record!, m = r.worldToLocal(this.ray.ray.at(1, new THREE.Vector3())), o = r.worldToLocal(this.ray.ray.origin.clone()), k = o.y / (o.y - m.y); return k > 0 && Math.hypot(o.x + (m.x - o.x) * k, o.z + (m.z - o.z) * k) < 0.2; }
  private touch = matchMedia('(hover: none)').matches;
  /** 手推着关上的，挪开以前不再自己打开 */
  private shy = false;
  protected setHover(id: string, x: number, y: number) { const near = Math.hypot(x - this.quiet[0], y - this.quiet[1]) < 60; if (!near && id) this.quiet = [NaN, NaN]; super.setHover(near || id === 'door' && this.next() === 'shut' ? '' : id, x, y); const on = this.machine.door === 'glass' && this.T >= 3 && !this.drag && (id === 'door' || id === 'lift' || id in this.machine.keys); if (!on) this.shy = false; else if (!this.shy && !this.touch) { if (!this.deck.doorGoal) this.setDoor(true); this.closing = Math.max(this.closing, 1.6); } }
  protected hot(id: string) { return !!id; }
  /** 手里东西那个深度上，一个像素是多少世界单位 */
  protected wpp() { const c = this.cam, v = HAND.clone().sub(c.position); return 2 * v.dot(c.getWorldDirection(new THREE.Vector3())) * Math.tan(c.fov * Math.PI / 360) / c.zoom / this.el.clientHeight; }
  /** 拖着盖子走一整下，外沿要走多远 */
  private get span3() { const s = this.pressing ? sizeOf(this.pressing) : { w: 0.7 }; return this.slip ? cdR(this.pressing!) * 1.1 : s.w * 3; }
  private get slip() { return this.sleeve?.userData.shell === 'slip'; }
  protected grabbed(d: Grip, dx: number, dy: number) {
    if (d.id === 'fore' || d.id === 'aft') { d.id = 'page'; d.base = this.book!.at; return; } if (d.id === 'book') d.id = 'leaf';
    // 往打开的方向拖才是开盒子，别的方向是转着看
    if (d.id === 'leaf' && this.T < 0.05 && !((this.slip ? dx > 0 : dx < 0) && Math.abs(dx) > Math.abs(dy) * 0.8)) { d.id = 'sleeve'; return; }
    if (d.id === 'play' && this.machine.long?.play) { d.id = 'cord'; d.base = 0; return; }
    if (d.id === 'door' && this.machine.door === 'lid') { this.closing = -1; /* 有开盖键的，盖子是扣着的：先弹开卡扣，才掀得动 */ if (this.deck.door <= 0) { this.audio.pop(); if (this.machine.keys.open) this.rig.press('open'); } return; }
    if (d.id === 'lift') { d.id = 'disc'; this.closing = -1; }
    if (d.id === 'leaf' || d.id === 'disc') { this.stopAuto(); this.cont = false; if (this.roaming || d.id === 'disc' && this.view !== 'auto') this.setView('auto'); d.T = this.T; d.sx = this.shift.x; d.sy = this.shift.y; }
    if (d.id === 'disc') { this.cam.updateMatrixWorld(); const c = this.px(this.record!.position), R = this.across(this.record!.position), b = this.el.getBoundingClientRect(); this.palm = { x: (d.x - b.left - c.x) / R, y: (d.y - b.top - c.y) / R, from: [d.x, d.y], free: this.T < 2.9 && d.T >= 1.9, caught: false }; }
  }
  protected dragged(d: Grip, e: PointerEvent, dx: number, dy: number) {
    if (d.id === 'page') { const b = this.book!; b.at = Math.min(b.count, Math.max(0, d.base - (e.clientX - d.x) / this.el.clientWidth * (this.slim > 0.5 ? 1.2 : 1.7))); this.stir(); }
    else if (d.id === 'dial') this.rotate(e);
    else if (d.id === 'leaf') this.T = this.Tgoal = Math.min(1, Math.max(0.001, d.T + (this.slip ? 1 : -1) * (e.clientX - d.x) * this.wpp() / this.span3));
    else if (d.id === 'door') { const D = this.deck, glass = this.machine.door === 'glass', k = Math.abs(dx) * (d.base > 1.5 ? -1 : 1) / this.el.clientWidth * this.el.clientHeight;
      if (glass) D.door = Math.min(1, Math.max(0, (d.base || (d.base = 1 + D.door)) - 1 + k * 2.6));
      /* 抽屉是电机推的：顺着推一下、拉一下，它自己走完 */ else if (this.machine.door === 'drawer') { const out = e.clientY > d.y; if (Math.abs(e.clientY - d.y) > 14 && out !== D.doorGoal > 0.5) { this.unhand(); this.cont = false; this.setDoor(out, out); } }
      /* 盖子：按着的那一点一直在手指底下 */ else { D.door = this.gateUnder(e); if (D.groove && D.door > 0.04) this.halt(); } }
    else if (d.id === 'cord') { const o = this.rig.controls.play.getWorldPosition(new THREE.Vector3()), far = this.px(o.clone().setY(o.y - this.machine.long!.play)).distanceTo(this.px(o)), k = Math.min(1, Math.max(0, (e.clientY - d.y) / (far * 1.5))); this.player.pull('play', k); if (k > 0.7 && !d.base) { d.base = 1; this.audio.click(); } this.stir(); }
    else if (d.id === 'disc') { d.px = e.clientX; d.py = e.clientY; this.lug(0); }
    else super.dragged(d, e, dx, dy);
  }
  protected led() { const d = this.drag; return !!d?.moved && (d.id === 'leaf' || d.id === 'disc' && (d.T < 1.9 ? this.T < 1 + LIFT : this.T >= 2)); }
  protected follow() { const d = this.drag; if (d?.moved && d.id === 'disc') this.lug(this.tick); }
  private tick = 0; /** 碟是用手放进去的 */ private byHand = false; private gateGrip = new THREE.Vector3();
  /** 手指按在碟的哪里（按碟在画面上的半径算）；离开过碟位没有：刚拿出来、刚摘下来的时候不马上吸回去；这会儿吸住了没有 */
  private palm = { x: 0, y: 0, from: [0, 0], free: false, caught: false };
  /** 世界里的一点在画面上哪里（像素） */
  private px(v: THREE.Vector3) { const q = v.clone().project(this.cam); return new THREE.Vector2((q.x + 1) / 2 * this.el.clientWidth, (1 - q.y) / 2 * this.el.clientHeight); }
  /** 碟在那里，画面上半径多少像素 */
  private across(v: THREE.Vector3) { const c = this.cam; return cdR(this.pressing!) / (v.clone().sub(c.position).dot(c.getWorldDirection(new THREE.Vector3())) * Math.tan(c.fov * Math.PI / 360)) * c.zoom * this.el.clientHeight / 2; }
  private unhand() { const d = this.drag; if (d) this.quiet = [d.px, d.py]; this.drag = null; this.r.domElement.style.cursor = ''; } /** 刚松手的地方：鼠标走开以前不写底下是什么，免得压住“下一步” */ private quiet = [NaN, NaN];
  /** 盖子开到几成，按着的那一点正好在手指底下 */
  private gateUnder(e: PointerEvent) {
    const b = this.el.getBoundingClientRect(), to = new THREE.Vector2(e.clientX - b.left, e.clientY - b.top), D = this.deck; let best = D.door, least = Infinity; this.cam.updateMatrixWorld();
    for (let i = 0; i <= 50; i++) { const n = this.px(this.player.gateAt(this.gateGrip, i / 50)).distanceTo(to) + Math.abs(i / 50 - D.door) * 8; if (n < least) { least = n; best = i / 50; } } return best;
  }
  /** 拿着碟走：手到哪碟到哪。离开卡扣够远就算拿出来了；再往机器的碟位去，越近越摆得正，到了跟前自己吸上去。哪台机器的碟位在哪里，就往哪里拖 */
  protected lug(dt = 0) {
    const d = this.drag!, k = this.wpp(), x = (d.px - d.x) * k + this.cam.position.x - d.cx, y = -(d.py - d.y) * k;
    if (d.T < 1.9 && this.T < 1 + LIFT - 0.002) { this.shift.set(d.sx + x, d.sy + y); this.T = this.Tgoal = Math.max(d.T > 1 ? 1 : d.T, lifted(Math.hypot(x, y))); if (this.T >= 1 + LIFT - 0.002) this.Tgoal = 2; return; }
    // 盒子自己合上走开，镜头退到看得见整台机器，碟留在手指底下
    this.cam.updateMatrixWorld(); if (d.T < 1.9) { if (this.T >= 2) { d.T = 2; this.palm.from = [d.px, d.py]; } else { this.under(this.hold(this.T), 1); return; } }
    const h = this.palm, bed = this.hold(3), to = this.px(bed), rim = this.across(bed), c = this.reach(this.hold(this.T)), far = c.distanceTo(to), zone = Math.max(30, Math.min(rim * 0.8, this.px(this.hold(2)).distanceTo(to) * 0.4)); if (!h.free && (far > zone || Math.hypot(d.px - h.from[0], d.py - h.from[1]) > Math.max(zone, 70))) h.free = true;
    if (this.T >= 3) { if (Math.hypot(d.px - h.from[0], d.py - h.from[1]) < 12) return; if (this.deck.groove) this.halt(); }
    h.caught = h.free && far < zone; /* 翻过来看着彩虹面的，放之前翻回来 */ if (h.caught && Math.round(this.flipGoal / Math.PI) % 2) this.flipGoal += Math.PI;
    const from = this.px(this.hold(2)), way = this.px(this.hold(2 + NEAR)).sub(from), s = Math.min(1, Math.max(0, c.clone().sub(from).dot(way) / Math.max(1, way.lengthSq()))), aim = h.caught && this.flip === this.flipGoal ? 3 : 2 + NEAR * (h.caught ? 1 : unease(s)), v = dt * (h.caught ? 2.6 : 5), was = this.T;
    this.T = this.Tgoal = this.bound(Math.min(3, Math.max(2, was + Math.min(v, Math.max(-v, aim - was)))), was); if (was >= 3 && this.T < 3 && this.machine.hub) this.audio.pop(); if (h.caught && this.T >= 3) { this.shift.set(0, 0); this.byHand = true; this.unhand(); return; }
    if (h.caught) this.shift.multiplyScalar(Math.exp(-dt * 12)); else this.under(this.hold(this.T), dt ? 1 - Math.exp(-dt * 45) : 0);
  }
  /** 不算手指的偏移，时间轴走到 T 时碟在哪里 */
  private hold(T: number) { const at = this.input(), d = T >= 3 ? this.player.bed(1, 0) : undefined; return d ? d.p : cdPose({ ...at, T, shift: [0, 0] }).disc.p; }
  /** 手指想让碟心在画面上哪里：v 是碟现在多远 */
  private reach(v: THREE.Vector3) { const d = this.drag!, b = this.el.getBoundingClientRect(), R = this.across(v); return new THREE.Vector2(d.px - b.left - this.palm.x * R, d.py - b.top - this.palm.y * R); }
  /** 把碟挪到手指底下：在它所在的那个深度上左右上下平移，不低过台面 */
  private under(base: THREE.Vector3, k: number) {
    const c = this.reach(base), o = this.cam.position, q = new THREE.Vector3(c.x / this.el.clientWidth * 2 - 1, 1 - c.y / this.el.clientHeight * 2, 0.5).unproject(this.cam).sub(o), n = (base.z - o.z) / q.z; this.shift.lerp(new THREE.Vector2(o.x + q.x * n - base.x, Math.max(0.3, o.y + q.y * n) - base.y), k);
  }
  /** 松手的地方是不是在盒子上：碟放回盒子里 */
  private overCase() { const u = this.sleeve!.userData, p = this.sleeve!.position, c = this.reach(this.record!.position), o = this.px(p), w = Math.abs(this.px(p.clone().setX(p.x + u.w / 2)).x - o.x), h = Math.abs(this.px(p.clone().setY(p.y + u.h / 2)).y - o.y); return Math.abs(c.x - o.x) < w && Math.abs(c.y - o.y) < h; }
  /** 第二根手指按上来：手里的先放下，绳子弹回去，碟回到停着的地方 */
  protected twoDown() { const d = this.drag; super.twoDown(); if (!d?.moved) return; if (d.id === 'cord') this.player.pull('play', 0); else if (d.id === 'disc' && this.Tgoal % 1) this.goto(Math.round(this.Tgoal)); }
  protected letGo(d: Grip) {
    if (d.id === 'dial') { this.grip = NaN; this.deck.held = false; const i = this.audio.ahead(this.deck); if (i >= 0) this.lead(this.side, i); this.emit(); }
    else if (d.id === 'page') { const b = this.book!, far = b.at - d.base; b.goal = Math.min(b.count, Math.max(0, Math.abs(far) < 0.14 ? Math.round(d.base) : far > 0 ? Math.ceil(b.at) : Math.floor(b.at))); if (b.goal !== Math.round(d.base)) { this.leaning = b.goal <= 0 ? 1 : b.goal >= b.count ? -1 : far > 0 ? -1 : 1; } this.emit(); }
    else if (d.id === 'leaf') this.goto(this.T > (d.T > 0.5 ? 0.8 : 0.22) ? 1 : 0); else if (d.id === 'cord') { this.player.pull('play', 0); if (d.base) this.play(); }
    else if (d.id === 'disc') {
      if (this.T < 1 + LIFT - 0.002) return void this.goto(this.T > 1.3 ? 2 : 1); /* 手甩得快，中间没来得及画：照松手的地方算 */ this.drag = d; this.lug(0); const h = this.palm, inHand = d.T >= 2, back = inHand && !h.caught && this.overCase(); this.unhand();
      if (inHand && (h.caught || this.T >= 3 && !h.free)) { this.byHand = this.T < 3; this.goto(3); } else this.goto(back ? 0 : 2);
    }
    else if (d.id === 'door') this.setDoor(this.deck.door > (this.deck.doorGoal ? 0.8 : 0.2)); else super.letGo(d);
  }
  protected tapped(d: Grip) {
    const T = this.T; if (d.id === 'vol') return; if (d.id === 'dial') { this.say(L('按住转盘拧，快进或者倒回去', 'Hold the dial and turn it to search')); return; } if (!(this.airy && d.id === 'door')) this.stopAuto(); if (this.machine.door === 'glass' && T >= 3 && d.id in this.machine.keys && !this.deck.doorGoal) this.setDoor(true);
    if (d.id === 'book') this.openBook(); else if (d.id === 'fore') this.turnPage(1); else if (d.id === 'aft') this.turnPage(-1); else if (d.id === 'shut') this.closeBook(); else if (d.id === 'sleeve') this.goto(1); else if (d.id === 'leaf') this.goto(T < 0.5 ? 1 : 0); else if (d.id === 'disc') { if (T < 1.9) this.goto(2); else this.flipDisc(); } else if (d.id === 'lift') this.goto(2); else if (d.id === 'hold') this.setView('auto');
    else if (d.id === 'open' || d.id === 'door') { if (!this.airy) this.cont = false; this.shy = !!this.deck.doorGoal; this.setDoor(!this.deck.doorGoal, this.machine.door !== 'glass'); } else if (d.id === 'play') { this.audio.click(); if (this.machine.long?.play) this.rig.press('play'); this.play(); } else if (d.id === 'pause') { this.audio.click(); this.rig.press('pause'); if (this.deck.overDisc && this.deck.motor) this.toggleCue(); }
    else if (d.id === 'stop') { this.audio.click(); this.rig.press('stop'); this.stop(); } else if (d.id === 'prev' || d.id === 'next') { this.audio.click(); this.rig.press(d.id); if (d.id === 'prev') this.prevTrack(); else this.nextTrack(); } else if (/^n\d$/.test(d.id)) { this.audio.click(); this.rig.press(d.id); this.digit(d.id[1]); } else if (d.id === 'one' || d.id === 'all') { this.audio.click(); this.rig.press(d.id); this.setAgain(this.again === d.id || d.id === 'all' && this.again && !this.machine.keys.one ? '' : d.id); } else if (d.id === 'power') { this.audio.click(); this.rig.press('power'); this.power = !this.power; if (!this.power) this.stop(); }
  }

  // ---------- 引导 ----------
  next(): Cue | null {
    const d = this.deck; const held = this.drag?.moved && this.drag.id === 'disc' && this.T >= 2; if (!this.record || !this.pressing || this.auto || this.drag && !held || this.T !== this.Tgoal || d.job || this.flip !== this.flipGoal || this.close || this.held < 1 || this.laid > 0 || this.read > 0) return null;
    if (this.T < 0.5) return Math.abs(this.yaw) < 0.3 ? 'open' : null; if (this.T < 1.5) return 'take'; if (this.T < 2.5 || held) return 'seat'; if (!this.airy && (d.door > 0 || d.doorGoal)) return this.closing > 0 || !d.doorGoal ? null : 'shut'; if (!d.groove) return null;
    if (d.ended && this.cont) return null; if (d.ended && d.atRest) return this.onward < 0 ? 'store' : 'swap'; if (!d.motor || d.atRest) return 'play'; return d.cueUp && this.audio.over < 0 ? 'resume' : null;
  }
  doNext() { this.unlock(); if (this.readGoal) return this.closeBook(); const n = this.next(); if (n === 'open') this.goto(1); else if (n === 'take') this.goto(2); else if (n === 'seat') this.goto(3); else if (n === 'shut') this.setDoor(false, true); else if (n === 'play') { this.audio.click(); this.play(); } else if (n === 'resume') this.toggleCue(); else if (n === 'swap') void this.swap(this.onward >> 1); else if (n === 'store') void this.putAway(); }
  spotOf(n: Cue | 'stylus' | 'vol'): [number, number] {
    const v = new THREE.Vector3(), o = this.rig.controls, R = this.pressing ? cdR(this.pressing) : 0.6; if (n === 'open') this.sleeve!.localToWorld(v.set(R * 0.9, 0, 0.06)); else if (n === 'take') this.record!.localToWorld(v.set(0, 0.02, 0)); else if (n === 'seat') /* 光点在机器的碟位上：碟要去的地方 */ v.copy(this.player.bed(1, 0).p);
    else if (n === 'shut') o.door.getWorldPosition(v); else if (n === 'play' || n === 'resume') o.play.getWorldPosition(v); else if (n === 'store' || n === 'swap') (o.open ?? o.door).getWorldPosition(v); else return super.spotOf(n === 'vol' ? 'vol' : 'stylus');
    v.project(this.cam); return [(v.x + 1) / 2 * this.el.clientWidth, (1 - v.y) / 2 * this.el.clientHeight];
  }

  // ---------- 位姿和镜头 ----------
  private get slim() { return 1 - sm(this.cam.aspect, 0.62, 0.95); }
  /** 小机器在竖屏上走近看：比上面那个换得晚，平板竖着拿也算 */
  private get tight() { return 1 - sm(this.cam.aspect, 0.8, 0.98); }
  private input(): CdInput { const s = this.sleeve!.userData, p = this.pressing!; return { T: this.T, flip: this.flip, yaw: this.yaw, pitch: this.pitchA, shell: s.shell, w: s.w / 2, h: s.h / 2, seat: s.seat, r: cdR(p), bed: this.player.bed(this.T >= 3 ? this.deck.door : 1, this.deck.angle), lean: this.machine.lean, rest: this.nook, shift: [this.shift.x, this.shift.y], raise: s.raise, hold: this.perch() }; }
  /** 碟拿出来以后停在画面上哪里：平放的机器停在碟仓上面，立着的停在旁边，窄屏停在下面；机器和它的碟位都露着 */
  private perch(): { p: THREE.Vector3; tilt: number } {
    const lens = this.lensOf(), { p: eye, t } = this.bench(lens), f = t.clone().sub(eye).normalize(), side = f.clone().cross(new THREE.Vector3(0, 1, 0)).normalize(), up = side.clone().cross(f), k = Math.tan(this.cam.fov * Math.PI / 360) / lens, r = cdR(this.pressing!), W = this.cam.aspect * Math.max(0.3, 1 - 2 * Math.abs(this.pad.x) / this.span.x), H = Math.max(0.3, 1 - 2 * Math.abs(this.pad.y) / this.span.y);
    const v = this.player.bed(1, 0).p.sub(eye), d = v.dot(f), bx = v.dot(side) / d / k, by = v.dot(up) / d / k, br = r / d / k, /* 比碟位上的大一点，才在掀开的盖子前面 */ R = Math.max(br * 1.06, Math.min(0.38, W * 0.5)), stands = (this.machine.lean ?? 0) > 1, beside = stands && bx + br + R * 2.1 < W; let x = bx, y = by + br + R * 1.05;
    if (beside) { x = bx + br + R * 1.1; y = by; } else if (stands) { x = bx + R * 0.35; y = by - br - R * 1.05; }
    x = Math.max(-W + R + 0.03, Math.min(W - R - 0.03, x)); y = Math.max(-H + R + 0.03, Math.min(H - R - 0.06, y)); const away = r / (R * k), p = eye.clone().addScaledVector(f, away).addScaledVector(side, x * k * away).addScaledVector(up, y * k * away); return { p, tilt: Math.asin(p.clone().sub(eye).normalize().y) };
  }
  /** 盒子放在桌上哪儿：竖屏上小机器另有地方 */
  private get nook(): Spot { const m = this.machine, a: Spot = [m.rest ?? REST.x, REST.z, REST_TURN], b = m.slim?.rest, k = b ? this.tight : 0; return b ? a.map((v, i) => v + (b[i] - v) * k) as Spot : a; }
  private settle() { const [x, z, turn] = this.nook; this.easel?.position.set(x, 0, z); this.easel?.rotation.set(0, turn, 0); }
  protected lodgeAll(laid: number, dt: number) {
    this.settle(); if (!this.sleeve || !this.record || !this.pressing) return; const i = this.input(), q = setDown(i, cdPose(i), laid), all = [this.sleeve, ...this.bags, this.record];
    for (const [o, k] of [[this.sleeve, q.box], [this.record, q.disc]] as const) { o.position.copy(k.p); o.quaternion.copy(k.q); } for (const b of this.bags) { b.position.copy(q.box.p); b.quaternion.copy(q.box.q); } (this.sleeve.userData.lid as THREE.Object3D).rotation.y = -q.lid; const u = this.sleeve.userData; if (u.tray) (u.tray as THREE.Material).polygonOffset = q.lid < 0.1; if (u.wallet) (u.wallet as THREE.Object3D).position.z = u.low + q.wallet; const obi = this.sleeve.userData.obi as THREE.Object3D | undefined; if (obi) obi.visible = q.lid < 0.02;
    for (const o of all) o.scale.copy(this.one); this.record.visible = !(this.T >= 3 && this.deck.door <= 0 && this.machine.door === 'drawer');
    if (this.held < 1 && this.berth) this.fly(this.held); else if (this.held < 1) { const k = this.heldGoal ? (1 - this.held) ** 3 : (1 - this.held) ** 2; for (const o of all) { o.position.y -= k * 5; o.position.z += 0.8 * sm(k, 0, 0.12); o.rotateX(-k * 0.15); } }
    this.carry(this.record, dt, this.T >= 1.9 && this.T < 2.7); this.sleeve.updateMatrixWorld(); const near = Math.max(0, 1 - this.sleeve.position.distanceTo(new THREE.Vector3(this.easel.position.x, this.sleeve.position.y, this.easel.position.z)) * 1.6), m = this.easel.userData.under as THREE.Mesh; (m.material as THREE.MeshBasicMaterial).opacity = 0.45 + 0.55 * near; this.hang();
  }
  protected ground() {}
  /** 桌上那个亚克力小架子：盒子立在上面 */
  private easel = (() => { const g = new THREE.Group(), glass = clear(0.3, { color: '#b4c1c6', roughness: 0.06 }), put = (w: number, h: number, d: number, x: number, y: number, z: number, r: number) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glass); o.position.set(x, y, z); o.rotation.x = r; o.castShadow = false; o.receiveShadow = true; g.add(o); return o; };
    // 背板斜着，盒子靠在上面；底下一道托，前沿一条小挡边
    const a = REST_TILT, c = Math.cos(a), s = Math.sin(a), at = (u: number, n: number): [number, number] => [REST.y + u * c - n * s, -u * s - n * c + 0]; const back = put(0.7, 0.92, 0.02, 0, 0, 0, -a), shelf = put(0.7, 0.02, 1, 0, 0, 0, -a), lip = put(0.7, 0.06, 0.016, 0, 0, 0, -a), leg = put(0.02, 0.62, 0.02, 0, 0.3, -0.42, 0.55); /* 盒子一半厚 d：厚的套装盒，托板就深一些 */ g.userData.fit = (d: number) => { const set = (o: THREE.Mesh, u: number, n: number) => { const [y, z] = at(u, n); o.position.y = y; o.position.z = z; }; set(back, 0.42, d + 0.033); set(shelf, -0.012, 0); shelf.scale.z = 2 * d + 0.066; set(lip, 0.02, -d - 0.026); leg.position.z = -0.368 - d; }; g.userData.fit(0.052); const m = contactShadow(1.7, 0.9, 0.5); m.position.z = -0.12; g.add(m); g.userData.under = m; return g; })();
  private prop(d: number) { this.easel?.userData.fit(d); }
  /** 机器和旁边的盒子一起露全：镜头左右挪到两样的正中，再照两样合起来的宽度退后，竖屏上也走近一点。返回原来的镜头里盒子右边到了哪里（1 是画面的边） */
  private both(t: THREE.Vector3, p: THREE.Vector3, asp: number, lens: number): number {
    const m = this.machine, [x, z] = this.nook, u = this.sleeve?.userData, w = (u?.w ?? 1.42) / 2 + 0.06, h = u?.h ?? 1.25, /* 机器都摆在 x = 0.5 正中 */ left = 1 - m.right, front = m.foot[1] + m.foot[3] / 2 - 0.2, l = [...m.door === 'drawer' ? [[m.mouth[0] - m.mouth[3] / 2, m.mouth[1] - 0.2, m.mouth[2] + m.travel]] : [], [left, 0.2, front], [left, m.top, front], [x + w * Math.cos(REST_TURN), 0.1, z - w * Math.sin(REST_TURN)], [x + w * Math.cos(REST_TURN), h, z - w * Math.sin(REST_TURN) - 0.35]].map(q => new THREE.Vector3(...q as [number, number, number])), k = Math.tan(this.cam.fov * Math.PI / 360) * asp / lens, least = 1 - 0.15 * this.tight; let edge = 0;
    for (let i = 0; i < 3; i++) { const eye = p.clone().sub(t).multiplyScalar(lens).add(t), f = t.clone().sub(eye).normalize(), side = f.clone().cross(new THREE.Vector3(0, 1, 0)).normalize(), n = l.map(q => { const v = q.clone().sub(eye); return v.dot(side) / (v.dot(f) * k); }), lo = Math.min(...n), hi = Math.max(...n), dx = (lo + hi) / 2 * k * t.distanceTo(eye); if (!i) edge = hi; t.x += dx; p.x += dx; p.sub(t).multiplyScalar(Math.max(least, (hi - lo) / 2 / 0.93)).add(t); } return edge;
  }
  /** 放好以后的机位：整台机器和旁边的盒子都看得见。和时间轴走到哪里没关系 */
  private bench(lens: number): { p: THREE.Vector3; t: THREE.Vector3 } {
    const see: NonNullable<PlayerSpec['eye']> = this.machine.eye ?? { y: this.spec.top + 0.12, up: 2.03, back: 6.5 }, slim = this.slim, room = this.cam.aspect * Math.max(0.3, 1 - 2 * Math.abs(this.pad.x) / this.span.x), tall = 0.7 / Math.max(0.25, 1 - 2 * Math.abs(this.pad.y) / this.span.y), wide = Math.max(1, 1.42 / room, tall), hi = sm(room, 1.3, 2);
    const low = slim * (1 - Math.min(1, Math.abs(this.pad.y) / (0.1 * this.span.y))), ex = see.x ?? 0.85, dt0 = new THREE.Vector3(ex - 0.25 * hi - 0.3 * slim, see.y + 0.5 * low, 0.6), dp = new THREE.Vector3(ex - 0.15 - 0.2 * hi - 0.2 * slim, see.y + see.up + 1.1 * (wide - 1) + 0.3 * slim, 0.6 + see.back * wide), near = this.machine.slim, tight = this.tight; if (near && tight) { const d = dp.clone().sub(dt0), t17 = 2 * Math.tan(this.cam.fov * Math.PI / 360), far = Math.max(near.wide / room, near.tall / Math.max(0.3, 1 - 2 * Math.abs(this.pad.y) / this.span.y - 0.12)) / t17; dt0.x += (near.mid - dt0.x) * tight; /* 往下放是为了把上半截让给墙；矮手机上不能放到曲名底下去 */ dt0.y -= tight * low * (0.5 - Math.min(0.5, Math.max(-0.1, far * t17 * (0.5 - 110 / this.span.y) - see.y - 0.25))); dp.copy(dt0).addScaledVector(d, 1 + (far / d.length() - 1) * tight); } /* 横着的窗口窄一点，盒子出了右边，也一样 */ { const t = dt0.clone(), p = dp.clone(), out = sm(this.both(t, p, room, lens), 0.9, 1.02), k = near ? out * (1 - tight) : Math.max(tight, out); dt0.lerp(t, k); dp.lerp(p, k); } 
    if (see.tall) { const d = dp.clone().sub(dt0), fit = see.tall / (2 * d.length() * Math.tan(this.cam.fov * Math.PI / 360) * Math.max(0.35, 1 - 2 * Math.abs(this.pad.y) / this.span.y) * 0.95); if (fit > 1) dp.copy(dt0).addScaledVector(d, fit); } return { t: dt0, p: dp.sub(dt0).multiplyScalar(lens).add(dt0) };
  }
  get views(): View[] { const m = this.machine; return ['auto', ...(m.screen ? ['needle'] as View[] : []), ...(m.bare ? ['disc'] as View[] : []), 'case', 'hifi', 'room']; }
  protected stand(view: View, g: { p: THREE.Vector3; t: THREE.Vector3 }) {
    const m0 = this.machine; if (view === 'disc') { // 对着碟面：立着的从正前面看，平放的从斜上方看
      const [x, y, z] = m0.disc, a = m0.lean ?? 0, r = 0.68, u = new THREE.Vector3(0, Math.sin(a), -Math.cos(a)), l = [[-r, 0], [r, 0], [0, -r], [0, r]].map(([p, q]) => new THREE.Vector3(x + p, y, z).addScaledVector(u, q)); return this.gather(l, a > 1 ? new THREE.Vector3(-0.16, 0.1, 1) : new THREE.Vector3(-0.12, 1.15, 1), g, 0.8); }
    if (view === 'case' && this.T > 2.2) { const [x, z, turn] = this.nook, u = this.sleeve?.userData, w = (u?.w ?? 1.42) / 2, h = u?.h ?? 1.25, c = Math.cos(turn), n = Math.sin(turn), at = (p: number, y: number) => new THREE.Vector3(x + p * c, y, z - p * n); return this.gather([at(-w, 0.05), at(w, 0.05), at(-w, h), at(w, h)], new THREE.Vector3(n * 0.9, 0.3, c), g, 0.9); }
    if (view === 'case') view = 'auto'; if (view !== 'auto' && view !== 'needle') return super.stand(view, g); const lens = this.lensOf(), asp = this.cam.aspect, slim = this.slim, room = asp * Math.max(0.3, 1 - 2 * Math.abs(this.pad.x) / this.span.x), tall = 0.7 / Math.max(0.25, 1 - 2 * Math.abs(this.pad.y) / this.span.y), [sx, sy] = this.machine.screen?.at ?? this.machine.mouth;
    const sz = this.machine.screen?.at[2] ?? this.machine.mouth[2]; if (view === 'needle') { g.t.set(sx, sy, sz); g.p.set(sx - 0.25, sy + 0.55 + 1.2 * Math.sin(this.machine.screen?.tilt ?? 0), sz + Math.max(0.9, 2.1 * Math.max(0.3, (this.machine.screen?.w ?? 1.3) / 1.3)) * Math.max(1, 1.15 / room)); return 1; }
    // 手里：盒子小，镜头靠近；打开以后左右两半都要看得见。放进机器：从前面稍高的地方看着面板和桌上的盒子
    const k = sm(this.T, 1.52, 1.98), open = (1 - slim * 0.75) * sm(this.T, 0, 0.9) * (1 - sm(this.T, 1.6, 2)), /* 竖屏上合着的时候拿近看，翻开时再退 */ shut = slim * (1 - sm(this.T, 0, 0.8)), need = Math.max(1 - 0.12 * shut, tall * (1 - 0.12 * shut), (1 + 0.62 * open - 0.3 * shut) * 1.05 / room), held = HAND.clone().add(new THREE.Vector3(0, 0.02 + slim * 0.06, 0)), hp = held.clone().add(new THREE.Vector3(0, 0.62, 4.3 * need));
    const end = this.bench(lens); g.p.copy(hp).sub(held).multiplyScalar(lens).add(held).lerp(end.p, k); g.t.lerpVectors(held, end.t, k);
    const m = this.berth ? 0.55 * (1 - sm(this.held, 0.25, 0.95)) : 0; let zoom = lens; if (m > 0) { const far = { p: new THREE.Vector3(), t: new THREE.Vector3() }; zoom += (super.stand('room', far) - zoom) * m; g.p.lerp(far.p, m); g.t.lerp(far.t, m); } return zoom;
  }
}
