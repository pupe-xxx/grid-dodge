// 床の形。どの形でも「面 f の上の (x, y)」で場所を表し、同じ計算で歩き・攻撃・逃げ道を扱う
//   flat：四角いマスの床（広い床・8 の字・渡り橋）　ring：ドーナツ（x＝時計回りの区切り、y＝内側から外側へ）　cube：サイコロの外側（6 つの面）
//   動く橋・列車（decks）は、マスの番号 N から後ろ。床と一緒に動くので、場所は今の時刻 now で決まる。flow＝横へ流れる床の、行ごとの速さ
// 向き d：0＝+x、1＝-x、2＝+y、3＝-y。x は右、y は奥（ドーナツでは x が時計回りの前、y が外側）
import * as THREE from "three";
import { S, FLAT, SECT, LANES, R0, CUBE, DECK, CARS, FLOW } from "./rules.js";
export const DX = [1, -1, 0, 0], DY = [0, 0, 1, -1], RIGHT = [3, 2, 0, 1];   // RIGHT[d]＝その向きに進む時の右手の向き
const ZERO = [0, 0], ANG = [0, Math.PI, Math.PI / 2, -Math.PI / 2], mod = (a, n) => ((a % n) + n) % n, V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
export const turned = (d, k) => { const x = DX[d], y = DY[d]; const [a, b] = [[x, y], [-y, x], [-x, -y], [y, -x]][mod(k, 4)]; return a > 0.5 ? 0 : a < -0.5 ? 1 : b > 0.5 ? 2 : 3; };   // 左回りに 90 度を k 回
const quarter = (d, e) => { for (let k = 0; k < 4; k++) if (turned(d, k) === e) return k; return 0; };
const HINGE = [-1, 0, 1, 2, 3, 2], PARENT = [-1, 0, 0, 0, 0, 3], H2 = Math.PI / 2, sm = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };   // サイコロの、どの面のどの辺でつながるか
const OPP = [5, 2, 1, 4, 3, 0], PETAL = (24 * Math.PI) / 180, TURN_T = 0.55;   // サイコロの裏の面・隣の面を下げて見せる角度・面を越えた時に水平へ戻る秒数
const { lo, hi, v: DV, rest } = DECK, RUN = (hi - lo) / DV, LOOP = 2 * (RUN + rest);
let phase = 0; export const deckStart = (t) => { phase = 4 - t; };   // 時刻 t に、橋が岸の真ん中の少し手前に来るように合わせる（渡り橋の始まりで、橋が正面に見える）
export const deckAt = (t) => { const u = mod(t + phase, LOOP); return u < RUN ? [lo + u * DV, DV] : u < RUN + rest ? [hi, 0] : u < RUN * 2 + rest ? [hi - (u - RUN - rest) * DV, -DV] : [lo, 0]; };   // 動く橋の真ん中（y）と速さ
// 並走列車：k 番目の車両の真ん中（y）と速さ。奇数番と偶数番は反対向き。始めは全部が横に並ぶ
const CR = (CARS.amp * 2) / CARS.v, CL = 2 * (CR + CARS.rest); let phase2 = 0; export const carStart = (t) => { phase2 = CARS.amp / CARS.v - t; };
export const carAt = (k, t) => { const u = mod(t + phase2, CL), g = k % 2 ? -1 : 1, [y, v] = u < CR ? [u * CARS.v - CARS.amp, CARS.v] : u < CR + CARS.rest ? [CARS.amp, 0] : u < CR * 2 + CARS.rest ? [CARS.amp - (u - CR - CARS.rest) * CARS.v, -CARS.v] : [-CARS.amp, 0]; return [CARS.H / 2 + g * y, g * v]; };
export const BRIDGE = [{ x0: DECK.x0, w: DECK.w, h: DECK.h, f: deckAt }], TRAINS = [...Array(CARS.n).keys()].map((k) => ({ x0: k * (CARS.w + 1), w: CARS.w, h: CARS.h, f: (t) => carAt(k, t) }));
export class Surface {
  constructor(kind, W = FLAT, H = FLAT) {
    this.kind = kind; [this.W, this.H, this.F] = kind === "flat" ? [W, H, 1] : kind === "ring" ? [SECT, LANES, 1] : [CUBE, CUBE, 6]; this.A = this.W * this.H; this.N = this.A * this.F; this.closed = kind === "cube"; this.now = 0; this.decks = null; this.flow = null; this.psi = 0; this.res = new THREE.Quaternion(); this.res0 = new THREE.Quaternion(); this.resT = 9; this.cur = 0; this.hid = -1;
    this.M = [...Array(this.F)].map(() => new THREE.Matrix4()); this.Q = this.M.map(() => new THREE.Quaternion()); this.tables();
  }
  get all() { return this.N + (this.decks ? this.decks.length * this.dn : 0); }
  get dn() { return this.decks[0].w * this.decks[0].h; }
  get deck() { return !!this.decks; }
  c(f, i, j) { return i < 0 || j < 0 || i >= this.W || j >= this.H ? -1 : f * this.A + j * this.W + i; }
  at(c) { if (c >= this.N) { const q = (c - this.N) % this.dn, D = this.deckOf(c); return { f: 0, x: D.x0 + (q % D.w) + 0.5, y: D.f(this.now)[0] + Math.floor(q / D.w) - (D.h - 1) / 2 }; } const k = c % this.A; return { f: Math.floor(c / this.A), x: (k % this.W) + 0.5, y: Math.floor(k / this.W) + 0.5 }; }
  ij(c) { const k = c % this.A; return [k % this.W, Math.floor(k / this.W)]; }
  deckOf(c) { return this.decks[Math.floor((c - this.N) / this.dn)]; }
  deckCell(p, t = this.now) { if (this.decks) for (let k = 0; k < this.decks.length; k++) { const D = this.decks[k]; if (p.x < D.x0 || p.x >= D.x0 + D.w) continue; const r = Math.floor(p.y - D.f(t)[0] + D.h / 2); return r < 0 || r >= D.h ? -1 : this.N + k * this.dn + r * D.w + Math.floor(p.x) - D.x0; } return -1; }   // 動く橋・列車のどのマスに居るか
  // 十字の工場：動いているのは、縦か横の 1 本だけ。belt＝{ d：今の向き（止まっている間は -1）, next：次の向き, left：次に変わるまでの秒数, since：今の向きになってからの秒数 }
  beltAt(t) { const L = this.sched; let k = 0; while (k + 1 < L.length && L[k + 1].t <= t) k++; const q = L[k], n = L[k + 1] || { t: Infinity, d: q.d }; return { d: k && t < q.t + FLOW.stop ? -1 : q.d, face: q.d, was: k ? L[k - 1].d : q.d, next: n.d, left: n.t - t, since: t - q.t }; }
  onLine(p, d) { const v = d < 2 ? p.y : p.x; return v >= FLOW.a && v < FLOW.a + FLOW.w; }   // その場所は、向き d の 1 本の上か
  flowAt(p, t = this.now) { if (!this.flow) return ZERO; const b = this.beltAt(t); return b.d < 0 || !this.onLine(p, b.d) ? ZERO : [DX[b.d] * FLOW.v, DY[b.d] * FLOW.v]; }   // 流れる床の速さ [x, y]
  // 今の時刻の隣のマス。動く橋・列車の上と、そこへの乗り降りも数える（攻撃の通り道には使わない）
  live(c, d) { if (!this.decks || c < 0) return c < 0 ? -1 : this.nb(c, d); const p = this.at(c); p.x += DX[d]; p.y += DY[d]; const q = this.deckCell(p); return q >= 0 ? q : p.y < 0 || p.y >= this.H ? -1 : this.cellOf(p); }
  ldir(c, d) { return this.decks ? d : this.nd(c, d); }
  cellOf(p) { return this.c(p.f, Math.floor(this.kind === "ring" ? mod(p.x, SECT) : p.x), Math.floor(p.y)); }
  arc(y) { return this.kind === "ring" ? (2 * Math.PI * (R0 + y)) / SECT : 1; }   // x の 1 つ分が、何マスの長さか
  // ---- サイコロ：形そのもの（面と面の位置の関係）
  shape(k) {
    const n = CUBE * S, h = n / 2, M = [...Array(6)].map(() => new THREE.Matrix4());
    for (let f = 1; f < 6; f++) { const d = HINGE[f], ax = DX[d], az = -DY[d], T = new THREE.Matrix4().makeTranslation(ax * h, 0, az * h); M[f].copy(M[PARENT[f]]).multiply(T).multiply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(-az, 0, ax), k * H2)).multiply(T); }
    return M;
  }
  // 見せ方（当たりには関係ない）：人はいつも画面の決まった所に立ち、足元のサイコロが動く。
  // 隣の 4 面は、いつも同じ角度 PETAL で開いたまま（歩いても動かない）。裏の面 hid は見せない。面を越えた時だけ、足元が PETAL の分だけ 1 回、水平へ戻る（res）
  pose(p) {
    const f = p.f, n = CUBE, B = new THREE.Matrix4().makeRotationFromQuaternion(this.res.clone().multiply(tq.setFromAxisAngle(UP, this.psi))).multiply(new THREE.Matrix4().makeTranslation(-(p.x - n / 2) * S, 0, (p.y - n / 2) * S)); this.cur = f; this.hid = OPP[f];
    for (let g = 0; g < 6; g++) this.M[g].copy(B).multiply(this.petal(f, g)); this.M.forEach((m, g) => this.Q[g].setFromRotationMatrix(m));
  }
  petal(f, g) { const m = new THREE.Matrix4(), h = (CUBE * S) / 2; for (let d = 0; d < 4; d++) if (g !== f && this.glue[f * 4 + d][0] === g) m.makeTranslation(DX[d] * h, 0, -DY[d] * h).multiply(new THREE.Matrix4().makeRotationAxis(V(DY[d], 0, DX[d]), H2 - PETAL)).multiply(new THREE.Matrix4().makeTranslation(-DX[d] * h, 0, DY[d] * h)); return m.multiply(this.rel[f][g]); }   // 面 f を水平に置いた時の、面 g の場所
  crossed(f, k) { const q = this.Q[f].clone(); this.psi -= (k * Math.PI) / 2; this.res0 = q.multiply(tq.setFromAxisAngle(UP, this.psi).invert()); this.res.copy(this.res0); this.resT = 0; }   // 面を越えた：見た目が飛ばないように、今の傾きを残す
  settle(dt) { if (this.resT >= TURN_T) return; this.resT += dt; this.res.copy(this.res0).slerp(ID, sm(this.resT / TURN_T)); }
  // 面 a と b が、今の見せ方でつながって見えるか
  joined(a, b) { return a === b || ((a === this.cur || b === this.cur) && a !== this.hid && b !== this.hid); }
  shows(tr, s) { const k = Math.max(0, Math.min(tr.len - 1, Math.floor(s))), F = (i) => Math.floor(tr.rows[Math.max(0, Math.min(tr.len - 1, i))][0] / this.A), u = s - k - 0.5; return F(k) !== this.hid && this.joined(F(k), F(u > 0 ? k + 1 : k - 1)); }   // 通り道の s マス目の物を描いてよいか（面の切れ目と、裏の面では描かない）
  tables() {
    const N = this.N, mk = () => [new Int16Array(N * 4).fill(-1), new Int8Array(N * 4)]; this.T = mk(); this.glue = [];
    if (this.kind === "cube") {   // 組み立てた形で同じ場所に来る辺どうしをつなぐ
      const O = this.shape(-1), mid = (f, d) => V((DX[d] * CUBE * S) / 2, 0, (-DY[d] * CUBE * S) / 2).applyMatrix4(O[f]); this.rel = O.map((a) => O.map((b) => a.clone().invert().multiply(b))); for (let f = 0; f < 6; f++) for (let d = 0; d < 4; d++) { const m = mid(f, d); for (let g = 0; g < 6; g++) for (let e = 0; e < 4; e++) if (g !== f && mid(g, e).distanceTo(m) < 0.01) this.glue[f * 4 + d] = [g, e, quarter(d, e ^ 1)]; }
    }
    for (let c = 0; c < N; c++) for (let d = 0; d < 4; d++) { const p = this.at(c), k = this.walk(p, DX[d], DY[d]); this.T[0][c * 4 + d] = this.cellOf(p); this.T[1][c * 4 + d] = turned(d, k); }
    if (this.kind === "cube") this.pose({ f: 0, x: CUBE / 2, y: CUBE / 2 });
  }
  nb(c, d) { return this.T[0][c * 4 + d]; }
  nd(c, d) { return this.T[1][c * 4 + d]; }   // 隣へ移った後の、同じ進み方の向き（面をまたぐと変わる）
  // p を (dx, dy) だけ動かす（ドーナツの x は区切りの数で）。返り値＝面をまたいで向きが回った数（左回りに 90 度ずつ）
  walk(p, dx, dy) {
    p.x += dx; p.y += dy; if (this.kind === "flat") return 0; if (this.kind === "ring") { p.x = mod(p.x, SECT); return 0; } const n = CUBE;
    let r = 0; for (let k = 0; k < 2; k++) { const d = p.x >= n ? 0 : p.x < 0 ? 1 : p.y >= n ? 2 : p.y < 0 ? 3 : -1; if (d < 0) break; const [g, e, q] = this.glue[p.f * 4 + d], u = p.x - n / 2 - (DX[d] * n) / 2, v = p.y - n / 2 - (DY[d] * n) / 2, [a, b] = [[u, v], [-v, u], [-u, -v], [v, -u]][q]; p.f = g; p.x = n / 2 + (DX[e] * n) / 2 + a; p.y = n / 2 + (DY[e] * n) / 2 + b; r += q; for (const z of ["x", "y"]) if (Math.abs(p[z]) < 1e-9) p[z] = 0; else if (Math.abs(p[z] - n) < 1e-9) p[z] = n - 1e-9; }
    return mod(r, 4);
  }
  step(p, vx, vy) { return this.walk(p, vx / this.arc(p.y), vy); }   // マスの長さで動かす
  plane(p) { if (this.kind === "flat") return [p.x, p.y]; if (this.kind === "ring") { const a = (2 * Math.PI * p.x) / SECT, r = R0 + p.y; return [r * Math.cos(a), -r * Math.sin(a)]; } return [p.x, p.y]; }   // 平らに見た時の場所（右・奥）
  near(p, q) { return !this.closed || p.f === q.f; }   // まっすぐの長さで測ってよいか
  dist(p, q) { if (!this.near(p, q)) return 99; const a = this.plane(p), b = this.plane(q); return Math.hypot(a[0] - b[0], a[1] - b[1]); }
  // p から q への向き（p の面の x, y。マスの長さ）。別の面なら、隣のマスへ向かう時だけ
  toward(p, c) {
    const q = this.at(c); if (this.kind === "ring") { let d = q.x - p.x; d -= Math.round(d / SECT) * SECT; return [d * this.arc(p.y), q.y - p.y]; } if (this.near(p, q)) { const a = this.plane(p), b = this.plane(q); return [b[0] - a[0], b[1] - a[1]]; }
    const me = this.cellOf(p); if (me < 0) return [0, 0]; const m = this.at(me); for (let d = 0; d < 4; d++) { const e = this.nb(me, d); if (e < 0) continue; if (e === c || this.nb(e, this.nd(me, d)) === c) return [DX[d] || (m.x - p.x), DY[d] || (m.y - p.y)]; } return [0, 0];
  }
  // ---- 画面での場所と向き。局所の軸：X＝右、Y＝床の上、Z＝手前（-y）
  frame(p, z, pos, quat) {
    if (this.kind === "ring") { const a = (2 * Math.PI * p.x) / SECT, r = (R0 + p.y) * S; pos.set(r * Math.cos(a), z, r * Math.sin(a)); quat?.setFromAxisAngle(UP, -a - Math.PI / 2); return pos; }
    pos.set((p.x - this.W / 2) * S, z, -(p.y - this.H / 2) * S); if (this.kind === "flat") quat?.identity(); else { pos.applyMatrix4(this.M[p.f]); quat?.copy(this.Q[p.f]); } return pos;
  }
  // ---- 攻撃の通り道。first＝1 列目のマス（進む向きの左から右へ）、d＝向き、len＝長さ
  track(first, d, len) {
    const rows = [first], dirs = [d], where = new Map(); for (let k = 1; k < len; k++) { const L = rows[k - 1], e = L.map((c) => this.nb(c, dirs[k - 1])); if (e.some((c) => c < 0)) break; dirs.push(this.nd(L[0], dirs[k - 1])); rows.push(e); }
    rows.forEach((L, k) => L.forEach((c, l) => { if (!where.has(c)) where.set(c, [k, l]); })); return { rows, dirs, where, w: first.length, len: rows.length };
  }
  armRow(d) { const { a, w, n } = FLOW, L = [...Array(w).keys()].map((k) => a + k); return d === 0 ? L.reverse().map((j) => this.c(0, 0, j)) : d === 1 ? L.map((j) => this.c(0, n - 1, j)) : d === 2 ? L.map((i) => this.c(0, i, 0)) : L.reverse().map((i) => this.c(0, i, n - 1)); }   // 十字の工場の、腕の先の 5 マス
  edgeRow(f, d) { const { W, H } = this, n = d < 2 ? H : W; return [...Array(n).keys()].map((l) => (d === 0 ? this.c(f, 0, H - 1 - l) : d === 1 ? this.c(f, W - 1, l) : d === 2 ? this.c(f, l, 0) : this.c(f, W - 1 - l, H - 1))); }
  ringRow(i, d) { return [...Array(LANES).keys()].map((l) => this.c(0, mod(i, SECT), d === 0 ? LANES - 1 - l : l)); }
  on(tr, p) { const c = this.cellOf(p), w = c >= 0 && tr.where.get(c); if (!w) return null; const m = this.at(c), d = tr.dirs[w[0]], r = RIGHT[d], x = (this.kind === "ring" ? mod(p.x, SECT) : p.x) - m.x, y = p.y - m.y; return [w[0] + 0.5 + x * DX[d] + y * DY[d], w[1] + 0.5 + x * DX[r] + y * DY[r]]; }   // 通り道のどこにいるか [進んだ長さ, 左からの幅]
  trackFrame(tr, s, lat, z, pos, quat) {   // quat は、Z が進む向きになるように回してある
    const k = Math.max(0, Math.min(tr.len - 1, Math.floor(s))), l = Math.max(0, Math.min(tr.w - 1, Math.floor(lat))), d = tr.dirs[k], r = RIGHT[d], m = this.at(tr.rows[k][l]), u = s - k - 0.5, v = lat - l - 0.5; m.x += DX[d] * u + DX[r] * v; m.y += DY[d] * u + DY[r] * v; this.frame(m, z, pos, quat); quat.multiply(yaw(d));
    if (this.closed) { const o = u > 0 ? k + 1 : k - 1, a = Math.abs(u); if (o >= 0 && o < tr.len) { const q = this.at(tr.rows[o][0]); if (q.f !== m.f && this.joined(q.f, m.f)) quat.slerp(tq.copy(this.Q[q.f]).multiply(yaw(tr.dirs[o])), a); } } return pos;
  }
  // サイコロ全体を取り巻く輪の道：面 f0 の真ん中から広がり、まわりの 4 面を進み、裏の面の真ん中へ縮む。返り値＝輪が通る順の長さ（マス。全部で 2×CUBE）
  level(f0, p) { const n = CUBE, h = n / 2, r = Math.max(Math.abs(p.x - h), Math.abs(p.y - h)); if (p.f === f0) return r; if (p.f === OPP[f0]) return n * 2 - r; for (let d = 0; d < 4; d++) { const [g, e] = this.glue[f0 * 4 + d]; if (g === p.f) return h + (e === 0 ? n - p.x : e === 1 ? p.x : e === 2 ? n - p.y : p.y); } return h; }
  // 8 の字の輪を一周する道。輪 side（0＝左奥・1＝右手前）を、真ん中の交差点を出て一周し、交差点へ戻るまでの長さ（マス）。外なら -1。角は内側の角を軸に回る（真ん中の線で測る）
  lapAt(side, dir, p) {
    let x = p.x - this.W / 2, y = p.y - this.H / 2; if (side) [x, y] = [-x, -y]; x = -x; if (x < -1.5 || x > 9.5 || y < -1.5 || y > 9.5 || (x > 1.5 && x < 6.5 && y > 1.5 && y < 6.5)) return -1; let s; const q = (cx, cy, a0, b) => { let a = Math.atan2(y - cy, x - cx) - a0; a = Math.atan2(Math.sin(a), Math.cos(a)); return b - a * 1.5; };   // 交差点を左手前の角に置き直して、奥 → 右 → 手前 → 戻る、の順に測る
    if (x < 1.5 && y < 1.5) return -1; const L = 5, K = (Math.PI / 2) * 1.5; if (x <= 1.5 && y <= 6.5) s = y - 1.5; else if (x <= 1.5) s = q(1.5, 6.5, Math.PI, L); else if (y >= 6.5 && x <= 6.5) s = L + K + x - 1.5; else if (y >= 6.5) s = q(6.5, 6.5, Math.PI / 2, L * 2 + K); else if (x >= 6.5 && y >= 1.5) s = L * 2 + K * 2 + 6.5 - y; else if (x >= 6.5) s = q(6.5, 1.5, 0, L * 3 + K * 2); else s = L * 3 + K * 3 + 6.5 - x; return dir > 0 ? s : LAP - s;
  }
  // 輪の道の s マス目の真ん中と、進む向き（盤の上の x,y）
  lapPose(side, dir, s) {
    const u = dir > 0 ? s : LAP - s, L = 5, K = (Math.PI / 2) * 1.5, C2 = (cx, cy, a0, w) => { const a = a0 - w / 1.5; return [cx + 1.5 * Math.cos(a), cy + 1.5 * Math.sin(a), Math.sin(a), -Math.cos(a)]; }; let [x, y, vx, vy] = u < L ? [0, 1.5 + u, 0, 1] : u < L + K ? C2(1.5, 6.5, Math.PI, u - L) : u < L * 2 + K ? [1.5 + u - L - K, 8, 1, 0] : u < L * 2 + K * 2 ? C2(6.5, 6.5, Math.PI / 2, u - L * 2 - K) : u < L * 3 + K * 2 ? [8, 6.5 - (u - L * 2 - K * 2), 0, -1] : u < L * 3 + K * 3 ? C2(6.5, 1.5, 0, u - L * 3 - K * 2) : [6.5 - (u - L * 3 - K * 3), 0, -1, 0];
    x = -x; vx = -vx; if (side) [x, y, vx, vy] = [-x, -y, -vx, -vy]; return { x: x + this.W / 2, y: y + this.H / 2, vx: vx * dir, vy: vy * dir };
  }
  part(tr, lane, w) { const a = Math.max(0, Math.min(tr.w - w, lane - (w >> 1))); return this.track(tr.rows[0].slice(a, a + w), tr.dirs[0], tr.len); }   // 通り道のうち、lane のまわりの w 列だけ
  opp(f) { return this.closed ? OPP[f] : -1; }
  back(first, d, n) { let L = first, e = d; for (let k = 0; k < n; k++) { const N2 = L.map((c) => this.nb(c, e ^ 1)); if (N2.some((c) => c < 0)) break; e = this.nd(L[0], e ^ 1) ^ 1; L = N2; } return [L, e]; }   // 通り道の始めを n マス手前へ
  // 目標までの歩数（1 マスの穴は越えられる）。床が無いマスには入らない
  field(goal, solid) {
    const L = Array.isArray(goal) ? [...goal] : [goal], D = new Int16Array(this.all).fill(999); for (const c of L) D[c] = 0; for (let k = 0; k < L.length; k++) { const c = L[k]; for (let d = 0; d < 4; d++) { let e = this.live(c, d), w = 1; if (e < 0) continue; if (!solid(e)) { e = this.live(e, this.ldir(c, d)); w = 2; } if (e >= 0 && solid(e) && D[c] + w < D[e]) { D[e] = D[c] + w; L.push(e); } } } return D;
  }
}
export const LAP = 20 + (Math.PI / 2) * 1.5 * 3;   // 輪を一周する長さ
const tq = new THREE.Quaternion(), ID = new THREE.Quaternion(), YQ = [0, 1, 2, 3].map((d) => new THREE.Quaternion().setFromAxisAngle(UP, ANG[d] + Math.PI / 2)), yaw = (d) => YQ[d];
export const yawOf = (d) => ANG[d] + Math.PI / 2;
