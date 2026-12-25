// 8 の字の鎖の見え方（場所と動きは chain.js の計算を読むだけ）。
// 通路の両わきを流れる鎖・角の歯車・真ん中の下をくぐる所・4 個の金具（低い棒と高い棒が 1 本ずつ、折り畳める）・形で見分ける板・真ん中の格子の床
import * as THREE from "three";
import { S, EIGHT } from "./rules.js";
import { LOOP, ROUTE, routeAt } from "./stages.js";
import { pinAt, FIRST, U0 } from "./chain.js";
import { headAt } from "./danger.js";
import { COL } from "./marks.js";
import { glowMat } from "./kit.js";
const OFF = 1.75, R = 1.165, H = S / 2, DV = 1.3, DH = 2.9, LINKS = 122, PI = Math.PI, HANG = 1.5 * PI, LOCK = 1.14 * PI;   // 鎖の、通路の真ん中からの離れ・角の丸み。角で延びる長さがちょうど輪の間隔の倍数になるので、鎖は切れ目なく 1 周する
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (u) => { u = clamp(u); return u * u * (3 - 2 * u); }, back = (u) => { u = clamp(u) - 1; return 1 + 2.4 * u * u * u + 1.4 * u * u; }, mod = (a, n) => ((a % n) + n) % n, hot = (c, k) => new THREE.Color(c).multiplyScalar(k), mix = (a, b, u) => a + (b - a) * u;
const M = () => new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), ZA = new THREE.Vector3(0, 0, 1), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), tr = M(), OUT = {};
const GREEN = "#3ef08a", BLUE = "#3a68ff";
// 片側（lat＝1 右・-1 左）の鎖の道。まっすぐと四分の一円をつなぐ
function sidePath(lat) {
  const P = ROUTE.slice(0, -1), n = P.length, dir = P.map((p, i) => { const z = P[(i + 1) % n], l = Math.hypot(z[0] - p[0], z[1] - p[1]); return [(z[0] - p[0]) / l, (z[1] - p[1]) / l]; }), L = [], cut = (i) => { const a = dir[(i + n - 1) % n], b = dir[i], t = a[0] * b[1] - a[1] * b[0]; return t === 0 ? [0, 0] : [t, (t > 0) === (lat > 0) ? OFF - R : -OFF - R]; };   // 外回りなら延び、内回りなら縮む
  let s = 0; for (let i = 0; i < n; i++) { const [dx, dy] = dir[i], z = P[(i + 1) % n], len = Math.hypot(z[0] - P[i][0], z[1] - P[i][1]), c0 = cut(i), c1 = cut((i + 1) % n), a = c0[0] ? -c0[1] : 0, b = c1[0] ? len + c1[1] : len, ox = P[i][0] + dy * OFF * lat, oy = P[i][1] - dx * OFF * lat; L.push({ x: ox + dx * a, y: oy + dy * a, dx, dy, l: b - a, s0: s + a, s1: s + b }); if (c1[0]) { const t = c1[0], cx = ox + dx * b - dy * R * t, cy = oy + dy * b + dx * R * t; L.push({ arc: 1, cx, cy, a0: Math.atan2(oy + dy * b - cy, ox + dx * b - cx), t, l: (PI / 2) * R, s0: s + b, s1: 0 }); } s += len; }
  let a = 0; L.forEach((k, i) => { k.a = a; a += k.l; if (k.arc) k.s1 = L[(i + 1) % L.length].s0 + (i === L.length - 1 ? LOOP : 0); }); return { L, len: a, gears: L.filter((k) => k.arc) };
}
function at(P, a, o) { a = mod(a, P.len); let i = P.i || 0; const L = P.L; if (a < L[i].a) i = 0; while (i < L.length - 1 && a >= L[i].a + L[i].l) i++; P.i = i; const k = L[i], u = a - k.a; if (k.arc) { const w = k.a0 + (k.t * u) / R; o.x = k.cx + R * Math.cos(w); o.y = k.cy + R * Math.sin(w); o.dx = -Math.sin(w) * k.t; o.dy = Math.cos(w) * k.t; } else { o.x = k.x + k.dx * u; o.y = k.y + k.dy * u; o.dx = k.dx; o.dy = k.dy; } return o; }
const arcOf = (P, s) => { s = mod(s, LOOP); for (const k of P.L) for (const z of [s, s - LOOP, s + LOOP]) if (z >= k.s0 && z < k.s1) return k.a + ((z - k.s0) / (k.s1 - k.s0)) * k.l; return 0; };   // 道の s マス目は、その側の鎖の何マス目か
const dive = (x, y, dx) => { const h = Math.abs(dx) > 0.7, d = h ? Math.abs(x) : Math.abs(y), w = h ? Math.abs(y) : Math.abs(x); return w > 3 ? 0 : (h ? DH : DV) * smooth((3.4 - d) / 1.6); };   // 真ん中の床の下へ下がる深さ。左右の鎖が、奥と手前の鎖のさらに下を通る
export const grate = (i, j) => { const x = Math.abs(i - (EIGHT - 1) / 2), y = Math.abs(j - (EIGHT - 1) / 2); return (x <= 1 && y <= 2) || (x <= 2 && y <= 1); };
const yaw = (dx, dy, lat) => Math.atan2(-dx, dy) + (lat < 0 ? PI : 0);
export class ChainView {
  constructor(view, s, K, okTex) {
    this.v = view; const g = (this.g = new THREE.Group()); g.visible = false; s.add(g); const p = K.parts, dull = new Map(), dim = (m) => { if (!dull.has(m)) { const q = view.im(m).clone(); q.color.multiplyScalar(0.42); q.envMapIntensity = 0.6; dull.set(m, q); } return dull.get(m); }, im = (n, max, cast = false, mat = null) => { const o = new THREE.InstancedMesh(p[n].geo, mat || (/link|gear|rail|yoke|grate/.test(n) ? dim(p[n].mat) : view.im(p[n].mat)), max); o.frustumCulled = false; o.castShadow = cast; o.receiveShadow = !mat; o.count = 0; g.add(o); return o; }, gl = (n, max) => { const o = im(n + "__glow", max, false, new THREE.MeshBasicMaterial({ fog: false })); o.userData.off = p[n + "__glow"].pos.clone().sub(p[n].pos); for (let k = 0; k < max; k++) o.setColorAt(k, new THREE.Color()); return o; };
    this.P = [sidePath(1), sidePath(-1)]; this.link = im("c_link", LINKS * 2, true); this.gear = im("c_gear", 12); this.rail = im("c_rail", 160); this.base = im("c_base", 8, true); this.baseG = gl("c_base", 8); this.mast = im("c_mast", 8, true); this.low = im("c_low", 32, true); this.lowG = gl("c_low", 32); this.high = im("c_high", 32, true); this.highG = gl("c_high", 32); this.plate = [0, 1, 2, 3].map((k) => im("c_p" + k, 3, true)); this.yoke = im("c_yoke", 4); this.grate = im("c_grate", 21);
    this.oks = [...Array(16)].map(() => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: okTex, transparent: true, depthWrite: false, fog: false })); o.renderOrder = 142; o.visible = false; g.add(o); return o; });
    let n = 0; for (const P of this.P) for (const k of P.L) if (!k.arc) { const c = Math.max(1, Math.round(k.l)), f = k.l / c; for (let i = 0; i < c; i++) { const u = (i + 0.5) * f, x = k.x + k.dx * u, y = k.y + k.dy * u; if (dive(x, y, k.dx) > 0.02) continue; const lat = P === this.P[0] ? 1 : -1; this.rail.setMatrixAt(n++, M().compose(new THREE.Vector3(x * S, 0, -y * S), new THREE.Quaternion().setFromAxisAngle(UP, yaw(k.dx, k.dy, lat)), new THREE.Vector3(1, 1, f))); } } this.rail.count = n; this.pins = [0, 1, 2, 3].map(() => ({ low: { t: -9, f: HANG }, high: { t: -9, f: HANG }, x: 0 })); this.sent = 0; this.spin = 0;
  }
  reset() { for (const p of this.pins) { p.low = { t: -9, f: HANG, on: 0 }; p.high = { t: -9, f: HANG, on: 0 }; p.free = 9; } this.last = null; }
  closed(o, g) { this.pins[o.a.n][o.m].t = g.t; this.pins[o.a.n].free = g.t; this.pins[o.a.n].from = 8.5 - headAt({ ...o.a }, g.t); }
  put(o, m, c) { const k = o.count++; o.setMatrixAt(k, o.userData.off ? tr.copy(m).multiply(OUT.t.makeTranslation(o.userData.off.x, o.userData.off.y, o.userData.off.z)) : m); if (c) o.setColorAt(k, c); }
  // 金具 n の片側の場所と向き：ふだんは鎖の上。攻撃の間は、通路のわきのまっすぐな線の上で、床の下から上がって来る
  pose(L, n, lat, P, t, o) {
    const a = L.a && L.a.n === n ? L.a : null, s = pinAt(n, L.sent), w = a ? clamp((t - a.at) / a.warn) : 0; at(P, arcOf(P, s), o); o.h = -dive(o.x, o.y, o.dx); const free = (t - this.pins[n].free) / 0.35, k = a ? a.k : free < 1 && free >= 0 ? this.last : -1; if (k === null || k < 0) return o;
    const z = routeAt(k * 8 + 4), u = a ? (t < a.go ? U0 : 8.5 - headAt(a, t)) - 4 : 8 - (L.sent - k * 8) - 4, x = z.x + z.vx * u + z.vy * OFF * lat, y = z.y + z.vy * u - z.vx * OFF * lat, m = a ? 1 : 1 - smooth(free), h = a ? -2.6 * (1 - smooth((w - 0.2) / 0.34)) : 0; o.x = mix(o.x, x, m); o.y = mix(o.y, y, m); o.h = mix(o.h, h, m); o.dx = mix(o.dx, z.vx, m); o.dy = mix(o.dy, z.vy, m); if (a) this.last = a.k; return o;
  }
  draw(g, now, dt, y0) {
    const on = g.stage === "eight" && (!g.trans || !!g.trans.swapped); this.g.visible = on; if (!on) return; const L = g.loop, t = g.t, G = this; this.g.position.y = y0; OUT.t ??= M(); if (g !== this.game || g.run !== this.run) { this.game = g; this.run = g.run; this.reset(); }
    for (const o of [this.link, this.gear, this.base, this.baseG, this.mast, this.low, this.lowG, this.high, this.highG, this.yoke, ...this.plate]) o.count = 0; const o = {}, o2 = {}, m = M(), sent = L.sent + (L.k > 7 ? 0 : 0.018 * Math.sin(now * 31) * (L.a && L.ph === "warn" ? 1 : 0));
    // 鎖：輪は 1 つおきに 90 度寝かせる。床の下へは、坂に沿って下がる
    this.P.forEach((P) => { for (let i = 0; i < LINKS; i++) { const a = i * 0.5 - sent; at(P, a + 0.12, o2); const h1 = dive(o2.x, o2.y, o2.dx); at(P, a, o); const h0 = dive(o.x, o.y, o.dx); e.set(Math.atan((h0 - h1) / (0.12 * S)), yaw(o.dx, o.dy, 1), 0, "YXZ"); q.setFromEuler(e); if (i % 2) q.multiply(tqz); G.link.setMatrixAt(G.link.count++, m.compose(v.set(o.x * S, 0.02 - h0, -o.y * S), q, one)); } for (const k of P.gears) { q.setFromAxisAngle(UP, (k.t * -sent) / R + 0.2); G.gear.setMatrixAt(G.gear.count++, m.compose(v.set(k.cx * S, -0.04, -k.cy * S), q, one)); } });
    // 金具
    const B = M(), A = M(), pushArm = (mesh, glowM, c, n, off) => { for (let i = 0; i < n; i++) { tr.makeTranslation(-(0.25 * S + i * H), off, 0); m.multiplyMatrices(A, tr); mesh.setMatrixAt(mesh.count++, m); const z = glowM.count++; glowM.setMatrixAt(z, m); glowM.setColorAt(z, c); } }; let ok = 0;
    for (let n = 0; n < 4; n++) {
      const pin = this.pins[n], a = L.a && L.a.n === n ? L.a : null, next = L.k < 8 && L.k % 4 === n, w = a ? clamp((t - a.at) / a.warn) : 0, st = L.pins[n], full = st.low && st.high, C2 = [];
      for (const side of [0, 1]) {
        const lat = side ? -1 : 1, outer = (L.k < 4) === (lat > 0); this.pose(L, n, lat, this.P[side], t, o); C2.push({ ...o }); q.setFromAxisAngle(UP, yaw(o.dx, o.dy, lat)); B.compose(v.set(o.x * S, 0.1 + o.h, -o.y * S), q, one); this.put(this.base, B); const col = full ? hot(BLUE, 1.5) : next ? hot(GREEN, a ? 2 : 1.2 + 0.5 * Math.sin(now * 7)) : hot("#33424c", 0.7); this.put(this.baseG, B, col); let tall = 0;
        for (const mode of ["low", "high"]) {
          const z = pin[mode], use = a && a.modes[outer ? 0 : 2] === mode, split = a && a.modes[0] !== a.modes[2], shut = st[mode], hi = mode === "high"; let f = HANG, k = 3; if (shut) f = mix(z.f0 ?? 0, LOCK, back((t - z.t) / 0.26)); else if (use) { f = HANG * (1 - back((w - 0.4) / 0.36)); f = Math.max(f, -0.1) + 0.015 * Math.sin(now * 60 + side) * (w > 0.78 && w < 1 ? 1 : 0); if (split) k = outer ? 2 : 4; }
          if (hi) { const up = use ? smooth((w - 0.3) / 0.3) : shut ? 1 - smooth((t - z.t) / 0.3) : 0; tall = Math.max(tall, up); } if (!use && !shut) f = HANG; const py = hi ? mix(0.75, 1.92, tall) : 0.39; A.copy(B).multiply(OUT.t.makeTranslation(hi ? 0.06 : 0, py, hi ? 0.12 : -0.12)).multiply(tr.makeRotationAxis(ZA, -f)); const lit = shut ? hot(BLUE, 1.1) : use ? hot(COL[mode], 2.6) : hot(COL[mode], 0.35); pushArm(hi ? this.high : this.low, hi ? this.highG : this.lowG, lit, k, hi ? -0.6 : 0);
        }
        if (tall > 0.02) { m.copy(B).multiply(tr.makeScale(1, tall * 1.2, 1)).multiply(OUT.t.makeTranslation(0.06, 0.2, 0.12)); this.put(this.mast, m); }
        // 形の板：立てておき、真ん中の下をくぐる時だけ寝かせる
        const flat = smooth(-o.h / 0.9), pl = this.plate[n]; m.copy(B).multiply(OUT.t.makeTranslation(1.0 + 0.3 * flat, mix(1.35, 0.3, flat), 0)).multiply(tr.makeRotationX(flat * PI / 2)); pl.setMatrixAt(pl.count++, m);
        for (const mode of ["low", "high"]) { const s = this.oks[ok++]; s.visible = !!st[mode]; if (s.visible) { const u = (t - pin[mode].t) / 0.2; s.scale.setScalar(1.05 * back(u) * (u < 1 ? 1.2 : 1)); s.position.set((mode === "low" ? -0.42 : 0.42), 1.25 - 0.9 * flat, 0.75).applyMatrix4(B); s.position.y += 0.2; } }
      }
      const [c, d] = C2; let x = (c.x + d.x) / 2, y = (c.y + d.y) / 2, h = Math.min(c.h, d.h); q.setFromAxisAngle(UP, yaw(c.dx + d.dx, c.dy + d.dy, 1)); m.compose(v.set(x * S, h - 0.45, -y * S), q, one); this.yoke.setMatrixAt(this.yoke.count++, m); m.multiply(tr.makeTranslation(0, 0.02, 0)).multiply(OUT.t.makeRotationX(PI / 2)).multiply(tr.makeScale(1.35, 1.35, 1)); this.plate[n].setMatrixAt(this.plate[n].count++, m);
    }
    for (const o3 of [this.link, this.gear, this.base, this.baseG, this.mast, this.low, this.lowG, this.high, this.highG, this.yoke, ...this.plate]) { o3.instanceMatrix.needsUpdate = true; if (o3.instanceColor) o3.instanceColor.needsUpdate = true; }
    if (dt > 0 && Math.abs(L.v) > 3 && Math.random() < dt * 26) { const P = this.P[Math.random() < 0.5 ? 0 : 1], z = at(P, arcOf(P, L.s + 1 + Math.random() * 3), o); if (dive(z.x, z.y, z.dx) < 0.1) { this.v.fx.floor(IQ); this.v.fx.sparks(v.set(z.x * S, 0.25, -z.y * S).clone(), 2, { color: "#ffd9a0", up: 2.4, out: 1.8, life: 0.3 }); } }   // 鎖が走っている間の、細かい火花
  }
  // 閉じた瞬間の、左右の根もとの場所
  roots(g, n) { return [0, 1].map((side) => { const o = this.pose(g.loop, n, side ? -1 : 1, this.P[side], g.t, {}); return new THREE.Vector3(o.x * S, 0.6, -o.y * S); }); }
}
const tqz = new THREE.Quaternion().setFromAxisAngle(ZA, PI / 2), IQ = new THREE.Quaternion();
