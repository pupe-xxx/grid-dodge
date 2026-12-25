// 床ごとの、まわりの景色を切り替える：場所の形は worlds.js、並走列車は moonview.js。空・かすみ・光の向きは、前の場所から 1.2 秒でなめらかに移る
import * as THREE from "three";
import { S } from "./rules.js";
import { Moon } from "./moonview.js";
import { Worlds, PLACE, TILE } from "./worlds.js";
const HALF = Math.PI / 2, smooth = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
export class Scenery {
  constructor(v, s, K) {
    this.v = v; this.K = K; this.t = 9; this.kind = ""; this.moon = new Moon(v, s, K); this.worlds = new Worlds(s, K, this.moon); this.G = { ...this.worlds.G, cars: this.moon.g };
    // 空：見る方向だけで決まる、ごく淡い濃淡と星。箱の角も継ぎ目も出ない
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { u: { value: 1 }, up: { value: 0.16 }, c: { value: new THREE.Color("#262d36") } }, vertexShader: "varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "varying vec3 d; uniform float u; uniform float up; uniform vec3 c; float h(vec3 p){ return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.5); } void main(){ vec3 n = normalize(d); float h1 = smoothstep(-.45, .55, n.y); vec3 k = mix(c, c * up, h1); vec3 g = n * 110., f = floor(g); float s = h(f), r = length(fract(g) - .5); k += vec3(.8, .86, 1.) * step(.9972, s) * smoothstep(.34, .05, r) * (.15 + .6 * fract(s * 991.)) * smoothstep(-.3, .1, n.y) * u; gl_FragColor = vec4(k, 1.); }" })); this.sky.renderOrder = -10; this.sky.frustumCulled = false; s.add(this.sky);
    { const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d"), r = x.createRadialGradient(128, 128, 8, 128, 128, 128); r.addColorStop(0, "#8f9bb0"); r.addColorStop(0.45, "#586478"); r.addColorStop(1, "#2a3240"); x.fillStyle = r; x.fillRect(0, 0, 256, 256); const m = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), side: THREE.BackSide, fog: false }); m.map.colorSpace = THREE.SRGBColorSpace; for (const o of this.worlds.glass) o.material = m; }   // 記憶室の丸窓：奥からの、やわらかい光
    this.a = null;
    // 列がずれる時に、両端で回るローラー（広い床）
    const steel = new THREE.MeshStandardMaterial({ color: "#59606a", roughness: 0.55, metalness: 0.75, flatShading: true }); this.ends = [...Array(4)].map(() => { const q = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, S * 0.96, 10).rotateX(HALF), steel); q.castShadow = true; q.visible = false; s.add(q); return q; });
  }
  all(on) { for (const k in this.G) this.G[k].visible = on || k === this.kind; }
  set(kind) { if (this.kind === kind) return; const f = this.v.scene.fog; this.a = this.kind ? { sky: f.color.clone(), sun: this.v.sunDir.clone(), tone: this.v.sun.color.clone(), power: this.v.sun.intensity, near: f.near, far: f.far, star: this.sky.material.uniforms.u.value, up: this.sky.material.uniforms.up.value } : null; this.kind = kind; this.t = 0; for (const k in this.G) this.G[k].visible = k === kind; this.v.im(this.K.parts.m_tile.mat).color.setRGB(...TILE[kind]); this.moon.enter(); this.worlds.enter(); this.light(); }
  light() { const L = PLACE[this.kind], a = this.a, u = a ? smooth(this.t / 1.2) : 1, v = this.v, f = v.scene.fog, U = this.sky.material.uniforms, mix = (p, q) => p + (q - p) * u; f.color.set(L.sky); v.sunDir.set(...L.sun); v.sun.color.set(L.tone); if (a) { f.color.lerpColors(a.sky, c0.copy(f.color), u); v.sunDir.lerpVectors(a.sun, v0.copy(v.sunDir), u); v.sun.color.lerpColors(a.tone, c0.copy(v.sun.color), u); } const b = a || { power: L.power, near: L.fog[0], far: L.fog[1], star: L.star, up: L.up }; v.sun.intensity = mix(b.power, L.power); f.near = mix(b.near, L.fog[0]); f.far = mix(b.far, L.fog[1]); U.u.value = mix(b.star, L.star); U.up.value = mix(b.up, L.up); U.c.value.copy(f.color); v.scene.background.copy(f.color); }
  draw(g, now, dt) {
    this.t += dt; if (!this.kind) return; if (this.t < 1.4) this.light(); this.sky.position.copy(this.v.cam.position); this.kind === "cars" ? this.moon.draw(now, dt) : this.worlds.draw(this.kind, now, dt);
    let n = 0; for (const s of g.fl.slides) if (g.t < s.t1 && !g.trans) for (const e of [-0.42, g.sf.W + 0.42]) { const q = this.ends[n++]; if (!q) break; q.visible = true; g.sf.frame({ f: 0, x: s.row ? e : s.k + 0.5, y: s.row ? s.k + 0.5 : e }, -0.55, q.position, q.quaternion); if (!s.row) q.rotateY(HALF); q.rotateZ(-g.t * (g.t < s.t0 ? 5 : 11) * s.dir * (s.row ? 1 : -1)); } for (; n < 4; n++) this.ends[n].visible = false;
  }
}
const c0 = new THREE.Color(), v0 = new THREE.Vector3();
