import { DeckAudio } from '../audio/engine';
/** CD 没有唱针、唱臂的声音，另有盒子卡扣和仓门的 */
export class CdAudio extends DeckAudio {
  needleDrop() {} rest() {} lever() {} slide() {}
  /** 纸：歌词本抽出来、翻页 */
  page(speed: number) { super.slide(speed * 0.5, 0.7); }
  /** 碟放到托盘上 */
  seat() { this.tap(0.12, 2600, 0.03); this.tap(0.1, 700, 0.05, 0.02); }
  /** 塑料盒扣上、扳开 */
  snap() { this.tap(0.2, 3100, 0.02); this.tap(0.14, 1100, 0.04, 0.012); }
  /** 碟从中间的卡爪上弹出来 */
  pop() { this.tap(0.16, 2300, 0.025); this.tap(0.08, 900, 0.05, 0.015); }
  /** 纸盒翻开、碟从纸套里出来 */
  card() { this.tap(0.09, 420, 0.05); this.tap(0.045, 1500, 0.03, 0.012); }
  /** 仓门到头 */
  latch() { this.tap(0.18, 520, 0.05); this.tap(0.08, 1700, 0.025, 0.01); }
}
