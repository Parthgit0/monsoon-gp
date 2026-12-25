// Light that headlamps and tail lamps throw on the road: one flat patch in front of each vehicle and one behind, all in one draw.
// The patch multiplies what is already in the picture, so the grain of the road and its painted lines stay. No real lights: those would rebuild every shader.
import * as THREE from 'three';
import { U } from '../data.js';
const MAX = 80;
export class Beams {
  constructor(scene) {
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.a.setUsage(THREE.DynamicDrawUsage); this.b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('a', this.a); g.setAttribute('b', this.b); g.instanceCount = 0;
    // a: x, z, sine and cosine of the heading. b: how far ahead the lamps are, half the space between them, brake, 1 front or -1 back
    const m = this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { n: U.uNight, w: U.uWet },
      vertexShader: 'attribute vec4 a, b; varying vec2 v; varying vec3 k; void main() { bool f = b.w > 0.; v = vec2(position.x * (f ? 5.5 : 3.), position.z * (f ? 21. : 5.)); k = b.yzw; float s = (b.x + v.y) * b.w; vec3 p = vec3(a.x + a.z * s + a.w * v.x, .055, a.y - a.w * s + a.z * v.x); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }',
      // two dipped beams that widen and merge, cut off sharply at the far end and leaning to the kerb (the left); behind, a soft red patch
      fragmentShader: `varying vec2 v; varying vec3 k; uniform float n, w; void main() { vec3 c; if (k.z > 0.) { float y = v.y, r = .42 + y * .17, e = 0.; for (int i = 0; i < 2; i++) { float x = (v.x + (i == 0 ? k.x : -k.x) + y * .035) / r; e += exp(-x * x); } e *= smoothstep(.1, 3.2, y) * smoothstep(21., 9., y) / (1. + y * y * .012); c = vec3(1., .95, .84) * e * 2.3; }
        else { float d = length(vec2(max(abs(v.x) - k.x * .8, 0.) * 1.5, v.y)) / 3.6; c = vec3(1., .03, .015) * pow(max(1. - d, 0.), 2.) * (.55 + k.y * 1.1) * smoothstep(-.05, 1.1, v.y); } c *= smoothstep(5.5, 3.5, abs(v.x)); gl_FragColor = vec4(c * n * (1. - w * .55), 0.); }` }));
    m.frustumCulled = false; m.renderOrder = 3; m.name = 'beams'; m.visible = false; scene.add(m);
  }
  update(T, x, z, on) {
    this.m.visible = !!(on && T?.v.length); if (!this.m.visible) return; let n = 0; const A = this.a.array, B = this.b.array;
    for (const o of T.v) { if (n > MAX - 2) break; const k = T.types[o.t]; if (k.w < .7 || Math.hypot(o.x - x, o.z - z) > 130) continue; const s = Math.sin(o.yaw), c = Math.cos(o.yaw); for (const f of [1, -1]) { A[n * 4] = o.x; A[n * 4 + 1] = o.z; A[n * 4 + 2] = s; A[n * 4 + 3] = c; B[n * 4] = k.L / 2; B[n * 4 + 1] = k.w * .7; B[n * 4 + 2] = (o.brake || 0) * .75 - .25; /* tail lamps alone only tint the road */ B[n * 4 + 3] = f; n++; } }
    this.g.instanceCount = n; this.a.needsUpdate = this.b.needsUpdate = true;
  }
}
