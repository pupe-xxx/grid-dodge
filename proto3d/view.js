// 3D の見え方。遊びの計算（game.js）を読んで描くだけで、当たりには関わらない。カメラは盤全体を見下ろす固定
import * as THREE from "three";
import { W, H, N, T, INVUL, MUZZLE, idx } from "./rules.js";
import { dangerAt } from "./danger.js";
import { Marks, COL, label } from "./marks.js";
const S = 2.4, X = (x) => (x - W / 2) * S, Z = (y) => -(y - H / 2) * S;
const CALM = matchMedia("(prefers-reduced-motion: reduce)").matches, LANE = ["front", "back", "left", "right"];
const glowTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.35, "rgba(255,255,255,.45)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
const basic = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o }), add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
export class View {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true }); this.r.setPixelRatio(Math.min(2, devicePixelRatio)); const s = (this.scene = new THREE.Scene()); s.background = new THREE.Color("#050a14");
    this.cam = new THREE.PerspectiveCamera(32, 1, 1, 200); s.add(new THREE.HemisphereLight("#9cc4ff", "#0a1020", 1.1)); const sun = new THREE.DirectionalLight("#fff3e0", 1.5); sun.position.set(-5, 12, 5); s.add(sun);
    this.board = new THREE.Group(); s.add(this.board); this.marks = new Marks(s, S);
    const deep = new THREE.GridHelper(120, 50, "#16334f", "#0d2036"); deep.position.y = -9; s.add(deep);
    if (!CALM) { const n = 90, p = new Float32Array(n * 3); for (let k = 0; k < n; k++) p.set([(Math.random() - 0.5) * 50, -8 + Math.random() * 7, (Math.random() - 0.5) * 50], k * 3); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); this.dust = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTex, color: "#2f6f9f", size: 0.35, opacity: 0.6, ...add })); s.add(this.dust); }
    // 発射口：使う時だけ出す。左右・奥・手前に 1 つずつ（列・行ごとに動かす）
    this.guns = {}; for (const k of LANE) { const g = new THREE.Group(), side = k === "left" || k === "right"; g.add(box(side ? 0.5 : S * 0.72, 0.5, side ? S * 0.72 : 0.5, new THREE.MeshStandardMaterial({ color: "#1a2a40", roughness: 0.6 }))); const e = box(side ? 0.16 : S * 0.6, 0.18, side ? S * 0.6 : 0.16, basic(COL[k])); e.position.set(k === "left" ? 0.22 : k === "right" ? -0.22 : 0, 0.24, k === "front" ? 0.22 : k === "back" ? -0.22 : 0); g.add(e); const bar = box(side ? 0.14 : S * 0.72, 0.1, side ? S * 0.72 : 0.14, basic("#ffffff")); bar.position.set(k === "left" ? -0.42 : k === "right" ? 0.42 : 0, 0.1, k === "front" ? -0.42 : k === "back" ? 0.42 : 0); g.add(bar); g.userData.bar = bar; g.visible = false; s.add(g); this.guns[k] = g; }
    this.backLabel = label("後 ↑", COL.back); this.backLabel.scale.setScalar(2.3); this.backLabel.visible = false; s.add(this.backLabel);
    this.nums = [...Array(W).keys()].map((n) => { const m = label(String(n + 1), COL.sweep, 128, 128, 96); m.scale.setScalar(1.15); m.visible = false; s.add(m); return m; });
    // 弾・玉・トゲ・掃引の光。使い回す
    this.bolts = {}; for (const k of LANE) { const g = new THREE.Group(), side = k === "left" || k === "right", c = COL[k]; const band = box(side ? 0.24 : S * 0.86, 0.2, side ? S * 0.86 : 0.24, basic("#ffffff")); band.position.y = 0.7; g.add(band); const tail = box(side ? 1.7 : S * 0.8, 0.16, side ? S * 0.8 : 1.7, basic(c, { opacity: 0.3, ...add })); tail.position.set(k === "left" ? -0.95 : k === "right" ? 0.95 : 0, 0.62, k === "front" ? -0.95 : k === "back" ? 0.95 : 0); g.add(tail); const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: c, ...add })); gl.scale.setScalar(2.2); gl.material.opacity = 0.6; gl.position.y = 0.7; g.add(gl); g.visible = false; s.add(g); this.bolts[k] = g; }
    this.orbs = [0, 1].map(() => { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 14), new THREE.MeshStandardMaterial({ color: "#ffd0e0", emissive: COL.up, emissiveIntensity: 0.8 })); g.add(c); const f = new THREE.Mesh(new THREE.CylinderGeometry(S * 0.44, S * 0.44, 0.5, 28, 1, true), basic(COL.up, { side: THREE.DoubleSide, opacity: 0.7, ...add })); f.position.y = 0.35; g.add(f); g.userData = { c, f }; g.visible = false; s.add(g); return g; });
    this.spikes = [0, 1].map(() => { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: "#fff0b0", emissive: "#c98a00", emissiveIntensity: 0.6, roughness: 0.4 }); for (const [x, z, h] of [[0, 0, 1.7], [-0.7, -0.65, 1.2], [0.7, -0.6, 1.3], [-0.65, 0.7, 1.15], [0.7, 0.7, 1.35]]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.3, h, 8).translate(0, h / 2, 0), m); c.position.set(x, 0, z); g.add(c); } g.visible = false; s.add(g); return g; });
    this.beam = box(S * 0.92, 2.2, H * S, basic(COL.sweep, { opacity: 0.6, ...add })); this.beam.position.y = 1.1; this.beam.visible = false; s.add(this.beam);
    this.gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.52), new THREE.MeshStandardMaterial({ color: "#c8ffe0", emissive: COL.item, emissiveIntensity: 0.7, roughness: 0.3 })); this.gem.visible = false; s.add(this.gem);
    this.man(); this.face = 0; this.walk = 0; this.px = this.py = 0;
  }
  man() {   // 仮の小さなロボット。足元の白い点が、当たりの点
    const g = (this.me = new THREE.Group()), m = new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#5f7f9c", emissiveIntensity: 0.55, roughness: 0.4 }), P = (geo, x, y, z, mm = m) => { const o = new THREE.Mesh(geo, mm); o.position.set(x, y, z); this.body.add(o); return o; }; this.body = new THREE.Group(); g.add(this.body); this.body.scale.setScalar(1.22);
    P(new THREE.CapsuleGeometry(0.34, 0.42, 6, 14), 0, 0.82, 0); P(new THREE.SphereGeometry(0.33, 20, 16), 0, 1.5, 0); P(new THREE.BoxGeometry(0.46, 0.14, 0.12), 0, 1.53, -0.28, basic("#0b6d8f")); this.legs = [-1, 1].map((k) => P(new THREE.CapsuleGeometry(0.11, 0.24, 4, 8), k * 0.17, 0.26, 0));
    this.line = new THREE.Group(); for (const c of this.body.children.slice()) { const o = new THREE.Mesh(c.geometry, basic("#ffffff", { side: THREE.BackSide })); o.position.copy(c.position); o.scale.setScalar(1.28); this.line.add(o); } this.line.visible = false; this.body.add(this.line);
    const flat = (geo, c, y, o) => { const q = new THREE.Mesh(geo.rotateX(-Math.PI / 2), basic(c, { transparent: true, depthWrite: false, ...o })); q.position.y = y; q.renderOrder = 60; g.add(q); return q; };
    flat(new THREE.CircleGeometry(0.62, 28), "#000000", 0.17, { opacity: 0.42 }); const dot = flat(new THREE.CircleGeometry(0.15, 20), "#ffffff", 0.2, { depthTest: false }); dot.renderOrder = 70; const rim = flat(new THREE.RingGeometry(0.15, 0.2, 24), "#0a1422", 0.2, { depthTest: false }); rim.renderOrder = 70;
    this.guard = flat(new THREE.RingGeometry(0.74, 0.9, 40), COL.item, 0.19, {}); this.scene.add(g);
  }
  setBoard(floor) {
    this.board.clear(); const m = new THREE.MeshStandardMaterial({ color: "#1b3048", roughness: 0.75 }), m2 = new THREE.MeshStandardMaterial({ color: "#21394f", roughness: 0.75 }), e = new THREE.LineBasicMaterial({ color: "#3d6a8c" }), g = new THREE.BoxGeometry(S - 0.1, 0.5, S - 0.1), eg = new THREE.EdgesGeometry(g);
    for (let c = 0; c < N; c++) if (floor[c]) { const i = c % W, j = Math.floor(c / W), b = new THREE.Mesh(g, (i + j) % 2 ? m : m2); b.position.set(X(i + 0.5), -0.16, Z(j + 0.5)); this.board.add(b); const l = new THREE.LineSegments(eg, e); l.position.copy(b.position); this.board.add(l); }
  }
  resize(w, h) {   // 盤と四方の発射口が、必ず画面に入る距離を探す。見下ろす角度は 65 度
    this.r.setSize(w, h, false); const c = this.cam; c.aspect = w / h; c.fov = 32; const A = (65 * Math.PI) / 180, pts = []; for (const [x0, x1, y0, y1] of [[-0.95, W + 0.95, 0, H], [0, W, -1.8, H + 0.95]]) for (const x of [x0, x1]) for (const y of [y0, y1]) for (const q of [0, 0.6]) pts.push(new THREE.Vector3(X(x), q, Z(y)));
    let lo = 10, hi = 160; for (let k = 0; k < 24; k++) { const d = (lo + hi) / 2; let zc = 0; let ok = true; for (let t = 0; t < 3; t++) { c.position.set(0, d * Math.sin(A), d * Math.cos(A) + zc); c.lookAt(0, 0, zc); c.updateProjectionMatrix(); c.updateMatrixWorld(); const v = pts.map((p) => p.clone().project(c)), top = Math.max(...v.map((p) => p.y)), bot = Math.min(...v.map((p) => p.y)); ok = v.every((p) => Math.abs(p.x) < 0.985) && top - bot < 1.97; this.shift = (top + bot) / 2; zc -= this.shift * d * 0.31; } if (ok) hi = d; else lo = d; this.zc = zc; }
  }
  draw(g, dt) {
    const t = g.t, M = this.marks; M.begin(); for (const k of LANE) this.guns[k].visible = this.bolts[k].visible = false; this.backLabel.visible = this.beam.visible = false; for (const o of [...this.orbs, ...this.spikes, ...this.nums]) o.visible = false; let no = 0, ns = 0;
    for (const a of g.attacks) {
      const k = T[a.type], left = Math.max(0, (a.go - t) / k.warn), late = a.go - t < 0.3, live = t >= a.go;
      if (a.type === "sweep") {
        const n = Math.max(0, Math.min(W, Math.ceil((t - a.go - k.hold) / a.gap))), at = (m) => (a.dir > 0 ? m : W - 1 - m);
        for (let m = n; m < W; m++) { const i = at(m), t0 = a.go + m * a.gap, next = m === n, hot = t >= t0 && t < t0 + k.hold; const js = [...Array(H).keys()].filter((j) => g.floor[idx(i, j)]), y0 = js[0], y1 = js[js.length - 1] + 1; M.put("sweep", X(i + 0.5), Z((y0 + y1) / 2), { sx: S * 0.94, sz: (y1 - y0) * S - 0.1, left: next ? Math.min(1, Math.max(0, (t0 - t) / (m ? a.gap : k.warn))) : 0, fill: hot ? 0.85 : next ? 0.34 : 0.10, late: next, a: 1 }); const q = this.nums[m]; q.visible = true; q.position.set(X(i + 0.5), 0.12, Z(-1.6)); q.material.opacity = next ? 1 : 0.55; if (hot) { this.beam.visible = true; this.beam.position.set(X(i + 0.5), 1.1, Z((y0 + y1) / 2)); this.beam.scale.z = (y1 - y0) / H; this.beam.material.opacity = 0.75 * (1 - (t - t0) / k.hold) + 0.2; } }
        continue;
      }
      if (LANE.includes(a.type)) {
        const v = a.type, side = v === "left" || v === "right", d = (t - a.go) * k.speed - MUZZLE, gun = this.guns[v], bar = gun.userData.bar;
        gun.visible = true; gun.position.set(v === "left" ? X(-MUZZLE + 0.25) : v === "right" ? X(W + MUZZLE - 0.25) : X(a.i + 0.5), 0.05, v === "front" ? Z(H + MUZZLE - 0.25) : v === "back" ? Z(-MUZZLE + 0.25) : Z(a.j + 0.5)); bar.visible = !live; bar.scale[side ? "z" : "x"] = Math.max(0.01, left);
        if (v === "back") { this.backLabel.visible = true; this.backLabel.position.set(X(a.i + 0.5), 0.12, Z(-1.02)); }
        if (live) { const b = this.bolts[v]; b.visible = true; const p = v === "left" || v === "back" ? d : (side ? W : H) - d; side ? b.position.set(X(p), 0, Z(a.j + 0.5)) : b.position.set(X(a.i + 0.5), 0, Z(p)); }
      }
      for (const q of a.cells) {
        if (t >= q.b || !g.floor[q.c]) continue; const hot = dangerAt(a, q.c, t), flow = LANE.includes(a.type) && !live && !CALM ? 0.72 + 0.28 * Math.sin(t * 9 - ((a.type === "back" ? q.j : a.type === "front" ? -q.j : a.type === "left" ? q.i : -q.i) * 1.1)) : 1;
        M.put(a.type, X(q.i + 0.5), Z(q.j + 0.5), { left: live ? 1 : left, late: late || live, fill: hot ? 0.5 : 0.1, a: live && !hot ? 0.8 : 0.72 + 0.28 * flow, size: 0.9 });
      }
      const c = a.cells[0];
      if (a.type === "up") { const o = this.orbs[no++ % 2], u = Math.max(0, (a.go - t) / k.warn); o.visible = true; o.position.set(X(c.i + 0.5), 0, Z(c.j + 0.5)); o.userData.c.visible = !live; o.userData.c.position.y = 0.6 + 12 * (1 - (1 - u) * (1 - u)); o.userData.f.visible = live; }
      if (a.type === "down" && live) { const o = this.spikes[ns++ % 2], u = t - a.go; o.visible = true; o.position.set(X(c.i + 0.5), u < k.rise ? -1.6 * (1 - u / k.rise) : t > a.end - 0.08 ? -0.8 : 0.02, Z(c.j + 0.5)); }
    }
    if (g.item) { const i = g.item.c % W, j = Math.floor(g.item.c / W), l = g.item.until - t; this.gem.visible = true; this.gem.position.set(X(i + 0.5), 1.15 + (CALM ? 0 : Math.sin(t * 4) * 0.12), Z(j + 0.5)); this.gem.rotation.y = t * 1.8; M.put("item", X(i + 0.5), Z(j + 0.5), { left: l / 4, late: l < 1, size: l < 1 ? 0.5 + 0.35 * l : 0.85, fill: 0.08 }); } else this.gem.visible = false;
    M.end();
    const dx = g.x - this.px, dy = g.y - this.py, sp = dt > 0 ? Math.hypot(dx, dy) / dt : 0; this.px = g.x; this.py = g.y; this.me.position.set(X(g.x), 0, Z(g.y)); if (sp > 0.3 && sp < 14) { const w = Math.atan2(-dx, dy); let d = w - this.face; d = Math.atan2(Math.sin(d), Math.cos(d)); this.face += d * Math.min(1, dt * 14); } this.body.rotation.y = this.face; this.walk += sp * dt * 5.2; const up = Math.min(1, sp / 2) * 0.17; this.legs[0].position.y = 0.26 + Math.max(0, Math.sin(this.walk)) * up; this.legs[1].position.y = 0.26 + Math.max(0, -Math.sin(this.walk)) * up;
    this.line.visible = g.inv > 0 && Math.floor((INVUL - g.inv) * 12) % 2 === 0; this.guard.visible = g.shield; if (this.dust) this.dust.position.y = Math.sin(performance.now() / 4000) * 0.6;
    this.r.render(this.scene, this.cam);
  }
}
