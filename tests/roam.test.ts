import { expect, test } from 'vitest';
import { Box3, Vector3 } from 'three';
import { before, over, walled } from '../src/scene/roam';
import { INSIDE as room, shy } from '../src/scene/room';
import { ROOMS } from '../src/scene/rooms';
import { GEAR } from '../src/scene/gear';

const box = (a: number[], b: number[]) => new Box3(new Vector3(...a), new Vector3(...b));
// 封套（照场景里量的）、左右音箱，加上每套布置自己要绕开的
const sleeve = box([2.76, 0, -3.28], [6.59, 3.08, -2.56]), boxes = (id: string) => { const { pair: [l, r, z, y], size: [w, h, d] } = GEAR[id]; return [l, r].map(x => box([x - w, y, z - d], [x + w, y + h, z + d])); }, rooms = ROOMS.map(r => ({ id: r.id, lantern: shy(r).lantern, things: [sleeve, ...boxes(r.id), ...shy(r).boxes] }));
const t = new Vector3(-0.15, 0.95, 0.1), at = (az: number, el: number, d: number) => new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d).add(t);

test('自由视角转一整圈：不出房间、不贴脸、墙边不跳', () => {
  for (const d of [3, 7.8, 14, 21]) for (const el of [0.08, 0.3, 0.65, 1.2]) { let last: Vector3 | null = null;
    for (let i = 0; i <= 720; i++) { const want = at(i / 360 * Math.PI, el, d), p = walled(t, want, room); expect(room.clone().expandByScalar(1e-6).containsPoint(p)).toBe(true); expect(p.distanceTo(t)).toBeGreaterThan(Math.min(d, 6.4) - 0.7); if (last) expect(p.distanceTo(last)).toBeLessThan(d * 0.09 + 0.1); last = p; } }
});
test('没有墙挡着就站在原处', () => { const p = at(0.4, 0.5, 7.8); expect(walled(t, p, room).distanceTo(p)).toBeLessThan(1e-9); for (const r of rooms) expect(over(t, p, r.things)).toBe(p.y); });
test.each(rooms)('视线越过音箱、封套和摆设：$id', ({ things }) => {
  for (const d of [5, 9, 16, 21]) for (let i = 0; i < 360; i += 3) { const p = walled(t, at(i / 180 * Math.PI, 0.1, d), room); p.y = over(t, p, things);
    for (const b of things) for (let k = 0; k <= 60; k++) expect(b.containsPoint(t.clone().lerp(p, k / 60)), `${d} ${i}°`).toBe(false); }
});
test.each(rooms)('退远了俯看，不会钻进吊灯：$id', ({ lantern }) => {
  const c = lantern.center.clone().sub(t).normalize(); for (const d of [8, 14, 16, 21]) { const p = before(t, t.clone().addScaledVector(c, d), lantern); for (let k = 0; k <= 60; k++) expect(lantern.containsPoint(t.clone().lerp(p, k / 60))).toBe(false); expect(p.distanceTo(t)).toBeGreaterThan(7.9); }
  const off = at(-1, 0.4, 20); expect(before(t, off, lantern)).toBe(off);
});
