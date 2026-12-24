// 危険な場所と時間の表と、逃げ道の計算。k＝よけ方（full：そのマスから離れる・low：跳ぶ・high：しゃがむ）
import { W, H, N, T, SPEED, MUZZLE, PLAN, LANE, BAR, LOW_TOP, HIGH_BOTTOM, idx } from "./rules.js";
export const from = (a) => (BAR.includes(a.type) ? a.from : a.type);   // どの辺から来るか
export const headAt = (a, t) => (t - a.go) * T[a.type].speed - MUZZLE;   // 進む物の真ん中が、来る側の辺から何マスの所か
export const along = (a, x, y) => { const f = from(a); return f === "front" ? H - y : f === "back" ? y : f === "left" ? x : W - x; };
export const arrive = (a, x, y) => a.go + (along(a, x, y) + MUZZLE) / T[a.type].speed;
export function makeAttack(type, at, o) {
  const k = T[type], go = at + k.warn, cells = [], add = (i, j, a, b, w = "full") => cells.push({ c: idx(i, j), i, j, a, b, k: w }), lane = (n) => [go + (n - k.half + MUZZLE) / k.speed, go + (n + 1 + k.half + MUZZLE) / k.speed];
  const put = (f, n, q, w) => (f === "front" ? add(q, H - 1 - n, ...lane(n), w) : f === "back" ? add(q, n, ...lane(n), w) : f === "left" ? add(n, q, ...lane(n), w) : add(W - 1 - n, q, ...lane(n), w));
  if (LANE.includes(type)) for (let n = 0; n < W; n++) put(type, n, type === "front" || type === "back" ? o.i : o.j, "full");
  else if (BAR.includes(type)) for (let n = 0; n < W; n++) for (let q = 0; q < W; q++) put(o.from, n, q, type);
  else if (type === "up") add(o.i, o.j, go, go + k.hold);
  else add(o.i, o.j, go + k.rise / 2, go + k.rise + k.hold);
  return { type, at, go, end: Math.max(...cells.map((q) => q.b)), cells, ...o };
}
export const dangerAt = (a, c, t) => a.cells.some((q) => q.c === c && t >= q.a && t < q.b);
// 人に当たっているか。進む物は、表（マスごと）ではなく、物の本当の位置で見る（跳ぶ・しゃがむ時の見た目と合わせる）
export function touches(a, g) {
  const t = g.t, k = T[a.type]; if (t < a.go) return false; const c = g.cell;
  if (a.type === "up" || a.type === "down") return dangerAt(a, c, t);
  if (Math.abs(headAt(a, t) - along(a, g.x, g.y)) > k.half) return false;
  if (a.type === "low") return g.z < LOW_TOP; if (a.type === "high") return !(g.duck >= 0.99 && g.z < 0.05) && g.z + 2.1 > HIGH_BOTTOM;
  return a.type === "front" || a.type === "back" ? c % W === a.i : Math.floor(c / W) === a.j;
}
const BIG = 65535, FULL = 1, ACT = 2;
// 逃げ道：待つ・上下左右へ 1 マス（0.4 秒）を 0.05 秒刻みで調べる。棒が通る間は「その場で跳ぶ・しゃがむ」なので、待てるが動けない
export function plan({ t, x, y, floor, known, target = -1, min = 0, margin = PLAN.margin }) {
  const d = PLAN.dt, mv = Math.round(1 / SPEED / d), end = Math.max(t + min, ...known.map((a) => a.end + PLAN.rest)), n = Math.ceil((end - t) / d) + mv + 1, haz = new Uint8Array((n + 1) * N);
  for (const a of known) for (const q of a.cells) { const s0 = Math.max(0, Math.floor((q.a - margin - t) / d)), s1 = Math.min(n, Math.ceil((q.b + margin - t) / d)), v = q.k === "full" ? FULL : ACT; for (let s = s0; s < s1; s++) haz[s * N + q.c] |= v; }
  const c0 = idx(Math.max(0, Math.min(W - 1, Math.floor(x))), Math.max(0, Math.min(H - 1, Math.floor(y)))), s0 = Math.min(n, Math.ceil(Math.hypot(x - (c0 % W) - 0.5, y - Math.floor(c0 / W) - 0.5) / SPEED / d));
  for (let s = 0; s < s0; s++) if (haz[s * N + c0] & FULL) return null;
  const back = new Int32Array((n + 1) * N).fill(-1), cost = new Uint16Array((n + 1) * N).fill(BIG), hop = target < 0 ? 1 : mv;
  back[s0 * N + c0] = -2; cost[s0 * N + c0] = 0; const put = (u, me, k) => { if (k < cost[u]) { cost[u] = k; back[u] = me; } };
  for (let s = s0; s < n; s++) for (let c = 0; c < N; c++) {
    const me = s * N + c; if (cost[me] === BIG || haz[me] & FULL) continue; put(me + N, me, cost[me] + (target < 0 || c === target ? 0 : 1)); if (s + mv > n) continue;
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
  if (best < 0) return null; const path = []; for (let q = n * N + best; q >= 0; q = back[q]) path.push({ t: t + Math.floor(q / N) * d, c: q % N }); return path.reverse();
}
// 新しい攻撃を出してよいか：気付くまでの 0.35 秒は今までの道を歩き続け、そこから逃げられる時だけ、つないだ道を返す
export function planNew({ t, floor, known, fresh, way }) {
  const k = way.findIndex((q) => q.t >= t + PLAN.react - 1e-6), head = k < 0 ? [{ t: t + PLAN.react, c: way[way.length - 1].c }] : way.slice(0, k + 1), e = head[head.length - 1];
  const next = plan({ t: e.t, x: (e.c % W) + 0.5, y: Math.floor(e.c / W) + 0.5, floor, known: known.concat(fresh) }); return next && head.concat(next.slice(1));
}
