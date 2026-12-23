// 危険な場所と時間の表と、逃げ道の計算。見える印も、当たりも、この表から作る。
import { W, H, N, T, TIME, SPEED, MUZZLE, PLAN, idx } from "./rules.js";

// 攻撃 1 つ分の表：cells = [{c, a, b}]（c のマスが a〜b 秒に危ない）。at は印が出た時刻、go は始まる時刻
export function makeAttack(type, at, o) {
  const k = T[type], go = at + k.warn, cells = [], add = (i, j, a, b) => cells.push({ c: idx(i, j), i, j, a, b });
  if (type === "front") for (let j = H - 1; j >= 0; j--) add(o.i, j, go + (H + MUZZLE - j - 1) / k.speed, go + (H + MUZZLE - j) / k.speed);
  else if (type === "back") for (let j = 0; j < H; j++) add(o.i, j, go + (j + MUZZLE) / k.speed, go + (j + 1 + MUZZLE) / k.speed);
  else if (type === "left") for (let i = 0; i < W; i++) add(i, o.j, go + (i + MUZZLE) / k.speed, go + (i + 1 + MUZZLE) / k.speed);
  else if (type === "right") for (let i = W - 1; i >= 0; i--) add(i, o.j, go + (W + MUZZLE - i - 1) / k.speed, go + (W + MUZZLE - i) / k.speed);
  else if (type === "up") add(o.i, o.j, go, go + k.hold);
  else if (type === "down") add(o.i, o.j, go + k.rise / 2, go + k.rise + k.hold);
  else if (type === "sweep") for (let n = 0; n < W; n++) { const i = o.dir > 0 ? n : W - 1 - n, a = go + n * o.gap; for (let j = 0; j < H; j++) add(i, j, a, a + k.hold); }
  const end = Math.max(...cells.map((q) => q.b));
  return { type, at, go, end, cells, ...o };
}
export const dangerAt = (a, c, t) => a.cells.some((q) => q.c === c && t >= q.a && t < q.b);

// 逃げ道：待つ・上下左右へ 1 マス（0.4 秒）を 0.05 秒刻みで調べる。盾・無敵・斜めには頼らない。
// known＝もう見えている攻撃。goal を渡すと、そこを踏んで中央の 3 列へ戻れる道だけを認める
export function plan({ t, x, y, floor, known: all, goal = -1, goalBy = 0, margin = PLAN.margin }) {
  const d = PLAN.dt, mv = Math.round(1 / SPEED / d), end = Math.max(t, ...all.map((a) => a.end)) + PLAN.rest, n = Math.ceil((end - t) / d) + mv + 1;
  const haz = new Uint8Array((n + 1) * N);
  for (const a of all) for (const q of a.cells) { const s0 = Math.max(0, Math.floor((q.a - margin - t) / d)), s1 = Math.min(n, Math.ceil((q.b + margin - t) / d)); for (let s = s0; s < s1; s++) haz[s * N + q.c] = 1; }
  const c0 = idx(Math.max(0, Math.min(W - 1, Math.floor(x))), Math.max(0, Math.min(H - 1, Math.floor(y))));
  const off = Math.hypot(x - (c0 % W) - 0.5, y - Math.floor(c0 / W) - 0.5) / SPEED;
  const from = new Int32Array((n + 1) * N * 2).fill(-1), cost = new Uint8Array((n + 1) * N * 2).fill(255), L = n * N * 2 + N * 2, at = (s, c, g) => (g * (n + 1) + s) * N + c;
  const s0 = Math.min(n, Math.ceil(off / d)); for (let s = 0; s < s0; s++) if (haz[s * N + c0]) return null;
  from[at(s0, c0, goal < 0 ? 1 : 0)] = L; cost[at(s0, c0, goal < 0 ? 1 : 0)] = 0;
  const put = (u, me, k) => { if (k < cost[u]) { cost[u] = k; from[u] = me; } };   // 動く回数の少ない道を選ぶ
  for (let g = goal < 0 ? 1 : 0; g < 2; g++) for (let s = 0; s < n; s++) for (let c = 0; c < N; c++) {
    const me = at(s, c, g); if (from[me] < 0) continue;
    if (g === 0 && c === goal && s * d + t <= goalBy) put(at(s, c, 1), me, cost[me]);
    if (haz[s * N + c]) continue;
    put(at(s + 1, c, g), me, cost[me]);
    if (s + mv > n) continue;
    const i = c % W, j = (c - i) / W;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= W || b >= H) continue; const e = idx(a, b); if (!floor[e]) continue;
      const u = at(s + mv, e, g); if (cost[u] <= cost[me] + 1) continue; let ok = true;
      for (let k = 0; ok && k <= mv; k++) if ((k <= mv / 2 && haz[(s + k) * N + c]) || (k >= mv / 2 && haz[(s + k) * N + e])) ok = false;
      if (ok) put(u, me, cost[me] + 1);
    }
  }
  let best = -1, bs = 1e9; for (let c = 0; c < N; c++) { const k = cost[at(n, c, 1)]; if (k === 255 || (goal >= 0 && (c % W === 0 || c % W === W - 1))) continue; const s = k + 0.15 * (Math.abs((c % W) - 2) + Math.abs(Math.floor(c / W) - 3)); if (s < bs) { bs = s; best = c; } }
  if (best >= 0) { const path = []; let q = at(n, best, 1); while (q !== L && q >= 0) { const r = q % ((n + 1) * N); path.push({ t: t + Math.floor(r / N) * d, c: r % N }); q = from[q]; } return path.reverse(); }
  return null;
}
// 新しい攻撃 fresh を出してよいか：気付くまでの 0.3 秒は今までの道 way を歩き続け、そこから向きを変えて逃げられる時だけ、つないだ道を返す
export function planNew({ t, floor, known, fresh, way }) {
  const k = way.findIndex((q) => q.t >= t + PLAN.react - 1e-6), head = k < 0 ? [{ t: t + PLAN.react, c: way[way.length - 1].c }] : way.slice(0, k + 1), e = head[head.length - 1];
  const next = plan({ t: e.t, x: (e.c % W) + 0.5, y: Math.floor(e.c / W) + 0.5, floor, known: known.concat(fresh) }); return next && head.concat(next.slice(1));
}
