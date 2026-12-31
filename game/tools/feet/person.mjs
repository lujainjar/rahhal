// loads a person of the game in node, without the pictures
import fs from 'node:fs';
import './hooks.mjs';
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
export function loadPerson(file) {
  const b = fs.readFileSync(file), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(20 + n);
  delete j.images; delete j.textures; delete j.samplers; for (const m of j.materials ?? []) for (const k of Object.keys(m)) if (k !== 'name') delete m[k];
  let s = JSON.stringify(j); while (s.length % 4) s += ' '; const J = Buffer.from(s); while (J.length % 4) throw Error('pad');
  const h = Buffer.alloc(20); h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(20 + J.length + bin.length, 8); h.writeUInt32LE(J.length, 12); h.writeUInt32LE(0x4e4f534a, 16);
  const all = Buffer.concat([h, J, bin]), a = all.buffer.slice(all.byteOffset, all.byteOffset + all.length);
  return new GLTFLoader().parseAsync(a, '');
}
