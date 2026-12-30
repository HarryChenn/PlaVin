import * as THREE from 'three';
import { CD } from '../medium';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Again } from '../cd/order';
import type { Album, Pressing, Rpm, Track } from '../catalog/types';
import { buildGroove, dimsOf, dropFor, radiusFor, type GrooveMap, type NeedleSpot } from '../audio/groove';
import { Deck, REST_R } from '../audio/deck';
import { DeckAudio } from '../audio/engine';
import { Tube } from '../audio/tube';
import { buildInner, buildSleeve } from './sleeve';
import { buildRecord, disposeTree, HALF } from './record';
import { buildTurntable, type TurntableRig } from './turntable';
import { L, M } from '../i18n';
import { aloof, cover, frontOf, large, opens, pic } from '../pics';
import { bagged } from './house';
import { Sharp } from './sharp';
import { beat } from './beat';
import { deckName, rpmText, savedVolume, saveVolume, turntable, type TurntableSpec } from './turntables';
import { contactShadow } from './extras';
import { Focus } from './focus';
import { buildHifi, type Hifi } from './hifi';
import { Stain } from './stain';
import { before, FAR, over, walled } from './roam';
import { INSIDE, loadRoom, roomSpots, shy, type Room } from './room';
import { ROOMS, savedRoom, saveRoom, type RoomSpec } from './rooms';
import { laid } from './models';
import { type Berth, Wall } from './wall';
import { homeOf } from '../catalog/shelf';
import { Panes, type Side } from './pane';
import type { ShelfItem } from '../catalog/shelf';
import { discOf } from '../catalog/discogs';
import { daylight, hourGap, hourNow, wrapHour, type Light } from './day';
import { bagsOf, HELD, matePeek, matePose, PULL, putDown, reach, type RitualInput, ritualPose, slotZ, unease, WALL_Z } from './ritual';
import { canvas, loadArtFont, paletteFrom } from './art';
import { GRADE } from './grade';

/** room：退后几步，看整张桌子和墙上的收藏 */
/** 视角。low 平视、top 俯视、needle 唱针（CD 机是显示屏）、room 整间房；disc 碟面、case 盒子只有 CD 那边有；hifi 功放、音箱一起看；free 自己转的 */
export type View = 'auto' | 'low' | 'top' | 'needle' | 'disc' | 'case' | 'hifi' | 'room' | 'free';
export interface StageState {
  T: number; /** 手里的封套背面朝前 */ rear: boolean; busy: boolean; auto: boolean; sideIndex: number; disc: number; gate: boolean; gatefold: boolean; power: boolean; motor: boolean; speed: Rpm; want: Rpm; rpm: number;
  cueUp: boolean; down: boolean; atRest: boolean; moving: boolean; overDisc: boolean; spot: NeedleSpot; plays: number[]; view: View; message: string; held: boolean; dark: boolean; glow: boolean; table: TurntableSpec; /** 房间和桌面的布置，换的时候是新的那套 */ room: RoomSpec; /** 新布置还在下载 */ arranging: boolean; /** CD 机：仓门开着；正在读目录；正在翻歌词本 */ open?: boolean; reading?: boolean; book?: boolean; /** CD 机：重复这一首或整张；随机 */ again?: Again; mix?: boolean; volume: number; hour: number; tube: boolean; /** 小窗该露面：唱针底下的、或者正要落到的那首由它放 */ screen: boolean; /** 小窗的视频还没放出来 */ waiting: DeckAudio['waiting']; /** 唱针底下这首什么都没有；next：待会儿去下一首 */ hush: { next: boolean } | null; /** 还没问过要不要 YouTube，这首又有整首：over 试听放完了在等，none 根本没有试听 */ offer: { track: number; over: boolean; none: boolean } | null; /** 试听放到第几秒、一共几秒 */ clip: { at: number; len: number } | null; /** 唱针底下的，或者正要落到的是第几首 */ aim: number; /** 后面还有没有下一首 */ more: boolean; /** 房间和唱机都搬好了 */ staged: boolean; /** 声音没跟上，唱针在等它缓冲 */ buffering: boolean; /** 留声机（或换回来的那台）还在下载 */ fetching: boolean;
}
/** 下一步该碰哪里：给提示点用 */
export type Cue = 'pull' | 'take' | 'seat' | 'change' | 'start' | 'speed' | 'arm' | 'lever' | 'lift' | 'flip' | 'swap' | 'store' | /* 下面几个是 CD 的：打开盒子、关上仓门、播放、接着放 */ 'open' | 'shut' | 'play' | 'resume';
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

/** 反射环境从这一点拍：唱盘上方 */
const AT = new THREE.Vector3(0.4, 1.7, 0.4);
/** 两指平移时，看着的地方不出这一块：桌面左右到音箱，上到墙上的收藏 */
const SIGHT = new THREE.Box3(new THREE.Vector3(-5.5, 0.3, -2.8), new THREE.Vector3(6.5, 6, 2.6));
/** 内袋平时露出一点边 */
const PEEK = 0.077, /** 开窗纸袋里的只露一线，标芯才对着圆窗 */ SLIT = 0.04;
/** 手里正拖着什么、从哪儿开始拖的 */
export interface Grip { id: string; x: number; y: number; T: number; yaw: number; pitch: number; moved: boolean; dp: number; gate: number; off: number; /** 抽的时候：从哪一步开始、已经抽出几成、往哪边抽 */ base: number; a0: number; dir: number; /** 抓起唱片时它已经偏了多少 */ sx: number; sy: number; /** 手指此刻在哪、抓的时候镜头在哪 */ px: number; py: number; cx: number }
export class Stage {
  readonly deck = this.engine(); readonly audio = this.sound();
  protected r: THREE.WebGLRenderer; protected scene = new THREE.Scene(); protected cam = new THREE.PerspectiveCamera(34, 1, 0.05, 60); protected ctl: OrbitControls; protected rig: TurntableRig;
  protected sleeve?: THREE.Group; protected inner?: THREE.Group; /** 套装里每张碟的内袋，inner 是正在用的那张 */ protected bags: THREE.Group[] = []; protected peek: number[] = []; protected record?: THREE.Group; protected grooves: GrooveMap[] = [];
  protected album?: Album; protected pressing?: Pressing;
  protected T = 0; protected Tgoal = 0; protected flip = 0; protected flipGoal = 0; protected gate = 0; protected gateGoal = 0; protected yaw = 0; protected pitchA = 0; protected yawGoal = 0; protected pitchGoal = 0;
  protected discIndex = 0; protected side = 0; protected power = true; auto = false; protected autoRun = 0; view: View = 'auto'; protected message = ''; protected msgT = 0;
  protected raf = 0; protected last = 0; protected subs = new Set<(s: StageState) => void>(); protected emitT = 0; protected dead = false; protected loadId = 0; protected ro: ResizeObserver;
  protected drag: Grip | null = null; protected hitX = 0; protected shift = new THREE.Vector2(); protected tapDeck = false; protected ray = new THREE.Raycaster(); protected camGoal = { p: new THREE.Vector3(), t: new THREE.Vector3() }; protected camInit = false;

  constructor(protected el: HTMLElement) {
    const r = this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.autoUpdate = false; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = GRADE; r.toneMappingExposure = 1.22; el.append(this.panes.el, r.domElement);
    this.room(); r.localClippingEnabled = true; this.spec = this.stock(this.place); this.audio.volume = savedVolume(); this.rig = this.make(this.spec); this.scene.add(this.rig.root); this.hifi = this.wire(buildHifi(this.place)); this.lay(this.rig); this.tune();
    this.staged = Promise.allSettled([this.ready, this.rig.ready, this.hifi.ready]).then(() => Promise.race([laid(), wait(6000)])).then(() => new Promise<void>(ok => { requestAnimationFrame(() => requestAnimationFrame(() => ok())); setTimeout(ok, 1500); })).then(() => { this.shownUp = true; if (!this.dead) this.emit(); });
    this.ctl = new OrbitControls(this.cam, r.domElement); this.ctl.enableDamping = true; this.ctl.enablePan = false; this.ctl.minDistance = 1.4; this.ctl.maxDistance = 21; this.ctl.maxPolarAngle = 1.5; this.ctl.enabled = false;
    this.deck.onDrop = () => { this.audio.needleDrop(); if (/runOut|locked/.test(this.deck.spot.zone)) this.sayWay(true); }; this.audio.onError = () => this.say(L('有音频没能加载', 'Some audio could not be loaded')); this.audio.onShut = () => this.say(L('浏览器要点一下才肯出声：点一下画面', 'Your browser needs a tap before it plays sound: tap anywhere'));
    const d = r.domElement; d.style.touchAction = 'none'; d.addEventListener('pointerdown', this.onDown, { capture: true }); d.addEventListener('pointermove', this.onMove); for (const n of ['pointerdown', 'pointermove'] as const) d.addEventListener(n, this.stir); addEventListener('keydown', this.stir); d.addEventListener('pointerleave', () => { if (!this.drag) this.setHover('', 0, 0); }); d.addEventListener('wheel', () => { if (this.view !== 'free') this.setView('free'); }, { capture: true, passive: true }); addEventListener('pointercancel', this.onUp); addEventListener('pointerup', this.onUp);
    this.ro = new ResizeObserver(() => { this.resize(); this.frozen = 0; this.stir(); }); this.ro.observe(el); this.resize(); this.raf = requestAnimationFrame(this.frame); document.addEventListener('visibilitychange', this.hide);
    d.addEventListener('webglcontextlost', () => { const f = () => { if (this.dead || !r.getContext().isContextLost()) return; if (document.hidden) setTimeout(f, 3000); else this.say(L('画面被系统收走了，刷新一下就好', 'Your device dropped the 3D view. Reload the page to get it back'), 60); }; setTimeout(f, 4000); }); d.addEventListener('webglcontextrestored', this.redo);
  }
  /** 手机切去别的应用再回来，显存可能被系统清掉了：模型和贴图会自己重传，拍出来的反射、影子要重拍 */
  protected redo = () => { if (this.dead) return; this.pm = undefined; this.envRT = undefined; this.message = ''; this.cast = []; this.frozen = 0; this.resize(); this.mood(); this.reflect(true); this.stir(); this.emit(); };

  /** 下面几个是这台机器特有的，CD 机各有自己的一份（`src/cd/stage.ts`）。造房间时就要用，里面别碰子类的字段 */
  protected engine() { return new Deck(); }
  protected sound() { return new DeckAudio(); }
  protected stock(room: RoomSpec): TurntableSpec { return turntable(room.deck); }
  protected make(s: TurntableSpec): TurntableRig { return buildTurntable(s); }
  protected casing(a: Album, p: Pressing, bare: boolean, back?: HTMLImageElement): THREE.Group { return buildSleeve(a, p, p.bare ? undefined : this.cover, back, !!p.bagUrl || !!bagged(a, p, bare)); }
  protected spec: TurntableSpec; protected dark = 0; protected darkGoal = 0; 
  protected tune() { const s = this.spec, d = this.deck; d.up = s.up; d.brake = s.down; d.autoReturn = s.autoReturn; d.autoStart = s.autoPlay; if (!s.speeds.includes(d.speed)) d.speed = s.speeds[0]; }
  /** 唱机跟着场景走；它放不了的转速，另搬一台留声机来 */
  fitting(rpm: Rpm, room = this.place): TurntableSpec { const own = this.stock(room); return own.speeds.includes(rpm) ? own : turntable('horn'); }
  protected get fits() { return this.spec.speeds.includes(this.plate!.rpm); }
  /** 下载一台唱机，先不摆出来 */
  protected async bring(s: TurntableSpec): Promise<TurntableRig> { const rig = this.make(s); try { await rig.ready; await Promise.race([laid(), wait(6000)]); return rig; } catch (e) { disposeTree(rig.root); throw e; } }
  /** 摆上桌，换掉原来那台。唱盘、唱臂转到哪、放到哪都接着原来的 */
  protected mount(s: TurntableSpec, rig: TurntableRig) { this.setHover('', 0, 0); disposeTree(this.rig.root); this.spec = s; this.rig = rig; this.scene.add(rig.root); this.lay(rig); this.tune(); this.emit(); }
  /** 换成放得了这张的唱机，新的下载好之前旧的先留在桌上 */
  protected async fit() {
    const turn = ++this.turn, r = this.plate!.rpm, s = this.fitting(r); this.changing = s !== this.spec; if (!this.changing) return; this.emit(); let rig: TurntableRig;
    try { rig = await this.bring(s); } catch { if (turn === this.turn && !this.dead) { this.changing = false; this.say(L(`${deckName(s)}没下载下来，再点一下试试`, `The ${deckName(s)} did not download. Tap to try again.`)); } return; }
    if (this.dead || turn !== this.turn) { disposeTree(rig.root); return; } this.changing = false; this.mount(s, rig); this.deck.speed = r;
  }
  protected turn = 0; protected changing = false;
  toggleDark() { this.darkGoal = this.darkGoal ? 0 : 1; }
  /** 点房间里的灯：关了灯就打开；夜里是关灯；白天是把灯点亮 */
  protected bulb = 0; protected bulbGoal = 0; 
  toggleLamp() { this.audio.click(); if (this.darkGoal) this.darkGoal = 0; else if (this.light.lamp > 0.5) this.darkGoal = 1; else this.bulbGoal = this.bulbGoal ? 0 : 1; }
  /** 点了柜子里的唱片 */
  onShelf?: () => void;

  // ---------- 房间 ----------
  /** 现在这套布置；newPlace 是正在下载的那套 */
  protected place: RoomSpec = savedRoom(); protected newPlace?: RoomSpec; protected spots = roomSpots(this.place); protected shun = shy(this.place);
  /** 换布置时灯先暗下去，暗到看不见了再换，换好再亮起来 */
  protected dim = 0; protected dimGoal = 0;
  /** 换一套房间，唱机跟着换。唱片、正在放的歌都不动，针在哪还在哪 */
  async setRoom(id: string): Promise<void> {
    const r = ROOMS.find(x => x.id === id); if (!r) return; saveRoom(id); if (r === (this.newPlace ?? this.place)) return; this.newPlace = r === this.place ? undefined : r; this.emit(); if (!this.newPlace) return;
    // 房间、音响、唱机都先在后台备好，灯一暗就一次换齐，不让人在黑屋里等
    const want = () => this.fitting(this.plate?.rpm ?? 33, r), off = () => this.dead || this.newPlace !== r; let m: Room | undefined, h: Hifi | undefined, g: { s: TurntableSpec; rig: TurntableRig } | undefined;
    const drop = () => { m?.dispose(); if (h) disposeTree(h.root); if (g) disposeTree(g.rig.root); }, bring = async () => { const s = want(); if (g?.s === s || s === this.spec) return; if (g) disposeTree(g.rig.root); g = undefined; g = { s, rig: await this.bring(s) }; };
    try {
      await Promise.all([loadRoom(this.stain, r).then(x => { m = x; }), this.ready, bring()]); h = buildHifi(r); await Promise.race([Promise.all([laid(), h.ready.catch(() => {})]), wait(6000)]);
      if (!off()) { this.dimGoal = 1; while (!this.calm && !this.debug && this.dim < 0.96 && !this.dead) await wait(16); while (this.changing && !this.dead) await wait(40); /* 等的时候又换了转速不一样的唱片 */ await bring(); }
    } catch (e) { console.warn('房间没能加载', e); drop(); if (this.newPlace === r && !this.dead) { this.dimGoal = 0; this.newPlace = undefined; saveRoom(this.place.id); this.say(L('这套布置没下载下来，先用原来的', 'That room did not download. Keeping the current one.')); this.emit(); } return; }
    if (off()) { if (!this.newPlace) this.dimGoal = 0; return drop(); }
    this.space?.dispose(); this.space = m; this.place = r; this.wall.dress(m!, r); this.newPlace = undefined; this.spots = roomSpots(r); this.shun = shy(r); this.hour = this.hourGoal = this.now(); this.scene.add(m!.root);
    disposeTree(this.hifi.root); this.hifi = this.wire(h!); if (g && g.s === want() && g.s !== this.spec) this.mount(g.s, g.rig); else if (g) disposeTree(g.rig.root);
    this.cast = []; this.nearAge = 9; this.dimGoal = 0; this.mood(); this.reflect(true); this.emit();
  }
  /** 有的房间永远是晚上 */
  protected now() { return this.place.night ? 21.5 : hourNow(); }
  protected stain = new Stain(); protected space?: Room;
  /** 墙上挂着的收藏。seek：存下来的封面地址打不开时去找一张 */
  /** 贴不进 3D 的封面垫在画布后面 */
  protected panes = new Panes(o => { this.stain.on(o); this.stir(); });
  readonly wall = new Wall(x => this.seekCover?.(x) ?? Promise.resolve(undefined), () => { this.stir(); }, this.panes); seekCover?: (x: ShelfItem) => Promise<string | undefined>; onWall?: (x: ShelfItem) => void;
  /** 房间没下载完之前不开场；下载不了就只剩一块素桌面 */
  protected ready = loadRoom(this.stain, this.place).then(m => { if (this.dead) return; this.space = m; this.wall.dress(m, this.place); this.cast = []; this.scene.add(m.root); this.mood(); this.reflect(true); }, e => { console.warn('房间没能加载', e); const t = new THREE.Mesh(new THREE.PlaneGeometry(44, 26), new THREE.MeshStandardMaterial({ color: '#cdb491', roughness: 0.6 })); t.rotation.x = -Math.PI / 2; t.position.z = WALL_Z + 13; t.receiveShadow = true; this.scene.add(t); });
  /** 房间、唱机、音箱、钟连同贴图都摆好，先画过一帧，才拉开幕布；贴图迟迟不来就不等了 */
  protected staged = Promise.resolve(); protected shownUp = false;
  protected room() {
    const s = this.scene; s.background = new THREE.Color('#dddbd5');
    const k = this.key; k.castShadow = true; k.shadow.mapSize.set(2048, 2048); Object.assign(k.shadow.camera, { left: -10.4, right: 10.4, top: 7, bottom: -8, near: 1, far: 26 }); k.shadow.radius = 5; k.shadow.bias = -0.0009; k.shadow.normalBias = 0.016;
    this.spot.position.set(3.5, 7, -1.5); this.spot.target.position.set(0.6, 1, 0); s.add(k, this.hemi, this.fill, this.spot, this.spot.target, this.wall.root); this.mood(); this.reflect(true);
  }
  protected key = new THREE.DirectionalLight(); protected hemi = new THREE.HemisphereLight('#dfe9e4', '#9a8f84'); protected fill = new THREE.DirectionalLight(); protected spot = new THREE.SpotLight('#ffeedb', 0, 16, 0.55, 0.9, 1.7);
  protected hour = this.now(); protected hourGoal = this.hour; protected light: Light = daylight(this.hour); protected lit = this.hour; protected soft = false;
  protected env = new THREE.Scene(); protected pm?: THREE.PMREMGenerator; protected envRT?: THREE.WebGLRenderTarget; protected envHour = 0; protected envAge = 0; protected envBulb = 0;
  /** 反射环境：窗、天花板、灯，黑胶的高光全靠它。重画一次约等于画两帧，所以时间走出一小段、又隔了 10 帧以上才换；慢机器上自然换得更稀 */
  protected reflect(now = false) {
    const gap = Math.abs(hourGap(this.envHour, this.hour)); this.envAge++; if (!now && (this.envAge < 10 || Math.abs(this.bulb + this.dark + this.dim - this.envBulb) < 0.25) && (gap < 0.08 || this.envAge < 10 || (this.hour !== this.hourGoal && gap < 0.4))) return; this.envBulb = this.bulb + this.dark + this.dim; this.envHour = this.hour; this.envAge = 0;
    const l = this.light, e = this.env, v = l.level, box = (x: number, y: number, z: number, w: number, h: number, k: number, c: THREE.ColorRepresentation) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(AT); e.add(m); };
    this.space?.mirror.removeFromParent(); disposeTree(e); e.clear(); e.background = new THREE.Color('#2a2a29').multiplyScalar(v); if (this.space) { e.add(this.space.mirror); this.space.expose(3.2); } else box(-7, 6, 3, 4, 7, l.winI, l.win);
    // 两块补光板，像拍产品照那样把金属边缘勾出来；平时看不见
    box(7, 8, -2.6, 5, 1.2, 4 * (1 - l.lamp) * v, '#e6eeff'); box(3, 8.5, 9, 7, 1.6, 1.6 * v, '#ffe9cf');
    this.pm ??= new THREE.PMREMGenerator(this.r); const old = this.envRT; this.envRT = this.pm.fromScene(e, 0.01, 0.1, 60, { position: AT }); this.scene.environment = this.envRT.texture; old?.dispose(); this.space?.expose(1);
  }

  // ---------- 装载 ----------
  /** spare：版本自己的封面贴不上时改用的图，比如没有图片转发的静态托管 */
  async load(a: Album, p: Pressing, spare?: Promise<string | undefined>) {
    const id = ++this.loadId, swap = !!this.record; this.stopAuto(); if (swap) this.held = this.heldGoal = 0; this.album = a; this.pressing = p; this.T = this.Tgoal = 0; /* 新拿来的先在手里；正对着唱针、唱盘看的，镜头退回来 */ this.parked = false; this.laid = 0; if (this.view !== 'auto' && this.view !== 'room') this.setView('auto'); this.flip = this.flipGoal = 0; this.shift.set(0, 0); this.gate = this.gateGoal = 0; this.yaw = this.yawGoal = 0; this.discIndex = this.side = 0; this.cont = this.wish = false; this.told = ''; this.deck.ended = false; this.deck.groove = null; this.deck.motor = false; this.deck.armR = REST_R; this.deck.cueUp = true; this.deck.job = null; this.camInit = false; const fit = this.fit();
    const own = frontOf(a, p), pane = aloof(own) ? own : p.bagUrl, tex = [own, ...a.plain || p.bare ? [] : [a.coverUrl, a.spareUrl]].find(u => u && !aloof(u)), more = a.plain || p.bare || tex === a.spareUrl || aloof(a.spareUrl) ? undefined : a.spareUrl;
    const [art, rear, , , near] = await Promise.all([cover(tex, async () => more ?? (p.bare ? undefined : spare), pane ? 400 : undefined), cover(p.backUrl && large(p.backUrl), async () => p.backUrl, 0), this.staged, fit, pane && Promise.race([opens(pane), wait(2500)])]); if (id !== this.loadId || this.dead) return; this.cover = art.now; this.hind = rear.now && { u: p.backUrl!, i: rear.now }; this.photos = []; const shots = Promise.all(p.sides.map(s => pic(s.label))), put = (l: (HTMLImageElement | undefined)[]) => { this.photos = l; }, soon = await Promise.race([shots, wait(2500)]); if (id !== this.loadId || this.dead) return; if (Array.isArray(soon)) put(soon); else void shots.then(l => { if (id === this.loadId && !this.dead && l.some(Boolean)) { put(l); this.makeRecord(); } });
    const tint = () => { if (!this.cover || a.palette) return; const [, g] = canvas(48); g.drawImage(this.cover, 0, 0, 48, 48); try { a.palette = paletteFrom(g.getImageData(0, 0, 48, 48).data); } catch { /* 跨域图片读不了像素 */ } }; tint();
    await loadArtFont([a.title, a.artist, p.label, p.catno, p.country, p.look.text, ...p.sides.flatMap(s => s.tracks.map(t => t.title + (t.head ?? '')))].join('')); if (id !== this.loadId || this.dead) return;
    /* 真封面还在路上：画的那张上写明在加载 */ let due = !this.cover && (!!art.soon || !!pane && near === undefined); const wrap = this.rewrap = () => { const was = this.sleeve, own = frontOf(a, p), pane = aloof(own) ? own : p.bagUrl, s = this.sleeve = this.casing(due ? { ...a, due } as Album : a, p, !!this.cover || !!pane, this.hind?.u === p.backUrl ? this.hind?.i : undefined), put = (k: 'front' | 'rear', url?: string) => { const side = s.userData[k] as Side | undefined; this.panes.set(k, side && aloof(url) ? { ...side, url: url!, level: 3, tone: () => this.space?.tone(0, 5) ?? [1, 1, 1] } : undefined); }; put('front', pane); put('rear', p.backUrl ?? p.bagBack ?? p.bagUrl); this.pages(s); if (was) disposeTree(was); this.tag(s, 'sleeve'); this.scene.add(s); this.stain.on(s); };
    for (const o of this.bags) disposeTree(o); wrap();
    // 封面还在路上：先用自动画的开场，到了再换上
    const swapIn = (x: typeof art.soon, put: (i: HTMLImageElement) => void) => void x?.then(i => { if (!i || id !== this.loadId || this.dead) return; put(i); wrap(); this.makeRecord(); this.stir(); }); swapIn(art.soon, i => { due = false; this.cover = i; tint(); }); /* 到底没有，或者是垫在画布后面的那种图：那行字拿掉 */ if (due) void Promise.all([art.soon, pane && opens(pane)]).then(([i]) => { if (i || id !== this.loadId || this.dead || !due) return; due = false; wrap(); this.stir(); }); const hind = p.backUrl; swapIn(rear.soon, i => { this.hind = { u: hind!, i }; });
    const bag = this.bag(0); this.bags = Array.from({ length: bagsOf(p.sides.length, p.packaging === 'box') }, (_, i) => p.plates && i ? this.bag(i) : i ? bag.clone() : bag); this.peek = this.bags.map(() => 0); this.scene.add(...this.bags); for (const b of this.bags) this.stain.on(b); this.useBag(); this.makeRecord(); this.heldGoal = 1; /* 头一次进来，挂在墙上的也从墙上拿：等遮着的那层退了再动 */ if (!swap && !this.calm) { this.lodge(); if (this.berth) { this.held = 0; this.linger = 0.55; this.lodge(); } } if (swap) this.audio.take(); if (this.spec.id !== this.place.deck) this.sayFit();
  }
  protected rewrap?: () => void; /** 能贴进 3D 的封底照片，和它的地址 */ protected hind?: { u: string; i: HTMLImageElement };
  /** 换了当封面、封底的照片：封套换一只，别的不动。一开始装在纸袋里的，专辑的封面还没取过 */
  reface() {
    if (!this.sleeve) return; this.rewrap?.(); this.snap(); this.recut(); this.emit(); const a = this.album!, p = this.pressing!, id = this.loadId, u = frontOf(a, p), r = p.backUrl; if (r && !aloof(r) && this.hind?.u !== r) void pic(large(r)).then(i => i ?? pic(r)).then(i => { if (!i || id !== this.loadId || this.dead || p.backUrl !== r) return; this.hind = { u: r, i }; this.rewrap?.(); this.snap(); this.stir(); }); if (this.cover || !u || aloof(u)) return;
    void pic(u).then(i => { if (!i || id !== this.loadId || this.dead || frontOf(a, p) !== u) return; this.cover = i; this.rewrap?.(); this.snap(); this.stir(); });
  }
  /** 换了当标芯、折页的照片 */
  relabel() { this.tags(); this.pages(); this.recut(); }
  /** 照片重新裁过 */
  recut() { this.panes.recut(); this.stir(); }
  /** 手里的封套翻到正面或背面 */
  showFace(rear: boolean) { if (this.T < 0.05 && rear !== this.backward) this.turnSleeve(); this.stir(); }
  protected get backward() { return Math.abs(Math.round(this.yawGoal / Math.PI)) % 2 === 1; }
  protected sayFit() { const r = rpmText(this.plate!.rpm); const n = deckName(this.fitting(this.plate!.rpm)); this.say(L(`唱片是 ${r} 转，先换上${n}`, `${r} rpm record: using the ${n}`)); }
  protected cover?: HTMLImageElement; protected photos: (HTMLImageElement | undefined)[] = [];
  /** 手里这张碟：套装里大小转速不一样的，每张是自己的 */
  protected get plate() { const p = this.pressing, r = p?.sides[this.side]?.rpm; if (!p || !p.plates && !r) return p; if (this.cut?.p !== p || this.cut.i !== this.side) { const d = discOf(p, this.discIndex); this.cut = { p, i: this.side, v: r && r !== d.rpm ? { ...d, rpm: r } : d }; } return this.cut.v; }
  protected cut?: { p: Pressing; i: number; v: Pressing };
  /** 第 n 面的声槽 */
  protected groove(n: number) { const p = this.pressing!, d = discOf(p, n >> 1); return buildGroove(p.sides[n] ?? { name: '', tracks: [] }, d.size, d.shape, d.inch); }
  protected get lip() { return this.sleeve?.userData.die ? SLIT : PEEK; }
  protected get slot() { return Math.min(this.discIndex, this.bags.length - 1); }
  protected useBag() {
    // 装它的那只内袋大小不对（最后一只要顶后面好几张），换一只合适的
    const R = dimsOf(this.plate!).far, was = this.bags[this.slot]; if (Math.abs(was.userData.r - R) > 0.01) { const b = this.bags[this.slot] = this.bag(this.discIndex); b.position.copy(was.position); b.quaternion.copy(was.quaternion); this.scene.remove(was); this.scene.add(b); this.stain.on(b); }
    this.inner = this.bags[this.slot]; this.bags.forEach((b, i) => this.tag(b, b === this.inner ? 'inner' : 'mate' + i)); }
  protected bag(i: number) { const d = discOf(this.pressing!, i), b = buildInner(d, this.album!); b.userData.r = dimsOf(d).far; return b; }
  protected tag(o: THREE.Object3D, id: string) { o.traverse(n => { n.userData.hit = id; }); }
  protected makeRecord() {
    this.stir();
    if (this.record) disposeTree(this.record); const p = this.pressing!, a = this.album!;
    this.grooves = p.sides.map((_, i) => this.groove(i)); const g = (i: number) => this.grooves[i] ?? this.groove(i);
    this.record = this.disc(a, [g(this.discIndex * 2), g(this.discIndex * 2 + 1)]); this.tag(this.record, 'disc'); this.stain.on(this.record, true); this.scene.add(this.record); this.tags(); this.snap();
  }
  /** 刚换上的封套和唱片马上摆到现在该在的地方：等下一帧才摆的话，这中间按下去会点不着 */
  protected snap() { if (!this.sleeve || !this.record) return; this.lodgeAll(this.laid, 0); for (const o of [this.sleeve, ...this.bags, this.record]) o.updateMatrixWorld(true); }
  protected disc(a: Album, g: [GrooveMap, GrooveMap]) { return buildRecord(a, this.plate!, this.discIndex, g, this.cover, this.photos); }
  /** 折门封套里面的照片，一张分给左右两面 */
  protected pages(s = this.sleeve) { const u = this.pressing?.gateUrl; for (const k of [0, 1] as const) { const t = s?.userData['gate' + k] as Side | undefined; this.panes.set('gate' + k, t && aloof(u) ? { ...t, url: u!, level: 3, half: k, behind: ['front'], tone: () => this.space?.tone(0, 5) ?? [1, 1, 1] } : undefined); } }
  /** 这张碟两面的真标芯照片 */
  protected tags() { const l = this.record?.userData.tags as (Side | undefined)[] | undefined; for (const k of [0, 1]) { const t = l?.[k], u = this.pressing?.labels?.[this.discIndex * 2 + k]; this.panes.set('label' + k, t && aloof(u) ? { ...t, url: u!, level: 4, round: true, behind: ['front', 'rear', 'gate1'], tone: () => this.space?.tone(0, 5) ?? [1, 1, 1] } : undefined); } }
  protected seat() {
    const p = this.pressing!, n = this.side, s = p.sides[n]; this.deck.ended = false; this.deck.groove = this.grooves[this.side] ?? null; this.deck.spin = p.spin;
    this.audio.loadSide(s ?? null, (i, d) => { s.tracks[i].audioDuration = d; if (p !== this.pressing) return; const g = this.grooves[n] = this.groove(n); if (this.T > 2.98 && n === this.side) this.deck.groove = g; });
  }
  setTrackAudio(side: number, track: number, url: string, clip = false) { this.give([{ side, track, url, clip }]); }
  /** 一起换上几首的声音 */
  give(l: { side: number; track: number; url: string; clip: boolean; other?: Track['other'] }[]) { let here = false; for (const x of l) { const t = this.pressing?.sides[x.side]?.tracks[x.track]; if (!t) continue; t.audioUrl = x.url; t.clip = x.clip; t.other = x.other; t.audioFrom = t.audioDuration = undefined; here ||= x.side === this.side; } if (here && this.T > 2.98) this.seat(); }
  /** 换掉这首的整首视频，不给就是拿掉；唱针正好在它上面，就从头放换上的 */
  link(side: number, track: number, video?: { id: string; len: number }) {
    const p = this.pressing, t = p?.sides[side]?.tracks[track], a = this.audio, d = this.deck; if (!p || !t) return; const on = this.T > 2.98 && side === this.side, here = on && !!d.groove && !d.atRest && a.ahead(d) === track;
    t.video = video && { ...video, len: video.len || t.duration }; t.audioDuration = undefined; this.told = ''; if (on) a.relay(); else this.grooves[side] = this.groove(side);
    if (here) { const r = radiusFor(d.groove!, track, 0); if (d.job) d.job.r = r; else if (!d.held) d.armR = r; a.anchor(track, 0); } this.emit();
  }
  protected get songs() { return this.pressing?.sides[this.side]?.tracks ?? []; }
  /** 要不要用 YouTube 放整首；不要就一首首试听接着放 */
  setOffer(v: boolean) {
    const a = this.audio, d = this.deck; if (a.offer === v) return; const i = a.ahead(d), u = a.heard(d), was = a.over, song = a.takes(this.songs[i]), t0 = d.spot.time; a.offer = v; if (!v) a.lead = false;
    for (const t of this.pressing?.sides.flatMap(s => s.tracks) ?? []) if (t.video) t.audioDuration = undefined; a.relay();
    if (d.groove && !v && was >= 0) this.nextTrack(); else if (d.groove && !d.job && u && !v) { d.armR = radiusFor(d.groove, i, u.at); a.anchor(i, 0); } else if (d.groove && v && !song && d.spot.track === i && a.takes(this.songs[i])) { d.armR = radiusFor(d.groove, i, u?.at ?? t0); a.anchor(i, 0); } this.emit();
  }
  /** 刚同意用 YouTube：小窗开好以后，正放着的从唱针底下接过去，试听放完在等的就落针接着放 */
  goOn() { this.wish = this.offered >= 0; }
  protected wish = false;
  protected takeOver(i: number, at: number, going: boolean) {
    const a = this.audio, d = this.deck; this.stopAuto(); this.unlock(); a.lead = true; a.over = -1; a.tube!.begin(this.songs[i].video!.id, at, going);
    if (this.pressing && d.speed !== this.plate!.rpm) this.setSpeed(this.plate!.rpm); if (!d.motor) this.toggleMotor(); d.moveTo(radiusFor(d.groove!, i, at), true); this.emit();
  }
  /** 能接着放整首的是第几首：唱针底下的，或者正要落到的；没有是 -1 */
  protected get offered() { const a = this.audio, d = this.deck, i = this.T < 2.98 || d.held || d.atRest && !d.job ? -1 : a.ahead(d), t = this.songs[i]; return a.takes(t) && !a.viaTube(t) ? i : -1; }
  protected choice() { const i = this.offered; return i < 0 ? null : { track: i, over: this.audio.over === i, none: !this.songs[i].audioUrl }; }
  /** 有没有声音可放；整张都没有的话不分，照样一首首走 */
  protected plays = (t: Track) => this.audio.sounds(t) || !this.pressing!.sides.some(s => s.tracks.some(x => this.audio.sounds(x)));
  /** 这一面第 i 首往后，下一首放得出声的；没有是 -1 */
  protected after(i: number) { return i < 0 ? -1 : this.songs.findIndex((t, k) => k > i && this.plays(t)); }
  /** 下一首放得出声的；这一面没有了就接下一面 */
  nextTrack() { const i = this.after(this.audio.ahead(this.deck)), n = this.onward; if (i >= 0) { this.stopAuto(); this.cueTrack(i); } else if (n >= 0) void this.playAt(n, Math.max(0, this.pressing!.sides[n].tracks.findIndex(this.plays))); }
  /** 上一首；放了几秒以后按，是这首从头来 */
  prevTrack() { const a = this.audio, d = this.deck, n = this.songs.length; if (!d.groove || !n) return; const i = a.ahead(d), k = i < 0 ? n : i, t = a.heard(d)?.at ?? d.spot.time; this.stopAuto(); this.cueTrack(d.down && i >= 0 && t > 3 && this.plays(this.songs[i]) ? i : Math.max(0, this.songs.slice(0, k).map(this.plays).lastIndexOf(true))); }
  /** 接着放：抬着就落下，唱片还没上就一路放好 */
  resume() { this.stir(); const d = this.deck; if (!this.record) return; if (this.T < 3 || d.atRest || !d.overDisc) { if (!this.auto) void this.autoplay(); return; } this.unlock(); if (!d.motor) this.toggleMotor(); if (d.cueUp && !d.job) this.toggleCue(); }
  /** 停在原处：抬起唱针，唱盘照转 */
  pause() { const d = this.deck; if (this.T < 3 || d.atRest) this.stopAuto(); else if (!d.cueUp || d.job) { this.stopAuto(); d.setCue(true); } }
  /** 这个视频放不了；要另外说一句的就把话给回来 */
  onFail?: (id: string) => string | undefined;
  /** 这首不用它的视频了：放不了，或者等不到、听的人要先听试听（tired） */
  protected noVideo(id: string, wanted: boolean, tired = false) {
    const a = this.audio, d = this.deck, i = a.ahead(d), t = this.songs[i], mine = t?.video?.id === id; for (const x of this.pressing?.sides.flatMap(s => s.tracks) ?? []) if (x.video?.id === id) x.video = x.audioDuration = undefined; const note = tired ? undefined : this.onFail?.(id); a.relay(); if (!mine || !wanted || !d.groove) return note ? this.say(note, 6) : this.emit();
    // 正要放它，才发现放不了：回到开头放试听；连试听都没有，往下由 mute 说清楚再去下一首
    const r = radiusFor(d.groove, i, 0); if (t.audioUrl) { this.told = this.spotKey(i); this.say(tired ? L('这首先放 30 秒试听', 'Playing the 30-second preview of this one') : L('这首的视频放不了，换成 30 秒试听', 'That video is not available. Playing the 30-second preview.'), 4.5); } if (note) this.say(note, 6); if (d.job) d.job.r = r; else { d.armR = r; a.anchor(i, 0); } this.emit();
  }
  /** 视频一直不开始：这首先听试听，下一首照样放整首 */
  spare() { const t = this.songs[this.audio.ahead(this.deck)]; if (t?.video && t.audioUrl) this.noVideo(t.video.id, true, true); }
  /** 在 box 里开放整首的小窗；给空的就关掉 */
  setTube(box: HTMLElement | null) {
    const now = box && this.wish ? this.offered : -1, over = this.audio.over === now, from = now < 0 ? 0 : this.audio.resume(now); if (box) this.wish = false; this.audio.tube?.dispose(); this.audio.lead = false;
    this.audio.tube = box ? new Tube(box, {
      fail: (id, wanted) => this.noVideo(id, wanted),
      dead: () => { this.setTube(null); this.setOffer(false); this.say(L('连不上 YouTube，先放 30 秒试听', 'Could not reach YouTube, using 30-second previews')); },
      paused: () => this.deck.setCue(true),
      // 在小窗里按了播放：视频不停，唱臂自己赶过去
      pressed: (id, at) => { const i = this.songs.findIndex(t => t.video?.id === id); if (this.T < 2.98 || !this.deck.groove || i < 0) return false; this.takeOver(i, at, true); return true; },
    }) : undefined; if (now >= 0 && over) this.takeOver(now, from, false); this.emit();
  }
  /** 整面换成一个文件：每首从哪一秒开始已经写在曲目上了，这里重排沟槽、换上声音 */
  relay(side: number) { this.grooves[side] = this.groove(side); if (this.T > 2.98 && side === this.side) this.seat(); }

  // ---------- 操作 ----------
  say(m: string, sec = 3.2) { this.message = m; this.msgT = sec; this.emit(); }
  /** 说过“只有试听”的是哪首 */
  protected told = ''; protected spotKey = (i: number) => `${this.side}/${i}`;
  /** 唱针底下这首放不出整首时，说清楚：只有试听的说一声；什么都没有的，停几秒让人看明白，再去下一首 */
  protected mute = 0; protected hush: StageState['hush'] = null;
  protected explain(dt: number) {
    const d = this.deck, a = this.audio, i = d.spot.track, t = this.T >= 3 && d.down && d.playing ? this.songs[i] : undefined; if (!t || a.sounds(t)) { this.mute = 0; this.hush = null; }
    if (!t) return; const all = this.pressing!.sides.flatMap(s => s.tracks);
    if (!a.sounds(t)) { const next = all.some(x => a.sounds(x)) && (this.after(i) >= 0 || this.cont && this.onward >= 0); if (!this.hush || this.hush.next !== next) { this.hush = { next }; this.emit(); } if (next && (this.mute += dt) > 3.6) { this.mute = 0; this.nextTrack(); } return; }
    if (!t.clip || !a.offer || a.takes(t)) return; const mixed = all.some(x => a.takes(x) || x.audioUrl && !x.clip), key = mixed ? this.spotKey(i) : 'all'; if (this.told === key) return; this.told = key;
    this.say(!mixed ? M('这张没有整首，每首放 30 秒试听', 'No full songs for this record, only 30-second previews', '这张没有整首，每首放 30 秒试听', 'No full songs for this CD, only 30-second previews') : this.after(i) >= 0 || this.onward >= 0 ? L('这首只有 30 秒试听，不想听可以跳到下一首', 'Only a 30-second preview for this one. You can skip to the next.') : L('这首只有 30 秒试听', 'Only a 30-second preview for this one'), 4.5);
  }
  /** 声音要等第一次点击才能启动；那时唱片已经在盘上的话，补装这一面的音频 */
  unlock() { if (this.audio.unlock() && this.T > 2.98) this.seat(); }
  protected get needleClear() { return this.deck.atRest || !this.deck.overDisc; }
  goto(T: number) {
    if (this.T > 2.5 && T < 2.98 && !this.needleClear) { this.deck.park(); this.say(L('先等唱臂归位', 'Wait for the arm to return')); return false; }
    if (this.roaming) this.setView('auto');
    if (this.Tgoal === 3 && T < 3) { this.deck.motor = false; this.deck.groove = null; this.audio.loadSide(null, () => {}); }
    if (T > 0) { this.gateGoal = 0; this.yawGoal = 0; this.pitchGoal = 0; }
    this.Tgoal = T; return true;
  }
  toggleGate() { if (this.T < 0.05) { this.gateGoal = this.gateGoal ? 0 : 1; this.yawGoal = 0; this.pitchGoal = 0; } }
  turnSleeve() { this.gateGoal = 0; this.yawGoal = Math.round(this.yawGoal / Math.PI) % 2 ? 0 : Math.PI; this.pitchGoal = 0; }
  flipDisc() {
    if (this.T < 1.9 || this.flip !== this.flipGoal) return false;
    if (this.T > 2.5) { if (!this.needleClear) { this.deck.park(); this.say(L('先等唱臂归位再翻面', 'Wait for the arm to return before flipping')); return false; } if (this.deck.rpm > 0) this.deck.motor = false; this.deck.groove = null; /* 上一面的声音也收起来，不然它晚到的长度会把槽又换回上一面 */ this.audio.loadSide(null, () => {}); }
    this.flipGoal += Math.PI; this.faceUp(); return true;
  }
  /** 点唱片：在手里直接翻；在盘上等停稳了再翻 */
  async turnOver() {
    if (this.T < 2.5) { this.flipDisc(); return; } if (!this.needleClear) { this.flipDisc(); return; }
    this.cont = false; const { until } = this.script(); if (!await this.still(until)) return; this.flipDisc(); if (await until(() => this.flip === this.flipGoal)) this.auto = false;
  }
  protected faceUp() { this.side = this.discIndex * 2 + Math.abs(Math.round(this.flipGoal / Math.PI) % 2); }
  pickDisc(i: number) { if (this.T > 0.02 || i === this.discIndex) return; this.discIndex = i; this.side = i * 2; this.flip = this.flipGoal = 0; this.useBag(); this.makeRecord(); }
  toggleMotor() { this.unlock(); this.audio.click(); this.rig.press('start'); if (!this.power) this.power = true; this.deck.motor = !this.deck.motor; }
  /** 手按了开关。全自动那台按一下就自己起臂、落针，再按一下收回去 */
  protected pressStart() {
    const d = this.deck; if (this.spec.autoPlay && this.T >= 3 && d.groove && this.fits) { if (d.motor) { this.stopAuto(); this.cont = false; this.audio.click(); this.rig.press('start'); d.goHome(); return; } if (d.atRest) { this.cueTrack(0); return; } }
    this.toggleMotor();
  }
  /** 台面上没有转速键的：换上哪张，皮带就挪到哪一格，或者开关就拨到哪一档 */
  protected shiftBelt() { const r = this.plate?.rpm; if (!this.spec.belt || !r || this.T < 2.98 || this.deck.speed === r || !this.fits) return; this.setSpeed(r); this.say(this.spec.belt === 'pulley' ? L(`皮带挪到 ${rpmText(r)} 转那一格了`, `Moved the belt to the ${rpmText(r)} step`) : L(`转速拨到 ${rpmText(r)} 了`, `Speed set to ${rpmText(r)}`)); }
  setSpeed(s: Rpm) { if (!this.spec.speeds.includes(s)) { this.say(L(`这台唱机没有 ${rpmText(s)} 转`, `This turntable has no ${rpmText(s)} rpm`)); return; } this.unlock(); this.audio.click(); this.rig.press(`rpm${s}`); this.deck.speed = s; }
  toggleCue() { this.unlock(); if (!this.deck.setCue(!this.deck.cueUp)) this.say(L('唱臂还没到唱片上方', 'The arm is not over the record yet')); }
  park() { this.deck.park(); }
  /** 停止：唱臂归位，唱盘停转 */
  stop() { this.stopAuto(); this.cont = false; this.deck.park(); this.deck.motor = false; }
  /** 从里往外放的那一面：唱臂要动的时候说一声该落哪儿；针落在了最外沿，再说一遍 */
  protected sayWay(again = false) { const g = this.deck.groove, k = `${this.loadId}/${this.side}`; if (!g || g.way < 0 || !again && this.wayTold === k) return; this.wayTold = k; this.say(L('这一面从里往外放，唱针落在里圈', 'This side plays from the inside out: the needle goes down at the inner edge'), 5); }
  protected wayTold = '';
  /** 抬臂、移到某一曲前的空槽、落下 */
  cueTrack(i: number) { this.unlock(); const g = this.deck.groove; if (!g) return; /* 这一面没有第 i 首就从头放 */ if (!g.bands[i]) i = 0; if (this.pressing && this.deck.speed !== this.plate!.rpm) this.setSpeed(this.plate!.rpm); if (!this.deck.motor) this.toggleMotor(); this.deck.moveTo(dropFor(g, i), true); this.sayWay(); }
  /** 换过去以后手里的东西就不好拿了的视角 */
  protected get roaming() { return this.view === 'free' || this.view === 'low'; }
  /** 换到看唱机的视角时，手里的唱片先靠墙放着，不挡在中间；回到“自动”再拿起来。自己转着看时不动它 */
  /** 能选的几个视角，按这个顺序列出来 */
  get views(): View[] { return ['auto', 'low', 'top', 'needle', 'hifi', 'room']; }
  /** 凑近了看一样东西：不点墙上的唱片，也不出提示 */
  protected get close(): boolean { return this.view === 'needle' || this.view === 'disc' || this.view === 'case'; }
  setView(v: View) {
    this.view = v; this.ctl.enabled = v === 'free' && !this.two; if (v !== 'free') this.parked = v !== 'auto';
    if (this.parked && this.T < 2.5 && this.record && v !== 'free') { this.gateGoal = this.yawGoal = this.pitchGoal = 0; if (!this.toldLay && !this.auto) { this.toldLay = true; this.say(M('唱片先靠墙放着，选“自动”再拿起来', 'Record set aside. Choose Auto to pick it up again', 'CD 先放在一边，选“自动”再拿起来', 'CD set aside. Choose Auto to pick it up again')); } } this.emit();
  }
  protected parked = false; protected laid = 0; protected toldLay = false;
  stopAuto() { this.auto = false; this.brisk = false; this.autoRun++; }
  /** 从当前状态一路自动做到落针，放完一面接着放下一面 */
  autoplay() { const l = this.pressing?.sides ?? [], i = l[this.side]?.tracks.length ? this.side : l.findIndex(s => s.tracks.length); /* 朝上的这面整面空白，就从第一面有声音的放起 */ const n = i < 0 ? this.side : i; return this.playAt(n, this.opener(n)); }
  /** 从头放时先放哪一首 */
  protected opener(_side: number) { return 0; }
  /** 自动播放时，一面放完自己接下一面；brisk：换碟时手脚快一点 */
  protected cont = false; protected contT = 0; protected brisk = false; /** 整套动作已经从头演示过一遍，往后手脚快一点 */ protected shown = false;
  protected script() { const run = ++this.autoRun, ok = () => run === this.autoRun && !this.dead; this.auto = true; this.brisk = false; return { ok, until: async (f: () => boolean) => { while (ok() && !f()) await wait(40); return ok(); } }; }
  /** 唱臂归位、唱盘停稳，才好拿唱片 */
  protected still(until: (f: () => boolean) => Promise<boolean>) { if (this.T > 2.5) { this.deck.park(); this.deck.motor = false; } return until(() => this.flip === this.flipGoal && (this.T <= 2.5 || (this.deck.atRest && this.deck.rpm < 3))); }
  /** 手里或盘上这张装回去，换套装里的另一张拿在手里 */
  protected async exchange(disc: number, until: (f: () => boolean) => Promise<boolean>) {
    if (!await this.still(until)) return false; this.brisk = true;
    for (const t of [2, 1, 0]) if (this.T > t) { this.goto(t); if (!await until(() => this.T <= t)) return false; await wait(100); if (!await until(() => true)) return false; }
    this.pickDisc(disc); await wait(300); return until(() => true);
  }
  /** 放第几面的第几首：该翻面就翻，该换碟就换，最后落针 */
  async playAt(side: number, track = 0, quick = false) {
    if (!this.record || !this.pressing) return; this.unlock(); this.cont = true; const here = side === this.side;
    if (here && this.T >= 3 && this.Tgoal === 3 && this.deck.groove && !this.deck.atRest) { this.stopAuto(); this.cueTrack(track); return; }
    if (!this.fits) { const load = this.loadId; this.sayFit(); await this.fit(); if (this.dead || load !== this.loadId || !this.fits) return; }
    const { ok, until } = this.script(), disc = side >> 1, was = this.view; this.brisk = this.shown || quick; const name = this.pressing!.sides[side]?.name ?? '';
    if (this.T > 2.5 && !here) { this.setView('auto'); this.say(CD ? L(`换第 ${name} 张`, `Changing to disc ${name}`) : disc === this.discIndex ? L(`翻到 ${name} 面`, `Flipping to side ${name}`) : L(`换到 ${name} 面那张`, `Changing to the disc with side ${name}`)); }
    if (disc !== this.discIndex && !await this.exchange(disc, until)) return;
    for (const t of [1, 2, 3]) {
      if (t === 3 && this.side !== side) { if (!await this.still(until)) return; this.flipDisc(); if (!await until(() => this.flip === this.flipGoal)) return; await wait(150); if (!ok()) return; }
      if (this.T < t - 0.001) { if (!this.goto(t) || !await until(() => this.T >= t)) return; await wait(this.brisk ? 120 : t === 3 ? 350 : 500); /* 停顿的时候被手打断了，就别再往下演 */ if (!ok()) return; }
    }
    const lag = this.brisk ? 250 : 900; this.brisk = false; if (!await until(() => !!this.deck.groove)) return;
    if (this.plate!.rpm !== this.deck.speed) { this.setSpeed(this.plate!.rpm); await wait(400); } if (!ok()) return; if (!this.deck.motor) { this.toggleMotor(); await wait(lag); } if (!ok()) return;
    // 声音还在路上：唱盘先转着，取到了再落针；等太久就不等了
    const t = this.pressing!.sides[side]?.tracks[track], late = performance.now() + (t?.full ? 60000 : 12000); if (!await until(() => !this.coming || !t || !!t.audioUrl || this.audio.viaTube(t) || performance.now() > late)) return;
    this.cueTrack(track); if (!await until(() => this.deck.down)) return; this.auto = false; this.shown = true; if (this.view === 'auto' && (was === 'top' || was === 'needle')) this.setView(was);
  }
  /** 试听或整首录音正在取 */
  get coming() { return this.audio.coming; }
  set coming(v: boolean) { this.audio.coming = v; }
  /** 套装里换一张，拿到手里为止 */
  async swap(disc: number) { this.cont = false; const { until } = this.script(); if (this.view !== 'auto') this.setView('auto'); if (!await this.exchange(disc, until)) return; for (const t of [1, 2]) { this.goto(t); if (!await until(() => this.T >= t)) return; await wait(150); if (!await until(() => true)) return; } this.auto = this.brisk = false; }
  /** 这一面后面还有哪一面能放；没有了是 -1 */
  protected get onward() { const l = this.pressing?.sides ?? []; for (let i = this.side + 1; i < l.length; i++) if (l[i].tracks.some(this.plays)) return i; return -1; }
  /** 自动播放：尾槽里转几圈，再接下一面；整套放完就停下 */
  protected carryOn(dt: number) { this.contT = this.cont && this.deck.ended && !this.auto && !this.deck.held ? this.contT + dt : 0; if (this.contT < 3.5) return; this.contT = 0; if (this.onward < 0) this.stop(); else this.nextTrack(); }
  /** 倒放时间轴：唱臂归位、停转、回到封套 */
  async putAway() {
    // 整张都放完了才收的：放回去以后打开柜子，挑下一张
    const done = this.deck.ended && this.onward < 0; this.cont = false; const { until } = this.script(); if (!await this.still(until)) return;
    for (const t of [2, 1, 0]) if (this.T > t) { this.goto(t); if (!await until(() => this.T <= t)) return; await wait(250); if (!await until(() => true)) return; } this.auto = false; if (done) this.onShelf?.();
  }

  /** 换唱片：1 是拿在手里，0 是已经放回去了。墙上有它的位置，就从那一格拿下来、挂回那一格；没有的从柜子里拿（画面下方），往身前让过桌沿 */
  protected held = 1; protected heldGoal = 1; protected berth?: Berth; protected linger = 0;
  /** 收藏变了、换了房间、换了横竖屏：手里这张在墙上还有没有位置 */
  protected lodge() { const a = this.album, p = this.pressing, k = a && p && this.record ? `${homeOf(a.source)}/${a.id}/${p.id}` : ''; this.berth = k ? this.wall.berth(k) : undefined; this.wall.take(this.berth && this.held > 0 ? k : ''); }
  /** 从手里到墙上那一格的半路上：k 是 1 在手里，0 在墙上。先往上、往外离开木托，再过来 */
  protected fly(k: number) {
    const b = this.berth!, s = this.sleeve!, e = THREE.MathUtils.smootherstep(k, 0, 1), scale = 1 + (b.w / (s.userData.w as number) - 1) * (1 - e), from = this.legs[0].compose(s.position, s.quaternion, this.one).invert(), out = b.p.clone().addScaledVector(this.up.set(0, 0, 1).applyQuaternion(b.q), -(s.userData.depth as number) / 2 * scale), to = s.position.clone(), q = new THREE.Quaternion().slerpQuaternions(b.q, s.quaternion, THREE.MathUtils.smoothstep(e, 0.1, 0.9));
    const P = [out, out.clone().add(this.up.set(0, 1.1, 1.5)), to.clone().add(this.up.set(0, 1.4, -2.6)), to], w = [(1 - e) ** 3, 3 * e * (1 - e) ** 2, 3 * e * e * (1 - e), e ** 3], at = new THREE.Vector3(); P.forEach((v, i) => at.addScaledVector(v, w[i]));
    const m = this.legs[1].compose(at, q, new THREE.Vector3(scale, scale, scale)).multiply(from); for (const o of [s, ...this.bags, this.record!]) { o.updateMatrix(); o.matrix.premultiply(m).decompose(o.position, o.quaternion, o.scale); }
  }
  protected legs = [new THREE.Matrix4(), new THREE.Matrix4()]; protected one = new THREE.Vector3(1, 1, 1); protected up = new THREE.Vector3();
  async away() {
    if (!this.record) return; if (this.view !== 'auto') this.setView('auto'); const id = this.loadId, run = ++this.autoRun, ok = () => !this.dead && id === this.loadId && run === this.autoRun, until = async (f: () => boolean) => { while (ok() && !f()) await wait(30); return ok(); };
    this.auto = true; this.deck.motor = false; if (this.T > 2.5) { this.deck.park(); if (!await until(() => this.deck.atRest && this.deck.rpm < 3)) return; } if (this.T > 0) this.goto(0); this.gateGoal = this.yawGoal = this.pitchGoal = 0;
    if (!await until(() => this.T <= 0 && this.gate < 0.05)) return; this.heldGoal = 0; await until(() => this.held <= 0);
  }

  // ---------- 指针 ----------
  /** 悬停的部件和屏幕坐标，给鼠标提示用 */
  onHover?: (id: string, x: number, y: number) => void; protected hover = '';
  protected setHover(id: string, x: number, y: number) { if (id !== this.hover) { this.rig.light(this.hover, 0); this.rig.light(id, 0.16); this.hifi.light(id === 'vol' ? 0.16 : 0); this.hover = id; } this.onHover?.(id, x, y); }
  protected aim(e: PointerEvent) { const b = this.r.domElement.getBoundingClientRect(); this.ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), this.cam); }
  /** 手指比键粗：什么都没点中时，十几个像素以内最近的那个键就算按着了 */
  protected nearKey(e: PointerEvent): string {
    if (e.pointerType !== 'touch' || this.T < 2.9 || this.view === 'room') return ''; const b = this.r.domElement.getBoundingClientRect(), box = new THREE.Box3(), v = new THREE.Vector3(), X = e.clientX - b.left, Y = e.clientY - b.top; let best = 17, id = '';
    for (const o of this.rig.hits) { const n = o.userData.hit as string; if (!this.isKey(n)) continue; const { min, max } = box.setFromObject(o); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < 8; i++) { v.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z).project(this.cam); const x = (v.x + 1) / 2 * b.width, y = (1 - v.y) / 2 * b.height; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const d = Math.hypot(Math.max(x0 - X, 0, X - x1), Math.max(y0 - Y, 0, Y - y1)); if (d < best) { best = d; id = n; } }
    return id;
  }
  protected pick(e: PointerEvent): string {
    if (this.held < 1) return '';
    this.aim(e); const h = this.ray.intersectObjects([...this.rig.hits, this.hifi.knob, this.sleeve, ...this.bags, this.record].filter((o): o is THREE.Group => !!o), true), ids = h.map(x => x.object.userData.hit as string), T = this.T;
    // 唱臂的抓取区在唱片前面时优先
    let id = ids[0] === 'disc' && ids.includes('arm') && T > 2.9 ? 'arm' : ids[0] ?? '';
    // 停着的唱头悬在键上面：只擦着抓取区的边、没点在唱头上，就算按下面的键
    if (ids[0] === 'arm') { const k = ids.find(n => /^(start|rpm|cue)/.test(n)), p = h[0].object.worldToLocal(h[0].point.clone()); if (k && (Math.abs(p.z) > 0.15 || p.x > 0.25)) id = k; }
    if (T < 0.05 && !this.laid && this.gate > 0.5 && (id === 'sleeve' || id === 'inner')) return 'gate';
    // 靠墙放着的：点一下拿回手里
    if (this.laid > 0 && /^(sleeve|inner|disc|mate)/.test(id)) return 'hold';
    // 套装里另一张露出来的边：还没拿出来时，抓哪张就抽哪张；封套靠墙以后点一下就换
    if (id.startsWith('mate')) return T < 0.05 ? this.gate > 0.5 ? 'gate' : id : T > 0.9 ? this.nearKey(e) || id : '';
    // 封套开口一侧：往右是抽内袋，往左是翻开折门
    if (T < 0.05 && id === 'sleeve') return Math.abs(this.yaw) < 0.35 && this.sleeve!.worldToLocal(h[0].point.clone()).x > (this.sleeve!.userData.w as number) * 0.2 ? 'edge' : 'sleeve';
    if (T < 0.05 && id === 'inner') return 'edge';
    if (T < 1.9 && (id === 'disc' || id === 'inner')) { this.hitX = this.inner!.worldToLocal(h[0].point.clone()).x / (this.inner!.userData.w as number); return 'inner'; }
    // 竖屏里封套就在唱机后面：手指差一点没按着键，算按键，不算点了封套
    if (id === 'sleeve' ? T > 0.9 : id === 'inner') return this.nearKey(e) || 'store';
    // 唱片拿在手里时，点一下唱机就放上去
    if (T < 2.9 && this.rig.hits.some(o => o.userData.hit === id)) return T >= 1.9 ? 'deck' : '';
    if (!id) { const k = this.nearKey(e); if (k) return k; }
    // 房间里的灯和柜子里的唱片：转着看的时候才能点，免得误触。墙上的收藏看得见就能点
    if (!id && !this.close) { const h = this.ray.intersectObjects(this.wall.hits.filter(o => o.visible), false)[0]; if (h) return h.object.userData.hit; }
    if (!id && (this.view === 'free' || this.view === 'room')) return this.ray.intersectObjects(this.spots, false)[0]?.object.userData.hit ?? '';
    return id;
  }
  /** 手指落在唱盘平面上的方向 */
  protected platterAngle(e: PointerEvent) { this.aim(e); const q = new THREE.Vector3(); return this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.spec.top), q) ? Math.atan2(q.z, q.x) : null; }
  protected armPoint(e: PointerEvent) { this.aim(e); const q = new THREE.Vector3(); return this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.rig.armPlaneY), q) ? this.rig.radiusFromPoint(q) : null; }
  /** 触屏上按着的手指。两根手指不管底下是什么都是看：张开放大，一起挪就是平移 */
  protected fingers = new Map<number, [number, number]>(); protected two: [number, number, number] | null = null;
  protected spread(): [number, number, number] { const [a, b] = [...this.fingers.values()]; return [Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
  protected twoDown() {
    const d = this.drag; if (d) { if (this.deck.held) this.deck.held = false; this.deck.touch(false); this.r.domElement.style.cursor = ''; } this.drag = null; this.empty = null; this.shove = 0; this.rig.hold(''); this.tapDeck = false; this.tapRoom = ''; this.ctl.enabled = false; this.two = this.spread();
  }
  protected twoMove() {
    const was = this.two!, now = this.spread(), dx = now[1] - was[1], dy = now[2] - was[2], c = this.cam, t = this.ctl.target; if (this.view !== 'free') { if (Math.abs(now[0] - was[0]) + Math.hypot(dx, dy) < 10) return; this.setView('free'); } this.two = now; this.stir();
    const eye = this.roam ??= c.position.clone(), arm = eye.distanceTo(t), k = 2 * arm * Math.tan(c.fov * Math.PI / 360) / c.zoom / this.el.clientHeight, push = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 0).multiplyScalar(-dx * k).addScaledVector(new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 1), dy * k);
    // 朝两指中间那一点靠近：先看它落在唱盘那么高的面上的哪里，看着墙时就算和看着的地方一样远
    const b = this.r.domElement.getBoundingClientRect(); this.ray.setFromCamera(new THREE.Vector2((now[1] - b.left) / b.width * 2 - 1, 1 - (now[2] - b.top) / b.height * 2), c); const ray = this.ray.ray, at = ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.spec.top), new THREE.Vector3()), to = at && SIGHT.containsPoint(at) ? at : ray.at(arm, new THREE.Vector3()), s = Math.min(this.ctl.maxDistance, Math.max(this.ctl.minDistance, arm * was[0] / now[0])) / arm;
    const way = eye.clone().sub(t).multiplyScalar(s); t.sub(to).multiplyScalar(s).add(to).add(push); SIGHT.clampPoint(t, t); eye.copy(t).add(way);
  }
  protected onDown = (e: PointerEvent) => {
    if (e.pointerType === 'touch') { /* 切走再回来，上一次的手指可能没等到抬起 */ if (e.isPrimary && this.fingers.size) { this.fingers.clear(); this.two = null; } this.fingers.set(e.pointerId, [e.clientX, e.clientY]); const d = this.drag, far = d ? Math.hypot((this.fingers.get(this.first)?.[0] ?? d.x) - d.x, (this.fingers.get(this.first)?.[1] ?? d.y) - d.y) : 0; if (this.fingers.size === 1) this.first = e.pointerId; else { e.stopImmediatePropagation(); if (this.fingers.size === 2 && far < 24) this.twoDown(); return; } }
    if (this.drag) return; this.unlock(); let id = this.pick(e); this.setHover('', 0, 0); this.tapDeck = id === 'deck'; /* 靠墙的封套也是点了才算，按着拖动照样转视角 */ this.tapRoom = id === 'lamp' || id === 'screen' || id === 'shelf' || id === 'store' || id.startsWith('wall') || id.startsWith('mate') && this.T > 0.9 ? id : ''; if (this.tapDeck || this.tapRoom) id = '';
    if (id.startsWith('mate') && this.T < 0.05) { this.pickDisc(+id.slice(4)); id = 'edge'; }
    // 针在唱片上时按住盘面、或者拨唱盘边：手带着唱盘转
    if (id === 'platter' || (id === 'disc' && this.T > 2.98 && this.deck.down)) { id = 'spin'; this.stopAuto(); this.deck.touch(true); }
    // 空白处拖动就是转视角
    this.ctl.enabled = !id; if (!id) { this.empty = [e.clientX, e.clientY]; return; }
    this.r.domElement.setPointerCapture(e.pointerId); this.r.domElement.style.cursor = 'grabbing'; this.drag = { id, x: e.clientX, y: e.clientY, T: this.T, yaw: this.yaw, pitch: this.pitchA, moved: false, dp: this.audio.volume, gate: this.gate, off: 0, base: 0, a0: 0, dir: 1, sx: this.shift.x, sy: this.shift.y, px: e.clientX, py: e.clientY, cx: this.cam.position.x };
    if (id === 'arm') { this.stopAuto(); this.drag.off = this.deck.armR - (this.armPoint(e) ?? this.deck.armR); this.deck.grab(); this.sayWay(); }
    if (id === 'spin') this.drag.a0 = this.platterAngle(e) ?? 0; this.rig.hold(this.isKey(id) ? id : ''); /* 四向板的左右：按住就一直移 */ this.shove = id === 'cuein' ? -1 : id === 'cueout' ? 1 : 0; if (this.shove) { this.stopAuto(); this.cont = false; this.shoved = this.deck.armR; }
  };
  /** 点了机器上的显示屏 */
  protected tapScreen() {}
  protected isKey(id: string) { return /^(start|off|rpm|cue|power)/.test(id); }
  protected first = -1; protected shove = 0; protected shoved = 0;
  /** 四向板的左右松开了：只点了一下就挪一小步，挪到唱片外面就收回去 */
  protected endShove() { const k = this.shove, d = this.deck; this.shove = 0; this.audio.click(); if (Math.abs(d.armR - this.shoved) < 0.03) d.moveTo(Math.min(REST_R, Math.max(0.52, this.shoved + k * 0.05)), false); else if (d.armR > 1.78) d.goHome(); }
  protected empty: [number, number] | null = null; protected tapRoom = '';
  /** 手里东西那个深度上，一个像素是多少世界单位 */
  protected wpp() { const c = this.cam, R = dimsOf(this.pressing!).far, v = new THREE.Vector3(0, HELD.y, HELD.z + (1.508 - R) * 2.6).sub(c.position); return 2 * v.dot(c.getWorldDirection(new THREE.Vector3())) * Math.tan(c.fov * Math.PI / 360) / c.zoom / this.el.clientHeight; }
  protected onMove = (e: PointerEvent) => {
    if (this.fingers.has(e.pointerId)) { this.fingers.set(e.pointerId, [e.clientX, e.clientY]); if (this.two) { if (this.fingers.size === 2) this.twoMove(); return; } if (e.pointerId !== this.first) return; }
    if (this.empty && Math.hypot(e.clientX - this.empty[0], e.clientY - this.empty[1]) > 5) { this.tapDeck = false; this.tapRoom = ''; if (this.view !== 'free') this.setView('free'); }
    const d = this.drag; if (!d) { if (e.pointerType === 'mouse' && !this.empty) { const id = this.pick(e), h = this.hot(id) ? id : ''; this.r.domElement.style.cursor = !h ? '' : this.isKey(h) || /^(store|hold|mate|deck|lamp|shelf|wall|book|fore|aft|shut)/.test(h) ? 'pointer' : 'grab'; this.setHover(h, e.clientX, e.clientY); } return; }
    const H = Math.min(this.el.clientHeight, this.el.clientWidth), dx = (e.clientX - d.x) / H, dy = (e.clientY - d.y) / H;
    if (d.id === 'spin') { const a = this.platterAngle(e); if (a !== null) { const k = a - d.a0; this.deck.push(Math.atan2(Math.sin(k), Math.cos(k))); d.a0 = a; } d.moved = true; return; }
    if (!d.moved && Math.hypot(dx, dy) * H > 6) {
      d.moved = true; this.grabbed(d, dx, dy);
    }
    if (d.moved) this.dragged(d, e, dx, dy);
  };
  /** 刚开始拖：第一下的方向决定动作 */
  protected grabbed(d: Grip, dx: number, dy: number) {
      if (d.id === 'edge') { d.id = dx < 0 && Math.abs(dx) > Math.abs(dy) ? this.pressing?.packaging === 'gatefold' ? 'gate' : 'sleeve' : 'inner'; d.T = this.lip; }
      if (d.id === 'inner') { d.base = d.T < 0.5 ? 0 : 1; const t = Math.min(1, Math.max(0, (d.T - d.base) / PULL)); d.a0 = t * t * (3 - 2 * t); d.dir = d.base && dx < 0 && this.hitX < 0 ? -1 : 1; }
      if (d.id === 'inner' || d.id === 'disc') { this.stopAuto(); this.cont = false; if (this.roaming) this.setView('auto'); }
  }
  /** 正拖着：dx、dy 是手指走了画面短边的几成 */
  protected dragged(d: Grip, e: PointerEvent, dx: number, dy: number) {
    if (d.id === 'arm') { const r = this.armPoint(e); if (r !== null) this.deck.drag(r + d.off); }
    else if (d.id === 'vol') this.setVolume(d.dp + (dx - dy) * 1.4);
    else if (d.id === 'gate') this.gate = this.gateGoal = Math.min(1, Math.max(0, d.gate - dx * 1.5));
    else if (d.id === 'sleeve') { this.yaw = this.yawGoal = d.yaw + dx * 5; this.pitchA = this.pitchGoal = Math.max(-0.7, Math.min(0.7, d.pitch + dy * 2)); }
    // 往右抽，抽出来的那个跟着手走；第二步抓着内袋左半边往左拉也行
    else if (d.id === 'inner') {
      // 封套还在往墙边放：等它放好，再从手此刻的位置算起
      if (this.T < d.base) { this.Tgoal = d.base; d.x = e.clientX; return; }
      d.px = e.clientX; d.py = e.clientY; this.tug();
    }
    else if (d.id === 'disc' && !this.deck.hand) { d.px = e.clientX; d.py = e.clientY; this.lug(); }
  }
  /** 往外抽：抽出来的那个一直在手指底下。竖屏上镜头也跟着往右移，移了多少一并算进去 */
  protected tug() {
    const d = this.drag!, off = reach(dimsOf(this.pressing!).far), a = Math.min(1, Math.max(0, d.a0 + d.dir * ((d.px - d.x) * this.wpp() + this.cam.position.x - d.cx) / off)); this.T = this.Tgoal = d.base + Math.max(0.001, PULL * unease(a));
    // 唱片整个出来了还没松手：接着就是拿着它走
    if (a === 1 && d.base && d.dir > 0) { const sx = d.a0 < 1 ? off : 0; Object.assign(d, { id: 'disc', x: d.px, y: d.py, T: 2, sx, sy: 0, cx: this.cam.position.x }); this.shift.set(sx, 0); this.Tgoal = 2; }
  }
  /** 拿着唱片走：手到哪唱片到哪；往下就是往唱盘上放 */
  protected lug(_dt = 0) {
    const d = this.drag!, H = Math.min(this.el.clientHeight, this.el.clientWidth), dy = (d.py - d.y) / H, k = this.wpp(), v = d.T + dy * 1.9; if (d.T > 2.5 && !this.needleClear) { this.say(L('针还在唱片上，先把唱臂移开', 'Move the arm off the record first')); this.drag = null; return; }
    if (d.T > 2.5 && v < 2.97 && this.Tgoal === 3) this.goto(2); this.shift.set(d.sx + (d.px - d.x) * k + this.cam.position.x - d.cx, d.T > 2.5 ? Math.max(0, 2 - v) / 1.9 * H * k : d.sy - (d.py - d.y) * k); if (this.T >= 2 || d.T > 2.5) this.T = this.Tgoal = Math.min(3, Math.max(2, v));
  }
  protected onUp = (e: PointerEvent) => {
    const first = !this.fingers.delete(e.pointerId) || e.pointerId === this.first; if (this.two) { /* 两根都离开了才算完，剩下的一根不接着转 */ if (!this.fingers.size) { this.two = null; this.ctl.enabled = this.view === 'free'; } return; } if (!first) return;
    // 触屏上手指离开才算点击，浏览器这时才放行声音
    this.unlock(); const d = this.drag; this.drag = null; this.empty = null; this.rig.hold(''); if (this.tapRoom === 'lamp') this.toggleLamp(); else if (this.tapRoom === 'screen') this.tapScreen(); else if (this.tapRoom === 'shelf') this.onShelf?.(); else if (this.tapRoom === 'store') void this.putAway(); else if (this.tapRoom.startsWith('mate')) void this.swap(+this.tapRoom.slice(4)); else if (this.tapRoom) { const x = this.wall.item(this.tapRoom); if (x) this.onWall?.(x); } this.tapRoom = ''; if (this.tapDeck) { this.tapDeck = false; this.stopAuto(); if (this.T < 2.5) this.goto(3); } this.ctl.enabled = this.view === 'free'; this.r.domElement.style.cursor = ''; if (this.shove) { this.endShove(); return; } if (!d) return; this.deck.touch(false);
    if (this.deck.held) { if (d.moved) this.deck.release(); else { /* 光点一直是“下一步”：轮到唱臂时点一下也行，自己落到第一首，或者放完收回去 */ this.deck.held = false; const n = this.next(); if (n === 'arm' || n === 'lift') this.doNext(); else this.say(L('按住唱臂拖到唱片上，松手落针', 'Drag the arm over the record and let go')); } return; }
    if (d.id === 'spin') return;
    if (d.moved) { this.letGo(d); return; }
    if (this.onDot(d.x, d.y)) { this.doNext(); return; }
    this.tapped(d);
  };
  /** 拖完松手 */
  protected letGo(d: Grip) {
      if (d.id === 'inner') { const t = (this.T - d.base) / PULL; this.goto(d.base + (t * t * (3 - 2 * t) - d.a0 > 0.2 ? 1 : 0)); }
      else if (d.id === 'disc') this.goto(this.T > (d.T > 2.5 ? 2.8 : 2.2) ? 3 : 2);
      else if (d.id === 'gate') this.gateGoal = Math.abs(this.gate - d.gate) > 0.18 ? (this.gate > d.gate ? 1 : 0) : Math.round(d.gate);
      else if (d.id === 'sleeve') { this.yawGoal = Math.round(this.yaw / Math.PI) * Math.PI; this.pitchGoal = 0; }
  }
  /** 点了一下 */
  protected tapped(d: Grip) {
    if (d.id === 'vol' || (this.deck.down && d.id === 'disc')) return; this.stopAuto(); const T = this.T;
    if (d.id === 'sleeve' || d.id === 'edge') this.goto(1); else if (d.id === 'gate') this.toggleGate(); else if (d.id === 'inner') this.goto(T < 0.5 ? 1 : 2); else if (d.id === 'disc') void this.turnOver(); else if (d.id === 'hold') this.setView('auto');
    else if (d.id === 'start') { /* 另有停止键的，开始键只管开始 */ if (this.spec.at.off && this.deck.motor) { this.audio.click(); this.rig.press('start'); } else this.pressStart(); } else if (d.id === 'off') { this.audio.click(); this.rig.press('off'); this.cont = false; if (this.deck.motor || !this.deck.atRest) this.deck.goHome(); } else if (d.id === 'cueup' || d.id === 'cuedown') { this.audio.click(); this.rig.press(d.id); if (this.deck.cueUp !== (d.id === 'cueup')) this.toggleCue(); } else if (d.id.startsWith('rpm')) { this.setSpeed(Number(d.id.slice(3)) as Rpm); /* 旋钮从 OFF 拧到哪一档，就开始转 */ if (this.spec.start === 'turn') this.power = this.deck.motor = true; } else if (d.id === 'cue') this.toggleCue(); else if (d.id === 'power') { this.power = !this.power; if (!this.power) this.deck.motor = false; this.audio.click(); }
  }
  /** 点到提示的光点上了：光点一直是“下一步”，写着什么就做什么，不管底下压着的是唱片还是唱臂 */
  protected onDot(x: number, y: number) { const n = this.next(); if (!n) return false; const b = this.el.getBoundingClientRect(), [u, v] = this.spotOf(n); return Math.hypot(x - b.left - u, y - b.top - v) < 40; }
  protected hot(id: string) { return !!id && !(id === 'disc' && this.T > 2.9 && !this.needleClear && !this.deck.down); }

  // ---------- 引导 ----------
  /** 下一步，以及它在 3D 里的位置 */
  next(): Cue | null {
    const d = this.deck, p = this.pressing; if (!this.record || !p || this.auto || this.drag || this.T !== this.Tgoal || d.job || this.flip !== this.flipGoal || this.gate > 0.1 || this.close || this.held < 1 || this.laid > 0) return null;
    if (this.T < 0.5) return Math.abs(this.yaw) < 0.3 ? 'pull' : null; if (this.T < 1.5) return 'take'; if (this.T < 2.5) return 'seat';
    if (d.ended && this.cont) return null; if (d.down && d.ended) return 'lift'; if (d.ended && d.atRest) { const n = this.onward; return n < 0 ? 'store' : n >> 1 === this.discIndex ? 'flip' : 'swap'; } if (!this.fits) return this.changing ? null : 'change'; /* 全自动的自己认转速 */ if (d.speed !== this.plate!.rpm && !(this.spec.autoPlay && d.atRest)) return 'speed'; if (!d.motor) return 'start'; if (d.atRest) return 'arm'; return d.overDisc && d.cueUp && this.audio.over < 0 ? 'lever' : null;
  }
  doNext() { this.unlock(); const n = this.next(); if (n === 'pull') this.goto(1); else if (n === 'take') this.goto(2); else if (n === 'seat') this.goto(3); else if (n === 'change') { this.sayFit(); void this.fit(); } else if (n === 'start') this.pressStart(); else if (n === 'speed') { this.setSpeed(this.plate!.rpm); if (this.spec.start === 'turn') this.power = this.deck.motor = true; } else if (n === 'arm') this.cueTrack(0); else if (n === 'lever') this.toggleCue(); else if (n === 'lift') this.park(); else if (n === 'flip') void this.turnOver(); else if (n === 'swap') void this.swap(this.onward >> 1); else if (n === 'store') void this.putAway(); }
  /** 部件在画布上的像素位置 */
  spotOf(n: Cue | 'stylus' | 'vol'): [number, number] {
    const v = new THREE.Vector3(), R = this.pressing ? dimsOf(n === 'pull' ? this.pressing : this.plate!).far : 1.5, o = this.rig.controls;
    if (n === 'pull') this.sleeve!.localToWorld(v.set(R * 0.84, 0, 0.05)); else if (n === 'take') this.inner!.localToWorld(v.set(R * 0.5, 0, 0.05)); else if (n === 'seat') v.copy(this.record!.position).add(new THREE.Vector3(0, -R * 0.68, 0.1));
    else if (n === 'change' || n === 'flip' || n === 'swap' || n === 'store') v.copy(this.record!.position).add(new THREE.Vector3(0, 0.03, R * 0.68));
    else if (n === 'stylus') this.rig.stylus.getWorldPosition(v); else if (n === 'vol') this.hifi.knob.getWorldPosition(v); else (n === 'speed' ? o[`rpm${this.plate!.rpm}`] ?? o.start : n === 'lever' ? o.cue ?? o.arm : n === 'lift' ? o.arm : o[n]).getWorldPosition(v);
    if (n === 'arm' || n === 'lift' || n === 'lever' && !o.cue) this.rig.controls.arm.localToWorld(v.set(0.33, 0.03, 0)); v.project(this.cam); return [(v.x + 1) / 2 * this.el.clientWidth, (1 - v.y) / 2 * this.el.clientHeight];
  }
  get dragging() { return this.drag?.moved ? this.drag.id : ''; }
  /** 每帧画完后调用，界面用它让提示跟着 3D 走 */
  onFrame?: () => void;

  // ---------- 帧循环 ----------
  /** 功放和音箱跟着房间，换唱机不动 */
  protected hifi: Hifi; protected wire(h: Hifi) { this.scene.add(h.root); this.lay(h); return h; }
  /** 模型是后到的：到了才有网格可以接窗影和彩色影子 */
  protected lay(o: { root: THREE.Group; ready: Promise<void> }) { this.stain.on(o.root); void o.ready.then(() => { this.stain.on(o.root); this.cast = []; }, () => {}); }
  setVolume(v: number) { saveVolume(this.audio.volume = Math.min(1, Math.max(0, v))); this.stir(); this.emit(); }
  /** 键盘上下键：旋钮跟着转，旁边写着数；镜头没对着，就写在提示里 */
  nudge(d: number) { this.setVolume(Math.round((this.audio.volume + d) * 20) / 20); const [x, y] = this.spotOf('vol'), seen = x > 40 && y > 90 && x < this.el.clientWidth - 40 && y < this.el.clientHeight - 10; if (seen) { this.turned = performance.now(); /* 马上写出来，不等下一帧 */ this.onFrame?.(); } else this.say(L(`音量 ${Math.round(this.audio.volume * 100)}`, `Volume ${Math.round(this.audio.volume * 100)}`)); }
  turned = -1e4;
  /** 镜头对焦在哪里 */ protected sharp() { return this.rig.stylus.getWorldPosition(this.tip); }
  protected focus = new Focus(); protected lens = true; protected tip = new THREE.Vector3();
  protected keen = new Sharp(); protected calm = matchMedia('(prefers-reduced-motion: reduce)').matches; protected debug = /debug(?!=live)/.test(location.search);
  /** 画多细由它看着办（scene/sharp.ts）；降到最低还不够就停阴影 */
  protected adapt(ms: number) {
    if (this.debug || document.hidden) return; const { x: w, y: h } = this.span, a = this.keen.feed(ms, devicePixelRatio, w, h, this.lens && this.view === 'needle');
    if (a === 'lens') this.lens = false; else if (a === 'size') { this.resize(); this.frugal = this.keen.quality < 0.5; }
  }
  /** 影子只在有东西动过时重画。唱盘在转不算：圆的影子不变 */
  protected cast: number[] = []; protected frugal = false;
  protected shade() {
    const v = [this.light.dir.x, this.light.dir.z, this.rig.parts, this.deck.armR * 4, this.deck.lift, this.deck.cueUp ? 1 : 0, this.flip, this.plate?.shape && this.T >= 3 ? this.deck.angle : 0]; for (const o of [this.record, this.sleeve, this.inner]) if (o) v.push(o.position.x, o.position.y, o.position.z, o === this.record ? 0 : o.quaternion.y, this.gate); for (const x of this.peek) v.push(x);
    if (v.length === this.cast.length && v.every((x, i) => Math.abs(x - this.cast[i]) < (this.frugal ? 0.4 : 0.003))) return; this.cast = v; this.r.shadowMap.needsUpdate = true;
  }
  protected stir = () => { this.calmFor = 0; }; /** 清楚的那一张是什么时候画的，0 是没有 */ protected frozen = 0;
  /** 没有东西在动时每秒只画十来帧，省电、不发烫；一碰就回到满帧 */
  protected calmFor = 0; protected pose: number[] = [];
  protected idle(dt: number) {
    const { deck: d, cam: c } = this, v = [this.T, this.held, this.laid, this.flip, this.gate, this.yaw, this.pitchA, this.shift.x, this.shift.y, d.rpm, d.armR, d.lift, this.audio.volume, this.dark, this.bulb, this.dim, this.pad.x, this.pad.y, c.zoom, ...c.position.toArray(), ...c.quaternion.toArray(), this.rig.parts];
    const same = !this.drag && !d.motor && d.rpm < 0.01 && v.length === this.pose.length && v.every((x, i) => Math.abs(x - this.pose[i]) < 1e-4); this.pose = v; this.calmFor = same ? this.calmFor + dt : 0;
  }
  protected frame = (now: number) => {
    if (this.dead) return; this.raf = requestAnimationFrame(this.frame); const calm = this.calmFor > 1.5 && !this.debug; if (calm && now - this.last < 80) return; const rest = calm && this.keen.quality < 1, dt = Math.min(0.5, (now - this.last) / 1000 || 0.016); this.last = now; if (!calm) this.adapt(dt * 1000); this.run(dt); this.idle(dt);
    // 画不动的机器平时画得粗，停下来就补一张清楚的，不再一直画（隔几秒看一眼有没有后到的东西）；一动又回到粗的
    if (rest && this.calmFor > 0) { if (this.frozen && now - this.frozen < 5000) return; if (!this.frozen) this.resize(1); this.frozen = now; } else if (this.frozen) { this.frozen = 0; this.resize(); }
    this.hifi.update(this.audio.meter(), this.audio.volume, dt); this.reflect(); this.stain.follow(this.record, this.light, THREE.MathUtils.smoothstep(this.T, 1, 1.4)); this.paint(); this.onFrame?.();
  };
  protected paint() {
    this.shade(); if (this.looks.length) this.look(); this.r.render(this.scene, this.cam); if (this.lens) this.focus.apply(this.r, this.scene, this.cam, this.view === 'free' ? this.ctl.target : this.sharp()); const { x: w, y: h } = this.span; this.panes.follow(this.cam, w, h, d => this.lens ? this.focus.haze(d) * h * 0.6 : 0);
  }
  /** 走过真实的一小段时间：以正在放的声音为准，唱针跟着它 */
  protected run(dt: number) { this.audio.live = true; this.warp(dt); this.audio.live = false; this.audio.align(this.deck); }
  /** 切到别的标签页，浏览器就不再叫人画了：不画，唱机照走，一首首接着放。没东西在动就歇着 */
  protected back?: () => void;
  protected hide = () => {
    this.back?.(); this.back = undefined; if (!document.hidden || this.dead) return; this.stir();
    this.back = beat(250, () => { const now = performance.now(), dt = Math.min(5, (now - this.last) / 1000); if (dt < 0.05 || this.calmFor > 3 && !this.auto) return; this.last = now; this.run(dt); this.idle(dt); });
  };
  /** 按小步推进，掉帧时动作仍走真实时间；测试也用它快进 */
  warp(sec: number) { for (let left = sec; left > 1e-6; left -= 1 / 30) this.step(Math.min(left, 1 / 30)); }
  /** 手里东西的惯性：只影响画面，停手就回正，不参与位姿计算 */
  protected lean = new THREE.Vector2(); protected lastP = new THREE.Vector3(); protected blobs: THREE.Mesh[] = [];
  protected carry(o: THREE.Object3D, dt: number, on: boolean) {
    const vx = on && dt > 0 ? (o.position.x - this.lastP.x) / dt : 0, vy = on && dt > 0 ? (o.position.y - this.lastP.y) / dt : 0; this.lastP.copy(o.position); if (this.calm) return;
    const cl = (v: number) => Math.min(0.16, Math.max(-0.16, v)), e = 1 - Math.exp(-dt * 9); this.lean.x += (cl(-vy * 0.035) - this.lean.x) * e; this.lean.y += (cl(vx * 0.03) - this.lean.y) * e;
    o.quaternion.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(this.lean.x, this.lean.y, -this.lean.y * 0.35)));
  }
  /** 靠墙的封套和内袋脚下的暗影 */
  protected ground() { if (!this.blobs.length) { this.blobs = [contactShadow(3.5, 0.9, 0.5), contactShadow(3.5, 0.9, 0.4)]; this.scene.add(...this.blobs); } [this.sleeve!, this.inner!].forEach((o, i) => { const b = this.blobs[i], h = o.position.y - dimsOf(i ? this.plate! : this.pressing!).far, k = Math.max(0, 1 - Math.abs(h) * 2.5); b.visible = k > 0.01 && o.position.z < 0; b.scale.x = (o.userData.w as number) / 3.05; b.position.set(o.position.x, 0.005, o.position.z + 0.12); (b.material as THREE.MeshBasicMaterial).opacity = k; }); }
  protected step(dt: number) {
    const was = this.T, wasRest = this.deck.atRest, wasCue = this.deck.cueUp;
    if (!this.led()) { const d = this.Tgoal - this.T, v = dt * (this.brisk ? 1.8 : 1) / (this.calm ? 0.15 : this.T > 2 ? 1.9 : this.T % 1 > PULL ? 2.4 : 1.5); this.T = Math.abs(d) <= v ? this.Tgoal : this.T + Math.sign(d) * v; } this.T = this.bound(this.T, was);
    if (this.drag?.id !== 'disc' || !this.drag.moved) this.shift.multiplyScalar(Math.exp(-dt * 6));
    const fd = this.flipGoal - this.flip; this.flip = Math.abs(fd) < 0.004 ? this.flipGoal : this.flip + Math.sign(fd) * Math.min(Math.abs(fd), Math.max(0.12, Math.min(3.4, Math.abs(fd) * 3.4)) * dt);
    this.gate += (this.gateGoal - this.gate) * (1 - Math.exp(-dt * 5)); if (this.drag?.id !== 'sleeve' || !this.drag.moved) { this.yaw += (this.yawGoal - this.yaw) * (1 - Math.exp(-dt * 7)); this.pitchA += (this.pitchGoal - this.pitchA) * (1 - Math.exp(-dt * 7)); }
    this.shiftBelt(); if (this.shove) { const d = this.deck; d.cueUp = true; d.job = null; d.drag(d.armR + this.shove * dt * 0.3); if (d.motor) this.power = true; }
    for (let left = dt; left > 0; left -= 1 / 60) this.deck.step(Math.min(left, 1 / 60));
    this.linger -= dt; if (this.linger <= 0) this.held = this.calm ? this.heldGoal : Math.min(1, Math.max(0, this.held + (this.heldGoal ? dt / (this.berth ? 1.25 : 0.75) : -dt / (this.berth ? 0.95 : 0.5)))); this.lodge();
    // 手指停着，镜头还在跟：手里的东西也要跟着手指
    this.follow(); if (this.settled && !this.deck.groove && this.pressing && this.Tgoal === 3) this.seat(); if (was < 3 && this.T >= 3) this.audio.seat();
    if (!wasRest && this.deck.atRest) this.audio.rest(); if (wasCue !== this.deck.cueUp && !this.deck.held && this.T >= 3) this.audio.lever();
    // 内袋蹭着硬封套，唱片蹭着薄纸；抽出来以后就没声了
    const v = Math.abs(this.T - was) / dt, t = this.T; this.audio.slide((t > 0.02 && t < PULL ? v : t > 1 && t < 1 + PULL ? v * 0.8 : 0) / PULL, t < 1 ? 0.25 : 0.8);
    this.dark += (this.darkGoal - this.dark) * (1 - Math.exp(-dt * 3.5)); this.bulb += (this.bulbGoal * (1 - this.light.lamp) - this.bulb) * (1 - Math.exp(-dt * 6));
    this.dim += (this.dimGoal - this.dim) * (1 - Math.exp(-dt * 11)); if (Math.abs(this.dim - this.dimGoal) < 0.004) this.dim = this.dimGoal;
    this.hourGoal = this.now(); const gap = hourGap(this.hour, this.hourGoal); this.hour = Math.abs(gap) < 0.01 || this.calm ? this.hourGoal : wrapHour(this.hour + gap * (1 - Math.exp(-dt * 3))); this.mood();
    this.audio.tick(this.deck); this.carryOn(dt); this.explain(dt);
    const down = this.parked && this.T < 2.5 && this.T === this.Tgoal && this.held === 1; this.laid = this.calm ? +down : Math.min(1, Math.max(0, this.laid + (down ? dt / 0.9 : -dt / 0.7))); this.lodgeAll(this.laid, dt);
    this.rig.update(this.deck, this.power, !!this.plate?.largeHole, this.ride(), dt); this.camera(dt); this.msgT -= dt; if (this.msgT < 0) this.message = ''; this.emitT -= dt; if (this.emitT < 0) { this.emitT = 0.1; this.emit(); }
  }
  /** 时间轴这会儿是手在推着走 */
  protected led() { const d = this.drag; return !!d && ['inner', 'disc'].includes(d.id) && d.moved && !this.deck.hand && this.T >= d.base && !(d.id === 'disc' && this.T < 2); }
  /** 时间轴这一步能走到哪里 */
  protected bound(T: number, _was: number) { return T; }
  /** 手指停着的时候也要做的 */
  protected follow() { const d = this.drag; if (!d?.moved) return; if (d.id === 'inner' && this.T >= d.base) this.tug(); else if (d.id === 'disc' && !this.deck.hand && this.T < 2.1) this.lug(); }
  /** 放好了，可以读这一面的槽 */
  protected get settled() { return this.T >= 3 && this.flip === this.flipGoal && !!this.record; }
  /** 封套、内袋、唱片各就各位。laid 是靠墙放下了几成 */
  protected lodgeAll(laid: number, dt: number) {
    const onP = this.T >= 3;
    if (this.sleeve && this.inner && this.record && this.pressing) {
      /* 挂在墙上的内袋收在里面，拿到手里才露出一点 */ const out = this.berth ? THREE.MathUtils.smoothstep(this.held, 0.7, 1) : 1, now: RitualInput = { T: Math.max(this.T, this.lip * out * (1 - this.gate) * Math.max(0, Math.cos(this.yaw))), flip: this.flip, gate: this.gate, yaw: this.yaw, pitch: this.pitchA, platter: this.deck.angle, R: dimsOf(this.pressing).far, r: dimsOf(this.plate!).far, seat: this.spec.top, aspect: this.cam.aspect, shift: [this.shift.x, this.shift.y], slot: slotZ(this.slot, this.bags.length), deep: this.pressing.packaging === 'box' ? this.sleeve.userData.depth as number : undefined, /* 厚盒子会碰到留声机后面的弯管 */ behind: this.roomy && !(this.spec.id === 'horn' && this.pressing.packaging === 'box') && /* 七寸的封套矮，在后面只露出一半：右边放得下就放右边 */ (this.cam.aspect < 1.5 || dimsOf(this.pressing).far > 1.1) }, q = putDown(now, ritualPose(now), laid), tuck = out * (1 - this.gate) * Math.max(0, Math.cos(this.yaw));
      for (const [o, k] of [[this.sleeve, q.sleeve], [this.inner, q.inner], [this.record, q.disc]] as const) { o.position.copy(k.p); o.quaternion.copy(k.q); }
      const J = dimsOf(this.pressing).far; this.bags.forEach((b, i) => { if (b === this.inner) { this.peek[i] = 0.18; return; } this.peek[i] += (matePeek(i, this.slot, this.T, tuck, this.bags.length) - this.peek[i]) * (this.calm ? 1 : 1 - Math.exp(-dt * 12)); const m = matePose(q.sleeve, this.peek[i], slotZ(i, this.bags.length), J - b.userData.r); b.position.copy(m.p); b.quaternion.copy(m.q); });
      if (onP) this.record.position.y = this.spec.top + (this.record.userData.half as number) + Math.abs(Math.sin(this.flip)) * dimsOf(this.plate!).far * 1.05;
      if (onP && this.flip === this.flipGoal) this.record.rotateX(0.0014);
      for (const o of [this.sleeve, ...this.bags, this.record]) o.scale.copy(this.one);
      if (this.held < 1 && this.berth) this.fly(this.held); else if (this.held < 1) { const k = this.heldGoal ? (1 - this.held) ** 3 : (1 - this.held) ** 2; for (const o of [this.sleeve, ...this.bags, this.record]) { o.position.y -= k * 7; o.position.z += 1.15 * THREE.MathUtils.smoothstep(k, 0, 0.12); o.rotateX(-k * 0.15); } }
      const T = this.T; this.carry(this.record, dt, T >= 1.9 && T < 2.7); this.ground();
      this.sleeve.updateMatrixWorld();
      const f = this.sleeve.userData.flap as THREE.Object3D | null; if (f) f.rotation.y = -this.gate * (Math.PI - 0.12);
    }
  }
  /** 盘面不会绝对平：算出针尖处的高低，唱臂随它起伏 */
  protected ride() {
    if (this.T < 3 || !this.record || this.flip !== this.flipGoal || this.deck.lift > 0.6) return 0; const n = new THREE.Vector3(0, 1, 0).applyQuaternion(this.record.quaternion), p = this.rig.stylus.getWorldPosition(new THREE.Vector3()), k = Math.sign(n.y) || 1; if (Math.abs(n.y) < 0.9) return 0;
    // 厚的盘面高，唱臂也跟着抬高
    return (2 * ((this.record.userData.half as number) - HALF) - (n.x * p.x + n.z * p.z) / n.y) * (1 - this.deck.lift) * Math.abs(k);
  }
  protected handAt = new THREE.Vector3(1.5, 4.5, 10); protected warm = new THREE.Color('#ffdcb8');
  protected mood() {
    const sheer = !!this.place.sheer; if (this.hour !== this.lit || sheer !== this.soft) { this.light = daylight(this.hour); this.lit = this.hour; this.soft = sheer; /* 糊着纸的窗没有一格格的窗影 */ if (sheer) this.light.pane = 0; }
    const d = Math.max(this.dark, this.dim), l = this.light, on = 1 - d * 0.965; this.key.color.copy(l.key); this.key.intensity = l.keyI * on; this.key.position.copy(l.dir).multiplyScalar(11.6); this.hemi.color.copy(l.sky); this.hemi.intensity = l.skyI * on + d * l.lamp * 0.07; this.fill.color.copy(l.fill); this.fill.intensity = l.fillI * on; this.fill.position.copy(l.fillAt);
    // 酒吧那间没有月光：四周是灯照在木头上的暖色，桌后的灯带给唱机和音箱勾一道边
    if (this.place.night) { this.hemi.color.set('#d9a981'); this.hemi.intensity = 0.8 * on; this.fill.color.set('#ffb070'); this.fill.intensity = 0.7 * on; this.fill.position.set(0.4, 1, -9); }
    // 夜里拿着封套：从手这边补一点暖光，封面看得清；放下去就收掉
    const hand = l.lamp * this.held * (1 - THREE.MathUtils.smoothstep(this.T, 0.7, 1.4)); if (hand > 0) { this.fill.position.lerp(this.handAt, hand); this.fill.color.lerp(this.warm, hand); this.fill.intensity += (1.5 * on - this.fill.intensity) * hand; }
    this.space?.light(l, on, this.bulb); this.spot.color.copy(l.spot); this.spot.intensity = l.spotI * on;
    this.scene.environmentIntensity = 0.62 * (1 - d * 0.9); (this.scene.background as THREE.Color).copy(l.back).lerp(new THREE.Color('#0d0e10'), d); if (!this.record) return;
    for (const m of this.record.userData.glows as THREE.MeshPhysicalMaterial[]) m.emissiveIntensity = 0.12 + d * 1.5;
    for (const m of this.record.userData.rims as THREE.MeshPhysicalMaterial[]) m.emissiveIntensity = 0.55 * l.level * (1 - d * 0.95);
  }
  /** 自由视角：想去的位置记在 roam 里，真去到的位置不穿墙，也越过挡在中间的东西 */
  protected roam: THREE.Vector3 | null = null; protected aside = new THREE.Vector3(); protected near: THREE.Box3[] = []; protected nearAge = 9;
  protected indoors(dt: number) {
    const t = this.ctl.target, p = this.cam.position; if ((this.nearAge += dt) > 0.6) { this.nearAge = 0; this.near = [...this.shun.boxes, ...[...this.hifi.tall, this.sleeve, this.inner].filter(o => o?.visible).map(o => new THREE.Box3().setFromObject(o!))]; }
    p.copy(walled(t, p, INSIDE, FAR * Math.max(1, 1.1 / this.cam.aspect) * this.cam.zoom)); const to = p.clone(); /* 竖屏看着的地方比唱机高：得看得见唱盘，不是看得见那一点 */ const deck = t.clone(); deck.y = Math.min(t.y, this.spec.top); to.y = Math.min(INSIDE.max.y, over(deck, p, this.near)); this.aside.lerp(before(t, to, this.shun.lantern).sub(p), this.calm ? 1 : 1 - Math.exp(-dt * 6)); p.add(this.aside); this.cam.lookAt(t);
  }
  /** 面板占掉右边或下边多少像素，负数是左边、上边。画面挪到剩下的地方中间，剩下的太窄就再往后退一点，唱机整台露着 */
  protected pad = new THREE.Vector2(); protected padGoal = new THREE.Vector2();
  inset(right: number, bottom: number) { this.padGoal.set(right / 2, bottom / 2); }
  /** 画面底下被界面挡住多少像素 */ get covered() { return this.padGoal.y * 2; }
  protected yieldTo(dt: number) {
    const p = this.pad, g = this.padGoal; if (p.equals(g)) return; p.lerp(g, this.calm ? 1 : 1 - Math.exp(-dt * 9)); if (p.distanceTo(g) < 0.5) p.copy(g);
    const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1; if (p.x || p.y) this.cam.setViewOffset(w, h, p.x, p.y, w, h); else this.cam.clearViewOffset();
  }
  /** 竖着拿的手机画面窄，同样的镜头像用长焦在看：换广一点的，人也站近，唱机一样大，四周看得到的多，也不容易退到墙上 */
  /** 唱机上方看得见多高的墙：横着拿的手机太矮，封套立在唱机后面只看得见底下一截 */
  protected get roomy() { return this.cam.aspect < 0.9 || this.span.y > 540; }
  protected lensOf() { return 1 - 0.36 * (1 - THREE.MathUtils.smoothstep(this.cam.aspect, 0.62, 0.95)); }
  /** 这个视角的镜头放在哪里、看哪里，写进 g，返回放大多少。屏幕够宽时让一点位置给功放和左边的音箱 */
  /** 从 dir 那边看过去，退到这几个点刚好都在画面里，让开面板、上面的按钮和下面的曲名。fill：占到画面的几成 */
  protected gather(l: THREE.Vector3[], dir: THREE.Vector3, g: { p: THREE.Vector3; t: THREE.Vector3 }, fill = 0.94, lens = 1) {
    const { x: w, y: h } = this.span, k = Math.tan(this.cam.fov * Math.PI / 360) / lens, bars = Math.min(0.3 * h, 150), kx = k * this.cam.aspect * Math.max(0.3, 1 - 2 * Math.abs(this.pad.x) / w), ky = k * Math.max(0.3, 1 - (2 * Math.abs(this.pad.y) + bars) / h);
    const f = dir.clone().normalize().negate(), side = f.clone().cross(new THREE.Vector3(0, 1, 0)).normalize(), up = side.clone().cross(f), eye = new THREE.Vector3(), v = new THREE.Vector3(); let far = 8; g.t.set(0, 0, 0); l.forEach(q => g.t.addScaledVector(q, 1 / l.length));
    for (let i = 0; i < 8; i++) {
      eye.copy(g.t).addScaledVector(f, -far); const b = [9, -9, 9, -9]; for (const q of l) { v.copy(q).sub(eye); const d = Math.max(0.05, v.dot(f)), x = v.dot(side) / d / kx, y = v.dot(up) / d / ky; b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], y); b[3] = Math.max(b[3], y); }
      g.t.addScaledVector(side, (b[0] + b[1]) / 2 * kx * far).addScaledVector(up, (b[2] + b[3]) / 2 * ky * far); far *= Math.max(b[1] - b[0], b[3] - b[2]) / 2 / fill;
    }
    /* 曲名那条比上面的按钮高，中心往上让一点 */ g.t.addScaledVector(up, -bars * 0.1 / h * k * far * 2); g.p.copy(g.t).addScaledVector(f, -far); return lens;
  }
  protected stand(view: View, g: { p: THREE.Vector3; t: THREE.Vector3 }) {
    let zoom = 1; const lens = this.lensOf();
    const asp = this.cam.aspect, room = asp * Math.max(0.3, 1 - 2 * Math.abs(this.pad.x) / this.span.x), tall = 0.7 / Math.max(0.25, 1 - 2 * Math.abs(this.pad.y) / this.span.y), k = Math.min(1, Math.max(0, (this.T - 2.1) / 0.8)), wide = Math.min(3.7, Math.max(1, (asp < 1 ? 1.2 : 1.45) / asp, 1.2 / room, tall)), sm = THREE.MathUtils.smoothstep, 
      // 窄屏上往外抽时让出右边一点地方，抽好了再靠近，不然手里的东西太小。竖屏（up）装不下并排两件：不退后，镜头跟着抽出来的那件走
      up = (1 - sm(asp, 0.62, 0.95)), pair = Math.max(this.gate, (1 - 0.86 * up) * sm(this.T, 0, 0.5) * (1 - sm(this.T, 1.5, 2)) * (0.3 + 0.45 * sm(Math.abs(this.T - 1), 0, 0.35)));
    // 功放、音箱一起看。竖屏装不下一整排，从右前方斜着看左边那只和功放。最远退到 26，再远就穿出后墙了：还装不下就把镜头放广
    if (view === 'hifi') {
      const { min, max } = this.hifi.span, z = max.z, slant = asp < 0.8, l = (slant ? [[min.x, min.y, z], [min.x, max.y, z], [-2.2, 0, 1.6], [-2.2, 1.6, -1.6]] : [[min.x, min.y, z], [max.x, Math.min(0, min.y + 2), z], [min.x, max.y, z]]).map(q => new THREE.Vector3(...q as [number, number, number])), dir = slant ? new THREE.Vector3(0.85, 0.2, 1) : new THREE.Vector3(0, 0.16, 1); let k = lens;
      for (let i = 0; i < 4; i++) { this.gather(l, dir, g, 0.96, k); if (g.p.z <= 26.1) break; k *= (26 - g.t.z) / (g.p.z - g.t.z); } return k;
    }
    if (view === 'top') {
      // 上边让出按钮、下边让出曲名（开着面板时曲名在面板底下，不用让），唱机上的键不被压住。留声机的喇叭挡在正上方，改从喇叭底下斜着看
      const h = this.span.y, low = Math.max(10, 96 - 2 * this.pad.y), high = 60, far = Math.min(3.9, Math.max(wide, 0.76 * h / Math.max(100, h - 2 * this.pad.y - low - high))), up = (low - high) * 2.9 * far / h;
      if (this.spec.id === 'horn') { g.t.set(0.3, 0.95, 0.2 + up); g.p.set(-1.7, 3.5, 4.5).multiplyScalar(far).add(g.t); } else { g.t.set(0.45, this.spec.top - 0.1, 0.02 + up); /* 竖屏用广一点的镜头，人不用退到天花板上去 */ zoom = lens; g.p.set(0.45, this.spec.top - 0.1 + 7.6 * far * lens, 0.12 + up); }
    }
    else if (view === 'needle') { const p = this.rig.stylus.getWorldPosition(new THREE.Vector3()); g.t.copy(p).add(new THREE.Vector3(0, 0.03, 0)); g.p.copy(p).add(new THREE.Vector3(-0.9, 0.55, 1.75)); }
    // 平视：镜头降到和唱盘差不多高，看着唱片转、唱臂走。竖屏：唱机在中间偏下，上半截留给墙
    else if (view === 'low') { const y = this.spec.top, horn = this.spec.id === 'horn' ? 1 : 0, wider = up * Math.max(0, this.spec.right - 2.7), far = Math.max(1, wide * (0.92 + 0.34 * up)) * (1 + 0.12 * wider), tallest = 6.4 * far * Math.tan(this.cam.fov * Math.PI / 360), sky = up * (1 - 0.8 * horn) * (1 - Math.min(1, Math.abs(this.pad.y) / (0.1 * this.span.y))) * 0.27 * tallest; zoom = lens; g.t.set(0.4 + 0.5 * horn + 0.5 * wider, y + 0.3 + 1.5 * horn + sky, 0); g.p.set(0.1 + 0.4 * horn + 0.5 * wider, y + (1.15 + 1.1 * horn) * (1 + 0.2 * up), (6.4 + 5.2 * horn * (1 - 0.45 * up)) * far * lens); }
    else if (view === 'room') {
      const { x, w, top, low: lo } = this.wall.size, W = Math.max(w + 0.5, 12), H = Math.max(top, 4.4) + 0.3 - lo, h = this.span.y, free = Math.max(0.3, 1 - (2 * Math.abs(this.pad.y) + /* 上下给按钮留的地方；横着拿的手机，按钮都在角上，少留一点 */ (asp < 0.8 ? 150 : Math.min(235, Math.max(110, h * 0.31)))) / h), t17 = Math.tan(this.cam.fov * Math.PI / 360), need = Math.max(H / 2 / (t17 * free), W / 2 / (t17 * room)), /* 退到后墙还不够，就把镜头放广 */ z = Math.min(lens, Math.max(Math.min(0.78, lens), 27 / need)), d = Math.min(27, need * z), cy = lo + H / 2 - (this.pad.y > 8 ? 0 : asp < 0.8 ? 4 : 10) * 2 * t17 * need / h; zoom = z; g.t.set(x, cy, -1.2); g.p.set(x, cy + d * 0.13, -1.2 + d);
    }
    else { const pan = up * 0.7 * (1 - /* 折门打开时左右两面正好居中，不跟着唱片往右 */ this.gate) * (1 - sm(this.T, 2.1, 2.7)) * (this.record?.position.x ?? 0), low = up * (1 - Math.min(1, Math.abs(this.pad.y) / (0.1 * this.span.y))), held = new THREE.Vector3(pan, HELD.y + 0.05, HELD.z), hp = new THREE.Vector3(pan, 3.7, HELD.z + 7.6 * Math.max(1, 1.55 / room * (0.6 + 0.4 * pair), tall)), hi = sm(room, 1.35, 2), /* 唱机矮，镜头也低一点 */ sit = 0.7 * (this.spec.top - 1.3), /* 竖屏：机身宽的那几台，镜头往右让、再退一点 */ broad = up * Math.max(0, this.spec.right - 2.7), /* 留声机：退后抬高，把喇叭收进来 */ bell = this.spec.id === 'horn' ? 1 - 0.75 * up : 0, /* 竖屏：唱机放低到曲名上面，机位也低一点，上半截让给墙上的收藏 */ drop = low * Math.min(0.2 * this.span.y, Math.max(0, this.span.y / 2 - 110 - 0.29 * this.span.x)) / this.span.y * 5.8 * wide, /* 横着的矮屏：唱机往上提一点，左前角的开关不压在曲名底下 */ flat = up || bell ? 0 : 0.07 * Math.min(1, Math.max(0, (500 - this.span.y) / 80)) * 5.8 * wide, /* 高一点的窗口：退后、放平一点，唱机后面那张封面整张进画面 */ airy = this.roomy ? (1 - up) * (1 - bell) : 0, /* 右下角开着小窗或卡片，画面往左上让了一截：再退一点，封面的顶才不出画面 */ nook = airy * Math.min(1, Math.max(0, this.pad.y) / 54), dt0 = new THREE.Vector3(0.5 - 1.15 * hi - 0.08 * up + 0.55 * broad + (0.55 + 0.5 * hi) * bell, 0.95 + sit - 0.05 * hi + drop - flat + 1.12 * bell + 0.56 * airy, 0.1), /* 再矮的（小手机横着拿）退一点，抬臂杆不躲到右上角的按钮底下 */ far = wide * (1 + 0.16 * hi + 0.2 * broad + 0.42 * bell + (up ? 0 : 0.2 * Math.min(1, Math.max(0, (400 - this.span.y) / 80)))) * (1 + 0.2 * nook), dp = new THREE.Vector3(0.1 - 0.75 * hi + 0.32 * up + 0.55 * broad, 1 + sit + (4.5 - 0.7 * low + 0.68 * airy) * far, 0.1 + (6.1 + 0.5 * low + 1.9 * airy) * far);
      // 功放的旋钮在画面左边外头一点，而唱机右边又有空：整个往左挪一截，够得着。小窗口里放不下就不挪，去“音响”视角里调
      if (!up && !bell) {
        const f = dt0.clone().sub(dp).normalize(), side = f.clone().cross(this.cam.up).normalize(), t = Math.tan(this.cam.fov * Math.PI / 360), px = 2 / this.span.y, off = (q: THREE.Vector3, edge: number) => { q.sub(dp); return edge * q.dot(f) * t - q.dot(side); };
        const need = off(new THREE.Vector3(...this.hifi.dial), 62 * px - room), most = off(new THREE.Vector3(this.spec.right, 0.5, 2), room - 24 * px), lean = Math.max(0, need) * sm(most - need, -0.25, 0); dt0.x -= lean; dp.x -= lean;
      }
      g.t.lerpVectors(held, dt0, k); g.p.lerpVectors(hp, dp, k).sub(g.t).multiplyScalar(lens).add(g.t); zoom = lens;
      // 从墙上拿下来、挂回去的时候，镜头往后让一点，看得见是从哪一格来的
      const m = this.berth ? 0.55 * (1 - sm(this.held, 0.25, 0.95)) : 0; if (m > 0) { const far = { p: new THREE.Vector3(), t: new THREE.Vector3() }; zoom += (this.stand('room', far) - zoom) * m; g.p.lerp(far.p, m); g.t.lerp(far.t, m); } }
    return zoom;
  }
  protected camera(dt: number) {
    this.yieldTo(dt);
    if (this.view === 'free') { const lens = this.lensOf(), z = this.cam.zoom, t = this.ctl.target; if (this.roam) this.cam.position.copy(this.roam); if (Math.abs(lens - z) > 1e-4) { /* 镜头换广多少就走近多少 */ this.cam.zoom += (lens - z) * (this.calm ? 1 : 1 - Math.exp(-dt * 3.2)); this.cam.position.sub(t).multiplyScalar(this.cam.zoom / z).add(t); this.cam.updateProjectionMatrix(); } this.ctl.update(); this.roam = this.cam.position.clone(); this.indoors(dt); return; } this.roam = null; this.aside.set(0, 0, 0); this.nearAge = 9;
    const g = this.camGoal, zoom = this.stand(this.view, g), e = this.camInit && !this.calm ? 1 - Math.exp(-dt * 3.2) : 1; this.camInit = true; this.cam.position.lerp(g.p, e); this.ctl.target.lerp(g.t, e); this.cam.lookAt(this.ctl.target);
    if (Math.abs(this.cam.zoom - zoom) > 1e-4) { this.cam.zoom += (zoom - this.cam.zoom) * e; this.cam.updateProjectionMatrix(); }
  }
  /** 换视角的小图：每一帧画一张，画在主画面底下的一角，抄走以后主画面接着盖上去 */
  protected looks: [View, HTMLCanvasElement, () => void][] = [];
  glimpse(v: View, to: HTMLCanvasElement, done: () => void = () => {}) { this.looks.push([v, to, done]); this.stir(); return () => { this.looks = this.looks.filter(x => x[1] !== to); }; }
  protected look() {
    const next = this.looks.shift(); if (!next || !this.record) return; const [v, to, done] = next, c = this.cam, r = this.r, gl = r.domElement, w = Math.min(to.width, gl.width), h = Math.min(to.height, gl.height), q = r.getPixelRatio(), g = { p: new THREE.Vector3(), t: new THREE.Vector3() }, kept = { p: c.position.clone(), q: c.quaternion.clone(), a: c.aspect, z: c.zoom, s: this.span.clone(), d: this.pad.clone() };
    /* 小图里也先把手里的放到一边 */ const lay = v === 'auto' || this.T > 2.5 ? this.laid : 1, moved = lay !== this.laid || v === 'auto' && this.laid > 0; if (moved) { this.lodgeAll(v === 'auto' ? 0 : lay, 0); r.shadowMap.needsUpdate = true; }
    this.pad.set(0, 0); this.span.set(1000, 1000 * h / w); c.aspect = w / h; c.clearViewOffset(); c.zoom = this.stand(v, g); c.position.copy(g.p); c.lookAt(g.t); c.updateProjectionMatrix(); c.updateMatrixWorld();
    r.setScissorTest(true); r.setScissor(0, 0, w / q, h / q); r.setViewport(0, 0, w / q, h / q); r.render(this.scene, c); const pen = to.getContext('2d')!; this.panes.sketch(pen, c, to.width, to.height); pen.drawImage(gl, 0, gl.height - h, w, h, 0, 0, to.width, to.height); r.setScissorTest(false); r.setViewport(0, 0, kept.s.x, kept.s.y);
    this.span.copy(kept.s); this.pad.copy(kept.d); c.position.copy(kept.p); c.quaternion.copy(kept.q); c.aspect = kept.a; c.zoom = kept.z; if (kept.d.x || kept.d.y) c.setViewOffset(kept.s.x, kept.s.y, kept.d.x, kept.d.y, kept.s.x, kept.s.y); c.updateProjectionMatrix(); c.updateMatrixWorld(); if (moved) { this.lodgeAll(this.laid, 0); r.shadowMap.needsUpdate = true; } done();
  }
  protected span = new THREE.Vector2(1, 1);
  protected resize(quality = this.keen.quality) { const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1; this.span.set(w, h); this.r.setPixelRatio(location.search.includes('debug=fast') ? 0.4 : this.keen.ratio(devicePixelRatio, w, h, quality)); this.r.setSize(w, h); this.cam.aspect = w / h; /* 竖屏窄，同样划一段转得太快 */ this.ctl.rotateSpeed = w < h * 0.8 ? 0.7 : 1; this.wall.shape(w < h * 0.8); if (this.cam.view?.enabled) this.cam.setViewOffset(w, h, this.pad.x, this.pad.y, w, h); this.cam.updateProjectionMatrix(); }

  // ---------- 状态 ----------
  subscribe(f: (s: StageState) => void) { this.subs.add(f); f(this.state()); return () => { this.subs.delete(f); }; }
  protected emit() { const s = this.state(); this.subs.forEach(f => f(s)); }
  protected screen = false;
  state(): StageState {
    const d = this.deck, aim = this.audio.ahead(d); /* 手里捏着唱针挪来挪去时先不动它 */ if (!d.held) this.screen = this.T >= 2.98 && !!this.audio.tube && (aim < 0 ? this.screen : this.audio.viaTube(this.songs[aim])); return { T: this.T, rear: this.backward, busy: this.T !== this.Tgoal || this.flip !== this.flipGoal, auto: this.auto, sideIndex: this.side, disc: this.discIndex, gate: this.gateGoal > 0.5, gatefold: this.pressing?.packaging === 'gatefold', power: this.power, motor: d.motor, speed: d.speed, /* 朝上的这一面要的转速 */ want: this.plate?.rpm ?? 33, rpm: d.rpm, cueUp: d.cueUp, down: d.down, atRest: d.atRest, moving: !!d.job || d.held, overDisc: d.overDisc, spot: d.spot, plays: (d.groove?.bands ?? []).map(b => b.play), view: this.view, message: this.message, held: d.held, dark: this.darkGoal > 0, glow: this.pressing?.look.style === 'glow', table: this.spec, room: this.newPlace ?? this.place, arranging: !!this.newPlace, volume: this.audio.volume, hour: this.hourGoal, tube: !!this.audio.tube, screen: this.screen, waiting: this.audio.waiting, hush: this.hush, offer: this.choice(), clip: this.audio.heard(d), aim, more: !d.atRest && (this.after(aim) >= 0 || this.onward >= 0), staged: this.shownUp, buffering: this.audio.buffering, fetching: this.changing, ...this.more() };
  }
  /** 这台机器自己另有的状态 */
  protected more(): Partial<StageState> { return {}; }
  dispose() { this.dead = true; this.stopAuto(); cancelAnimationFrame(this.raf); this.back?.(); document.removeEventListener('visibilitychange', this.hide); this.ro.disconnect(); removeEventListener('keydown', this.stir); removeEventListener('pointerup', this.onUp); removeEventListener('pointercancel', this.onUp); this.audio.dispose(); this.ctl.dispose(); this.focus.dispose(); this.envRT?.dispose(); this.pm?.dispose(); this.wall.dispose(); this.panes.dispose(); disposeTree(this.env); disposeTree(this.scene); this.r.dispose(); this.r.domElement.remove(); }
}
