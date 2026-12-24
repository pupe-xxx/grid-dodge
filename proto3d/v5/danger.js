// 危険な場所と時間の表と、逃げ道の計算。k＝よけ方（full：そのマスから離れる・low：跳ぶ・high：しゃがむ）
import { W, H, N, T, SPEED, MUZZLE, PLAN, LANE, BAR, RING, LOW_TOP, RING_TOP, HIGH_BOTTOM, RISE, idx } from "./rules.js";
export const isLane = (a) => LANE.includes(a.type) || a.type === "mega";
export const from = (a) => a.from || a.type;   // どの辺から来るか
export const headAt = (a, t) => (t - a.go) * a.speed - a.muz;   // 進む物の真ん中が、来る側の辺から何マスの所か
export const along = (a, x, y) => { const f = from(a); return f === "front" ? H - y : f === "back" ? y : f === "left" ? x : W - x; };
export const ringAt = (a, t) => RING.r0 + (t - a.go) * RING.speed;
// その場所に来る時刻（跳ぶ・しゃがむ物だけ。来ない時は 1e9）
export const arrive = (a, x, y) => { if (a.type === "up") { const d = Math.hypot(a.i + 0.5 - x, a.j + 0.5 - y); return d < RING.r0 || d > RING.r1 ? 1e9 : a.go + (d - RING.r0) / RING.speed; } return a.go + (along(a, x, y) + a.muz) / a.speed; };
export const act = (a) => (a.type === "high" ? "high" : a.type === "low" || a.type === "surge" || a.type === "up" ? "low" : null);   // 体の動きでよける物か
// o：i・j・from、gap＝同じ組の 1 本目から遅れて来るマス数、w・v＝予告の長さと速さの倍率
export function makeAttack(type, at, o) {
  const k = T[type], warn = k.warn * (o.w || 1), speed = (k.speed || 0) * (o.v || 1), go = at + warn, muz = MUZZLE + (o.gap || 0) + (type === "mega" ? 0.6 : 0), cells = [], add = (i, j, a, b, w = "full") => cells.push({ c: idx(i, j), i, j, a, b, k: w }), lane = (n) => [go + (n - k.half + muz) / speed, go + (n + 1 + k.half + muz) / speed];
  const put = (f, n, q, w) => (f === "front" ? add(q, H - 1 - n, ...lane(n), w) : f === "back" ? add(q, n, ...lane(n), w) : f === "left" ? add(n, q, ...lane(n), w) : add(W - 1 - n, q, ...lane(n), w));
  if (LANE.includes(type)) for (let n = 0; n < W; n++) put(type, n, type === "front" || type === "back" ? o.i : o.j, "full");
  else if (type === "mega") for (let n = 0; n < W; n++) for (const q of [-1, 0, 1]) put(o.from, n, (o.from === "front" || o.from === "back" ? o.i : o.j) + q, "full");
  else if (BAR.includes(type)) for (let n = 0; n < W; n++) for (let q = 0; q < W; q++) put(o.from, n, q, type === "high" ? "high" : "low");
  else if (type === "up") {
    add(o.i, o.j, go, go + k.hold); for (let c = 0; c < N; c++) { const i = c % W, j = (c - i) / W; if (i === o.i && j === o.j) continue; const dx = Math.abs(i - o.i), dy = Math.abs(j - o.j), lo = Math.hypot(Math.max(0, dx - 0.5), Math.max(0, dy - 0.5)), hi = Math.hypot(dx + 0.5, dy + 0.5); if (lo < RING.r1) add(i, j, go + Math.max(0, lo - RING.half - RING.r0) / RING.speed, go + (Math.min(hi, RING.r1) + RING.half - RING.r0) / RING.speed, "low"); }
  } else add(o.i, o.j, go + k.rise / 2, go + k.rise + k.hold);
  return { type, at, go, warn, speed, muz, half: k.half, end: Math.max(...cells.map((q) => q.b)), cells, ...o };
}
export const dangerAt = (a, c, t) => a.cells.some((q) => q.c === c && q.k === "full" && t >= q.a && t < q.b);
// 人に当たっているか。進む物は、表（マスごと）ではなく、物の本当の位置で見る（跳ぶ・しゃがむ時の見た目と合わせる）
export function touches(a, g) {
  const t = g.t; if (t < a.go) return false; const c = g.cell; if (a.type === "down") return dangerAt(a, c, t);
  if (a.type === "up") { const r = ringAt(a, t), d = Math.hypot(a.i + 0.5 - g.x, a.j + 0.5 - g.y); return dangerAt(a, c, t) || (d <= RING.r1 && Math.abs(d - r) < RING.half && g.z < RING_TOP); }
  if (Math.abs(headAt(a, t) - along(a, g.x, g.y)) > a.half) return false;
  if (a.type === "low" || a.type === "surge") return g.z < LOW_TOP; if (a.type === "high") return !(g.duck >= 0.99 && g.z < 0.05) && g.z + 2.1 > HIGH_BOTTOM;
  const f = from(a), v = f === "front" || f === "back" ? c % W : Math.floor(c / W), w = f === "front" || f === "back" ? a.i : a.j; return Math.abs(v - w) <= (a.type === "mega" ? 1 : 0);
}
const BIG = 65535, FULL = 1, ACT = 2, RIDE = 4;
// 逃げ道：待つ・上下左右へ 1 マス・ずれる列に乗る、を 0.05 秒刻みで調べる。跳ぶ・しゃがむ物が通る間は、待てるが動けない。穴は越えない道だけを探す
export function plan({ t, x, y, fl, known, target = -1, min = 0, margin = PLAN.margin }) {
  const d = PLAN.dt, mv = Math.round(1 / SPEED / d), end = Math.max(t + min, fl.last(t), ...known.map((a) => a.end)) + PLAN.rest, n = Math.ceil((end - t) / d) + mv + 1, haz = new Uint8Array((n + 1) * N), atk = new Uint8Array((n + 1) * N), step = (v) => Math.max(0, Math.min(n + 1, v)), mark = (c, a, b, v, L = haz) => { for (let s = step(Math.floor((a - t) / d)), e = step(Math.ceil((b - t) / d)); s < e; s++) L[s * N + c] |= v; };
  for (let c = 0; c < N; c++) { const a = fl.a[c], b = fl.b[c]; if (a !== Infinity && b > t) mark(c, a - margin, b + margin, FULL); }
  const ride = []; for (const s of fl.slides) { if (s.t1 <= t) continue; const s0 = Math.floor((s.t0 - t) / d), s1 = Math.ceil((s.t1 - t) / d); for (let q = 0; q < W; q++) { const c = fl.line(s, q); for (let k = 0; k <= n; k++) haz[k * N + c] = 0; if (!s.old[q]) mark(c, -1e9, s.t0, FULL); mark(c, s.t0, s.t1, RIDE); if (!(q > 0 && s.old[q - 1])) mark(c, s.t1, q === 0 && s.wrap ? s.t1 + RISE * 0.6 + margin : 1e9, FULL); if (q < W - 1 && s.old[q]) ride.push([c, fl.line(s, q + 1), s0, s1]); } }
  const riding = new Map(ride.map((r) => [r[0] + "," + r[2], r]));
  for (const a of known) for (const q of a.cells) if (q.b > t) { const v = q.k === "full" ? FULL : ACT; mark(q.c, q.a - margin, q.b + margin, v); if (ride.length) mark(q.c, q.a - margin, q.b + margin, v, atk); }
  let c0 = idx(Math.max(0, Math.min(W - 1, Math.floor(x))), Math.max(0, Math.min(H - 1, Math.floor(y)))), s0 = Math.min(n, Math.ceil(Math.hypot(x - (c0 % W) - 0.5, y - Math.floor(c0 / W) - 0.5) / SPEED / d));
  const on = fl.slideOn(x, y, t); if (on) { const u = fl.under(x, y, t), r = ride.find((q) => q[0] === u); if (!r) return null; c0 = r[1]; s0 = Math.min(n, r[3]); } else for (let s = 0; s < s0; s++) if (haz[s * N + c0] & FULL) return null;
  const back = new Int32Array((n + 1) * N).fill(-1), cost = new Uint16Array((n + 1) * N).fill(BIG), hop = target < 0 ? 1 : mv;
  back[s0 * N + c0] = -2; cost[s0 * N + c0] = 0; const put = (u, me, k) => { if (k < cost[u]) { cost[u] = k; back[u] = me; } };
  for (let s = s0; s < n; s++) for (let c = 0; c < N; c++) {
    const me = s * N + c; if (cost[me] === BIG) continue; const r = riding.size && riding.get(c + "," + s);
if (r && r[3] <= n) { let ok = true; for (let k = s; ok && k <= r[3]; k++) ok = !(atk[k * N + c] | atk[k * N + r[1]]); if (ok) put(r[3] * N + r[1], me, cost[me] + 1); }   // 乗っている間は、攻撃が来ない時だけ
    if (haz[me] & (FULL | RIDE)) continue; put(me + N, me, cost[me] + (target < 0 || c === target ? 0 : 1)); if (s + mv > n) continue;
    const i = c % W, j = (c - i) / W;
    for (let q = 0; q < 4; q++) {
      const a = i + (q === 0) - (q === 1), b = j + (q === 2) - (q === 3); if (a < 0 || b < 0 || a >= W || b >= H) continue; const e = idx(a, b), u = (s + mv) * N + e; if (cost[u] <= cost[me] + hop) continue; let ok = true;
      for (let k = 0; ok && k <= mv; k++) if ((k <= mv / 2 && haz[(s + k) * N + c]) || (k >= mv / 2 && haz[(s + k) * N + e])) ok = false;
      if (ok) put(u, me, cost[me] + hop);
    }
  }
  const goal = target < 0 ? idx(W >> 1, H >> 1) : target, w = target < 0 ? 0.1 : 1000; let best = -1, bs = 1e9;
  for (let c = 0; c < N; c++) { const k = cost[n * N + c]; if (k === BIG || haz[n * N + c] & FULL) continue; const s = k + w * (Math.abs((c % W) - (goal % W)) + Math.abs(Math.floor(c / W) - Math.floor(goal / W))); if (s < bs) { bs = s; best = c; } }
  if (best < 0) return null; const path = []; for (let q = n * N + best; q >= 0; q = back[q]) path.push({ t: t + Math.floor(q / N) * d, c: q % N }); return path.reverse();
}
// 新しい攻撃や床の動きを入れてよいか：気付くまでの 0.35 秒は今までの道を歩き続け、そこから逃げられる時だけ、つないだ道を返す
export function planNew({ t, fl, known, fresh, way }) {
  const k = way.findIndex((q) => q.t >= t + PLAN.react - 1e-6), head = k < 0 ? [{ t: t + PLAN.react, c: way[way.length - 1].c }] : way.slice(0, k + 1), e = head[head.length - 1];
  const next = plan({ t: e.t, x: (e.c % W) + 0.5, y: Math.floor(e.c / W) + 0.5, fl, known: known.concat(fresh) }); return next && head.concat(next.slice(1));
}
