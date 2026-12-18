// GRID DODGE 3D 試作 v1（12-18。方向の正は Vault の 04_Projects/Games-Web/grid-dodge/design/方向_0から）
// 奥へ続くマス目の床を、3D のキャラが自由に歩いて奥の出口へ向かう。前後左右と上下の 6 方向から弾が来て、来る所は先に床の印で分かる。
//   前（奥）・後ろ：列に沿って飛ぶ弾。印は列のマスの矢印（弾の進む向き）
//   左・右：行に沿って飛ぶ弾。印は行のマスの矢印
//   上：1 マスに上から玉が落ちる。印は桃色の輪（縮む）
//   下：1 マスに床からトゲが出る。印は黄色のひび（脈打つ）
// 前後左右は盤の 4 辺に対して決まる（キャラの向きではない）。カメラはキャラの後ろ斜め上から追い、向きは回らない。
// 見た目は仮に puperrot-site の作品の中の世界「GRID DODGE」（proto/world_grid.js）から借りた。
// 入れない物（方向の 1 枚）：2 面目から先・点数・曲・タイトル画面・見た目の作り込み・ぎりぎりのスロー。
// 試す時：?only=front,up のように書くと、その種類だけが来る。?debug で window.__gd を出す。
import * as THREE from "three";

const Q = new URLSearchParams(location.search);
const CALM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const W = 5, L = 20, S = 2.4, HW = W * S / 2;            // 列の数・奥への行の数・マスの大きさ・盤の幅の半分
const zOf = (j) => -(j + 0.5) * S, xOf = (i) => -HW + (i + 0.5) * S;
const END = -L * S;                                       // 盤の奥の端。ここから先が出口の台
const TYPES = ["front", "back", "left", "right", "up", "down"];
const ONLY = (Q.get("only") || "").split(",").filter((t) => TYPES.includes(t));
const QUIET = Q.has("quiet");   // 試す時だけ：弾を自動で出さない（__gd.spawn で 1 つずつ出す）
const C = { cyan: new THREE.Color("#35e0ff"), dark: new THREE.Color("#0b1626"), lane: new THREE.Color("#ffa040"), up: new THREE.Color("#ff5a8a"), down: new THREE.Color("#ffd84a"), go: new THREE.Color("#3ef08a") };
const NAME = { front: "前（奥）", back: "後ろ", left: "左", right: "右", up: "上", down: "下" };

// ---------------- 絵（すべてコードで描く）
function canvasTex(w, h, draw, rep) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.userData.canvas = c; return t;
}
const glowTex = () => canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.25, "rgba(255,255,255,.45)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
const wallTex = () => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = "#050b16"; g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(53,224,255,.16)"; g.lineWidth = 2;
  for (let x = 0; x <= w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y <= h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  for (let i = 0; i < 18; i++) { const y = Math.floor(Math.random() * 8) * 64, x = Math.random() * w, l = 60 + Math.random() * 200; const gr = g.createLinearGradient(x, 0, x + l, 0); gr.addColorStop(0, "rgba(53,224,255,0)"); gr.addColorStop(1, "rgba(120,240,255,.8)"); g.fillStyle = gr; g.fillRect(x, y - 2, l, 4); }
}, true);
const tileTex = () => canvasTex(256, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, "#132238"); gr.addColorStop(1, "#08111f"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);
  g.strokeStyle = "rgba(255,255,255,.2)"; g.lineWidth = 2; g.strokeRect(30, 30, w - 60, h - 60);
});
// 印：矢印（上向き。床に寝かせると奥を指す。くり返して流す）
const arrowTex = () => canvasTex(128, 128, (g, w, h) => {
  g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = "#fff"; g.lineWidth = 14;
  for (const y of [40, 96]) { g.beginPath(); g.moveTo(24, y + 22); g.lineTo(64, y - 14); g.lineTo(104, y + 22); g.stroke(); }
}, true);
// 印：上から落ちる玉の輪（照準）
const ringTex = () => canvasTex(128, 128, (g) => {
  g.strokeStyle = "#fff"; g.lineWidth = 9; g.beginPath(); g.arc(64, 64, 50, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 6; g.beginPath(); g.arc(64, 64, 22, 0, Math.PI * 2); g.stroke();
  g.fillStyle = "#fff"; for (const [x, y, a, b] of [[64, 4, 6, 20], [64, 104, 6, 20], [4, 64, 20, 6], [104, 64, 20, 6]]) g.fillRect(x - a / 2 + (a > b ? a / 2 : 0), y - b / 2 + (b > a ? b / 2 : 0), a, b);
});
// 印：下からのトゲのひび（中心から割れる線と三角）
const crackTex = () => canvasTex(128, 128, (g) => {
  g.strokeStyle = "#fff"; g.fillStyle = "#fff"; g.lineWidth = 6; g.lineCap = "round";
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + 0.2, r1 = 14, r2 = 54, m = 34; g.beginPath(); g.moveTo(64 + Math.cos(a) * r1, 64 + Math.sin(a) * r1); g.lineTo(64 + Math.cos(a + 0.18) * m, 64 + Math.sin(a + 0.18) * m); g.lineTo(64 + Math.cos(a) * r2, 64 + Math.sin(a) * r2); g.stroke(); }
  for (const [x, y] of [[64, 64]]) { g.beginPath(); g.moveTo(x, y - 16); g.lineTo(x + 14, y + 10); g.lineTo(x - 14, y + 10); g.closePath(); g.fill(); }
});

// ---------------- 場面
const canvas = document.getElementById("c");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
const scene = new THREE.Scene(), BG = new THREE.Color("#03070f");
scene.background = BG; scene.fog = new THREE.Fog(BG, 22, 62);
const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 200);
scene.add(new THREE.HemisphereLight("#6aa8ff", "#080d18", 0.7));
const sun = new THREE.DirectionalLight("#bfe8ff", 0.8); sun.position.set(-4, 12, 6); scene.add(sun);
const tGlow = glowTex(), tArrow = arrowTex(), tRing = ringTex(), tCrack = crackTex(), tTile = tileTex();

// 通路の壁（左右）と遠い底の格子
const tWall = wallTex(); tWall.repeat.set(8, 1.2);
const wallMat = new THREE.MeshBasicMaterial({ map: tWall, color: "#9fdcff" });
const WX = HW + 5, ZMID = END / 2, ZLEN = -END + 40;
for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(ZLEN, 30), wallMat); m.position.set(s * WX, -4, ZMID); m.rotation.y = -s * Math.PI / 2; scene.add(m); }
const deep = new THREE.GridHelper(ZLEN, 40, "#35e0ff", "#123a5a"); deep.position.set(0, -18, ZMID); deep.material.transparent = true; deep.material.opacity = 0.45; scene.add(deep);
const under = new THREE.Sprite(new THREE.SpriteMaterial({ map: tGlow, color: "#1f8cff", blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.35, fog: false })); under.scale.set(40, 60, 1); under.position.set(0, -8, ZMID); scene.add(under);

// 盤の台と縁
const slabGeo = new THREE.BoxGeometry(HW * 2 + 0.6, 0.8, -END + 0.6);
const slab = new THREE.Mesh(slabGeo, new THREE.MeshStandardMaterial({ color: "#0a1220", roughness: 0.5, metalness: 0.6 })); slab.position.set(0, -0.5, END / 2); scene.add(slab);
const rim = new THREE.LineSegments(new THREE.EdgesGeometry(slabGeo), new THREE.LineBasicMaterial({ color: "#35e0ff" })); rim.position.copy(slab.position); scene.add(rim);
// 始まりの台（手前）と出口の台（奥）
function pad(z0, z1, color) {
  const g = new THREE.BoxGeometry(HW * 2 + 0.6, 0.8, Math.abs(z1 - z0)), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: "#0a1220", emissive: color, emissiveIntensity: 0.18, roughness: 0.5, metalness: 0.5 }));
  m.position.set(0, -0.5, (z0 + z1) / 2); scene.add(m); const e = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color })); e.position.copy(m.position); scene.add(e); return m;
}
pad(0.3, 4.3, new THREE.Color("#35e0ff"));
pad(END - 0.3, END - 5.3, C.go);
// 出口の門：光る枠と柱
const gate = new THREE.Group(); gate.position.set(0, 0, END - 3.4); scene.add(gate);
const gateMat = new THREE.MeshBasicMaterial({ color: C.go, transparent: true, opacity: 0.9 });
for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.35, 5, 0.35), gateMat); p.position.set(s * 2.6, 2.5, 0); gate.add(p); }
const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.55, 0.35, 0.35), gateMat); lintel.position.y = 5; gate.add(lintel);
const veil = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 4.8), new THREE.MeshBasicMaterial({ color: C.go, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); veil.position.y = 2.45; gate.add(veil);
const gateGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: tGlow, color: "#3ef08a", blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.7, fog: false })); gateGlow.scale.setScalar(10); gateGlow.position.y = 2.5; gate.add(gateGlow);

// マス：台の上の板と、その上に寝かせた印の板
const tiles = [];
const markGeo = new THREE.PlaneGeometry(S * 0.86, S * 0.86).rotateX(-Math.PI / 2);
for (let j = 0; j < L; j++) for (let i = 0; i < W; i++) {
  const mat = new THREE.MeshStandardMaterial({ map: tTile, color: "#9fc4e8", emissive: C.cyan.clone(), emissiveMap: tTile, emissiveIntensity: 0.4, roughness: 0.25, metalness: 0.3 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(S - 0.16, 0.2, S - 0.16), mat); m.position.set(xOf(i), -0.02, zOf(j)); scene.add(m);
  const mm = new THREE.MeshBasicMaterial({ map: tArrow, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const mark = new THREE.Mesh(markGeo, mm); mark.position.set(m.position.x, 0.1, m.position.z); mark.renderOrder = 2; scene.add(mark);
  tiles.push({ i, j, m, mat, mark, mm, warn: null });
}
const tileAt = (i, j) => (i >= 0 && j >= 0 && i < W && j < L ? tiles[j * W + i] : null);
const cellOf = (x, z) => ({ i: Math.floor((x + HW) / S), j: Math.floor(-z / S) });

// 舞う光の粒
const PN = CALM ? 0 : 360, pp = new Float32Array(Math.max(1, PN) * 3), pv = new Float32Array(Math.max(1, PN));
for (let k = 0; k < PN; k++) { pp.set([(Math.random() - 0.5) * WX * 2, -16 + Math.random() * 26, 8 - Math.random() * (ZLEN)], k * 3); pv[k] = 1.5 + Math.random() * 4; }
const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(pp, 3));
const parts = new THREE.Points(pg, new THREE.PointsMaterial({ map: tGlow, color: "#7fe8ff", size: 0.22, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending })); parts.frustumCulled = false; if (PN) scene.add(parts);

// ---------------- キャラ（仮の小さなロボット）
const me = new THREE.Group(); scene.add(me);
const bodyMat = new THREE.MeshStandardMaterial({ color: "#e8f4ff", roughness: 0.35, metalness: 0.2 });
const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.55, 6, 14), bodyMat); body.position.y = 0.95; me.add(body);
const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 16), bodyMat); head.position.y = 1.75; me.add(head);
const visor = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.12), new THREE.MeshBasicMaterial({ color: "#35e0ff" })); visor.position.set(0, 1.78, -0.31); me.add(visor);
const legs = [-1, 1].map((s) => { const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.32, 4, 8), bodyMat); l.position.set(s * 0.2, 0.3, 0); me.add(l); return l; });
const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.6, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#000", transparent: true, opacity: 0.45, depthWrite: false })); shadow.position.y = 0.105; me.add(shadow);
const meLight = new THREE.PointLight("#7fd8ff", 2.2, 7, 1.6); meLight.position.y = 3.2; me.add(meLight);   // 強いと床に光の点ができ、弾と見間違える

// ---------------- 弾の見た目（使い回し）
function laneBolt() {
  const g = new THREE.Group(); g.visible = false;
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), new THREE.MeshBasicMaterial({ color: "#fff3e0" })); g.add(core);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: tGlow, color: "#ff9a3d", blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); glow.scale.setScalar(2.8); g.add(glow);
  const trail = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.4, 3.2, 10, 1, true).rotateX(Math.PI / 2).translate(0, 0, 1.6), new THREE.MeshBasicMaterial({ color: "#ff9a3d", transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })); g.add(trail);
  scene.add(g); return g;
}
function upOrb() {
  const g = new THREE.Group(); g.visible = false;
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.55, 18, 14), new THREE.MeshBasicMaterial({ color: "#ffe6ee" })); g.add(core);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: tGlow, color: "#ff5a8a", blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); glow.scale.setScalar(3.2); g.add(glow);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(S * 0.42, S * 0.42, 14, 24, 1, true).translate(0, 7, 0), new THREE.MeshBasicMaterial({ color: "#ff5a8a", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); g.add(col);
  scene.add(g); return { g, core, glow, col };
}
function spikes() {
  const g = new THREE.Group(); g.visible = false; const mat = new THREE.MeshStandardMaterial({ color: "#fff1b0", emissive: "#ffb000", emissiveIntensity: 0.8, roughness: 0.3, metalness: 0.4 });
  for (const [x, z, h] of [[0, 0, 1.9], [-0.55, -0.45, 1.3], [0.55, -0.4, 1.4], [-0.5, 0.5, 1.2], [0.5, 0.55, 1.5]]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.28, h, 8).translate(0, h / 2, 0), mat); c.position.set(x, 0, z); g.add(c); }
  scene.add(g); return g;
}
const boltPool = [], orbPool = [], spikePool = [];
function getBolt() { let b = boltPool.find((o) => !o.userData.busy); if (!b) { b = laneBolt(); boltPool.push(b); } b.userData.busy = true; return b; }
function getOrb() { let b = orbPool.find((o) => !o.busy); if (!b) { b = upOrb(); orbPool.push(b); } b.busy = true; return b; }
function getSpike() { let b = spikePool.find((o) => !o.userData.busy); if (!b) { b = spikes(); spikePool.push(b); } b.userData.busy = true; return b; }

// ---------------- 音（すべてコードで作る。音楽は入れない）
let ac = null, muted = false;
const blip = (f, dur, type, vol, to, delay = 0) => {
  if (!ac || muted) return; const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.05);
};
const SND = {
  warn: { front: () => blip(660, 0.1, "square", 0.04), back: () => { blip(440, 0.1, "square", 0.05); blip(440, 0.1, "square", 0.05, 0, 0.12); }, left: () => blip(880, 0.1, "square", 0.04), right: () => blip(880, 0.1, "square", 0.04), up: () => blip(1320, 0.2, "sine", 0.05, 900), down: () => blip(140, 0.25, "triangle", 0.12, 220) },
  go: { lane: () => blip(1400, 0.35, "sawtooth", 0.06, 200), up: () => { blip(900, 0.2, "triangle", 0.08, 120); blip(80, 0.3, "sine", 0.3, 30); }, down: () => { blip(200, 0.15, "square", 0.09, 900); } },
  hit: () => blip(220, 0.3, "square", 0.12, 70),
  clear: () => [523, 659, 784, 1047].forEach((f, k) => blip(f, 0.35, "triangle", 0.1, 0, k * 0.1)),
};

// ---------------- 遊びの状態
const pos = new THREE.Vector3(), vel = new THREE.Vector2();
let state = "start", T = 0, wait = 1.0, fired = 0, hits = 0, invul = 0, knock = null, runT = 0, shake = 0, facing = Math.PI;
const attacks = [], byType = Object.fromEntries(TYPES.map((t) => [t, { n: 0, hit: 0 }]));
let order = [];   // 最初の 6 回は 6 種を 1 回ずつ（どれが来るかを早く全部見せる）
function reset() {
  for (const a of attacks) endAttack(a); attacks.length = 0;
  pos.set(0, 0, 2.3); vel.set(0, 0); wait = 1.2; fired = 0; hits = 0; invul = 0; knock = null; runT = 0; facing = Math.PI;
  for (const t of TYPES) byType[t] = { n: 0, hit: 0 };
  order = (ONLY.length ? ONLY : TYPES).slice().sort(() => Math.random() - 0.5);
  updHud();
}
const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const clampJ = (j) => Math.max(0, Math.min(L - 1, j));
const myCell = () => { const c = cellOf(pos.x, pos.z); return { i: Math.max(0, Math.min(W - 1, c.i)), j: clampJ(c.j), on: c.j >= 0 && c.j < L }; };
const progress = () => Math.max(0, Math.min(1, -pos.z / -END));

function spawn(type, mine = false) {   // mine：試す時だけ、必ず自分のマス・筋を狙う
  const me_ = myCell(), warnT = Math.max(0.85, 1.15 - progress() * 0.3), a = { type, state: "warn", t: warnT, warnT, cells: [] };
  byType[type].n++;
  if (type === "left" || type === "right") {
    const usedJ = attacks.filter((b) => b.j !== undefined).map((b) => b.j);   // 印が重なって隠れないよう、使っている行は避ける
    let j = mine || Math.random() < 0.5 ? me_.j : clampJ(me_.j + rand(-1, 3)); for (let k = 0; k < 8 && usedJ.includes(j); k++) j = clampJ(me_.j + rand(-1, 3));
    if (usedJ.includes(j)) { byType[type].n--; return false; } a.j = j; a.dir = type === "left" ? 1 : -1;
    for (let i = 0; i < W; i++) a.cells.push(tileAt(i, j));
    a.from = new THREE.Vector3(-a.dir * (HW + 2.5), 0.9, zOf(j)); a.to = new THREE.Vector3(a.dir * (HW + 2.5), 0.9, zOf(j)); a.speed = 15;
  } else if (type === "front" || type === "back") {
    const usedI = attacks.filter((b) => b.i !== undefined).map((b) => b.i), free = [...Array(W).keys()].filter((k) => !usedI.includes(k));
    if (!free.length) { byType[type].n--; return false; }
    const i = !usedI.includes(me_.i) && (mine || Math.random() < 0.5) ? me_.i : free[Math.floor(Math.random() * free.length)], j0 = clampJ(me_.j - 4), j1 = clampJ(me_.j + 6); a.i = i;
    for (let j = j0; j <= j1; j++) a.cells.push(tileAt(i, j));
    const far = new THREE.Vector3(xOf(i), 0.9, zOf(j1) - S * 1.5), near = new THREE.Vector3(xOf(i), 0.9, zOf(j0) + S * 1.5);
    a.dir = type === "front" ? 1 : -1;   // z の向き：前（奥）から来る弾は手前（+z）へ進む
    [a.from, a.to] = type === "front" ? [far, near] : [near, far]; a.speed = 14;
  } else {
    const t = (mine || Math.random() < 0.5) && me_.on ? tileAt(me_.i, me_.j) : tileAt(rand(0, W - 1), clampJ(me_.j + rand(-1, 2)));
    if (attacks.some((b) => (b.type === "up" || b.type === "down") && b.cells[0] === t)) { byType[type].n--; return false; }
    a.cells.push(t);
    if (type === "up") { a.orb = getOrb(); a.orb.g.position.set(t.m.position.x, 0, t.m.position.z); a.orb.g.visible = true; a.orb.col.material.opacity = 0; }
    else { a.sp = getSpike(); a.sp.position.set(t.m.position.x, -2, t.m.position.z); a.sp.visible = true; }
  }
  if (a.from) { a.bolt = getBolt(); a.bolt.position.copy(a.from); a.bolt.lookAt(a.to); a.bolt.rotateY(Math.PI); a.bolt.visible = false; a.p = a.from.clone(); }
  attacks.push(a); SND.warn[type](); return true;
}
function endAttack(a) {
  a.state = "done";
  if (a.bolt) { a.bolt.visible = false; a.bolt.userData.busy = false; }
  if (a.orb) { a.orb.g.visible = false; a.orb.busy = false; }
  if (a.sp) { a.sp.visible = false; a.sp.userData.busy = false; }
}
const inCell = (t, m = 0.1) => t && Math.abs(pos.x - t.m.position.x) < S / 2 - m && Math.abs(pos.z - t.m.position.z) < S / 2 - m;
// 弾が通り過ぎたマスは印を消す
const passed = (a, t) => a.state === "go" && !!a.p && (a.type === "left" || a.type === "right" ? (a.dir > 0 ? t.m.position.x < a.p.x - S * 0.5 : t.m.position.x > a.p.x + S * 0.5) : (a.dir > 0 ? t.m.position.z < a.p.z - S * 0.5 : t.m.position.z > a.p.z + S * 0.5));

function hit(a) {
  if (invul > 0) return; invul = 1.0; hits++; byType[a.type].hit++; shake = CALM ? 0 : 0.35; SND.hit(); updHud();
  const fl = document.getElementById("flash"); fl.classList.add("on"); requestAnimationFrame(() => requestAnimationFrame(() => fl.classList.remove("on")));
  // 押し出す：弾の筋なら筋の外の近い側へ、マスなら隣の危なくないマスへ
  const c = myCell(); let to = null;
  if (a.type === "left" || a.type === "right") { const dj = pos.z < zOf(a.j) ? 1 : -1; to = { x: pos.x, z: zOf(clampJ(a.j + dj)) }; if (clampJ(a.j + dj) === a.j) to.z = zOf(a.j - dj); }
  else if (a.type === "front" || a.type === "back") { const di = pos.x < xOf(a.i) ? -1 : 1; let ni = a.i + di; if (ni < 0 || ni >= W) ni = a.i - di; to = { x: xOf(ni), z: pos.z }; }
  else { const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([di, dj]) => tileAt(c.i + di, c.j + dj)).filter((t) => t && !attacks.some((b) => b.state !== "done" && b.cells.includes(t) && (b.type === "up" || b.type === "down")));
    nb.sort((p, q) => p.m.position.distanceToSquared(pos) - q.m.position.distanceToSquared(pos)); if (nb[0]) to = { x: nb[0].m.position.x, z: nb[0].m.position.z }; }
  if (to) knock = { ...to, t: 0.35 };
}

function step(dt) {
  T += dt;
  // ---- 動く
  if (state === "play") {
    runT += dt; invul -= dt;
    const k = keyVec(), j = joyVec(), mv = new THREE.Vector2(k.x + j.x, k.y + j.y); if (mv.length() > 1) mv.normalize();
    const SPEED = 5.4; vel.lerp(mv.multiplyScalar(SPEED), Math.min(1, dt * 14));
    if (knock) { pos.x += (knock.x - pos.x) * Math.min(1, dt * 12); pos.z += (knock.z - pos.z) * Math.min(1, dt * 12); if ((knock.t -= dt) < 0) knock = null; }
    else { pos.x += vel.x * dt; pos.z += vel.y * dt; }
    pos.x = Math.max(-HW + 0.45, Math.min(HW - 0.45, pos.x)); pos.z = Math.max(END - 4.8, Math.min(4.0, pos.z));
    if (vel.length() > 0.5) { const want = Math.atan2(vel.x, vel.y) + Math.PI; let d = want - facing; d = Math.atan2(Math.sin(d), Math.cos(d)); facing += d * Math.min(1, dt * 12); }
    // 出口
    if (pos.z < END - 2.6) { state = "clear"; for (const a of attacks) endAttack(a); attacks.length = 0; SND.clear(); showClear(); }
  }
  me.position.copy(pos); me.rotation.y = facing;
  const walk = state === "play" ? Math.min(1, vel.length() / 5) : 0, ph = T * 12;
  legs[0].position.y = 0.3 + Math.max(0, Math.sin(ph)) * 0.18 * walk; legs[1].position.y = 0.3 + Math.max(0, -Math.sin(ph)) * 0.18 * walk;
  body.position.y = 0.95 + Math.abs(Math.sin(ph)) * 0.05 * walk;
  me.visible = !(invul > 0 && Math.floor(T * 16) % 2 === 0);

  // ---- 弾を出す（盤の上にいる間だけ。始まりの台と出口の台は安全）
  const onBoard = pos.z < 0.2 && pos.z > END - 0.2;
  if (state === "play" && onBoard && !QUIET) {
    wait -= dt;
    if (wait <= 0) {
      const pool = ONLY.length ? ONLY : TYPES, pick = () => (order.length ? order.shift() : pool[Math.floor(Math.random() * pool.length)]);
      const first = pick(); spawn(first); fired++;
      // 半分を過ぎたら、ときどき 2 つ同時（違う種類）
      if (fired > 6 && progress() > 0.35 && Math.random() < 0.35) { const others = pool.filter((t) => t !== first); if (others.length) spawn(others[Math.floor(Math.random() * others.length)]); }
      wait = Math.max(0.95, 1.6 - progress() * 0.6);
    }
  }

  // ---- 弾を進める
  for (const a of attacks) {
    if (a.state === "done") continue;
    a.t -= dt;
    if (a.state === "warn") {
      if (a.type === "up") { const k = Math.max(0, a.t / a.warnT); a.orb.g.children[0].position.y = a.orb.g.children[1].position.y = 0.7 + 15 * k * k; }
      if (a.type === "down") a.cells[0].m.position.y = -0.02 + (CALM ? 0 : Math.sin(T * 60) * 0.03 * (1 - a.t / a.warnT));
      if (a.t <= 0) {
        a.state = "go";
        if (a.bolt) { a.bolt.visible = true; SND.go.lane(); }
        if (a.type === "up") { a.t = 0.35; SND.go.up(); }
        if (a.type === "down") { a.t = 0.75; SND.go.down(); a.cells[0].m.position.y = -0.02; }
      }
    } else {
      if (a.bolt) {
        const d = a.to.clone().sub(a.p), step_ = a.speed * dt;
        if (d.length() <= step_) { endAttack(a); continue; }
        a.p.addScaledVector(d.normalize(), step_); a.bolt.position.copy(a.p); a.bolt.children[1].scale.setScalar(2.6 + Math.sin(T * 40) * 0.3);
        if (state === "play" && Math.hypot(a.p.x - pos.x, a.p.z - pos.z) < 1.0) hit(a);
      } else if (a.type === "up") {
        const k = Math.max(0, a.t / 0.35); a.orb.g.children[0].position.y = a.orb.g.children[1].position.y = 0.5; a.orb.g.children[1].scale.setScalar(3.2 + (1 - k) * 4); a.orb.g.children[1].material.opacity = k; a.orb.core.visible = k > 0.6; a.orb.col.material.opacity = 0.6 * k;
        if (state === "play" && k > 0.25 && inCell(a.cells[0])) hit(a);
        if (a.t <= 0) { a.orb.core.visible = true; a.orb.g.children[1].material.opacity = 1; a.orb.g.children[1].scale.setScalar(3.2); endAttack(a); }
      } else if (a.type === "down") {
        const u = 0.75 - a.t, y = u < 0.08 ? -2 + (u / 0.08) * 2 : a.t < 0.2 ? -2 * (1 - a.t / 0.2) : 0; a.sp.position.y = y;
        if (state === "play" && y > -1.0 && inCell(a.cells[0])) hit(a);
        if (a.t <= 0) endAttack(a);
      }
    }
  }
  for (let k = attacks.length - 1; k >= 0; k--) if (attacks[k].state === "done") attacks.splice(k, 1);

  // ---- 床の印
  for (const t of tiles) t.warn = null;
  for (const a of attacks) for (const t of a.cells) {
    if (!t || passed(a, t)) continue;
    const urgent = a.state === "go" ? 1 : 1 - Math.max(0, a.t / a.warnT);
    if (!t.warn || urgent > t.warn.urgent) t.warn = { a, urgent };
  }
  tArrow.offset.y = CALM ? 0 : -(T * 1.6) % 1;
  for (const t of tiles) {
    const w = t.warn, mm = t.mm;
    if (!w) { mm.opacity = 0; t.mat.emissive.copy(C.cyan); t.mat.emissiveIntensity = 0.4; continue; }
    const a = w.a, pulse = 0.5 + 0.5 * Math.sin(T * (8 + 14 * w.urgent));
    if (a.type === "up") { mm.map = tRing; mm.color.copy(C.up); t.mark.rotation.y = T * 1.5; const s = 1.25 - 0.45 * w.urgent; t.mark.scale.set(s, 1, s); mm.opacity = 0.75 + 0.25 * pulse; }
    else if (a.type === "down") { mm.map = tCrack; mm.color.copy(C.down); t.mark.rotation.y = 0; const s = 0.8 + 0.2 * w.urgent; t.mark.scale.set(s, 1, s); mm.opacity = 0.55 + 0.45 * pulse; }
    else { mm.map = tArrow; mm.color.copy(C.lane); t.mark.scale.set(1, 1, 1); t.mark.rotation.y = a.type === "front" ? Math.PI : a.type === "back" ? 0 : a.type === "left" ? -Math.PI / 2 : Math.PI / 2; mm.opacity = 0.6 + 0.35 * pulse; }
    const col = a.type === "up" ? C.up : a.type === "down" ? C.down : C.lane;
    t.mat.emissive.copy(C.cyan).lerp(col, 0.35 + 0.3 * w.urgent); t.mat.emissiveIntensity = 0.45 + 0.35 * w.urgent;
  }

  // ---- 飾り
  if (PN) { const at = pg.attributes.position; for (let k = 0; k < PN; k++) { let y = at.getY(k) + pv[k] * dt; if (y > 12) y = -16; at.setY(k, y); } at.needsUpdate = true; }
  if (!CALM) tWall.offset.x = (tWall.offset.x + dt * 0.02) % 1;
  veil.material.opacity = 0.14 + 0.08 * Math.sin(T * 3);
  updHudLeft();
}

// ---------------- カメラ：キャラの後ろ斜め上から追う（向きは回らない）
const camAim = new THREE.Vector3(), camPos = new THREE.Vector3();
function placeCamera(dt) {
  const asp = camera.aspect, tall = asp < 1;
  // 縦の画面は盤の幅が入るよう、高く・遠くする
  const back = tall ? 8.5 + (1 - asp) * 7 : 8.0, up = tall ? 11 + (1 - asp) * 9 : 8.0, ahead = tall ? 3.2 : 4.0;
  camAim.set(pos.x * 0.45, 0, pos.z - ahead);
  const want = new THREE.Vector3(pos.x * 0.55, up, pos.z + back);
  if (dt === 0) camPos.copy(want); else camPos.lerp(want, Math.min(1, dt * 6));
  camera.position.copy(camPos);
  if (shake > 0) { camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake; shake = Math.max(0, shake - dt * 1.4); }
  camera.lookAt(camAim);
}

// ---------------- 操作：キー と なぞり
const keys = new Set();
addEventListener("keydown", (e) => { keys.add(e.code); if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault(); if ((e.code === "Enter" || e.code === "Space") && state !== "play") (state === "start" ? begin : again)(); });
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => keys.clear());
function keyVec() { const x = (keys.has("ArrowRight") || keys.has("KeyD") ? 1 : 0) - (keys.has("ArrowLeft") || keys.has("KeyA") ? 1 : 0), y = (keys.has("ArrowDown") || keys.has("KeyS") ? 1 : 0) - (keys.has("ArrowUp") || keys.has("KeyW") ? 1 : 0); return { x, y }; }
const joyEl = document.getElementById("joy"), knob = joyEl.firstElementChild;
let joy = null; const JR = 48;
canvas.addEventListener("pointerdown", (e) => { if (state !== "play") return; canvas.setPointerCapture(e.pointerId); joy = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0 }; joyEl.style.left = e.clientX + "px"; joyEl.style.top = e.clientY + "px"; joyEl.style.display = "block"; knob.style.transform = ""; initAudio(); });
canvas.addEventListener("pointermove", (e) => { if (!joy || e.pointerId !== joy.id) return; let dx = e.clientX - joy.x0, dy = e.clientY - joy.y0; const l = Math.hypot(dx, dy); if (l > JR) { dx *= JR / l; dy *= JR / l; } joy.dx = dx; joy.dy = dy; knob.style.transform = `translate(${dx}px, ${dy}px)`; });
const joyEnd = (e) => { if (joy && e.pointerId === joy.id) { joy = null; joyEl.style.display = "none"; } };
canvas.addEventListener("pointerup", joyEnd); canvas.addEventListener("pointercancel", joyEnd);
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
function joyVec() { if (!joy) return { x: 0, y: 0 }; const l = Math.hypot(joy.dx, joy.dy); if (l < 8) return { x: 0, y: 0 }; const k = Math.min(1, (l - 8) / (JR - 18)) / l; return { x: joy.dx * k, y: joy.dy * k }; }

// ---------------- 画面の札
const $ = (id) => document.getElementById(id);
function updHud() { $("hits").textContent = hits; }
let lastLeft = -1;
function updHudLeft() { const n = Math.max(0, Math.min(L, Math.ceil((pos.z - END) / S))); if (n !== lastLeft) { lastLeft = n; $("left").textContent = n; } }
function initAudio() { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; } } if (ac && ac.state === "suspended") ac.resume(); }
$("mute").addEventListener("click", () => { muted = !muted; $("mute").textContent = muted ? "音 切" : "音 入"; });
function begin() { initAudio(); reset(); state = "play"; $("start").hidden = true; }
function again() { $("clear").hidden = true; begin(); }
$("go").addEventListener("click", begin); $("again").addEventListener("click", again);
function showClear() {
  $("result").textContent = `${runT.toFixed(1)} 秒・当たった ${hits} 回`;
  const rows = TYPES.filter((t) => byType[t].n).map((t) => `${NAME[t]} ${byType[t].hit}/${byType[t].n}`);
  $("detail").textContent = `当たった数／来た数：${rows.join("・")}`;
  $("clear").hidden = false;
}
// 遊び方の札：印の見本を床の印と同じ絵で描く
(function legend() {
  const rows = [
    ["arrow", 180, C.lane, "<b>前（奥）から</b>：手前を向く矢印の列に、奥から弾"],
    ["arrow", 0, C.lane, "<b>後ろから</b>：奥を向く矢印の列に、背中から弾（見えないので床を見る）"],
    ["arrow", 90, C.lane, "<b>左・右から</b>：横を向く矢印の行に、横から弾"],
    ["ring", 0, C.up, "<b>上から</b>：桃色の輪のマスに、玉が落ちる"],
    ["crack", 0, C.down, "<b>下から</b>：黄色のひびのマスに、床からトゲ"],
  ];
  const src = { arrow: tArrow, ring: tRing, crack: tCrack };
  $("legend").innerHTML = rows.map((r, k) => `<li><canvas width="68" height="68" data-k="${k}"></canvas><span>${r[3]}</span></li>`).join("");
  $("legend").querySelectorAll("canvas").forEach((cv) => {
    const [kind, rot, col] = rows[+cv.dataset.k], g = cv.getContext("2d"), img = src[kind].userData.canvas;
    // 白い印の絵を、別の canvas で色に染めてから、暗い下地の上に置く
    const tint = document.createElement("canvas"); tint.width = tint.height = 68; const tg = tint.getContext("2d");
    tg.translate(34, 34); tg.rotate(rot * Math.PI / 180); tg.drawImage(img, -26, -26, 52, 52); tg.setTransform(1, 0, 0, 1, 0, 0);
    tg.globalCompositeOperation = "source-in"; tg.fillStyle = "#" + col.getHexString(); tg.fillRect(0, 0, 68, 68);
    g.fillStyle = "#0b1626"; g.fillRect(0, 0, 68, 68); g.drawImage(tint, 0, 0);
  });
})();

// ---------------- 回す
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 62 : 50; camera.updateProjectionMatrix(); placeCamera(0); }
addEventListener("resize", resize);
reset(); resize();
let last = performance.now(), paused = false;
document.addEventListener("visibilitychange", () => { paused = document.hidden; last = performance.now(); });
function frame(now) {
  requestAnimationFrame(frame); if (paused) return;
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  step(dt); placeCamera(dt); renderer.render(scene, camera);
}
requestAnimationFrame(frame);

if (Q.has("debug")) window.__gd = { get state() { return state; }, pos, attacks, spawn, begin, step, tiles, byType, get hits() { return hits; }, setPos: (x, z) => pos.set(x, 0, z), warp: (j) => pos.set(0, 0, zOf(j)) };
