import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const part = (geo: THREE.BufferGeometry, mat: THREE.Material, y = 0) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = m.receiveShadow = true; return m; }, std = (color: string, metalness: number, roughness: number) => new THREE.MeshPhysicalMaterial({ color, metalness, roughness });
export const WIRE = () => ({ black: std('#1d1d1e', 0, 0.55), gold: std('#c9a052', 1, 0.25), red: std('#8e2a24', 0, 0.5), white: std('#d9d8d3', 0, 0.45) });
export const BACK = new THREE.Vector3(0, 0, -1);
/** 一头插着、一头落下去看不见的线。a 是插口，d 是插头朝哪边，then 是后面经过的点，c 是插头上那圈颜色，cord 是线皮 */
export function plug(to: THREE.Object3D, k: ReturnType<typeof WIRE>, a: THREE.Vector3, d: THREE.Vector3, then: [number, number, number][], r: number, c: THREE.Material, cord: THREE.Material = k.black) {
  const tip = 0.2, g = new THREE.Group(); g.position.copy(a); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); g.add(part(new THREE.LatheGeometry([[0, 0], [r * 1.9, 0], [r * 2, 0.01], [r * 2, 0.1], [r * 1.5, 0.12], [r * 1.35, tip]].map(q => new THREE.Vector2(...(q as [number, number]))), 20), k.black), part(new THREE.CylinderGeometry(r * 2.06, r * 2.06, 0.018, 20), c, 0.075), part(new THREE.CylinderGeometry(r * 1.6, r * 1.6, 0.03, 20), k.gold, -0.01)); to.add(g);
  to.add(part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a.clone().addScaledVector(d, 0.12), a.clone().addScaledVector(d, tip + 0.06), ...then.map(q => new THREE.Vector3(...q))], false, 'centripetal'), 60, r, 10), cord));
}
/** 几十个小零件按材质并成几个，少画很多次 */
export function bundle(from: THREE.Object3D, to: THREE.Object3D) {
  const heap = new Map<THREE.Material, THREE.BufferGeometry[]>(); from.updateMatrixWorld(true); from.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { const k = m.material as THREE.Material; heap.set(k, [...heap.get(k) ?? [], m.geometry.applyMatrix4(m.matrixWorld)]); } });
  for (const [m, g] of heap) to.add(part(mergeGeometries(g), m));
}
