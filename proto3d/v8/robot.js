// 操作するロボットの動き。体は伸び縮みさせず、足は着いている間 1 点に止める（走る速さと足の運びを同じ式で決める）
import * as THREE from "three";
import { build } from "./kit.js";
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), lerp = (a, b, k) => a + (b - a) * k, M = new THREE.Matrix4(), ex = V(), ey = V(), ez = V();
const LEG = 0.38, UPPER = 0.34, FORE = 0.36, ANKLE = 0.12, CYCLE = 2.5, DUTY = 0.34;   // CYCLE＝左右 1 歩ずつで進む長さ、DUTY＝1 周りのうち足が着いている割合
// 部品の長い向き（-Y）を d に、前（+Z）をなるべく f に向ける
function pose(o, d, f) { ey.copy(d).negate().normalize(); ex.crossVectors(ey, f).normalize(); ez.crossVectors(ex, ey); o.quaternion.setFromRotationMatrix(M.makeBasis(ex, ey, ez)); }
function limb(up, low, R, T, a, b, pole, f) {   // 2 本の骨で R から T へ届かせる。関節は pole の側へ曲がる
  const d = T.clone().sub(R), l = Math.min(d.length(), a + b - 0.002); d.normalize(); const x = (a * a - b * b + l * l) / (2 * l), h = Math.sqrt(Math.max(0, a * a - x * x)), p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), J = R.clone().addScaledVector(d, x).addScaledVector(p, h), E = R.clone().addScaledVector(d, l);
  up.position.copy(R); pose(up, J.clone().sub(R), f); low.position.copy(J); pose(low, E.clone().sub(J), f); return E;
}
export class Robot {
  constructor(K, glow) {
    const names = Object.keys(K.parts).filter((k) => K.parts[k].set === "robot" && !k.endsWith("__glow")); this.root = new THREE.Group(); this.g = build(K, names, glow); this.root.add(this.g); this.n = this.g.userData; this.mat = K.mats.robot; this.mat.envMapIntensity = 0.55; this.mat.color.set("#c4ccd6");
    this.chest = new THREE.Group(); this.g.add(this.chest); for (const k of ["torso", "head"]) { this.n[k].position.set(0, k === "head" ? 0.6 : 0, 0); this.chest.add(this.n[k]); } for (const q of "lr") for (const k of ["arm_", "fore_"]) this.chest.add(this.n[k + q]);
    this.ph = 0; this.face = Math.PI; this.sp = 0; this.duck = 0; this.sq = 0; this.wasAir = false; this.lean = 0; this.carry = 0; this.t = 0; this.hold = V(); this.back = V(); this.backQ = new THREE.Quaternion();
  }
  // v＝進む速さ（画面の長さ／秒）と向き、g＝遊びの計算
  update(g, vx, vz, dt, S) {
    const n = this.n, sp = Math.hypot(vx, vz), k = (r) => 1 - Math.exp(-r * dt); this.t += dt; this.sp += (sp - this.sp) * k(16);
    if (sp > 0.6) { let d = Math.atan2(vx, vz) - this.face; d = Math.atan2(Math.sin(d), Math.cos(d)); this.face += d * k(18); } this.g.rotation.y = this.face;
    this.duck += (g.duck - this.duck) * k(26); if (this.wasAir && !g.air) this.sq = 1; this.wasAir = g.air > 0; this.sq = Math.max(0, this.sq - dt * 5.5); this.carry += ((g.hold ? 1 : 0) - this.carry) * k(14);
    const run = Math.min(1, this.sp / (2.5 * S)), D = this.duck, A = g.air > 0 ? 1 : 0, u = A ? Math.sin(Math.PI * Math.min(1, g.z / 1.4) * 0.5) : 0, cyc = CYCLE * lerp(1, 0.62, D) * lerp(0.55, 1, run); if (!A) this.ph = (this.ph + (this.sp * dt) / cyc) % 1;
    const reach = (DUTY * cyc) / 2, w = 2 * Math.PI * this.ph, bob = run * (1 - D) * 0.05 * Math.cos(2 * w - 0.9), sq = Math.sin(Math.min(1, this.sq) * Math.PI) * 0.16, hip = lerp(lerp(0.86, 0.79, run) + bob - sq + Math.sin(this.t * 2.2) * 0.008 * (1 - run), 0.44, D);
    this.lean += (lerp(0.03 + run * 0.24 + sq * 0.8, 1.02, D) - A * 0.1 - this.lean) * k(20); n.pelvis.position.set(0, hip + 0.04, -0.12 * D); n.pelvis.rotation.set(this.lean * 0.4, Math.sin(w) * 0.12 * run, 0);
    this.chest.position.set(0, hip + 0.12, -0.12 * D); this.chest.rotation.set(this.lean, -Math.sin(w) * 0.16 * run, 0); n.head.rotation.set(-this.lean * 0.82, Math.sin(w) * 0.1 * run, 0);
    const f = V(0, 0, 1);
    for (const q of "lr") {
      const s = q === "l" ? 1 : -1, p = (this.ph + (s > 0 ? 0 : 0.5)) % 1; let z = 0, y = 0, tilt = 0;
      if (p < DUTY) z = lerp(reach, -reach, p / DUTY); else { const v = (p - DUTY) / (1 - DUTY), e = v * v * (3 - 2 * v); z = lerp(-reach, reach, e); y = Math.sin(Math.PI * Math.min(1, v * 1.08)) * lerp(0.34, 0.12, D) * run; tilt = Math.sin(Math.PI * v) * 0.75 * (1 - v) - 0.25 * v * v; }
      const m = Math.min(1, run * 4); z *= m; y *= m; tilt *= m * run; if (A) { z = lerp(z, s > 0 ? 0.2 : -0.16, u); y = lerp(y, s > 0 ? 0.4 : 0.28, u); tilt = 0.45 * u; }
      const R = V(s * 0.17, hip, -0.12 * D), E = limb(n["thigh_" + q], n["shin_" + q], R, V(s * lerp(0.17, 0.23, D), ANKLE + y, z - 0.04 * D), LEG, LEG, V(s * 0.25 * D, 0, 1), f); n["foot_" + q].position.copy(E); n["foot_" + q].rotation.set(tilt, s * 0.12 * D, 0);
      // 腕：走る時は足と逆に振る。跳ぶ時は上げ、しゃがむ時は前にたたむ。運ぶ時は電池の両わきを持つ
      const a = Math.sin(w + (s > 0 ? Math.PI : 0)) * run, sh = V(s * 0.44, 0.44, 0), idle = V(s * 0.52, -0.2, 0.06), runH = V(s * (0.46 - 0.08 * Math.max(0, a)), 0.06 + 0.16 * Math.max(0, a), 0.12 + a * 0.36), h = idle.lerp(runH, Math.min(1, run * 1.5)); h.lerp(V(s * 0.68, 0.66, 0.1), u * 0.75); h.lerp(V(s * 0.3, 0.12, 0.42), D); h.lerp(V(s * 0.27, 0.12, 0.42), this.carry);
      limb(n["arm_" + q], n["fore_" + q], sh, h, UPPER, FORE, V(s * 0.6, -0.5, -0.8), f);
    }
    const hit = g.inv > 0 && Math.floor(g.inv * 12) % 2 === 0; this.mat.emissive.set(hit ? "#ff3040" : "#000000"); this.mat.emissiveIntensity = hit ? 0.9 : 0;
    this.chest.updateWorldMatrix(true, false); this.hold.set(0, 0.12, 0.42).applyMatrix4(this.chest.matrixWorld); this.back.set(0, 0.3, -0.52).applyMatrix4(this.chest.matrixWorld); this.chest.getWorldQuaternion(this.backQ);   // back＝背中（電池を付ける所）
  }
}
