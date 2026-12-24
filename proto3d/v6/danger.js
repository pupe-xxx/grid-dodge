// 危険な場所と時間の表と、逃げ道の計算。k＝よけ方（full：そのマスから離れる・act：跳ぶかしゃがむ。その間は動かずに居られる）
import { T, SPEED, MUZZLE, PLAN, BAR, RING, LOW_TOP, RING_TOP, HIGH_BOTTOM, RISE, AIR } from "./rules.js";
export const isLane = (a) => a.type === "drill" || a.type === "mega" || a.type === "ball", isBar = (a) => BAR.includes(a.type) || a.type === "door";
export const headAt = (a, t) => (t - a.go) * a.speed - a.muz;   // 進む物の真ん中が、通り道の始めから何マスの所か
export const ringAt = (a, t) => RING.r0 + (t - a.go) * RING.speed;
const TAU = Math.PI * 2, mod = (x, n) => ((x % n) + n) % n;
export const armAt = (a, t) => a.th + a.dir * a.om * Math.max(0, Math.min(t, a.stop) - a.go);   // 回る腕（低い方）の角度。高い方は、その反対側
// 走る丸のこの場所：マスの真ん中から真ん中へ、決まった道を進む
export function cutAt(sf, a, t) { const s = Math.max(0, Math.min(a.path.length - 1, headAt(a, t))), k = Math.min(a.path.length - 2, Math.floor(s)), u = s - k; if (u < 0.5) { const p = sf.at(a.path[k].c), d = a.path[k].d; p.x += [1, -1, 0, 0][d] * u; p.y += [0, 0, 1, -1][d] * u; return [p, d]; } const p = sf.at(a.path[k + 1].c), d = a.path[k].e; p.x -= [1, -1, 0, 0][d] * (1 - u); p.y -= [0, 0, 1, -1][d] * (1 - u); return [p, d]; }
// o：tr（通り道）・lane・open（穴あき壁の空いた列）・c（落ちる所）・path など。gap＝同じ組の 1 本目から遅れて来るマス数、w・v＝予告の長さと速さの倍率
export function makeAttack(sf, type, at, o) {
  const k = T[type], warn = k.warn * (o.w || 1), speed = (k.speed || 0) * (o.v || 1), go = at + warn, muz = type === "cutter" ? 0 : MUZZLE + (o.gap || 0) + (type === "mega" ? 0.6 : 0), cells = [], add = (c, a, b, w = "full", m = type === "high" ? "high" : "low") => cells.push({ c, a, b, k: w, m, at }), span = (n) => [go + (n - k.half + muz) / speed, go + (n + 1 + k.half + muz) / speed], a = { type, at, go, warn, speed, muz, half: k.half, cells, ...o }, tr = o.tr;
  if (type === "drill" || type === "ball") tr.rows.forEach((L, n) => add(L[o.lane], ...span(n)));
  else if (type === "mega") tr.rows.forEach((L, n) => { for (const q of [-1, 0, 1]) add(L[o.lane + q], ...span(n)); });
  else if (BAR.includes(type)) tr.rows.forEach((L, n) => { for (const c of L) add(c, ...span(n), "act"); });
  else if (type === "door") tr.rows.forEach((L, n) => L.forEach((c, l) => { if (!o.open.includes(l)) add(c, ...span(n)); else if (o.sill) add(c, ...span(n), "act"); }));
  else if (type === "up") {
    add(o.c, go, go + k.hold); const m = sf.at(o.c); a.r1 = Math.min(RING.r1, sf.closed ? Math.min(m.x, m.y, sf.W - m.x, sf.H - m.y) + 0.4 : 9); for (let c = 0; c < sf.N; c++) { if (c === o.c) continue; const d = sf.dist(sf.at(c), m), lo = Math.max(0, d - 0.71), hi = d + 0.71; if (lo < a.r1) add(c, go + Math.max(0, lo - RING.half - RING.r0) / RING.speed, go + (Math.min(hi, a.r1) + RING.half - RING.r0) / RING.speed, "act"); }
  } else if (type === "down") add(o.c, go + k.rise / 2, go + k.rise + k.hold);
  else if (type === "bomb") { add(o.c, go, go + k.fuse + k.blast); a.boom = go + k.fuse; a.arms = [0, 1, 2, 3].map((d) => { const L = []; let c = o.c, e = d; for (let n = 0; n < k.reach; n++) { const q = sf.nb(c, e); if (q < 0) break; e = sf.nd(c, e); c = q; L.push([c, e]); add(c, a.boom, a.boom + k.blast); } return L; }); }
  else if (type === "cutter") o.path.forEach((q, n) => add(q.c, go + (n - 0.75 - k.half * 0.3) / speed, go + (n + 0.75 + k.half * 0.3) / speed));
  else if (type === "sweep") {
    a.stop = go + (TAU * o.turns) / o.om; const m = sf.at(o.c), pm = sf.plane(m); add(o.c, at + 0.4, a.stop + 0.4); for (let c = 0; c < sf.N; c++) { if (c === o.c) continue; const q = sf.at(c), r = sf.dist(q, m); if (r > k.len + 0.6) continue; const p = sf.plane(q), f = Math.atan2(p[1] - pm[1], p[0] - pm[0]), h = (Math.asin(Math.min(1, 0.71 / r)) + k.half / r) / o.om; for (const [z] of [[0], [Math.PI]]) for (let u = go + mod((f - o.th - z) * o.dir, TAU) / o.om - TAU / o.om; u < a.stop + h; u += TAU / o.om) if (u + h > go) add(c, Math.max(go - 0.1, u - h), Math.min(a.stop + 0.15, u + h), "act", z ? "high" : "low"); }
  }
  a.end = Math.max(...cells.map((q) => q.b)); return a;
}
export const dangerAt = (a, c, t) => a.cells.some((q) => q.c === c && q.k === "full" && t >= q.a && t < q.b);
const low = (g, top) => g.z < top, high = (g) => !(g.duck >= 0.99 && g.z < 0.05) && g.z + 2.1 > HIGH_BOTTOM;
// 人に当たっているか。進む物は、マスごとの表ではなく、物の本当の位置で見る（見た目と合わせる）
export function touches(a, g) {
  const t = g.t, sf = g.sf; if (t < a.go && a.type !== "sweep") return false; const c = g.cell; if (c < 0 || a.type === "down" || a.type === "bomb") return c >= 0 && dangerAt(a, c, t);
  if (a.type === "up") { const d = sf.dist(g.p, sf.at(a.c)); return dangerAt(a, c, t) || (d <= a.r1 && Math.abs(d - ringAt(a, t)) < RING.half && low(g, RING_TOP)); }
  if (a.type === "cutter") return t < a.end && sf.dist(cutAt(sf, a, t)[0], g.p) < 0.62;
  if (a.type === "sweep") { const m = sf.at(a.c), r = sf.dist(g.p, m); if (r < 0.5) return dangerAt(a, a.c, t); if (t < a.go || t > a.stop || r > T.sweep.len + 0.1) return false; const p = sf.plane(g.p), q = sf.plane(m), f = Math.atan2(p[1] - q[1], p[0] - q[0]), hit = (z) => { const d = mod(armAt(a, t) + z - f + Math.PI, TAU) - Math.PI; return Math.abs(d) * r < T.sweep.half; }; return (hit(0) && low(g, LOW_TOP)) || (hit(Math.PI) && high(g)); }
  const o = sf.on(a.tr, g.p); if (!o || Math.abs(headAt(a, t) - o[0]) > a.half) return false; const l = Math.floor(o[1]);
  if (a.type === "low" || a.type === "wave") return low(g, LOW_TOP); if (a.type === "high") return high(g); if (a.type === "door") return !a.open.includes(l) || (a.sill && low(g, LOW_TOP)); return Math.abs(l - a.lane) <= (a.type === "mega" ? 1 : 0);
}
// 動いている人（速さ v、マス／秒）に来る時刻も見る
export function actsMoving(sf, a, p, v, t) { return acts(sf, a, p, t).map(([k, u]) => { if (!isBar(a) || Math.hypot(...v) < 0.5) return [k, u]; const o = sf.on(a.tr, p), q = { f: p.f, x: p.x, y: p.y }; sf.step(q, v[0] * 0.1, v[1] * 0.1); const z = sf.on(a.tr, q); if (!o || !z) return [k, u]; const w = (z[0] - o[0]) / 0.1; return [k, t + (u - t) * (a.speed / Math.max(1, a.speed - w))]; }); }
// その場所に次に来る、体の動きでよける物。[よけ方, 来る時刻]
export function acts(sf, a, p, t) {
  if (isBar(a)) { if (a.type === "door" && !a.sill) return []; const o = sf.on(a.tr, p); if (!o || (a.type === "door" && !a.open.includes(Math.floor(o[1])))) return []; return [[a.type === "high" ? "high" : "low", a.go + (o[0] + a.muz) / a.speed]]; }
  if (a.type === "up") { const d = sf.dist(p, sf.at(a.c)); return d < RING.r0 || d > a.r1 ? [] : [["low", a.go + (d - RING.r0) / RING.speed]]; }
  if (a.type === "sweep") { const m = sf.at(a.c), r = sf.dist(p, m); if (r < 0.5 || r > T.sweep.len + 0.1) return []; const x = sf.plane(p), y = sf.plane(m), f = Math.atan2(x[1] - y[1], x[0] - y[0]), t0 = Math.max(a.go, t - 0.24), out = []; for (const [z, k] of [[0, "low"], [Math.PI, "high"]]) { const u = t0 + mod((f - z - armAt(a, t0)) * a.dir, TAU) / a.om; if (u < a.stop + 0.2) out.push([k, u]); } return out; }
  return [];
}
const BIG = 65535, FULL = 1, ACT = 2, RIDE = 4;
// 逃げ道：待つ・上下左右へ 1 マス・1 マスの穴を跳ぶ・ずれる列に乗る、を 0.05 秒刻みで調べる。跳ぶ・しゃがむ物が通る間は、待てるが動けない。score＝終わりに居たい所（小さいほど良い）
export function plan({ sf, t, p, fl, known, score = null, stay = -1, min = sf.kind === "ring" ? 3.6 : 0, margin = PLAN.margin }) {
  const N = sf.N, d = PLAN.dt, mv0 = Math.round(1 / SPEED / d), arcs = [...Array(sf.H).keys()].map((j) => (sf.kind === "ring" ? sf.arc(j + 0.5) : 1)), steps = arcs.map((r) => [Math.max(mv0, Math.ceil((r / SPEED / d) * 1.02)), Math.ceil(Math.max(AIR, (2 * r) / SPEED) / d)]), end = Math.min(t + Math.max(min, PLAN.max), Math.max(t + min, sf.kind === "ring" ? t : fl.last(t), ...known.map((a) => a.end)) + PLAN.rest), n = Math.ceil((end - t) / d) + mv0 + 1, haz = new Uint8Array((n + 1) * N), atk = new Uint8Array((n + 1) * N), step = (v) => Math.max(0, Math.min(n + 1, v)), mark = (c, a, b, v, L = haz) => { for (let s = step(Math.floor((a - t) / d)), e = step(Math.ceil((b - t) / d)); s < e; s++) L[s * N + c] |= v; };
  for (let c = 0; c < N; c++) { const a = fl.a[c], b = fl.b[c]; if (a !== Infinity && b > t) mark(c, a - margin, b + margin, FULL); }
  const ride = []; for (const s of fl.slides) { const W = sf.W; if (s.t1 <= t) continue; const s0 = Math.floor((s.t0 - t) / d), s1 = Math.ceil((s.t1 - t) / d); for (let q = 0; q < W; q++) { const c = fl.line(s, q); for (let k = 0; k <= n; k++) haz[k * N + c] = 0; if (!s.old[q]) mark(c, -1e9, s.t0, FULL); mark(c, s.t0, s.t1, RIDE); if (!(q > 0 && s.old[q - 1])) mark(c, s.t1, q === 0 && s.wrap ? s.t1 + RISE * 0.6 + margin : 1e9, FULL); if (q < W - 1 && s.old[q]) ride.push([c, fl.line(s, q + 1), s0, s1]); } }
  const riding = new Map(ride.map((r) => [r[0] + "," + r[2], r]));
  for (const a of known) for (const q of a.cells) if (q.b > t) { const v = q.k === "full" ? FULL : ACT; mark(q.c, q.a - margin, q.b + margin, v); mark(q.c, q.a - margin, q.b + margin, v, atk); }
  // 別々の攻撃が続けて来て、跳んだ足が着く前にしゃがむ、などになる所は、そのマスに居られないと見る
  const seq = new Map(); for (const a of known) for (const q of a.cells) if (q.k === "act" && q.b > t) { const L = seq.get(q.c); if (L) L.push(q); else seq.set(q.c, [q]); }
  const clash = (x, y) => { const m = (x.a + x.b) / 2, w = (y.a + y.b) / 2; return w >= m && (x.m === "high" ? y.m === "low" && w - x.b < AIR / 2 - 0.08 : y.m === "high" ? y.a - m < AIR / 2 + 0.09 : w - m > 0.14 && w - m < AIR - 0.02); };
  for (const [c, L] of seq) for (const y of L) { let bad = L.find((x) => x !== y && clash(x, y)); if (bad) { mark(c, Math.max(bad.a, t) - margin, y.b + margin, FULL); continue; } for (let q = 0; q < 4 && !bad; q++) bad = seq.get(sf.T[0][c * 4 + q])?.find((x) => x.at !== y.at && x.a + x.b < y.a + y.b - 0.3 && clash(x, y)); if (bad) mark(c, y.a - margin, y.b + margin, FULL); }   // 隣のマスで別の攻撃を跳んでから、ここへ移って来た時も
  let c0 = sf.cellOf(p); if (c0 < 0) return null; const m0 = sf.at(c0); let s0 = Math.min(n, Math.ceil(Math.hypot(p.x - m0.x, p.y - m0.y) / SPEED / d));
  const on = fl.slides.length && fl.slideOn(p, t); if (on) { const u = fl.under(p, t), r = ride.find((q) => q[0] === u); if (!r) return null; c0 = r[1]; s0 = Math.min(n, r[3]); } else for (let s = 0; s < s0; s++) if (haz[s * N + c0] & FULL) return null;
  const back = new Int32Array((n + 1) * N).fill(-1), cost = new Uint16Array((n + 1) * N).fill(BIG), hop = stay < 0 ? 1 : mv0, [nb, nd] = sf.T; back[s0 * N + c0] = -2; cost[s0 * N + c0] = 0; const put = (u, me, k) => { if (k < cost[u]) { cost[u] = k; back[u] = me; } };
  for (let s = s0; s < n; s++) for (let c = 0; c < N; c++) {
    const me = s * N + c, w = cost[me]; if (w === BIG) continue; const r = riding.size && riding.get(c + "," + s);
    if (r && r[3] <= n) { let ok = true; for (let k = s; ok && k <= r[3]; k++) ok = !(atk[k * N + c] | atk[k * N + r[1]]); if (ok) put(r[3] * N + r[1], me, w + 1); }
    if (haz[me] & (FULL | RIDE)) continue; put(me + N, me, w + (stay < 0 || c === stay ? 0 : 1)); const lane = sf.kind === "ring" ? steps[Math.floor(c / sf.W)] : steps[0];
    for (let q = 0; q < 4; q++) {
      const e = nb[c * 4 + q]; if (e < 0) continue; const mv = q < 2 ? lane[0] : mv0, hp = q < 2 ? lane[1] : Math.ceil(AIR / d); if (s + mv > n) continue; let u = (s + mv) * N + e, ok = true;
      if (cost[u] > w + hop) { for (let k = 0; ok && k <= mv; k++) if ((k <= mv / 2 && haz[(s + k) * N + c]) || (k >= mv / 2 && haz[(s + k) * N + e])) ok = false; if (ok) put(u, me, w + hop); }
      if (s + hp > n || !(haz[(s + (hp >> 1)) * N + e] & FULL) || atk[(s + (hp >> 1)) * N + e]) continue; const f = nb[e * 4 + nd[c * 4 + q]]; if (f < 0) continue; u = (s + hp) * N + f; if (cost[u] <= w + hop * 2 + 1) continue; ok = true;   // 穴の上を跳ぶ
      for (let k = 0; ok && k <= hp; k++) if (atk[(s + k) * N + c] | atk[(s + k) * N + e] | atk[(s + k) * N + f] || (k <= 4 && haz[(s + k) * N + c]) || (k >= hp - 6 && haz[(s + k) * N + f])) ok = false; if (ok) put(u, me, w + hop * 2 + 1);
    }
  }
  let best = -1, bs = 1e9; for (let c = 0; c < N; c++) { const k = cost[n * N + c]; if (k === BIG || haz[n * N + c] & FULL || (sf.kind === "ring" && fl.a[c] > t && fl.a[c] < t + n * d + 1.4)) continue; const s = k + (score ? score[c] : 0); if (s < bs) { bs = s; best = c; } }
  if (best < 0) return null; const path = []; for (let q = n * N + best; q >= 0; q = back[q]) path.push({ t: t + Math.floor(q / N) * d, c: q % N }); return path.reverse();
}
// 新しい攻撃や床の動きを入れてよいか：気付くまでの 0.35 秒は今までの道を歩き続け、そこから逃げられる時だけ、つないだ道を返す
export function planNew({ sf, t, fl, known, fresh, way, score }) {
  const k = way.findIndex((q) => q.t >= t + PLAN.react - 1e-6), head = k < 0 ? [{ t: t + PLAN.react, c: way[way.length - 1].c }] : way.slice(0, k + 1), e = head[head.length - 1];
  for (const s of fl.slides) if (s.t1 <= e.t) { fl = fl.copy(); for (const q of fl.slides.filter((q) => q.t1 <= e.t)) fl.commit(q); break; }   // 考え始める時までにずれ終わる床は、ずれた後の形で考える
  const next = plan({ sf, t: e.t, p: sf.at(e.c), fl, known: known.concat(fresh), score }); return next && head.concat(next.slice(1));
}
