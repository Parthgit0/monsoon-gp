// Shapes for the bike: hulls drawn through cross-sections, rods, wheels. Metres; right is +x, up +y, forward -z.
import * as THREE from 'three'; import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
const plain = g => { g = g.index ? g : g; if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; };
export function paint(g, hex) { plain(g); const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
export const merge = l => mergeGeometries(l.map(g => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); return plain(g); }));
export const rod = (a, b, r, hex, r2 = r, seg = 12) => { const A = V(...a), B = V(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r2, r, d.length(), seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); const m = A.add(B).multiplyScalar(.5); g.translate(m.x, m.y, m.z); return paint(g, hex); };
export const pipe = (p, r, hex, n = 28) => paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q => V(...q))), n, r, 10), hex);
export const box = (w, h, d, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); return paint(g, hex); };
/** A thing turned on the wheel's axle. pts: [radius, across]. */
export const turned = (pts, hex, seg = 56) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg); g.rotateZ(-Math.PI / 2); return paint(g, hex); };
const cr = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
/** A hull through cross-sections [z, middle height, half width, up, down, roundness]. Two halves, each painted from the side: see livery(). */
export function hull(S, hex = 0xffffff, { around = 22, fine = 7, from = 0, to = 1 } = {}) {
  const rows = []; for (let i = 0; i < S.length - 1; i++) for (let k = 0; k < fine + (i === S.length - 2 ? 1 : 0); k++) { const t = k / fine, g = n => S[Math.max(0, Math.min(S.length - 1, n))]; rows.push(S[0].map((_, q) => { const v = j => g(j)[q] ?? .8; return cr(v(i - 1), v(i), v(i + 1), v(i + 2), t); })); }
  const pos = [], uv = [], ix = []; for (const sd of [1, -1]) { const o = pos.length / 3; for (const [z, y, w, up, dn, ex = .8] of rows) for (let j = 0; j <= around; j++) { const a = (from + (to - from) * j / around) * Math.PI, s = Math.sin(a), c = Math.cos(a), x = Math.max(0, w) * Math.abs(s) ** ex, h = y + (c > 0 ? up : dn) * Math.sign(c) * Math.abs(c) ** ex; pos.push(sd * x, h, z); uv.push(sd > 0 ? (1.15 - z) / 2.3 : (z + 1.15) / 2.3, (h - .05) / 2.3 + (sd > 0 ? .5 : 0)); }
    const n = around + 1; for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < around; j++) { const a = o + i * n + j, b = a + 1, c = a + n, d = c + 1; if (sd > 0) ix.push(a, c, b, b, c, d); else ix.push(a, b, c, b, d, c); } }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const p = g.attributes.position, m = g.attributes.normal; for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < 1e-4) { const l = Math.hypot(m.getY(i), m.getZ(i)) || 1; m.setXYZ(i, 0, m.getY(i) / l, m.getZ(i) / l); } return paint(g, hex);
}
