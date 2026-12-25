// 8 の字の 4 つの門。形はみな違い、入ると機械が動き、抜けると青く残る
//   0 跳ね上げ門：上の角の歯車が回り、斜めの腕が真上を向く　1 二つ割り門：段違いの大小の機械が左右に開く　2 くぐり門：階段状の屋根の板 3 枚が順に跳ね上がる　3 巻き上げ門：大小の巻き取り機が回り、柱の帯が上がる
// 左右で避け方が違う壁が来る門では、入口の上に、列ごとの跳ぶ・しゃがむ姿の札が出る（Codex の見直し 12-25：両方の避け方を同時に見せる）
// 上の機械の灯りは、攻撃が来る時だけ、来る列の避け方の色（黄＝跳ぶ・紫＝しゃがむ）になる
import * as THREE from "three";
import { S } from "./rules.js";
import { GATES, GDIR, GATEMODE } from "./stages.js";
import { DX, DY } from "./surface.js";
import { COL } from "./marks.js";
import { build, glowMat } from "./kit.js";
const GREEN = "#3ef08a", DONE = "#3a68ff", IDLE = "#8b97a3", clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (u) => { u = clamp(u); return u * u * (3 - 2 * u); }, back = (u) => { u = clamp(u) - 1; return 1 + 2.4 * u * u * u + 1.4 * u * u; }, hot = (c, k) => new THREE.Color(c).multiplyScalar(k), HALF = Math.PI / 2, DUR = [0.25, 0.3, 0.36, 0.35];
// 列ごとの札：0＝しゃがむ（high）・1＝跳ぶ（low）。頭の上の合図と同じ姿
const PIC = { low: ["M16 10v7M16 11l-6-4M16 11l6-4M16 17l-5 3-1 5M16 17l5 2 3 4M7 30h18", 16, 5], high: ["M3 5h26M8 5v3M16 5v3M24 5v3M17 17.5l-7 2 1 5 6 .5M17 17.5l5 4M11 24.5l-4 4M17 25l3 3.5", 20.5, 14.5] }, signs = {};
const signTex = (k) => (signs[k] ??= (() => { const c = document.createElement("canvas"); c.width = 256; c.height = 192; const g = c.getContext("2d"), box = () => { g.beginPath(); g.roundRect(7, 7, 242, 178, 26); }; box(); g.fillStyle = "#0a0f16"; g.fill(); g.lineWidth = 12; g.strokeStyle = "#fff"; g.stroke(); g.translate(48, 14); g.scale(5, 5); g.lineWidth = 3.6; g.lineCap = g.lineJoin = "round"; g.stroke(new Path2D(PIC[k][0])); g.beginPath(); g.arc(PIC[k][1], PIC[k][2], 2.9, 0, 7); g.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })());
export class Gates {
  constructor(view, K, root, at, okTex) {
    this.v = view; this.list = GATES.flat().map((G, k) => {
      const o = new THREE.Group(), R = {}, part = (name, role, x = 0, y = 0, z = 0) => { const m = (R[role] ??= { col: glowMat("#ffffff", 1), mesh: null }), q = build(K, [name], m.col); q.position.set(x, y, z); o.add(q); const e = q.userData[name + "_glow"]; if (e) m.mesh ??= e; return q; };
      part("g_frame", "frame"); const flaps = [1, -1].flatMap((x) => [-2.2, 0, 2.2].map((z, i) => ({ o: part("g_flap", "flap", x * 4.3, 3.5, z), x, i, u: 0 }))), M = {};
      if (k === 0) part("g_axle", "R"), M.gears = [1, -1].flatMap((x) => [-2.75, 2.75].map((z) => ({ o: part("g_gear", "R", x * 3.0, 5.95, z), s: x }))), M.arms = [1, -1].map((x) => ({ o: part("g_arm", "R", x * 3.0, 5.95, -3.1), x }));
      if (k === 1) M.one = part("g_one", "L", S, 5.3, 0), M.two = part("g_two", "R", -S / 2, 5.3, 0);
      if (k === 2) part("g_steps", "R"), M.plates = [-1.1, 1.08, 3.26].map((z, i) => part("g_plate", "R", 0, 5.4 + 0.38 * i, z));
      if (k === 3) part("g_stand", "R", 0, 5.3, 0), part("g_ribbon", "R"), M.long = part("g_long", "L", S / 2, 6.05, 0), M.short = part("g_short", "R", -S - 0.05, 6.05, 0), M.bands = [1, -1].map((x) => part("g_band", "R", x * 4.45, 2.0, 1.1));
      const ry = [HALF, -HALF, Math.PI, 0][GDIR[k]]; const hang = [3.3, -3.3].map((z) => { const h = build(K, ["w_hang"]); h.position.set(0, 4.35, z); return h; }); o.add(...hang); o.position.copy(at(G[1][0] + 0.5, G[1][1] + 0.5)); o.rotation.y = ry;
      const no = new THREE.Group(), nm = new THREE.MeshStandardMaterial({ color: "#c3ccd4", roughness: 0.5, metalness: 0.2, emissive: "#8a949c", emissiveIntensity: 0.35 }); no.add(new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.1, 8).rotateX(HALF), new THREE.MeshStandardMaterial({ color: "#1c2228", roughness: 0.6, metalness: 0.6 }))); for (const z of [1, -1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.26, 0.08), nm); b.rotation.z = (z * Math.PI) / 4; b.position.z = 0.08; no.add(b); } no.position.set(0, 6.0, 3.66); o.add(no);   // 出口側の「入れない」の板
      const board = GATEMODE[k] ? GATEMODE[k].map((m, c) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 1.46), new THREE.MeshBasicMaterial({ map: signTex(m), color: COL[m], transparent: true, fog: false })); q.position.set((c - 1) * 2.1, 5.85, -3.98); q.rotation.y = Math.PI; q.renderOrder = 4; o.add(q); return q; }) : [];
      view.see(o); const mat = (r) => R[r]?.mesh?.material; root.add(o);
      const am = glowMat(GREEN, 1), arrow = build(K, ["arrow"], am); arrow.rotation.order = "YXZ"; arrow.scale.setScalar(0.6); root.add(arrow);
      const ok = [1, -1].map((x) => { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: okTex, transparent: true, depthWrite: false, fog: false })); q.position.set(x * 1.0, 7.9, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry).add(o.position); q.visible = false; root.add(q); return q; });
      return { o, ry, no, board, sg: 0, arrow, am, ok, flaps, M, frame: mat("frame"), flap: mat("flap"), L: mat("L"), R: mat("R"), m: 0, t: 0, dn: [0, 0] };
    });
  }
  draw(g, now, dt) {
    this.list.forEach((G, k) => {
      const lp = g.goal === "loops" ? g.loop : null, turning = !!lp && lp.leg && !lp.flip, back1 = lp && lp.leg && lp.flip, q = lp ? g.goals[back1 ? 7 - k : k] : null, near = lp && !turning && g.gate() === q, d = !!q?.done, inn = !d && !!q?.inn, M = G.M;
      const turn = back1 ? 1 : turning ? smooth(g.t - lp.turnAt + 1) : 0, sgn = back1 ? -1 : 1;   // 反転の 1 秒前から矢印が半回転し、反転した時に札と板が反対側へ移る
      G.no.position.z = 3.66 * sgn; G.no.rotation.y = sgn > 0 ? 0 : Math.PI; for (const z of G.board) { z.position.z = -3.98 * sgn; z.rotation.y = sgn > 0 ? Math.PI : 0; }
      if (lp) for (const e of [0, 1]) { const f = g.goals[e ? 7 - k : k]?.done; G.dn[e] = f ? G.dn[e] + dt : 0; } G.t = d ? G.t + dt : 0; G.m = clamp(G.m + (d || inn ? dt : -dt) / DUR[k]); if (!dt && !d && !inn) G.m = 0; const m = G.m, e = back(m);
      const u = d ? 9 : inn ? (g.p.x - q.x) * DX[q.d] + (g.p.y - q.y) * DY[q.d] : -9, flash = d ? Math.max(0, 1 - G.t / 0.5) : 0;
      for (const f of G.flaps) { const on = u > f.i * sgn - 1.2 ? 1 : 0; f.u = clamp(f.u + (on ? dt : -dt) / 0.12); f.o.rotation.z = f.x * 2.5 * back(f.u); }   // 進んだ所まで、柱の横の金属片が順に起きる
      if (M.gears) { for (const w of M.gears) w.o.rotation.z = w.s * HALF * e; for (const a of M.arms) a.o.rotation.z = -a.x * (0.95 - 1.05 * e); }
      if (M.one) { M.one.position.x = S + 0.43 * e; M.two.position.x = -S / 2 - 0.43 * e; }
      if (M.plates) M.plates.forEach((p, i) => (p.rotation.x = 0.1 + 1.62 * back(clamp((m * DUR[2] - i * 0.08) / 0.2))));
      if (M.long) { M.long.rotation.x = Math.PI * smooth(m); M.short.rotation.x = -Math.PI * smooth(m); for (const b of M.bands) b.position.y = 2.0 + 1.9 * smooth(m); }
      G.frame.color.copy(d ? hot(DONE, 0.7 + 1.8 * flash) : near ? hot(GREEN, inn ? 1.9 : 1.2 + 0.3 * Math.sin(now * 4)) : hot(IDLE, 0.16)); G.flap.color.copy(d ? hot(DONE, 0.45 + 2.4 * flash) : inn ? hot(GREEN, 1.7) : hot(near ? GREEN : IDLE, 0.1));
      const a = g.trans ? null : g.attacks.find((z) => z.gate === k && g.t < z.end - 0.2), left = a ? a.go - g.t : 9, lit = (m2) => (d ? hot(DONE, 0.35 + 1.5 * flash) : !a ? hot(IDLE, 0.16) : hot(COL[m2], left > 0 ? 1.1 + 0.9 * (Math.sin(now * 14) > 0 ? 1 : 0) : 2.2)), side = (c) => (a?.modes ? a.modes[sgn > 0 ? c : 2 - c] : a?.type), sp = !d && a?.type === "split" && u < -1.2 && g.t < a.go + 2.2; G.sg = clamp(G.sg + (sp ? dt : -dt) / 0.16); for (const q of G.board) { q.visible = G.sg > 0.01; q.scale.setScalar(Math.max(0.01, back(G.sg))); }
      if (G.L) G.L.color.copy(lit(side(2))); if (G.R) G.R.color.copy(lit(side(0)));
      const f = 0.12 + 0.88 * (G.o.userData.f ?? 1); if (f < 0.99) for (const z of [G.frame, G.flap, G.L, G.R]) z?.color.multiplyScalar(f);   // 透かしている間は、灯りだけが宙に残らないよう暗くする
      G.am.color.copy(turning ? hot("#ffffff", 0.9) : d ? hot(DONE, 0.5) : near ? hot(GREEN, 0.8 + 0.22 * Math.sin(now * 4)) : hot(IDLE, 0.22)); const flip = d && !turning ? clamp(G.t / 0.2) : 0; G.arrow.visible = !(lp?.leg && k < 2) && (turning || (d ? flip < 1 : !inn && !sp)); G.no.visible = !d && near; G.arrow.position.copy(G.o.position); G.arrow.rotation.set(0, G.ry + turn * Math.PI, 0); G.arrow.translateZ(-3.6); G.arrow.position.y = 6.3; G.arrow.rotation.x = -0.8; G.arrow.rotateZ(flip * Math.PI);
      G.ok.forEach((o, e) => { const t = G.dn[e], w = clamp((t - 0.15) / 0.18); o.visible = !!lp && t > 0.15 && o.position.distanceTo(this.v.cam.position) > 13; o.scale.setScalar(Math.max(0.01, 1.05 * (w < 1 ? 1.15 * w : 1))); });
    });
  }
}
