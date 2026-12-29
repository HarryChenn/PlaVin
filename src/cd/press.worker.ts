/** 解 CD 资料切片的 Worker：程序是 tools/press/cm.c 编出来的。先收到程序和字典，之后一片一片地解 */
interface Cm { memory: WebAssembly.Memory; input(): number; output(): number; room(): number; learn(n: number): void; unpack(n: number): number }
let w: Cm; const at = (p: number) => new Uint8Array(w.memory.buffer, p, w.room());
self.onmessage = (e: MessageEvent<{ code: ArrayBuffer; dict: Uint8Array } | { id: number; bytes: Uint8Array }>) => {
  const d = e.data; if ('code' in d) { w = new WebAssembly.Instance(new WebAssembly.Module(d.code)).exports as unknown as Cm; at(w.input()).set(d.dict); w.learn(d.dict.length); return; }
  let text: string | undefined; try { at(w.input()).set(d.bytes); const n = w.unpack(d.bytes.length); if (n) text = new TextDecoder().decode(at(w.output()).slice(0, n)); } catch { /* 坏的一片：当没取到 */ } self.postMessage({ id: d.id, text });
};
