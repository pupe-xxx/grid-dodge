// 並走列車の景色：建造途中の人工の月の上を、列車が渡る（ほかの 6 つの場所は worlds.js）。
// 形と表面は scripts/models/moon.py（写真は Poly Haven の CC0）、床板・車体・橋脚・梁は models.py の plate と rail
import * as THREE from "three";
import { PMREMGenerator } from "three";
const V = (x, y, z) => new THREE.Vector3(x, y, z), smooth = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
const R = 130, AX = 0, FX = 14, RF = Math.sqrt(R * R - FX * FX), TOP = -11.5, CY = TOP - R, SEG = (72 * Math.PI) / 180, STEP = (4 * Math.PI) / 180, RX = FX - 5;   // 月の半径・軸に沿った真ん中（列車の真下）・切り口（列車の進む向きに伸びる溝。幅は左右に FX ずつ）の縁の場所と半径・一番高い所
// 映り込みの部屋：大きな白い天窓 1 つ、弱い反対側、暗い側壁（鋼に、幅のある明るい・暗いの流れが映る）
export function moonEnv(r) {
  const s = new THREE.Scene(), b = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }), box = (x, y, z, w, h, d, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); s.add(q); };
  s.add(new THREE.Mesh(new THREE.BoxGeometry(44, 30, 44), new THREE.MeshBasicMaterial({ color: "#1b1f24", side: THREE.BackSide }))); box(-9, 14, -7, 20, 0.3, 17, b("#fff8ee", 3)); box(21, 1, 6, 0.3, 11, 22, b("#c9d6e6", 0.9)); box(0, -14.6, 0, 40, 0.3, 40, b("#8b8780", 0.55)); const p = new PMREMGenerator(r), t = p.fromScene(s, 0.05).texture; p.dispose(); return t;
}
export class Moon {
  constructor(v, s, K) {
    this.v = v; const g = (this.g = new THREE.Group()), m = K.moon, t = m.tex; g.visible = false; s.add(g); const part = (n, x) => { const o = new THREE.InstancedMesh(K.parts[n].geo, x, 360); o.frustumCulled = false; g.add(o); return o; };
    for (const k of ["moonrock_c", "moonrock_n", "moonwall_c", "moonwall_e"]) t[k].wrapS = t[k].wrapT = THREE.RepeatWrapping; for (const k of ["moon_c", "moon_n"]) t[k].wrapS = THREE.RepeatWrapping;
    const crust = new THREE.MeshStandardMaterial({ map: t.moon_c, normalMap: t.moon_n, roughness: 1, metalness: 0, envMapIntensity: 0.35 }), rock = new THREE.MeshStandardMaterial({ map: t.moonrock_c, normalMap: t.moonrock_n, vertexColors: true, roughness: 0.95, metalness: 0, envMapIntensity: 0.4 }), wall = new THREE.MeshStandardMaterial({ map: t.moonwall_c, emissiveMap: t.moonwall_e, emissive: "#ffffff", emissiveIntensity: 0.85, roughness: 0.8, metalness: 0.3, envMapIntensity: 0.4 });
    this.mats = { crust, rock, wall }; this.ball = new THREE.Group(); this.ball.position.set(AX, CY, 0); g.add(this.ball); for (let k = 0; k < 5; k++) for (const [n, q] of [["crust", crust], ["crust2", crust], ["far", rock], ["far_wall", wall], ["near", rock], ["near_wall", wall]]) { const o = new THREE.Mesh(m.geo[n], q); o.rotation.x = k * SEG; this.ball.add(o); }
    // 切り口の骨組み：6 度ごとに同じ形なので、見える所の分だけ並べて、6 度の中で回す
    this.cast = K.parts.m_truss.mat.clone(); this.cast.envMapIntensity = 0.7; const L = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), X = V(1, 0, 0), put = (x0, r0, a0, x1, r1, a1, w, d) => { const p0 = V(x0, r0 * Math.cos(a0), r0 * Math.sin(a0)), p1 = V(x1, r1 * Math.cos(a1), r1 * Math.sin(a1)), e = p1.clone().sub(p0), l = e.length(); q.setFromUnitVectors(X, e.multiplyScalar(1 / l)); L.push(M.clone().compose(p0.add(p1).multiplyScalar(0.5), q, V(l, w, d))); };
    for (let k = -10; k <= 12; k++) { const a = k * STEP, r = (d) => RF - 11 - d; for (const s of [-1, 1]) { const x = s * RX, y = s * (RX + 3); put(x, r(0), a, x, r(17), a, 1.4, 1.4); put(x, r(0.6), a, x, r(0.6), a + STEP, 1.6, 1.6); put(y, r(9), a, y, r(9), a + STEP, 0.6, 7.4); put(x, r(1), a, x, r(8.5), a + STEP, 0.55, 0.55); } if (k % 2 === 0) { put(-RX, r(1), a, RX, r(1), a, 1.7, 1.5); put(-RX, r(8.6), a, RX, r(8.6), a, 0.9, 0.9); put(-RX, r(8.6), a, 0, r(1.4), a, 0.6, 0.6); put(0, r(1.4), a, RX, r(8.6), a, 0.6, 0.6); } }   /* 左右の柱・階の通路の板・筋かいと、溝を渡る大きな梁（8 度ごと）。岩の層の下から、切れ目の側へ張り出す */ this.ribs = part("m_truss", this.cast); L.forEach((x, k) => this.ribs.setMatrixAt(k, x)); this.ribs.count = L.length; g.remove(this.ribs); this.frame = new THREE.Group(); this.frame.position.copy(this.ball.position); this.frame.add(this.ribs); g.add(this.frame);
    // 作業灯：18 マス分ほど（8 度）ごとに、2 つの階へ交互に。白く光る灯りと、まわりの骨組みを照らす淡い光
    { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "#fff"); r.addColorStop(0.25, "#777"); r.addColorStop(1, "#000"); x.fillStyle = r; x.fillRect(0, 0, 64, 64); const gt = new THREE.CanvasTexture(c), W = []; for (let k = -5; k <= 6; k++) for (const [z, d, o] of [[-1, 7, 0], [1, 7, 0.5], [0, 2.8, 1]]) W.push([z, (k * 2 + o * 2) * STEP, RF - 11 - d]); const lamp = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 0.45, 2.6), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffe9c8").multiplyScalar(3) }), W.length), pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(16, 11), new THREE.MeshBasicMaterial({ map: gt, color: "#a8855c", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), W.length), F = new THREE.Matrix4(), side = new THREE.Matrix4().makeRotationY(-Math.PI / 2), flat = new THREE.Matrix4().makeRotationX(-Math.PI / 2); W.forEach(([z, a, rr], k) => { const at = (x, h) => M.makeRotationX(a).setPosition(x, h * Math.cos(a), h * Math.sin(a)); lamp.setMatrixAt(k, at(z * (RX - 1), rr)); pool.setMatrixAt(k, F.copy(z ? at(z * (RX + 5.6), rr - 1) : at(0, rr - 14)).multiply(z ? side : flat)); }); lamp.frustumCulled = pool.frustumCulled = false; this.frame.add(lamp, pool); }
    this.t = 9; this.a = 0;
  }
  enter() { this.t = 0; }
  draw(now, dt) {
    this.t += dt; this.a += dt * 0.016; this.ball.rotation.x = this.a % SEG; this.frame.rotation.x = this.a % (STEP * 2); const u = smooth(0.5 + this.t / 2.1); this.ball.position.y = this.frame.position.y = CY - 26 * (1 - u);
  }
}
