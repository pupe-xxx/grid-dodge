// 危険な場所と時間の表と、逃げ道の計算（試作 2 と同じ考え方）。床の印も当たりも、この表から作る
import { W, H, N, T, SPEED, MUZZLE, PLAN, idx } from "./rules.js";
export function makeAttack(type, at, o) {
  const k = T[type], go = at + k.warn, cells = [], add = (i, j, a, b) => cells.push({ c: idx(i, j), i, j, a, b }), lane = (n) => [go + (n + MUZZLE) / k.speed, go + (n + 1 + MUZZLE) / k.speed];
  if (type === "front") for (let n = 0; n < H; n++) add(o.i, H - 1 - n, ...lane(n));
  else if (type === "back") for (let n = 0; n < H; n++) add(o.i, n, ...lane(n));
  else if (type === "left") for (let n = 0; n < W; n++) add(n, o.j, ...lane(n));
  else if (type === "right") for (let n = 0; n < W; n++) add(W - 1 - n, o.j, ...lane(n));
  else if (type === "up") add(o.i, o.j, go, go + k.hold);
  else if (type === "down") add(o.i, o.j, go + k.rise / 2, go + k.rise + k.hold);
  else for (let n = 0; n < W; n++) { const m = o.dir > 0 ? n : W - 1 - n, a = go + n * k.gap; for (let q = 0; q < W; q++) o.axis ? add(q, m, a, a + k.hold) : add(m, q, a, a + k.hold); }   // 掃引：axis 0＝列ごと、1＝行ごと
  return { type, at, go, end: Math.max(...cells.map((q) => q.b)), cells, ...o };
}
const BIG = 65535;
export const dangerAt = (a, c, t) => a.cells.some((q) => q.c === c && t >= q.a && t < q.b);
// 逃げ道：待つ・上下左右へ 1 マス（0.4 秒）を 0.05 秒刻みで調べる。target があれば、最後にそこへ近い道を選ぶ（自動の手が使う）
export function plan({ t, x, y, floor, known, target = -1, min = 0, margin = PLAN.margin }) {
  const d = PLAN.dt, mv = Math.round(1 / SPEED / d), end = Math.max(t + min, ...known.map((a) => a.end + PLAN.rest)), n = Math.ceil((end - t) / d) + mv + 1, haz = new Uint8Array((n + 1) * N);
  for (const a of known) for (const q of a.cells) { const s0 = Math.max(0, Math.floor((q.a - margin - t) / d)), s1 = Math.min(n, Math.ceil((q.b + margin - t) / d)); for (let s = s0; s < s1; s++) haz[s * N + q.c] = 1; }
  const c0 = idx(Math.max(0, Math.min(W - 1, Math.floor(x))), Math.max(0, Math.min(H - 1, Math.floor(y)))), s0 = Math.min(n, Math.ceil(Math.hypot(x - (c0 % W) - 0.5, y - Math.floor(c0 / W) - 0.5) / SPEED / d));
  for (let s = 0; s < s0; s++) if (haz[s * N + c0]) return null;
  const from = new Int32Array((n + 1) * N).fill(-1), cost = new Uint16Array((n + 1) * N).fill(BIG), hop = target < 0 ? 1 : mv;   // 自動の手は、目標の外で待つほど損にする（後回しにしない）
  from[s0 * N + c0] = -2; cost[s0 * N + c0] = 0;
  const put = (u, me, k) => { if (k < cost[u]) { cost[u] = k; from[u] = me; } };
  for (let s = s0; s < n; s++) for (let c = 0; c < N; c++) {
    const me = s * N + c; if (cost[me] === BIG || haz[me]) continue; put(me + N, me, cost[me] + (target < 0 || c === target ? 0 : 1)); if (s + mv > n) continue;
    const i = c % W, j = (c - i) / W;
    for (let q = 0; q < 4; q++) {
      const a = i + (q === 0) - (q === 1), b = j + (q === 2) - (q === 3); if (a < 0 || b < 0 || a >= W || b >= H) continue; const e = idx(a, b); if (!floor[e]) continue;
      const u = (s + mv) * N + e; if (cost[u] <= cost[me] + hop) continue; let ok = true;
      for (let k = 0; ok && k <= mv; k++) if ((k <= mv / 2 && haz[(s + k) * N + c]) || (k >= mv / 2 && haz[(s + k) * N + e])) ok = false;
      if (ok) put(u, me, cost[me] + hop);
    }
  }
  const goal = target < 0 ? idx(W >> 1, H >> 1) : target, w = target < 0 ? 0.1 : 1000; let best = -1, bs = 1e9;
  for (let c = 0; c < N; c++) { const k = cost[n * N + c]; if (k === BIG) continue; const s = k + w * (Math.abs((c % W) - (goal % W)) + Math.abs(Math.floor(c / W) - Math.floor(goal / W))); if (s < bs) { bs = s; best = c; } }
  if (best < 0) return null; const path = []; for (let q = n * N + best; q >= 0; q = from[q]) path.push({ t: t + Math.floor(q / N) * d, c: q % N }); return path.reverse();
}
// 新しい攻撃を出してよいか：気付くまでの 0.35 秒は今までの道を歩き続け、そこから逃げられる時だけ、つないだ道を返す
export function planNew({ t, floor, known, fresh, way }) {
  const k = way.findIndex((q) => q.t >= t + PLAN.react - 1e-6), head = k < 0 ? [{ t: t + PLAN.react, c: way[way.length - 1].c }] : way.slice(0, k + 1), e = head[head.length - 1];
  const next = plan({ t: e.t, x: (e.c % W) + 0.5, y: Math.floor(e.c / W) + 0.5, floor, known: known.concat(fresh) }); return next && head.concat(next.slice(1));
}
