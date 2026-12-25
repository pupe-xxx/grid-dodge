// 火花・煙・床の衝撃の輪・破片
import * as THREE from "three";
const N = 220, Z = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion(), m = new THREE.Matrix4(), s3 = new THREE.Vector3(), d = new THREE.Vector3(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0), R = (a) => (Math.random() - 0.5) * 2 * a;
const vv = new THREE.Vector3();
export class Fx {
  q = new THREE.Quaternion(); up = new THREE.Vector3(0, 1, 0);   // 今の床の向き。使う側が、床が変わるたびに入れる
  floor(quat) { this.q.copy(quat); this.up.set(0, 1, 0).applyQuaternion(quat); }
  constructor(scene, glow) {
    this.sp = Array.from({ length: N }, () => ({ t: 9, life: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), w: 1 })); this.k = 0; const g = new THREE.BoxGeometry(0.035, 0.035, 1); this.im = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: "#ffffff", fog: false, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), N); this.im.frustumCulled = false; for (let k = 0; k < N; k++) { this.im.setMatrixAt(k, HIDE); this.im.setColorAt(k, new THREE.Color("#fff")); } scene.add(this.im); this.col = new THREE.Color();
    this.puffs = Array.from({ length: 26 }, () => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: "#8fa6bd", transparent: true, opacity: 0, depthWrite: false })); o.visible = false; scene.add(o); return { o, t: 9, life: 1, v: new THREE.Vector3(), k: 1 }; }); this.pk = 0;
    this.rings = Array.from({ length: 5 }, () => { const o = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); o.visible = false; scene.add(o); return { o, t: 9 }; }); this.rk = 0;
  }
  sparks(p, n, { color = "#ffb060", up = 4, out = 5, dir = null, life = 0.5 } = {}) { for (let i = 0; i < n; i++) { const o = this.sp[this.k], a = Math.random() * 6.283, r = out * (0.3 + Math.random()); o.t = 0; o.life = life * (0.5 + Math.random()); o.p.copy(p); o.v.set(Math.cos(a) * r, up * (0.3 + Math.random()), Math.sin(a) * r).applyQuaternion(this.q); (o.g ??= new THREE.Vector3()).copy(this.up); if (dir) o.v.addScaledVector(dir, 5 + Math.random() * 6); this.im.setColorAt(this.k, this.col.set(color).multiplyScalar(2.5 + Math.random() * 3)); this.k = (this.k + 1) % N; } this.im.instanceColor.needsUpdate = true; }
  puff(p, n, { k = 1, out = 2, life = 0.7, color = "#8fa6bd", a = 0.3 } = {}) { for (let i = 0; i < n; i++) { const u = this.puffs[this.pk++ % this.puffs.length], t = Math.random() * 6.283; u.t = 0; u.life = life * (0.7 + Math.random() * 0.6); u.k = k; u.a = a; u.o.material.color.set(color); u.o.position.copy(p); u.v.set(Math.cos(t) * out, 0.5 + Math.random(), Math.sin(t) * out).applyQuaternion(this.q); u.o.visible = true; } }
  ring(p, color, r = 3, life = 0.45) { const u = this.rings[this.rk++ % 5]; u.t = 0; u.l = life; u.r = r; u.o.position.copy(p).addScaledVector(this.up, 0.1); u.o.quaternion.copy(this.q); u.o.material.color.set(color).multiplyScalar(2); u.o.visible = true; }
  update(dt) {
    for (let k = 0; k < N; k++) { const o = this.sp[k]; if (o.t > o.life) continue; o.t += dt; if (o.t > o.life) { this.im.setMatrixAt(k, HIDE); continue; } o.v.addScaledVector(o.g, -16 * dt); o.p.addScaledVector(o.v, dt); const l = o.v.length(), w = 1 - o.t / o.life; q.setFromUnitVectors(Z, d.copy(o.v).divideScalar(l || 1)); m.compose(o.p, q, s3.set(w, w, Math.min(0.7, l * 0.045))); this.im.setMatrixAt(k, m); } this.im.instanceMatrix.needsUpdate = true;
    for (const u of this.puffs) { if (u.t > u.life) continue; u.t += dt; const w = u.t / u.life; if (w >= 1) { u.o.visible = false; continue; } u.v.multiplyScalar(1 - 2.5 * dt); u.o.position.addScaledVector(u.v, dt); u.o.scale.setScalar(u.k * (0.8 + 2 * w)); u.o.material.opacity = u.a * (1 - w); }
    for (const u of this.rings) { if (!u.o.visible) continue; u.t += dt; const w = u.t / u.l; if (w >= 1) { u.o.visible = false; continue; } u.o.scale.setScalar(0.6 + (u.r - 0.6) * (1 - (1 - w) ** 3)); u.o.material.opacity = 0.8 * (1 - w); }
  }
}
