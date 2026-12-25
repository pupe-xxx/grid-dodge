// 月の工場の見た目（まず並走列車だけ。本人の OK の後に、ほかの床へ広げる）：建造途中の人工の月の上を、列車が渡る。
// 形と表面は scripts/models/moon.py（写真は Poly Haven の CC0）、床板・車体・橋脚・梁は models.py の plate と rail
import * as THREE from "three";
import { PMREMGenerator } from "three";
const V = (x, y, z) => new THREE.Vector3(x, y, z), smooth = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
export const MOON = new Set(["cars"]);   // この見た目を使う床
export const SKY = "#262d36", SUN = V(-13, 24, -10);   // 太陽の光の向き（場所に固定。見回してもついて回らない）。水平から 56 度
const R = 130, AX = 0, FX = 46, RF = Math.sqrt(R * R - FX * FX), TOP = -15, CY = TOP - R, SEG = (72 * Math.PI) / 180, STEP = (4 * Math.PI) / 180;   // 月の半径・軸に沿った真ん中（列車の真下）・切り口の向こう側の場所と半径・一番高い所
// 映り込みの部屋：大きな白い天窓 1 つ、弱い反対側、暗い側壁（鋼に、幅のある明るい・暗いの流れが映る）
export function moonEnv(r) {
  const s = new THREE.Scene(), b = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }), box = (x, y, z, w, h, d, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); s.add(q); };
  s.add(new THREE.Mesh(new THREE.BoxGeometry(44, 30, 44), new THREE.MeshBasicMaterial({ color: "#1b1f24", side: THREE.BackSide }))); box(-9, 14, -7, 20, 0.3, 17, b("#fff8ee", 5.2)); box(21, 1, 6, 0.3, 11, 22, b("#c9d6e6", 0.9)); box(0, -14.6, 0, 40, 0.3, 40, b("#8b8780", 0.55)); const p = new PMREMGenerator(r), t = p.fromScene(s, 0.05).texture; p.dispose(); return t;
}
export class Moon {
  constructor(v, s, K) {
    this.v = v; const g = (this.g = new THREE.Group()), m = K.moon, t = m.tex; g.visible = false; s.add(g); const part = (n, x) => { const o = new THREE.InstancedMesh(K.parts[n].geo, x, 200); o.frustumCulled = false; g.add(o); return o; };
    for (const k of ["moonrock_c", "moonrock_n", "moonwall_c", "moonwall_e"]) t[k].wrapS = t[k].wrapT = THREE.RepeatWrapping; for (const k of ["moon_c", "moon_n"]) t[k].wrapS = THREE.RepeatWrapping;
    const crust = new THREE.MeshStandardMaterial({ map: t.moon_c, normalMap: t.moon_n, roughness: 1, metalness: 0, envMapIntensity: 0.35 }), rock = new THREE.MeshStandardMaterial({ map: t.moonrock_c, normalMap: t.moonrock_n, vertexColors: true, roughness: 0.95, metalness: 0, envMapIntensity: 0.4 }), wall = new THREE.MeshStandardMaterial({ map: t.moonwall_c, emissiveMap: t.moonwall_e, emissive: "#ffffff", emissiveIntensity: 0.85, roughness: 0.8, metalness: 0.3, envMapIntensity: 0.4 });
    this.ball = new THREE.Group(); this.ball.position.set(AX, CY, 0); g.add(this.ball); for (let k = 0; k < 5; k++) for (const [n, q] of [["crust", crust], ["crust2", crust], ["far", rock], ["far_wall", wall], ["near", rock], ["near_wall", wall]]) { const o = new THREE.Mesh(m.geo[n], q); o.rotation.x = k * SEG; this.ball.add(o); }
    // 切り口の骨組み：6 度ごとに同じ形なので、見える所の分だけ並べて、6 度の中で回す
    this.cast = K.parts.m_truss.mat.clone(); this.cast.envMapIntensity = 0.7; const L = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), X = V(1, 0, 0), put = (x, r0, a0, r1, a1, w, d) => { const p0 = V(x, r0 * Math.cos(a0), r0 * Math.sin(a0)), p1 = V(x, r1 * Math.cos(a1), r1 * Math.sin(a1)), e = p1.clone().sub(p0), l = e.length(); q.setFromUnitVectors(X, e.multiplyScalar(1 / l)); L.push(M.clone().compose(p0.add(p1).multiplyScalar(0.5), q, V(l, w, d))); };
    for (let k = -11; k <= 11; k++) { const a = k * STEP, r = (d) => RF - 11 - d; put(FX + 1.6, r(0), a, r(44), a, 1.7, 1.7); for (const [i, d] of [0.6, 10, 20, 31].entries()) put(FX + 1, r(d), a, r(d), a + STEP, i ? 1 : 2, i ? 1.2 : 2.2); put(FX + 3, r(1), a, r(9.5), a + STEP, 0.7, 0.7); put(FX + 3, r(19.5), a, r(10.5), a + STEP, 0.7, 0.7); } this.ribs = part("m_truss", this.cast); L.forEach((x, k) => this.ribs.setMatrixAt(k, x)); this.ribs.count = L.length; g.remove(this.ribs); this.frame = new THREE.Group(); this.frame.position.copy(this.ball.position); this.frame.add(this.ribs); g.add(this.frame);
    // 橋脚：速く過ぎる。線路は列車と一緒に作ってある（extras.js）
    this.pier = part("m_pier", this.cast); this.pier.count = 6;
    // 空：見る方向だけで決まる、ごく淡い濃淡と星。箱の角も継ぎ目も出ない
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { u: { value: 1 }, c: { value: new THREE.Color(SKY) } }, vertexShader: "varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "varying vec3 d; uniform float u; uniform vec3 c; float h(vec3 p){ return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.5); } void main(){ vec3 n = normalize(d); float up = smoothstep(-.45, .55, n.y); vec3 k = mix(c, c * .16, up); vec3 g = n * 110., f = floor(g); float s = h(f), r = length(fract(g) - .5); k += vec3(.8, .86, 1.) * step(.9972, s) * smoothstep(.34, .05, r) * (.15 + .6 * fract(s * 991.)) * smoothstep(-.3, .1, n.y) * u; gl_FragColor = vec4(k, 1.); }" })); this.sky.renderOrder = -10; this.sky.frustumCulled = false; g.add(this.sky);
    this.t = 9; this.a = 0;
  }
  enter() { this.t = 0; }
  draw(now, dt) {
    this.t += dt; this.a += dt * 0.016; this.ball.rotation.x = this.a % SEG; this.frame.rotation.x = this.a % STEP; const u = smooth(0.32 + this.t / 1.9); this.ball.position.y = this.frame.position.y = CY - 34 * (1 - u); this.sky.position.copy(this.v.cam.position); this.sky.material.uniforms.u.value = u;
    const f = this.v.scene.fog; f.near = 32; f.far = 165; const m = new THREE.Matrix4(); for (let k = 0; k < 6; k++) this.pier.setMatrixAt(k, m.makeTranslation(0, -2.75 - 34 * (1 - smooth(this.t / 1.6)), ((k * 44 + now * 30) % 264) - 132)); this.pier.instanceMatrix.needsUpdate = true;
  }
}
