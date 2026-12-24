// 3D の見え方（読んで描くだけ）。カメラはキャラの後ろ斜め上で、yaw・pitch で 360 度回る。緑＝目標、ほかの色＝攻撃
import * as THREE from "three";
import { W, H, N, S, T, INVUL, LANE, BAR, PAD_TIME } from "./rules.js";
import { dangerAt, from, headAt, arrive } from "./danger.js";
import { Marks, COL } from "./marks.js";
import { build, glowMat } from "./kit.js";
import { light, Post } from "./stage.js";
import { Robot } from "./robot.js";
import { Fx } from "./fx.js";
const X = (x) => (x - W / 2) * S, Z = (y) => -(y - H / 2) * S, CALM = matchMedia("(prefers-reduced-motion: reduce)").matches, GREEN = "#3ef08a", EDGE = (W / 2) * S;
const TURN = { front: Math.PI, back: 0, left: -Math.PI / 2, right: Math.PI / 2 }, YAW = { front: 0, back: Math.PI, left: Math.PI / 2, right: -Math.PI / 2 };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (u) => 1 - (1 - clamp(u)) ** 3, back = (u) => { u = clamp(u); return 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2; };   // back＝少し行き過ぎて戻る
const canvasTex = (w, h, f, rep) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const glow = canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.25, "rgba(255,255,255,.45)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
const wallTex = canvasTex(512, 512, (g, w, h) => { g.fillStyle = "#060d19"; g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(53,224,255,.16)"; g.lineWidth = 2; for (let q = 0; q <= w; q += 64) { g.beginPath(); g.moveTo(q, 0); g.lineTo(q, h); g.moveTo(0, q); g.lineTo(w, q); g.stroke(); } for (let i = 0; i < 18; i++) { const y = Math.floor(Math.random() * 8) * 64, x = Math.random() * w, l = 60 + Math.random() * 200, r = g.createLinearGradient(x, 0, x + l, 0); r.addColorStop(0, "rgba(53,224,255,0)"); r.addColorStop(1, "rgba(120,240,255,.8)"); g.fillStyle = r; g.fillRect(x, y - 2, l, 4); } }, true);
const fillTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 6, 32, 32, 46); r.addColorStop(0, "#fff"); r.addColorStop(1, "#777"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const beamTex = canvasTex(8, 128, (g, w, h) => { const r = g.createLinearGradient(0, 0, 0, h); r.addColorStop(0, "rgba(255,255,255,0)"); r.addColorStop(1, "rgba(255,255,255,1)"); g.fillStyle = r; g.fillRect(0, 0, w, h); });
const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }, basic = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o }), mesh = (g, m) => new THREE.Mesh(g, m);
const pillar = (r, h, o) => mesh(new THREE.CylinderGeometry(r, r, h, 24, 1, true).translate(0, h / 2, 0), basic(GREEN, { map: beamTex, opacity: o, side: THREE.DoubleSide, fog: false, ...add }));
const hot = (c, k) => new THREE.Color(c).multiplyScalar(k), m4 = new THREE.Matrix4(), v3 = new THREE.Vector3(), tc = new THREE.Color();
export class View {
  constructor(canvas, K) {
    this.K = K; const low = (this.low = matchMedia("(pointer: coarse)").matches), r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" })), s = (this.scene = new THREE.Scene()), bg = new THREE.Color("#04080f"); s.background = bg; s.fog = new THREE.Fog(bg, 30, 80);
    this.cam = new THREE.PerspectiveCamera(50, 1, 0.3, 200); this.at = new THREE.Vector3(); this.sun = light(r, s, low ? 1024 : 2048); this.post = new Post(r, s, this.cam); this.maxDpr = low ? 1.75 : 2; this.slow = 0; this.shakeT = 0; this.shakeK = 0;
    wallTex.repeat.set(5, 2); const room = mesh(new THREE.BoxGeometry(76, 34, 76), basic("#bfe8ff", { map: wallTex, side: THREE.BackSide })); room.position.y = -2; s.add(room); const deep = new THREE.GridHelper(76, 32, "#35e0ff", "#123a5a"); deep.position.y = -17; deep.material.transparent = true; deep.material.opacity = 0.45; s.add(deep); const under = mesh(new THREE.PlaneGeometry(64, 64).rotateX(-Math.PI / 2), basic("#1f8cff", { map: glow, opacity: 0.4, fog: false, ...add })); under.position.y = -14; s.add(under);
    if (!CALM) { const n = 240, p = new Float32Array(n * 3); for (let k = 0; k < n; k++) p.set([(Math.random() - 0.5) * 60, -15 + Math.random() * 24, (Math.random() - 0.5) * 60], k * 3); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); this.dust = new THREE.Points(g, new THREE.PointsMaterial({ map: glow, color: "#7fe8ff", size: 0.2, opacity: 0.6, ...add })); s.add(this.dust); }
    this.board = new THREE.Group(); s.add(this.board); this.marks = new Marks(s, S); this.fx = new Fx(s, glow);
    this.lamps = [0, 1].map(() => { const l = new THREE.PointLight("#ff8a2a", 0, 11, 1.6); s.add(l); return l; });   // 近い攻撃 2 つが、床とロボットを照らす
    const put = (g) => { g.visible = false; s.add(g); return g; }, streak = (c, w, l, o) => { const q = mesh(new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2).translate(0, 0, -l / 2), basic(c, { map: beamTex, opacity: o, side: THREE.DoubleSide, fog: false, ...add })); return q; };
    this.drills = [...Array(4)].map(() => { const g = build(K, ["drill_head", "drill_body"], glowMat("#ff7a1e", 3)), t = new THREE.Group(); for (const a of [0, 1.05, 2.1]) { const q = streak("#ff8a2a", 1.5, 5.5, 0.4); q.rotation.z = a; t.add(q); } t.position.set(0, 1.15, -1.2); g.add(t); g.userData.trail = t; return put(g); });
    this.hatches = [...Array(4)].map(() => put(build(K, ["hatch", "hatch_l", "hatch_r"], glowMat("#ff7a1e", 1))));
    this.bars = { low: put(this.bar("roller", "sled", "#ffd21f")), high: put(this.bar("saw", "mast", "#a06bff")) };
    this.hammers = [0, 1].map(() => put(build(K, ["hammer"], glowMat("#ff3d7a", 3)))); this.spears = [0, 1].map(() => put(build(K, ["spears", "mouth"], glowMat("#ff2a2a", 2))));
    this.shards = [...Array(24)].map(() => put(mesh(new THREE.TetrahedronGeometry(0.2), basic(hot("#9dffc8", 2), { transparent: true, fog: false })))); this.sh = 0;
    this.here = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(S * 0.96, S * 0.96).rotateX(-Math.PI / 2)), new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.6 })); s.add(this.here);
    this.me = new Robot(K, glowMat("#35e0ff", 1.8)); s.add(this.me.root); this.dot = mesh(new THREE.CircleGeometry(0.13, 20).rotateX(-Math.PI / 2), basic("#ffffff", { transparent: true, depthTest: false, depthWrite: false, fog: false })); this.dot.renderOrder = 70; s.add(this.dot); this.blob = mesh(new THREE.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2), basic("#000000", { map: glow, transparent: true, opacity: 0.75, depthWrite: false })); this.blob.renderOrder = 60; s.add(this.blob); this.px = this.py = 0; this.ps = 0;
  }
  many(name, n, mats) {   // 同じ部品を n 個、1 回で描く
    const p = this.K.parts[name], e = this.K.parts[name + "__glow"], im = new THREE.InstancedMesh(p.geo, p.mat, n), L = [im]; im.castShadow = im.receiveShadow = true; if (e) { const q = new THREE.InstancedMesh(e.geo, mats, n); q.userData.off = e.pos.clone().sub(p.pos); L.push(q); } for (const q of L) q.frustumCulled = false; return L;
  }
  bar(kind, end, color) {   // 幅いっぱいの棒：真ん中の部品を 9 つ並べ、両端に台
    const K = this.K, g = new THREE.Group(), glowM = glowMat(color, 2.4), spin = new THREE.Group(); g.add(spin); g.userData = { spin, kind, discs: null };
    const lay = (name, n, at) => { const L = this.many(name, n, glowM); for (const q of L) { for (let k = 0; k < n; k++) { const o = q.userData.off || v3.set(0, 0, 0); q.setMatrixAt(k, m4.makeTranslation(at(k) + o.x, o.y, o.z)); } } return L; };
    if (kind === "roller") { spin.position.y = 0.36; spin.add(...lay("roller", W, (k) => (k - 4) * S)); } else { const L = lay("saw_beam", W, (k) => (k - 4) * S); g.add(...L); const [d] = this.many("saw_disc", W * 2); g.add(d); g.userData.discs = d; }
    for (const x of [1, -1]) { const e = build(K, [end], glowM); e.position.x = x * (EDGE + 0.08); e.scale.x = x; g.add(e); }
    const f = mesh(new THREE.PlaneGeometry(W * S, S * 0.5).rotateX(-Math.PI / 2), basic(color, { opacity: 0.4, fog: false, ...add })); f.position.y = 0.13; f.renderOrder = 40; g.add(f); g.userData.floor = f;
    const t = mesh(new THREE.PlaneGeometry(W * S, 3.4).rotateX(-Math.PI / 2).translate(0, 0, -1.7), basic(color, { map: beamTex, opacity: 0.3, side: THREE.DoubleSide, fog: false, ...add })); t.position.y = kind === "roller" ? 0.36 : 1.6; g.add(t); g.userData.trail = t; return g;
  }
  setBoard(g) {   // 面の床と目標を作り直す
    const B = this.board, K = this.K; B.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); B.clear(); const L = (this.cells = [...Array(N).keys()].filter((c) => g.floor[c])), white = new THREE.MeshBasicMaterial({ color: "#ffffff" }); this.slot = new Map(L.map((c, k) => [c, k]));
    const lay = (geo, mat, y) => { const q = new THREE.InstancedMesh(geo, mat, L.length); L.forEach((c, k) => q.setMatrixAt(k, m4.makeTranslation(X((c % W) + 0.5), y, Z(Math.floor(c / W) + 0.5)))); q.frustumCulled = false; B.add(q); return q; };
    lay(K.parts.tile.geo, K.parts.tile.mat, 0).receiveShadow = true; this.rim = lay(K.parts.tile__glow.geo, white, 0); this.lit = lay(new THREE.PlaneGeometry(S * 0.8, S * 0.8).rotateX(-Math.PI / 2), basic("#ffffff", { map: fillTex, fog: false, ...add }), 0.085); this.litK = new Float32Array(L.length); this.pulse = new Float32Array(L.length).fill(9); for (let k = 0; k < L.length; k++) { this.rim.setColorAt(k, tc.set("#35e0ff")); this.lit.setColorAt(k, tc.set("#000")); }
    const k = g.st.goal, gem = () => new THREE.MeshStandardMaterial({ color: "#bfffe0", emissive: GREEN, emissiveIntensity: 0.42, roughness: 0.12, metalness: 0.3, flatShading: true, fog: false });
    this.goals = k === "light" ? [] : g.goals.map((q) => {
      const o = new THREE.Group(); o.position.set(X(q.i + 0.5), 0.06, Z(q.j + 0.5)); let body, gm = null;
      if (k === "collect") { body = mesh(new THREE.OctahedronGeometry(0.42).scale(1, 1.5, 1), gem()); body.castShadow = true; if (q.high) { const r = mesh(new THREE.TorusGeometry(0.62, 0.035, 8, 40).rotateX(Math.PI / 2), basic(hot(GREEN, 1.1), { fog: false })); body.add(r); } }
      else { gm = glowMat(GREEN, 1); body = build(K, [k === "pads" ? "pad" : "cell"], gm); }
      const p = pillar(k === "pads" ? S * 0.33 : 0.1, 6, 0.28); o.add(body, p); B.add(o); return { q, o, body, p, gm };
    });
    this.dock = null; if (k === "carry") { const gm = glowMat(GREEN, 1), d = build(K, ["dock"], gm); d.position.set(X((g.dock % W) + 0.5), 0.06, Z(Math.floor(g.dock / W) + 0.5)); const p = pillar(0.6, 8, 0.4); d.add(p); B.add(d); this.dock = { d, gm, p }; }
    const G = (this.gate = new THREE.Group()); G.position.set(X((g.gate % W) + 0.5), 0.05, Z(Math.floor(g.gate / W) + 0.5)); this.gateMat = glowMat("#6f8aa0", 0.35); const a = build(K, ["gate"], this.gateMat); a.position.z = -0.9; G.add(a); this.veil = mesh(new THREE.PlaneGeometry(1.75, 3), basic(GREEN, { opacity: 0.35, side: THREE.DoubleSide, fog: false, ...add })); this.veil.position.set(0, 1.6, -0.9); this.gateP = pillar(1, 10, 0.55); G.add(this.veil, this.gateP); B.add(G);
    this.px = g.x; this.py = g.y; this.at.set(X(g.x), 0, Z(g.y)); this.me.face = Math.PI; for (const q of this.shards) q.visible = false;
  }
  warm() { const L = [...this.drills, ...this.hatches, ...Object.values(this.bars), ...this.hammers, ...this.spears, ...this.shards]; for (const o of L) o.visible = true; for (const k in COL) this.marks.put(k, 0, 0); this.post.render(); for (const o of L) o.visible = false; }   // 初めて出る時に固まらないよう、先に 1 回描く
  burst(x, y, z) { for (let k = 0; k < 12; k++) { const o = this.shards[this.sh++ % 24], a = Math.random() * 6.28, v = 2 + Math.random() * 3; o.visible = true; o.position.set(x, y, z); o.userData = { v: new THREE.Vector3(Math.cos(a) * v, 3 + Math.random() * 3, Math.sin(a) * v), t: 0 }; } this.fx.ring(v3.set(x, 0, z), GREEN, 2.6); this.fx.sparks(v3.set(x, y, z), 14, { color: GREEN, up: 5, out: 3 }); }
  shake(k) { if (!CALM && k > this.shakeK * this.shakeT * 3) { this.shakeK = k; this.shakeT = 0.35; } }
  event(o, g) {   // 起きた事に合わせた、1 回だけの見た目
    const P = v3.set(X(g.x), 0.1, Z(g.y)).clone();
    if (o.e === "land") { this.fx.puff(P, 5, { k: 0.5, out: 2.6, life: 0.4, a: 0.22 }); }
    if (o.e === "jump") this.fx.puff(P, 3, { k: 0.4, out: 1.6, life: 0.35, a: 0.2 });
    if (o.e === "hit") { P.y = 1.1; this.fx.sparks(P, 34, { color: "#ff6a4a", up: 6, out: 6 }); this.shake(0.5); }
    if (o.e === "go" && o.a.type === "up") { const c = v3.set(X(o.a.i + 0.5), 0.15, Z(o.a.j + 0.5)).clone(), d = Math.hypot(c.x - P.x, c.z - P.z); this.fx.ring(c, COL.up, 3.4); this.fx.sparks(c, 26, { color: "#ffb080", up: 5, out: 8, life: 0.45 }); this.fx.puff(c, 8, { k: 1.1, out: 6, a: 0.3 }); this.shake(0.42 * clamp(1 - d / 14)); }
    if (o.e === "go" && o.a.type === "down") { const c = v3.set(X(o.a.i + 0.5), 0.15, Z(o.a.j + 0.5)).clone(); this.fx.sparks(c, 18, { color: "#ff7a5a", up: 9, out: 2.5, life: 0.4 }); this.fx.ring(c, COL.down, 1.9); }
    if (o.e === "go" && LANE.includes(o.a.type)) { const [x, y] = this.source(o.a), c = v3.set(X(x), 0.8, Z(y)).clone(); this.fx.puff(c, 5, { k: 1.2, out: 3, a: 0.3, color: "#b08a70" }); this.fx.sparks(c, 16, { color: "#ff9a40", up: 3, out: 4, dir: new THREE.Vector3(Math.sin(YAW[o.a.type]), 0, Math.cos(YAW[o.a.type])) }); }
    if (o.e === "goal" && g.st.goal === "light") this.pulse[this.slot.get(o.q.c)] = 0; else if (o.e === "goal") { const q = o.q, c = g.st.goal === "carry" ? this.dock.d.position : v3.set(X(q.i + 0.5), 0, Z(q.j + 0.5)); this.burst(c.x, q.high ? 2.6 : 1.1, c.z); }
    if (o.e === "open") this.cells.forEach((c, k) => { this.pulse[k] = -Math.hypot((c % W) + 0.5 - g.x, Math.floor(c / W) + 0.5 - g.y) * 0.07; });   // 達成すると、足元から光の輪が広がる
  }
  resize(w, h) { this.w = w; this.h = h; const d = Math.min(this.maxDpr, devicePixelRatio); this.r.setPixelRatio(d); this.r.setSize(w, h, false); this.post.resize(w, h, d); this.cam.aspect = w / h; this.cam.fov = w < h ? 62 : 50; this.cam.updateProjectionMatrix(); this.dist = w < h ? 11.3 + (1 - w / h) * 9 : 11.3; }
  // 重い端末では、細かさ → 影 → にじむ光 の順に軽くする
  tune(dt) { if (dt <= 0 || dt > 0.09) return; this.slow = this.slow * 0.985 + (dt > 0.0205 ? 0.015 : 0); if (this.slow > 0.5) { this.slow = 0; if (this.maxDpr > 1.3) this.maxDpr = 1.25; else if (this.sun.shadow.mapSize.x > 1024) { this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; } else if (this.maxDpr > 1) this.maxDpr = 1; else if (this.post.on) this.post.on = false; else return; this.resize(this.w, this.h); } }
  place(v, dt) {
    const c = this.cam, fx = Math.sin(v.yaw), fz = -Math.cos(v.yaw), cp = Math.cos(v.pitch), d = this.dist, p = this.me.root.position; v3.set(p.x, (p.y - 0.06) * 0.3, p.z); this.at.lerp(v3, dt ? Math.min(1, dt * 14) : 1); this.shakeT = Math.max(0, this.shakeT - dt); const q = this.shakeK * (this.shakeT / 0.35) ** 2, n = performance.now() / 1000; c.position.set(this.at.x - fx * d * cp + Math.sin(n * 71) * q, this.at.y + d * Math.sin(v.pitch) + Math.sin(n * 83 + 1) * q, this.at.z - fz * d * cp + Math.sin(n * 67 + 2) * q); const ah = 5.6 * cp; c.lookAt(this.at.x + fx * ah, 0.4 + this.at.y, this.at.z + fz * ah); c.updateMatrixWorld();
  }
  off(i, j, v) { const p = new THREE.Vector3(X(i), 0.6, Z(j)), q = p.clone().project(this.cam), z = p.clone().applyMatrix4(this.cam.matrixWorldInverse).z; if (z < 0 && Math.abs(q.x) < 0.94 && Math.abs(q.y) < 0.9) return null; const m = this.me.root.position, dx = p.x - m.x, dz = p.z - m.z; return Math.atan2(dx, -dz) - v.yaw; }
  source(a) { const f = from(a), i = a.i ?? 4, j = a.j ?? 4, m = 0.8; return f === "front" ? [i + 0.5, H + m] : f === "back" ? [i + 0.5, -m] : f === "left" ? [-m, j + 0.5] : [W + m, j + 0.5]; }
  head() { return v3.set(this.me.root.position.x, this.me.root.position.y + 2.75, this.me.root.position.z).project(this.cam); }   // 合図を出す、頭の上の位置（画面の割合）
  draw(g, dt, v) {
    const t = g.t, M = this.marks, now = performance.now() / 1000; M.begin(); for (const L of [this.drills, this.hatches, this.hammers, this.spears]) for (const o of L) o.visible = false; this.bars.low.visible = this.bars.high.visible = false; let nd = 0, nh = 0, ns = 0; const lamps = [];
    const dx = X(g.x) - X(this.px), dz = Z(g.y) - Z(this.py), k = dt > 0 ? 1 / dt : 0, sp = Math.hypot(dx, dz) * k; this.px = g.x; this.py = g.y; this.me.root.position.set(X(g.x), 0, Z(g.y)); this.me.update(g, sp < 34 ? dx * k : 0, sp < 34 ? dz * k : 0, dt, S);
    this.goalsDraw(g, now, dt, M);
    for (const a of g.attacks) {
      const k = T[a.type], left = Math.max(0, (a.go - t) / k.warn), live = t >= a.go, late = a.go - t < 0.3, lane = LANE.includes(a.type), w = t - a.at, u = 1 - left, buzz = CALM || live ? 0 : 0.02 + 0.05 * u * u;
      if (!BAR.includes(a.type)) for (const q of a.cells) { if (t >= q.b || !g.floor[q.c]) continue; M.put(lane ? "front" : a.type, X(q.i + 0.5), Z(q.j + 0.5), { ...(lane ? { turn: TURN[a.type] } : {}), left: live ? 1 : left, late: late || live, fill: dangerAt(a, q.c, t) ? 0.5 : 0.14, size: 0.9 }); }
      if (lane) this.drill(a, this.drills[nd % 4], this.hatches[nd++ % 4], t, w, u, live, buzz, dt, lamps);
      else if (BAR.includes(a.type)) this.barDraw(a, this.bars[a.type], t, w, u, live, buzz, dt, lamps, g);
      else if (a.type === "up") {   // 杭打ち：上から降りて構え、少し引き上げてから落とす
        const o = this.hammers[nh++ % 2]; o.visible = true; const h = 5.2, y = live ? (t < a.go + k.hold ? 0.06 : 0.06 + 13 * clamp((t - a.go - k.hold) / 0.6) ** 2) : a.go - t < 0.13 ? 0.06 + (h + 0.8) * (1 - (1 - (a.go - t) / 0.13) ** 2) : h + 9 * (1 - ease(w / 0.45)) + 0.8 * clamp((u - 0.72) / 0.18); o.position.set(X(a.i + 0.5) + Math.sin(now * 90) * buzz, y, Z(a.j + 0.5) + Math.cos(now * 77) * buzz); o.rotation.y = 0.2; lamps.push([o.position.x, Math.min(y, 3), o.position.z, COL.up, live ? 26 : 14 * u]);
      } else {   // 槍：床の口が光り、先だけ出して震え、突き上がる
        const o = this.spears[ns++ % 2], n = o.userData; o.visible = t < a.end + 0.25; o.position.set(X(a.i + 0.5), 0.05, Z(a.j + 0.5)); const r = t - a.go; n.spears.position.y = live ? (t < a.end ? -1.9 + 1.95 * back(r / k.rise) : 0.05 - 2 * clamp((t - a.end) / 0.2)) : -1.95 + 0.42 * ease((u - 0.35) / 0.4) - 0.14 * clamp((u - 0.86) / 0.14); n.spears.position.x = Math.sin(now * 95) * buzz * 0.6; n.mouth_glow.material.color.copy(hot("#ff2a2a", 0.6 + 3 * u * (0.7 + 0.3 * Math.sin(now * 30)))); lamps.push([o.position.x, 0.8, o.position.z, COL.down, 14 * u]);
      }
    }
    M.end(); lamps.sort((a, b) => Math.hypot(a[0] - this.at.x, a[2] - this.at.z) - Math.hypot(b[0] - this.at.x, b[2] - this.at.z)); this.lamps.forEach((l, k) => { const q = lamps[k]; if (!q) { l.intensity = 0; return; } l.position.set(q[0], q[1], q[2]); l.color.set(q[3]); l.intensity = q[4]; });
    this.fx.update(dt); for (const o of this.shards) if (o.visible) { const u = o.userData; u.t += dt; u.v.y -= 12 * dt; o.position.addScaledVector(u.v, dt); o.rotation.x += dt * 8; o.rotation.y += dt * 6; o.material.opacity = 1 - u.t; if (u.t > 1) o.visible = false; }
    const fy = g.over ? -9 : 0.1; this.here.position.set(X(Math.floor(g.x) + 0.5), fy, Z(Math.floor(g.y) + 0.5)); this.dot.position.set(X(g.x), fy + 0.08, Z(g.y)); this.blob.position.set(X(g.x), fy + 0.04, Z(g.y)); this.blob.scale.setScalar(1 - g.z * 0.25); if (this.dust) this.dust.position.y = Math.sin(now / 4) * 0.6; this.place(v, dt); this.post.render();
  }
  drill(a, o, h, t, w, u, live, buzz, dt, lamps) {
    const f = a.type, ry = YAW[f], sx = Math.sin(ry), sz = Math.cos(ry), bx = f === "left" ? -EDGE : f === "right" ? EDGE : X(a.i + 0.5), bz = f === "front" ? -EDGE : f === "back" ? EDGE : Z(a.j + 0.5), put = (q, d, y) => { q.position.set(bx + sx * d, y, bz + sz * d); q.rotation.y = ry; };
    const shut = live ? clamp((t - a.go - 0.35) / 0.3) : 0, open = live ? 1 - shut : ease((w - 0.35) / 0.35); h.visible = t < a.go + 1.1; put(h, -S * 1.45, -4.2 * (1 - back(w / 0.45)) - 5 * clamp((t - a.go - 0.65) / 0.45) ** 2); h.userData.hatch_l.position.x = -open * 0.92; h.userData.hatch_r.position.x = open * 0.92; h.userData.hatch_glow.material.color.copy(hot("#ff7a1e", live ? 0.8 : 0.5 + 2.5 * u * (Math.sin(t * 26) > 0 ? 1 : 0.35)));
    const d = live ? headAt(a, t) * S : -S * 1.75 + S * 0.55 * ease((w - 0.55) / 0.4) - S * 0.22 * clamp((u - 0.82) / 0.13) + S * 0.42 * clamp((u - 0.95) / 0.05), out = Math.max(0, d - W * S - 1.5); o.visible = w > 0.4; put(o, d, 0.06 - out * out * 0.12); o.position.x += sz * Math.sin(t * 88) * buzz; o.position.z += sx * Math.sin(t * 88) * buzz; o.rotation.x = 0; if (out) o.rotateX(out * 0.09); o.scale.setScalar(live ? 1 : 0.86 + 0.14 * clamp((w - 0.5) / 0.4));
    o.userData.drill_head.rotation.z -= dt * (live ? 26 : 4 + 20 * u * u); const tr = o.userData.trail; tr.visible = live; tr.scale.z = clamp((t - a.go) / 0.25, 0.01); lamps.push([o.position.x + sx, 1, o.position.z + sz, COL.front, live ? 22 : 9 * u]);
    if (live && dt > 0 && !out && d > 0 && Math.random() < dt * 26) this.fx.sparks(v3.set(o.position.x + sx * 0.6 + (Math.random() - 0.5) * sz, 0.18, o.position.z + sz * 0.6 + (Math.random() - 0.5) * sx), 3, { color: "#ffa040", up: 3, out: 2.5, dir: new THREE.Vector3(-sx * 0.5, 0, -sz * 0.5), life: 0.35 });
  }
  barDraw(a, o, t, w, u, live, buzz, dt, lamps, g) {
    const f = from(a), ry = YAW[f], sx = Math.sin(ry), sz = Math.cos(ry), n = o.userData, low = a.type === "low", v = T[a.type].speed * S; o.visible = true; const d = live ? headAt(a, t) * S : -S * 1.35 + S * 0.25 * ease(w / 0.5) - S * 0.3 * clamp((u - 0.7) / 0.2) + S * 0.4 * clamp((u - 0.92) / 0.08) ** 2, out = Math.max(0, d - W * S - 0.6);
    o.position.set(sx * (d - EDGE), 0.08 - 5 * (1 - back(w / 0.6)) - out * out * 0.35 + Math.sin(t * 80) * buzz * 0.6, sz * (d - EDGE)); o.rotation.y = ry; const turn = live ? 1 : u * u; if (low) n.spin.rotation.x += dt * (v / 0.3) * turn; else { n.a = (n.a || 0) + dt * 22 * (0.15 + turn); for (let k = 0; k < W * 2; k++) { const x = (Math.floor(k / 2) - 4) * S + (k % 2 ? 0.6 : -0.6); m4.makeRotationY(k % 2 ? n.a : -n.a); m4.setPosition(x, 1.6, 0); n.discs.setMatrixAt(k, m4); } n.discs.instanceMatrix.needsUpdate = true; }
    n.floor.material.opacity = live ? (out ? 0 : 0.3) : 0.1 + 0.3 * u * (0.6 + 0.4 * Math.sin(t * 22)); n.floor.position.z = live ? 0 : S * 0.5 - d; n.trail.visible = live; n.trail.scale.z = clamp((t - a.go) / 0.3, 0.01);   // 予告の間は、来る側の 1 列目が光る
    const px = this.me.root.position; lamps.push([Math.abs(sx) > 0.5 ? o.position.x : px.x, low ? 1.4 : 2.9, Math.abs(sz) > 0.5 ? o.position.z : px.z, COL[a.type], live ? 8 : 4 * u]);
    if (live && low && dt > 0 && !out && Math.random() < dt * 30) { const r = (Math.random() - 0.5) * W * S, x = Math.abs(sx) > 0.5 ? o.position.x : r, z = Math.abs(sz) > 0.5 ? o.position.z : r; if (g.hasFloor(x / S + W / 2, H / 2 - z / S)) this.fx.sparks(v3.set(x, 0.15, z), 3, { color: "#ffd060", up: 3, out: 2, life: 0.35 }); }
  }
  goalsDraw(g, now, dt, M) {
    for (const { q, o, body, p, gm } of this.goals) {
      const on = !q.done, k = g.st.goal; if (k === "pads") { gm.color.copy(hot(GREEN, q.done ? 1.6 : g.on === q ? 1.4 + 0.6 * Math.sin(now * 14) : 0.45)); p.scale.y = q.done ? 1 : 0.06 + (q.p / PAD_TIME) * 0.94; p.material.opacity = q.done ? 0.16 : g.on === q ? 0.26 : 0.6; if (on) M.put("item", X(q.i + 0.5), Z(q.j + 0.5), { left: 1 - q.p / PAD_TIME, late: true, glyph: 0, fill: 0.05, size: 0.94 }); continue; }
      if (k === "collect") { o.visible = on; body.rotation.y = now * 1.8; body.position.y = (q.high ? 2.55 : 1.15) + (CALM ? 0 : Math.sin(now * 3 + q.i) * 0.1); if (on) M.put("item", X(q.i + 0.5), Z(q.j + 0.5), { left: 0, fill: 0.04, size: 0.8 }); continue; }
      const held = g.hold === q; o.visible = on; gm.color.copy(hot(GREEN, held ? 1.8 : 1.1 + 0.3 * Math.sin(now * 4))); p.visible = !held; if (held) { const r = this.me.root.position; o.position.copy(this.me.hold); body.rotation.set(0, this.me.face, 0); body.position.y = -0.5; o.position.x += 0 * r.x; } else { o.position.set(X(q.i + 0.5), 0.06, Z(q.j + 0.5)); body.rotation.set(0, now, 0); body.position.y = 0.12 + (CALM ? 0 : Math.sin(now * 3) * 0.05); M.put("item", X(q.i + 0.5), Z(q.j + 0.5), { left: 0, fill: 0.04, size: 0.8 }); }
    }
    if (this.dock) { const n = g.goals.length - g.left.length; this.dock.gm.color.copy(hot(GREEN, g.hold ? 1.6 + 0.8 * Math.sin(now * 10) : 0.4 + n * 0.3)); this.dock.p.visible = !!g.hold; if (g.hold) M.put("item", this.dock.d.position.x, this.dock.d.position.z, { left: 1, late: true, glyph: 0, fill: 0.1, size: 0.94 }); }
    const L = g.st.goal === "light", done = L ? new Set(g.goals.filter((q) => q.done).map((q) => q.c)) : null;   // 床の縁：いつもは水色。光らせる面では、踏む前は暗く、踏むと緑
    this.cells.forEach((c, k) => { const lit = L && done.has(c); this.litK[k] += ((lit ? 1 : 0) - this.litK[k]) * Math.min(1, dt * 14); this.pulse[k] += dt; const e = this.pulse[k], b = e >= 0 && e < 0.5 ? (1 - e / 0.5) * 2 : 0, q = this.litK[k]; if (L && c !== g.gate) tc.set("#3a5f78").multiplyScalar(0.55 * (1 - q)).add(hot(GREEN, 1.5 * q)); else tc.set("#35e0ff").multiplyScalar(0.62); this.rim.setColorAt(k, tc.add(hot("#a8ffd0", b))); this.lit.setColorAt(k, tc.set(GREEN).multiplyScalar(0.3 * q + b * 0.4)); }); this.rim.instanceColor.needsUpdate = this.lit.instanceColor.needsUpdate = true;
    this.gateMat.color.copy(g.open ? hot(GREEN, 2.2) : hot("#6f8aa0", 0.35)); this.veil.visible = this.gateP.visible = g.open; this.veil.material.opacity = 0.3 + 0.12 * Math.sin(now * 4);
  }
  // 次に来る棒（合図に使う）。1.15 秒より先なら null
  cue(g) { let b = null, s = 9; for (const a of g.attacks) if (BAR.includes(a.type)) { const u = arrive(a, g.x, g.y) - g.t; if (u > -0.05 && u < 1.15 && u < s) { s = u; b = a; } } return b && { type: b.type, s }; }
  near(kinds, g) { let d = 99, p = 0; for (const a of g.attacks) if (kinds.includes(a.type) && g.t > a.at + 0.4 && g.t < a.end + 0.2) { const h = headAt(a, Math.max(a.go, g.t)), f = from(a), l = Math.abs(h - (f === "front" ? H - g.y : f === "back" ? g.y : f === "left" ? g.x : W - g.x)), w = LANE.includes(a.type) ? Math.abs(f === "front" || f === "back" ? a.i + 0.5 - g.x : a.j + 0.5 - g.y) : 0, r = Math.hypot(l, w) + (g.t < a.go ? 2 : 0); if (r < d) { d = r; const [x, y] = this.source(a); p = Math.atan2(x - g.x, y - g.y); } } return [d, p]; }
}
