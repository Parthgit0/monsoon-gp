// The noise picture every shader shares, from boris-bikes.
import * as THREE from 'three';
import { hash, clamp, lerp } from './data.js';

const NS = 256, noise = new Float32Array(NS * NS);
{ // tiling value-noise fbm
  const rnd = new Float32Array(NS * NS).map((_, i) => hash(i, 7));
  const s = (x, y, f) => { // f cells across the tile
    const u = x / NS * f, v = y / NS * f, i = Math.floor(u), j = Math.floor(v); let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
    const g = (p, q) => rnd[((q % f + f) % f) * NS + ((p % f + f) % f)];
    return lerp(lerp(g(i, j), g(i + 1, j), a), lerp(g(i, j + 1), g(i + 1, j + 1), a), b);
  };
  for (let y = 0; y < NS; y++) for (let x = 0; x < NS; x++) noise[y * NS + x] = s(x, y, 4) * .4 + s(x, y, 8) * .25 + s(x, y, 16) * .16 + s(x, y, 32) * .1 + s(x, y, 64) * .06 + s(x, y, 128) * .03;
}
const nz = (x, y) => { // bilinear, tiles every 256
  const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, g = (p, q) => noise[(q & 255) * NS + (p & 255)];
  return lerp(lerp(g(i, j), g(i + 1, j), a), lerp(g(i, j + 1), g(i + 1, j + 1), a), b);
};

function finish(data, w, h, srgb, aniso = 8) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
export function noiseTexture() { const d = new Uint8Array(NS * NS * 4); for (let i = 0; i < NS * NS; i++) { const x = i % NS, y = (i / NS) | 0; d[i * 4] = noise[i] * 255; d[i * 4 + 1] = nz(x + 71, y + 133) * 255; d[i * 4 + 2] = hash(i, 3) * 255; d[i * 4 + 3] = nz(x * 4, y * 4) * 255; } return finish(d, NS, NS, false, 4); }
