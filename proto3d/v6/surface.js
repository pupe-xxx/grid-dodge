// 床の形。どの形でも「面 f の上の (x, y)」で場所を表し、同じ計算で歩き・攻撃・逃げ道を扱う
//   flat：13×13 の広い床　ring：ドーナツ（x＝時計回りの区切り、y＝内側から外側へ）　cube：サイコロ（fold 0＝展開図、-1＝外側を歩く、+1＝中に閉じ込められる）
// 向き d：0＝+x、1＝-x、2＝+y、3＝-y。x は右、y は奥（ドーナツでは x が時計回りの前、y が外側）
import * as THREE from "three";
import { S, FLAT, SECT, LANES, R0, CUBE } from "./rules.js";
export const DX = [1, -1, 0, 0], DY = [0, 0, 1, -1], RIGHT = [3, 2, 0, 1];   // RIGHT[d]＝その向きに進む時の右手の向き
const ANG = [0, Math.PI, Math.PI / 2, -Math.PI / 2], mod = (a, n) => ((a % n) + n) % n, V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
export const turned = (d, k) => { const x = DX[d], y = DY[d]; const [a, b] = [[x, y], [-y, x], [-x, -y], [y, -x]][mod(k, 4)]; return a > 0.5 ? 0 : a < -0.5 ? 1 : b > 0.5 ? 2 : 3; };   // 左回りに 90 度を k 回
const quarter = (d, e) => { for (let k = 0; k < 4; k++) if (turned(d, k) === e) return k; return 0; };
const NET = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0, 2]], PARENT = [-1, 0, 0, 0, 0, 3], HINGE = [-1, 0, 1, 2, 3, 2];   // 展開図の並びと、どの面のどの辺でつながるか
export class Surface {
  constructor(kind) {
    this.kind = kind; [this.W, this.H, this.F] = kind === "flat" ? [FLAT, FLAT, 1] : kind === "ring" ? [SECT, LANES, 1] : [CUBE, CUBE, 6]; this.A = this.W * this.H; this.N = this.A * this.F; this.fold = 0; this.closed = false;
    this.M = [...Array(this.F)].map(() => new THREE.Matrix4()); this.Q = this.M.map(() => new THREE.Quaternion()); this.tables(); if (kind === "cube") this.setFold(0);
  }
  c(f, i, j) { return i < 0 || j < 0 || i >= this.W || j >= this.H ? -1 : f * this.A + j * this.W + i; }
  at(c) { const k = c % this.A; return { f: Math.floor(c / this.A), x: (k % this.W) + 0.5, y: Math.floor(k / this.W) + 0.5 }; }
  ij(c) { const k = c % this.A; return [k % this.W, Math.floor(k / this.W)]; }
  cellOf(p) { return this.c(p.f, Math.floor(this.kind === "ring" ? mod(p.x, SECT) : p.x), Math.floor(p.y)); }
  arc(y) { return this.kind === "ring" ? (2 * Math.PI * (R0 + y)) / SECT : 1; }   // x の 1 つ分が、何マスの長さか
  // ---- サイコロの組み立て
  setFold(k) {
    this.fold = k; this.closed = Math.abs(k) > 0.999; const n = CUBE * S, h = n / 2;
    for (let f = 0; f < 6; f++) {
      if (f === 0) { this.M[0].identity(); this.Q[0].identity(); continue; } const d = HINGE[f], ax = DX[d], az = -DY[d], T = new THREE.Matrix4().makeTranslation(ax * h, 0, az * h), a = new THREE.Vector3(-az, 0, ax);   // 辺を軸に折る。k>0 で上へ起きる
      const R = new THREE.Matrix4().makeRotationAxis(a, (k * Math.PI) / 2); this.M[f].copy(this.M[PARENT[f]]).multiply(T).multiply(R).multiply(new THREE.Matrix4().makeTranslation(ax * h, 0, az * h)); this.Q[f].setFromRotationMatrix(this.M[f]);
    }
  }
  tables() {
    const N = this.N, mk = () => [new Int16Array(N * 4).fill(-1), new Int8Array(N * 4)]; this.flatT = mk(); this.cubeT = mk(); this.glue = [];
    if (this.kind === "cube") {   // 組み立てた形で同じ場所に来る辺どうしをつなぐ
      this.setFold(1); const mid = (f, d) => V((DX[d] * CUBE * S) / 2, 0, (-DY[d] * CUBE * S) / 2).applyMatrix4(this.M[f]); for (let f = 0; f < 6; f++) for (let d = 0; d < 4; d++) { const m = mid(f, d); for (let g = 0; g < 6; g++) for (let e = 0; e < 4; e++) if (g !== f && mid(g, e).distanceTo(m) < 0.01) this.glue[f * 4 + d] = [g, e, quarter(d, e ^ 1)]; }
    }
    for (const [T, on] of [[this.flatT, false], [this.cubeT, true]]) { this.closed = on; for (let c = 0; c < N; c++) for (let d = 0; d < 4; d++) { const p = this.at(c), k = this.walk(p, DX[d], DY[d]), e = this.cellOf(p); T[0][c * 4 + d] = e; T[1][c * 4 + d] = turned(d, k); } } this.closed = false;
  }
  get T() { return this.closed ? this.cubeT : this.flatT; }
  nb(c, d) { return this.T[0][c * 4 + d]; }
  nd(c, d) { return this.T[1][c * 4 + d]; }   // 隣へ移った後の、同じ進み方の向き（面をまたぐと変わる）
  // p を (dx, dy) だけ動かす（ドーナツの x は区切りの数で）。返り値＝面をまたいで向きが回った数（左回りに 90 度ずつ）
  walk(p, dx, dy) {
    p.x += dx; p.y += dy; if (this.kind === "flat") return 0; if (this.kind === "ring") { p.x = mod(p.x, SECT); return 0; } const n = CUBE;
    if (!this.closed) { const X = NET[p.f][0] * n + p.x, Y = NET[p.f][1] * n + p.y; for (let f = 0; f < 6; f++) { const x = X - NET[f][0] * n, y = Y - NET[f][1] * n; if (x >= 0 && y >= 0 && x < n && y < n) { p.f = f; p.x = x; p.y = y; return 0; } } return 0; }
    let r = 0; for (let k = 0; k < 2; k++) { const d = p.x >= n ? 0 : p.x < 0 ? 1 : p.y >= n ? 2 : p.y < 0 ? 3 : -1; if (d < 0) break; const [g, e, q] = this.glue[p.f * 4 + d], u = p.x - n / 2 - (DX[d] * n) / 2, v = p.y - n / 2 - (DY[d] * n) / 2, [a, b] = [[u, v], [-v, u], [-u, -v], [v, -u]][q]; p.f = g; p.x = n / 2 + (DX[e] * n) / 2 + a; p.y = n / 2 + (DY[e] * n) / 2 + b; r += q; for (const z of ["x", "y"]) if (Math.abs(p[z]) < 1e-9) p[z] = 0; else if (Math.abs(p[z] - n) < 1e-9) p[z] = n - 1e-9; }
    return mod(r, 4);
  }
  step(p, vx, vy) { return this.walk(p, vx / this.arc(p.y), vy); }   // マスの長さで動かす
  plane(p) { if (this.kind === "flat") return [p.x, p.y]; if (this.kind === "ring") { const a = (2 * Math.PI * p.x) / SECT, r = R0 + p.y; return [r * Math.cos(a), -r * Math.sin(a)]; } if (!this.closed) return [NET[p.f][0] * CUBE + p.x, NET[p.f][1] * CUBE + p.y]; return [p.x, p.y]; }   // 平らに見た時の場所（右・奥）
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
  // 辺に近づくと、上の向きを隣の面との真ん中へ少しずつ傾ける（カメラ用。またいだ瞬間に揺れない）
  lean(p, w = 1.7) { const q = new THREE.Quaternion(); if (!this.closed) return q; for (const [d, e] of [[0, CUBE - p.x], [1, p.x], [2, CUBE - p.y], [3, p.y]]) if (e < w) { const u = Math.max(0, 1 - e / w); q.multiply(new THREE.Quaternion().setFromAxisAngle(V(-DY[d], 0, -DX[d]), (Math.PI / 4) * u * u * -this.fold)); } return q; }
  // ---- 攻撃の通り道。first＝1 列目のマス（進む向きの左から右へ）、d＝向き、len＝長さ
  track(first, d, len) {
    const rows = [first], dirs = [d], where = new Map(); for (let k = 1; k < len; k++) { const L = rows[k - 1], e = L.map((c) => this.nb(c, dirs[k - 1])); if (e.some((c) => c < 0)) break; dirs.push(this.nd(L[0], dirs[k - 1])); rows.push(e); }
    rows.forEach((L, k) => L.forEach((c, l) => { if (!where.has(c)) where.set(c, [k, l]); })); return { rows, dirs, where, w: first.length, len: rows.length };
  }
  edgeRow(f, d) { const { W, H } = this, n = d < 2 ? H : W; return [...Array(n).keys()].map((l) => (d === 0 ? this.c(f, 0, H - 1 - l) : d === 1 ? this.c(f, W - 1, l) : d === 2 ? this.c(f, l, 0) : this.c(f, W - 1 - l, H - 1))); }
  ringRow(i, d) { return [...Array(LANES).keys()].map((l) => this.c(0, mod(i, SECT), d === 0 ? LANES - 1 - l : l)); }
  on(tr, p) { const c = this.cellOf(p), w = c >= 0 && tr.where.get(c); if (!w) return null; const m = this.at(c), d = tr.dirs[w[0]], r = RIGHT[d], x = (this.kind === "ring" ? mod(p.x, SECT) : p.x) - m.x, y = p.y - m.y; return [w[0] + 0.5 + x * DX[d] + y * DY[d], w[1] + 0.5 + x * DX[r] + y * DY[r]]; }   // 通り道のどこにいるか [進んだ長さ, 左からの幅]
  trackFrame(tr, s, lat, z, pos, quat) {   // quat は、Z が進む向きになるように回してある
    const k = Math.max(0, Math.min(tr.len - 1, Math.floor(s))), l = Math.max(0, Math.min(tr.w - 1, Math.floor(lat))), d = tr.dirs[k], r = RIGHT[d], m = this.at(tr.rows[k][l]), u = s - k - 0.5, v = lat - l - 0.5; m.x += DX[d] * u + DX[r] * v; m.y += DY[d] * u + DY[r] * v; this.frame(m, z, pos, quat); quat.multiply(yaw(d));
    if (this.closed) { const o = u > 0 ? k + 1 : k - 1, a = Math.abs(u); if (o >= 0 && o < tr.len) { const q = this.at(tr.rows[o][0]); if (q.f !== m.f) quat.slerp(tq.copy(this.Q[q.f]).multiply(yaw(tr.dirs[o])), a); } } return pos;
  }
  // 目標までの歩数（1 マスの穴は越えられる）。床が無いマスには入らない
  field(goal, solid) {
    const D = new Int16Array(this.N).fill(999), L = [goal]; D[goal] = 0; for (let k = 0; k < L.length; k++) { const c = L[k]; for (let d = 0; d < 4; d++) { let e = this.nb(c, d), w = 1; if (e < 0) continue; if (!solid(e)) { e = this.nb(e, this.nd(c, d)); w = 2; } if (e >= 0 && solid(e) && D[c] + w < D[e]) { D[e] = D[c] + w; L.push(e); } } } return D;
  }
}
const tq = new THREE.Quaternion(), YQ = [0, 1, 2, 3].map((d) => new THREE.Quaternion().setFromAxisAngle(UP, ANG[d] + Math.PI / 2)), yaw = (d) => YQ[d];
export const yawOf = (d) => ANG[d] + Math.PI / 2;
