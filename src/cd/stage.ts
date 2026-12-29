import * as THREE from 'three';
import { REST_R } from '../audio/deck';
import { dimsOf, dropFor, type GrooveMap } from '../audio/groove';
import type { Album, Pressing } from '../catalog/types';
import { L } from '../i18n';
import { contactShadow } from '../scene/extras';
import type { RoomSpec } from '../scene/rooms';
import { type Cue, type Grip, Stage, type StageState, type View } from '../scene/stage';
import type { TurntableSpec } from '../scene/turntables';
import { clear } from './clear';
import { buildCase, caseReady, sizeOf } from './case';
import { CdDeck, cdGroove } from './deck';
import { buildDisc, cdR } from './disc';
import { buildPlayer, playerOf, type PlayerRig, type PlayerSpec } from './players';
import type { Readout } from './screens';
import { cdPose, HAND, type CdInput, lifted, LIFT, REST, REST_TILT, REST_TURN, setDown } from './ritual';
import { CdAudio } from './sound';

const sm = THREE.MathUtils.smoothstep;
/** 放 CD：房间、镜头、声音都用唱机那一套（scene/stage.ts），盒子、碟、机器和动作换成 CD 的 */
export class CdStage extends Stage {
  declare readonly deck: CdDeck; declare readonly audio: CdAudio;
  constructor(el: HTMLElement) { super(el); this.easel.position.x = this.machine.rest ?? REST.x; this.deck.onDrop = undefined; this.scene.add(this.easel); this.stain.on(this.easel); }
  protected engine() { return new CdDeck(); }
  protected sound() { return new CdAudio(); }
  protected stock(room: RoomSpec): TurntableSpec { return playerOf(room.deck); }
  protected make(s: TurntableSpec): PlayerRig { this.easel?.position.setX((s as PlayerSpec).rest ?? REST.x); const rig = buildPlayer(s as PlayerSpec), own = rig.ready; rig.ready = Promise.all([own, caseReady()]).then(() => {}); return rig; }
  protected casing(a: Album, p: Pressing, _bare: boolean, back?: HTMLImageElement) { return buildCase(a, p, this.cover, back); }
  protected disc(a: Album, _g: [GrooveMap, GrooveMap]) { return buildDisc(a, this.plate!, this.discIndex, this.cover); }
  protected groove(n: number) { return cdGroove(this.pressing!.sides[n] ?? { name: '', tracks: [] }); }
  /** 没有内袋 */
  protected bag(_i: number) { const g = new THREE.Group(); g.userData = { w: 1, r: dimsOf(this.pressing!).far }; return g; }
  protected sayFit() {} protected sayWay() {} protected shiftBelt() {} protected ride() { return 0; }
  setSpeed() {} toggleGate() {}
  private get player() { return this.rig as PlayerRig; }
  private get machine() { return this.spec as PlayerSpec; }

  /** 看显示屏时对焦在屏上，别的时候对在碟和仓门那里 */
  protected sharp() { const s = this.view === 'needle' && this.machine.screen; return s ? this.tip.set(...s.at) : super.sharp(); }
  // ---------- 仓门 ----------
  /** 开着也照样放：没有门的，和两扇玻璃只是遮一遮的 */
  private get airy() { return this.machine.door === 'none' || this.machine.door === 'glass'; }
  /** 碟放进去以后，过这么久仓门自己关上；-1 是不关 */
  private closing = -1; private wasDoor = 0;
  protected more(): Partial<StageState> { return { open: this.deck.doorGoal > 0.5 && !this.airy, reading: this.T >= 3 && this.deck.toc > 0 }; }
  private setDoor(open: boolean, press = false) { const d = this.deck; if (press) { this.audio.click(); this.rig.press('open'); } if (d.doorGoal === +open) return; d.doorGoal = +open; this.closing = -1; if (open && !this.airy) this.halt(); if (open && this.machine.door === 'glass' && this.T >= 3) this.closing = 5; this.emit(); }
  /** 停下来，这张的目录也不算数了 */
  private halt() { const d = this.deck; d.park(); d.armR = REST_R; d.motor = false; d.groove = null; d.toc = 0; this.audio.loadSide(null, () => {}); }
  protected get settled() { return super.settled && (this.airy || this.deck.door <= 0) && this.deck.toc <= 0; }
  /** 仓门全开着，碟才能进出 */
  protected bound(T: number, was: number) { if (this.deck.door >= 1) return T; if (was >= 3 && T < 3) return 3; return was <= 2.3 && T > 2.3 ? 2.3 : was > 2.3 && T > was ? was : T; }
  protected step(dt: number) {
    const d = this.deck, was = this.T; if (this.T >= 1.8 && this.T < 3 && this.Tgoal >= 2 || this.T >= 2.9 && this.Tgoal < 3) { if (d.doorGoal !== 1) this.setDoor(true); } else if (this.T < 1.6 && d.doorGoal && this.T !== 3) this.setDoor(false);
    const glass = this.machine.door === 'glass', none = this.machine.door === 'none'; if (glass && this.T >= 3 && d.doorGoal && this.closing < 0 && d.down) this.closing = 2.2; if (this.T >= 3 && this.closing > 0 && (this.closing -= dt) <= 0) this.setDoor(false);
    const k = this.drag?.id === 'door' && this.drag.moved ? 0 : dt / (this.calm || none ? 0.2 : 1.05); if (k) d.door = d.doorGoal ? Math.min(1, d.door + k) : Math.max(0, d.door - k);
    if (this.wasDoor !== d.door && (d.door === 0 || d.door === 1)) { if (!none) this.audio.latch(); if (!this.airy && !d.door && this.T >= 3) d.toc = this.calm ? 0.4 : 1.9; } this.wasDoor = d.door; if (this.T >= 3 && (this.airy || !d.door) && d.toc > 0) d.toc = Math.max(0, d.toc - dt); d.reading = this.T >= 3 && d.toc > 0;
    super.step(dt); if (was < 3 && this.T >= 3) { this.closing = glass ? -1 : 0.4; if (this.airy) d.toc = this.calm ? 0.4 : 1.9; }
    if (was < 0.02 !== this.T < 0.02) this.audio.snap(); if (was < 1.04 && this.T >= 1.04 || was >= 1.04 && this.T < 1.04) this.audio.pop();
    this.player.show(this.readout());
  }
  /** 显示屏上写什么 */
  private readout(): Readout {
    const d = this.deck, s = d.spot, l = this.songs, beat = d.time, base = { track: 0, sec: 0, of: l.length, beat }; if (!this.power) return { ...base, mode: 'off' }; if (d.door > 0 && !this.airy) return { ...base, mode: 'open' }; if (this.T < 3) return { ...base, mode: 'empty' }; if (d.toc > 0 || !d.groove) return { ...base, mode: 'read' };
    if (!d.motor || d.atRest || s.track < 0) return { track: d.atRest || !d.motor ? l.length : this.audio.ahead(d) + 1, sec: d.atRest || !d.motor ? l.reduce((n, t) => n + t.duration, 0) : 0, of: l.length, beat, mode: d.atRest || !d.motor ? 'total' : 'play' }; return { track: s.track + 1, sec: s.time, of: l.length, beat, mode: d.cueUp ? 'pause' : 'play' };
  }

  // ---------- 动作 ----------
  goto(T: number) { if (this.roaming) this.setView('auto'); if (this.T > 2.5 && T < 2.98) this.halt(); /* 翻过来看着彩虹面的，放进去之前翻回来 */ if (T === 3 && Math.round(this.flipGoal / Math.PI) % 2) this.flipGoal += Math.PI; if (T > 0) { this.yawGoal = 0; this.pitchGoal = 0; } this.Tgoal = T; return true; }
  /** 一张 CD 只有一面有曲目，翻过来只是看看彩虹 */
  protected faceUp() { this.side = this.discIndex * 2; }
  flipDisc() { if (this.T < 1.9 || this.T > 2.05 || this.flip !== this.flipGoal) return false; this.flipGoal += Math.PI; return true; }
  async turnOver() { this.flipDisc(); }
  /** 开始放：没读完目录就等读完 */
  private play() { const d = this.deck; if (!d.groove) { if (this.T >= 3 && d.doorGoal && !this.airy) this.setDoor(false); void this.autoplay(); return; } if (d.atRest || !d.motor) { this.cont = true; this.cueTrack(0); } else if (d.cueUp) this.toggleCue(); /* 播放和暂停是同一个键的；拉绳是拉一下放、再拉一下停 */ else if (this.machine.door === 'none') this.stop(); else if (!this.machine.keys.pause) this.toggleCue(); }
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
    if (this.held < 1) return ''; this.aim(e); const T = this.T, inside = T >= 3 && this.deck.door < 0.4 && this.machine.door !== 'none', h = this.ray.intersectObjects([...this.rig.hits, this.hifi.knob, this.sleeve, inside ? undefined : this.record].filter((o): o is THREE.Group => !!o), true), hit = h.find(x => x.object.visible), id = (hit?.object.userData.hit as string) ?? '';
    if (this.laid > 0 && (id === 'sleeve' || id === 'disc')) return 'hold';
    if (T < 0.05) { if (id === 'disc') return 'leaf'; if (id === 'sleeve') return Math.abs(this.yaw) < 0.35 && this.sleeve!.worldToLocal(hit!.point.clone()).x > 0.05 ? 'leaf' : 'sleeve'; }
    else if (T < 1.9) { if (id === 'disc') return T > 0.6 ? 'disc' : 'leaf'; if (id === 'sleeve') { /* 正中间是孔和卡扣，点那里也是拿碟 */ const q = this.record!.worldToLocal(hit!.point.clone()); return T > 0.6 && Math.hypot(q.x, q.z) < cdR(this.pressing!) * 0.4 ? 'disc' : 'leaf'; } }
    else if (id === 'sleeve') return 'store'; else if (id === 'disc') return T >= 3 ? 'lift' : 'disc';
    // 碟拿在手里时，点机器就是放进去
    if (T < 2.9 && this.rig.hits.some(o => o.userData.hit === id)) return T >= 1.9 ? 'deck' : ''; if (T >= 3 && id === 'door' && this.deck.door > 0.4) return 'door';
    if (!id && this.view !== 'needle') { const w = this.ray.intersectObjects(this.wall.hits.filter(o => o.visible), false)[0]; if (w) return w.object.userData.hit; } if (!id && (this.view === 'free' || this.view === 'room')) return this.ray.intersectObjects(this.spots, false)[0]?.object.userData.hit ?? '';
    return id;
  }
  protected hot(id: string) { return !!id; }
  /** 手里东西那个深度上，一个像素是多少世界单位 */
  protected wpp() { const c = this.cam, v = HAND.clone().sub(c.position); return 2 * v.dot(c.getWorldDirection(new THREE.Vector3())) * Math.tan(c.fov * Math.PI / 360) / c.zoom / this.el.clientHeight; }
  /** 拖着盖子走一整下，外沿要走多远 */
  private get span3() { const s = this.pressing ? sizeOf(this.pressing) : { w: 0.7 }; return this.slip ? cdR(this.pressing!) * 1.1 : s.w * 3; }
  private get slip() { return this.sleeve?.userData.shell === 'slip'; }
  protected grabbed(d: Grip, dx: number, dy: number) {
    // 往打开的方向拖才是开盒子，别的方向是转着看
    if (d.id === 'leaf' && this.T < 0.05 && !((this.slip ? dx > 0 : dx < 0) && Math.abs(dx) > Math.abs(dy) * 0.8)) { d.id = 'sleeve'; return; }
    if (d.id === 'leaf' || d.id === 'disc') { this.stopAuto(); this.cont = false; if (this.roaming) this.setView('auto'); d.T = this.T; d.sx = this.shift.x; d.sy = this.shift.y; }
  }
  protected dragged(d: Grip, e: PointerEvent, dx: number, dy: number) {
    if (d.id === 'leaf') this.T = this.Tgoal = Math.min(1, Math.max(0.001, d.T + (this.slip ? 1 : -1) * (e.clientX - d.x) * this.wpp() / this.span3));
    else if (d.id === 'door') { const D = this.deck, glass = this.machine.door === 'glass', k = glass ? Math.abs(dx) * (d.base > 1.5 ? -1 : 1) / this.el.clientWidth * this.el.clientHeight : this.machine.door === 'drawer' ? dy : -dy; if (D.groove && !this.airy) this.halt(); D.door = Math.min(1, Math.max(0, (d.base || (d.base = 1 + D.door)) - 1 + k * 2.6)); }
    else if (d.id === 'disc') { d.px = e.clientX; d.py = e.clientY; this.lug(); }
    else super.dragged(d, e, dx, dy);
  }
  protected led() { const d = this.drag; return !!d?.moved && (d.id === 'leaf' || d.id === 'disc' && (d.T < 1.9 ? this.T < 1 + LIFT : this.T >= 2)); }
  protected follow() { const d = this.drag; if (d?.moved && d.id === 'disc') this.lug(); }
  /** 拿着碟走：手到哪碟到哪；离开卡扣够远就算拿出来了，再往下就是往机器里放 */
  protected lug() {
    const d = this.drag!, H = Math.min(this.el.clientHeight, this.el.clientWidth), k = this.wpp(), x = (d.px - d.x) * k + this.cam.position.x - d.cx, y = -(d.py - d.y) * k;
    if (d.T < 1.9) {
      // 还在盒子里：先离开卡扣；够远了盒子自己合上走开，碟留在手指底下
      if (this.T < 1 + LIFT - 0.002) { this.shift.set(d.sx + x, d.sy + y); this.T = this.Tgoal = Math.max(d.T > 1 ? 1 : d.T, lifted(Math.hypot(x, y))); if (this.T >= 1 + LIFT - 0.002) this.Tgoal = 2; return; }
      this.shift.set(0, 0); const at = this.input(), p = cdPose(at).disc.p, from = cdPose({ ...at, T: 1 }).disc.p; this.shift.set(from.x + x - p.x, from.y + y - p.y); if (this.T >= 2) Object.assign(d, { T: 2, x: d.px, y: d.py, sx: this.shift.x, sy: this.shift.y, cx: this.cam.position.x }); return;
    }
    const v = d.T + (d.py - d.y) / H * 2.1; this.shift.set(d.sx + x, d.sy + y); if (this.T >= 2) this.T = this.Tgoal = this.bound(Math.min(3, Math.max(2, v)), this.T);
  }
  protected letGo(d: Grip) {
    if (d.id === 'leaf') this.goto(this.T > (d.T > 0.5 ? 0.8 : 0.22) ? 1 : 0); else if (d.id === 'disc') this.goto(this.T > 2.18 ? 3 : this.T > 1.3 ? 2 : 1);
    else if (d.id === 'door') this.setDoor(this.deck.door > (this.deck.doorGoal ? 0.8 : 0.2)); else super.letGo(d);
  }
  protected tapped(d: Grip) {
    const T = this.T; if (d.id === 'vol') return; this.stopAuto();
    if (d.id === 'sleeve') this.goto(1); else if (d.id === 'leaf') this.goto(T < 0.5 ? 1 : 0); else if (d.id === 'disc') { if (T < 1.9) this.goto(2); else this.flipDisc(); } else if (d.id === 'store') void this.putAway(); else if (d.id === 'lift') this.goto(2); else if (d.id === 'hold') this.setView('auto');
    else if (d.id === 'open' || d.id === 'door') { this.cont = false; this.setDoor(!this.deck.doorGoal, true); } else if (d.id === 'play') { this.audio.click(); this.play(); } else if (d.id === 'pause') { this.audio.click(); this.rig.press('pause'); if (this.deck.overDisc && this.deck.motor) this.toggleCue(); }
    else if (d.id === 'stop') { this.audio.click(); this.rig.press('stop'); this.stop(); } else if (d.id === 'prev' || d.id === 'next') { this.audio.click(); this.rig.press(d.id); if (d.id === 'prev') this.prevTrack(); else this.nextTrack(); } else if (d.id === 'power') { this.audio.click(); this.rig.press('power'); this.power = !this.power; if (!this.power) this.stop(); }
  }

  // ---------- 引导 ----------
  next(): Cue | null {
    const d = this.deck; if (!this.record || !this.pressing || this.auto || this.drag || this.T !== this.Tgoal || d.job || this.flip !== this.flipGoal || this.view === 'needle' || this.held < 1 || this.laid > 0) return null;
    if (this.T < 0.5) return Math.abs(this.yaw) < 0.3 ? 'open' : null; if (this.T < 1.5) return 'take'; if (this.T < 2.5) return 'seat'; if (!this.airy && (d.door > 0 || d.doorGoal)) return this.closing > 0 || !d.doorGoal ? null : 'shut'; if (!d.groove) return null;
    if (d.ended && this.cont) return null; if (d.ended && d.atRest) return this.onward < 0 ? 'store' : 'swap'; if (!d.motor || d.atRest) return 'play'; return d.cueUp && this.audio.over < 0 ? 'resume' : null;
  }
  doNext() { this.unlock(); const n = this.next(); if (n === 'open') this.goto(1); else if (n === 'take') this.goto(2); else if (n === 'seat') this.goto(3); else if (n === 'shut') this.setDoor(false, true); else if (n === 'play') { this.audio.click(); this.play(); } else if (n === 'resume') this.toggleCue(); else if (n === 'swap') void this.swap(this.onward >> 1); else if (n === 'store') void this.putAway(); }
  spotOf(n: Cue | 'stylus' | 'vol'): [number, number] {
    const v = new THREE.Vector3(), o = this.rig.controls, R = this.pressing ? cdR(this.pressing) : 0.6; if (n === 'open') this.sleeve!.localToWorld(v.set(R * 0.9, 0, 0.06)); else if (n === 'take') this.record!.localToWorld(v.set(0, 0.02, 0)); else if (n === 'seat') v.copy(this.record!.position).add(new THREE.Vector3(0, -R * 0.66, 0.05));
    else if (n === 'shut') o.door.getWorldPosition(v); else if (n === 'play' || n === 'resume') (this.machine.door === 'glass' && this.deck.door < 0.5 ? o.door : o.play).getWorldPosition(v); else if (n === 'store' || n === 'swap') (o.open ?? o.door).getWorldPosition(v); else return super.spotOf(n === 'vol' ? 'vol' : 'stylus');
    v.project(this.cam); return [(v.x + 1) / 2 * this.el.clientWidth, (1 - v.y) / 2 * this.el.clientHeight];
  }

  // ---------- 位姿和镜头 ----------
  private get slim() { return 1 - sm(this.cam.aspect, 0.62, 0.95); }
  private input(): CdInput { const s = this.sleeve!.userData, p = this.pressing!; return { T: this.T, flip: this.flip, yaw: this.yaw, pitch: this.pitchA, shell: s.shell, w: s.w / 2, h: s.h / 2, seat: s.seat, r: cdR(p), bed: this.player.bed(this.T >= 3 ? this.deck.door : 1, this.deck.angle), lean: this.machine.lean, rest: this.machine.rest, shift: [this.shift.x, this.shift.y], slim: this.slim }; }
  protected lodgeAll(laid: number, dt: number) {
    if (!this.sleeve || !this.record || !this.pressing) return; const i = this.input(), q = setDown(i, cdPose(i), laid), all = [this.sleeve, ...this.bags, this.record];
    for (const [o, k] of [[this.sleeve, q.box], [this.record, q.disc]] as const) { o.position.copy(k.p); o.quaternion.copy(k.q); } for (const b of this.bags) { b.position.copy(q.box.p); b.quaternion.copy(q.box.q); } (this.sleeve.userData.lid as THREE.Object3D).rotation.y = -q.lid; const obi = this.sleeve.userData.obi as THREE.Object3D | undefined; if (obi) obi.visible = q.lid < 0.02;
    for (const o of all) o.scale.copy(this.one); this.record.visible = !(this.T >= 3 && this.deck.door <= 0 && this.machine.door === 'drawer');
    if (this.held < 1 && this.berth) this.fly(this.held); else if (this.held < 1) { const k = this.heldGoal ? (1 - this.held) ** 3 : (1 - this.held) ** 2; for (const o of all) { o.position.y -= k * 5; o.position.z += 0.8 * sm(k, 0, 0.12); o.rotateX(-k * 0.15); } }
    this.carry(this.record, dt, this.T >= 1.9 && this.T < 2.7); this.sleeve.updateMatrixWorld(); const near = Math.max(0, 1 - this.sleeve.position.distanceTo(new THREE.Vector3(this.easel.position.x, this.sleeve.position.y, REST.z)) * 1.6), m = this.easel.userData.under as THREE.Mesh; (m.material as THREE.MeshBasicMaterial).opacity = 0.45 + 0.55 * near;
  }
  protected ground() {}
  /** 桌上那个亚克力小架子：盒子立在上面 */
  private easel = (() => { const g = new THREE.Group(), glass = clear(0.3, { color: '#b4c1c6', roughness: 0.06 }), put = (w: number, h: number, d: number, x: number, y: number, z: number, r: number) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glass); o.position.set(x, y, z); o.rotation.x = r; o.castShadow = false; o.receiveShadow = true; g.add(o); return o; };
    // 背板斜着，盒子靠在上面；底下一道托，前沿一条小挡边
    const a = REST_TILT, c = Math.cos(a), s = Math.sin(a), at = (u: number, n: number): [number, number] => [REST.y + u * c - n * s, -u * s - n * c + 0]; const [by, bz] = at(0.42, 0.085); put(0.7, 0.92, 0.02, 0, by, bz + 0.0, -a); const [ty, tz] = at(-0.012, 0.0); put(0.7, 0.02, 0.17, 0, ty, tz, -a); const [ly, lz] = at(0.02, -0.078); put(0.7, 0.06, 0.016, 0, ly, lz, -a); put(0.02, 0.62, 0.02, 0, 0.3, -0.42, 0.55).castShadow = false; const m = contactShadow(1.7, 0.9, 0.5); m.position.z = -0.12; g.add(m); g.userData.under = m; g.position.set(REST.x, 0, REST.z); g.rotation.y = REST_TURN; return g; })();
  protected stand(view: View, g: { p: THREE.Vector3; t: THREE.Vector3 }) {
    if (view !== 'auto' && view !== 'needle') return super.stand(view, g); const lens = this.lensOf(), asp = this.cam.aspect, slim = this.slim, room = asp * Math.max(0.3, 1 - 2 * Math.abs(this.pad.x) / this.span.x), tall = 0.7 / Math.max(0.25, 1 - 2 * Math.abs(this.pad.y) / this.span.y), [sx, sy] = this.machine.screen?.at ?? this.machine.mouth, top = this.spec.top;
    const sz = this.machine.screen?.at[2] ?? this.machine.mouth[2], see: NonNullable<PlayerSpec['eye']> = this.machine.eye ?? { y: top + 0.12, up: 2.03, back: 6.5 }; if (view === 'needle') { g.t.set(sx, sy, sz); g.p.set(sx - 0.25, sy + 0.55 + 1.2 * Math.sin(this.machine.screen?.tilt ?? 0), sz + Math.max(0.9, 2.1 * Math.max(0.3, (this.machine.screen?.w ?? 1.3) / 1.3)) * Math.max(1, 1.15 / room)); return 1; }
    // 手里：盒子小，镜头靠近；打开以后左右两半都要看得见。放进机器：从前面稍高的地方看着面板和桌上的盒子
    const k = Math.min(1, Math.max(0, (this.T - 2.05) / 0.85)), open = (1 - slim * 0.75) * sm(this.T, 0, 0.9) * (1 - sm(this.T, 1.6, 2)), need = Math.max(1, tall, (1 + 0.62 * open) * 1.05 / room), held = HAND.clone().add(new THREE.Vector3(0, 0.02 + slim * 0.06, 0)), hp = held.clone().add(new THREE.Vector3(0, 0.62, 4.3 * need)), wide = Math.max(1, 1.42 / room, tall), hi = sm(room, 1.3, 2);
    const low = slim * (1 - Math.min(1, Math.abs(this.pad.y) / (0.1 * this.span.y))), ex = see.x ?? 0.85, dt0 = new THREE.Vector3(ex - 0.25 * hi - 0.3 * slim, see.y + 0.5 * low, 0.6), dp = new THREE.Vector3(ex - 0.15 - 0.2 * hi - 0.2 * slim, see.y + see.up + 1.1 * (wide - 1) + 0.3 * slim, 0.6 + see.back * wide); if (see.tall) { const d = dp.clone().sub(dt0), fit = see.tall / (2 * d.length() * Math.tan(this.cam.fov * Math.PI / 360) * Math.max(0.35, 1 - 2 * Math.abs(this.pad.y) / this.span.y) * 0.95); if (fit > 1) dp.copy(dt0).addScaledVector(d, fit); } g.t.lerpVectors(held, dt0, k); g.p.lerpVectors(hp, dp, k).sub(g.t).multiplyScalar(lens).add(g.t);
    const m = this.berth ? 0.55 * (1 - sm(this.held, 0.25, 0.95)) : 0; let zoom = lens; if (m > 0) { const far = { p: new THREE.Vector3(), t: new THREE.Vector3() }; zoom += (super.stand('room', far) - zoom) * m; g.p.lerp(far.p, m); g.t.lerp(far.t, m); } return zoom;
  }
}
