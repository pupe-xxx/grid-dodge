// 危険な場所と時間の表と、逃げ道の計算。k＝よけ方（full：そのマスから離れる・act：跳ぶかしゃがむ。その間は動かずに居られる）
import { T, SPEED, MUZZLE, PLAN, BAR, RING, LOW_TOP, RING_TOP, HIGH_BOTTOM, RISE, AIR, WARN, MINWARN, JUMP_GAP, JUMP_DUCK, EIGHT, CEIL, DUCKS } from "./rules.js";

export const isLane = (a) => a.type === "drill" || a.type === "mega" || a.type === "ball", isBar = (a) => BAR.includes(a.type) || a.type === "door" || a.type === "split";
export const headAt = (a, t) => (t - a.go) * a.speed - a.muz;   // 進む物の真ん中が、通り道の始めから何マスの所か
export const ringAt = (a, t) => RING.r0 + (t - a.go) * RING.speed;
export const beltAt = (a, t) => (t - a.go) * a.speed;   // サイコロを取り巻く輪が、道の何マス目に居るか
const wayAt = (sf, a, p) => (a.type === "lap" ? sf.lapAt(a.side, a.dir, p) : sf.level(a.f0, p));
export const plateAt = (a, t) => { const k = T.push, u = t - a.go; return u < 0 ? 0 : u < k.out ? (k.reach * u) / k.out : u < k.out + k.hold ? k.reach : Math.max(0, k.reach * (1 - (u - k.out - k.hold) / k.back)); };   // 荷押し板が、車両の端から何マス出ているか
const TAU = Math.PI * 2, mod = (x, n) => ((x % n) + n) % n;
export const armAt = (a, t) => a.th + a.dir * a.om * Math.max(0, Math.min(t, a.stop) - a.go);   // 回る腕（低い方）の角度。高い方は、その反対側
// 走る丸のこの場所：マスの真ん中から真ん中へ、決まった道を進む
export function cutAt(sf, a, t) { const s = Math.max(0, Math.min(a.path.length - 1, headAt(a, t))), k = Math.min(a.path.length - 2, Math.floor(s)), u = s - k; if (u < 0.5) { const p = sf.at(a.path[k].c), d = a.path[k].d; p.x += [1, -1, 0, 0][d] * u; p.y += [0, 0, 1, -1][d] * u; return [p, d]; } const p = sf.at(a.path[k + 1].c), d = a.path[k].e; p.x -= [1, -1, 0, 0][d] * (1 - u); p.y -= [0, 0, 1, -1][d] * (1 - u); return [p, d]; }
// 8 の字の貨車：空いている斜めの空間から来て、真ん中の交差点を斜めに横切る。u＝進む向き（真ん中が 0）、lat＝横のずれ
const HC = EIGHT / 2, R2 = Math.SQRT1_2, HUBR = 2.12;
export const trainAt = (a, t) => a.speed * (t - a.arrive) - HUBR - T.train.long;   // 車体の真ん中
export const onRail = (a, p) => [(p.x - HC + p.y - HC) * R2 * a.dir, (p.x - p.y) * R2];
// o：warn（予告の長さを決める時）・tr（通り道）・lane・open（穴あき壁の空いた列）・c（落ちる所）・path など。gap＝同じ組の 1 本目から遅れて来るマス数、w・v＝予告の長さと速さの倍率
export function makeAttack(sf, type, at, o) {
  const k = T[type], warn = o.warn ?? (type === "train" ? 0 : Math.max(MINWARN[type] || WARN, k.warn * (o.w || 1))), speed = (k.speed || 0) * (o.v || 1), go = at + warn, muz = type === "cutter" ? 0 : MUZZLE + (o.gap || 0) + (type === "mega" ? 0.6 : 0), cells = [], add = (c, a, b, w = "full", m = DUCKS.includes(type) ? "high" : "low") => cells.push({ c, a, b, k: w, m, at }), span = (n) => [go + (n - k.half + muz) / speed, go + (n + 1 + k.half + muz) / speed], a = { type, at, go, speed, muz, half: k.half, cells, ...o, warn }, tr = o.tr;
  if (type === "drill" || type === "ball") tr.rows.forEach((L, n) => add(L[o.lane], ...span(n)));
  else if (type === "mega") tr.rows.forEach((L, n) => { for (const q of [-1, 0, 1]) add(L[o.lane + q], ...span(n)); });
  else if (BAR.includes(type)) tr.rows.forEach((L, n) => { for (const c of L) add(c, ...span(n), "act"); });
  else if (type === "split") tr.rows.forEach((L, n) => L.forEach((c, l) => add(c, ...span(n), "act", o.modes[l])));   // 列ごとに、跳ぶ（low）かしゃがむ（high）かが違う
  else if (type === "door") tr.rows.forEach((L, n) => L.forEach((c, l) => { if (!o.open.includes(l)) add(c, ...span(n)); else if (o.sill) add(c, ...span(n), "act"); }));
  else if (type === "up") {
    add(o.c, go, go + k.hold); const m = sf.at(o.c); a.r1 = Math.min(RING.r1, sf.closed ? Math.min(m.x, m.y, sf.W - m.x, sf.H - m.y) + 0.4 : 9); for (let c = 0; c < sf.N; c++) { if (c === o.c) continue; const d = sf.dist(sf.at(c), m), lo = Math.max(0, d - 0.71), hi = d + 0.71; if (lo < a.r1) add(c, go + Math.max(0, lo - RING.half - RING.r0) / RING.speed, go + (Math.min(hi, a.r1) + RING.half - RING.r0) / RING.speed, "act"); }
  } else if (type === "down") add(o.c, go + k.rise / 2, go + k.rise + k.hold);
  else if (type === "bomb") { add(o.c, go, go + k.fuse + k.blast); a.boom = go + k.fuse; a.arms = [0, 1, 2, 3].map((d) => { const L = []; let c = o.c, e = d; for (let n = 0; n < k.reach; n++) { const q = sf.nb(c, e); if (q < 0) break; e = sf.nd(c, e); c = q; L.push([c, e]); add(c, a.boom, a.boom + k.blast); } return L; }); }
  else if (type === "cutter") o.path.forEach((q, n) => add(q.c, go + (n - 0.75 - k.half * 0.3) / speed, go + (n + 0.75 + k.half * 0.3) / speed));
  else if (type === "sweep") {
    a.stop = go + (TAU * o.turns) / o.om; const m = sf.at(o.c), pm = sf.plane(m); add(o.c, at + Math.min(WARN, warn), a.stop + 0.4); for (let c = 0; c < sf.N; c++) { if (c === o.c) continue; const q = sf.at(c), r = sf.dist(q, m); if (r > k.len + 0.6) continue; const p = sf.plane(q), f = Math.atan2(p[1] - pm[1], p[0] - pm[0]), h = (Math.asin(Math.min(1, 0.71 / r)) + k.half / r) / o.om; for (const [z] of [[0], [Math.PI]]) for (let u = go + mod((f - o.th - z) * o.dir, TAU) / o.om - TAU / o.om; u < a.stop + h; u += TAU / o.om) if (u + h > go) add(c, Math.max(go - 0.1, u - h), Math.min(a.stop + 0.15, u + h), "act", z ? "high" : "low"); }
  }
  else if (type === "spring") for (let c = 0; c < sf.N; c++) add(c, go, go + k.hold, "act", "low");
  else if (type === "push") { const D = sf.decks[o.car]; for (let n = 0; n < 3; n++) for (let i = 0; i < D.w; i++) add(sf.N + o.car * sf.dn + (o.side ? D.h - 1 - n : n) * D.w + i, go + Math.max(0, n - 0.25) / k.reach * k.out, go + k.out + k.hold + ((k.reach + 0.1 - n) / k.reach) * k.back); }
  else if (type === "belt" || type === "lap") for (let c = 0; c < sf.N; c++) { const l = wayAt(sf, a, sf.at(c)); if (l < 0) continue; add(c, go + (l - 0.5 - k.half) / speed, go + (l + 0.5 + k.half) / speed, "act", o.m); }
  else if (type === "train") for (let c = 0; c < sf.N; c++) { const [u, l] = onRail(a, sf.at(c)); if (Math.abs(l) < 1.05 && Math.abs(u) < 4) add(c, a.arrive + (u - 0.6 + HUBR) / a.speed, a.arrive + (u + 0.6 + HUBR + 2 * k.long) / a.speed); }
  a.end = Math.max(...cells.map((q) => q.b)); return a;
}
export const dangerAt = (a, c, t) => a.cells.some((q) => q.c === c && q.k === "full" && t >= q.a && t < q.b);
const low = (g, top) => g.z < top, high = (g) => !(g.duck >= 0.99 && g.z < 0.05) && g.z + 2.1 > HIGH_BOTTOM;
// 人に当たっているか。進む物は、マスごとの表ではなく、物の本当の位置で見る（見た目と合わせる）
const k0 = T.train;
export function touches(a, g) {
  const t = g.t, sf = g.sf; if (t < a.go && a.type !== "sweep") return false; const c = sf.cellOf(g.p); if (a.type === "spring") return t < a.go + T.spring.hold && low(g, LOW_TOP);
  if (a.type === "push") { const q = sf.deckCell(g.p, t); if (q < 0 || Math.floor((q - sf.N) / sf.dn) !== a.car || t > a.end) return false; const D = sf.decks[a.car], y = g.p.y - D.f(t)[0] + D.h / 2, x = a.side ? D.h - y : y; return plateAt(a, t) > 0.05 && x < plateAt(a, t) + 0.12; }
  if (c < 0 || a.type === "down" || a.type === "bomb") return c >= 0 && dangerAt(a, c, t);
  if (a.type === "up") { const d = sf.dist(g.p, sf.at(a.c)); return dangerAt(a, c, t) || (d <= a.r1 && Math.abs(d - ringAt(a, t)) < RING.half && low(g, RING_TOP)); }
  if (a.type === "train") { const [u, l] = onRail(a, g.p); return Math.abs(l) < k0.half + 0.12 && Math.abs(u - trainAt(a, t)) < k0.long + 0.1; }
  if (a.type === "belt" || a.type === "lap") return wayAt(sf, a, g.p) >= 0 && Math.abs(beltAt(a, t) - wayAt(sf, a, g.p)) < a.half && (a.m === "low" ? low(g, LOW_TOP) : high(g));
  if (a.type === "ceil") return sf.deckCell(g.p, t) >= 0 && Math.abs(g.p.y - a.y) < a.half && high(g);
  if (a.type === "cutter") return t < a.end && sf.dist(cutAt(sf, a, t)[0], g.p) < 0.62;
  if (a.type === "sweep") { const m = sf.at(a.c), r = sf.dist(g.p, m); if (r < 0.5) return dangerAt(a, a.c, t); if (t < a.go || t > a.stop || r > T.sweep.len + 0.1) return false; const p = sf.plane(g.p), q = sf.plane(m), f = Math.atan2(p[1] - q[1], p[0] - q[0]), hit = (z) => { const d = mod(armAt(a, t) + z - f + Math.PI, TAU) - Math.PI; return Math.abs(d) * r < T.sweep.half; }; return (hit(0) && low(g, LOW_TOP)) || (hit(Math.PI) && high(g)); }
  const o = sf.on(a.tr, g.p); if (!o || Math.abs(headAt(a, t) - o[0]) > a.half) return false; const l = Math.floor(o[1]);
  if (a.type === "split") { const e = Math.round(o[1]), lo = low(g, LOW_TOP), hi = high(g); if (Math.abs(o[1] - e) < 0.12 && a.modes[e - 1] && a.modes[e] && a.modes[e - 1] !== a.modes[e]) return lo && hi; return a.modes[l] === "low" ? lo : hi; }   // 境目では、どちらかの避け方ができていればよい
  if (a.type === "low" || a.type === "wave") return low(g, LOW_TOP); if (a.type === "high" || a.type === "roll") return high(g); if (a.type === "door") return !a.open.includes(l) || (a.sill && low(g, LOW_TOP)); return Math.abs(l - a.lane) <= (a.type === "mega" ? 1 : 0);
}
// 動いている人（速さ v、マス／秒）に来る時刻も見る
export function actsMoving(sf, a, p, v, t) { if (a.type === "ceil") return ceil(sf, a, p, t, v[1]); return acts(sf, a, p, t).map(([k, u]) => { if ((a.type === "belt" || a.type === "lap") && Math.hypot(...v) >= 0.5) { const q = { f: p.f, x: p.x, y: p.y }; sf.step(q, v[0] * 0.1, v[1] * 0.1); const w = (wayAt(sf, a, q) - wayAt(sf, a, p)) / 0.1; if (Math.abs(w) > 5) return [k, u]; return [k, t + (u - t) * (a.speed / Math.max(1, a.speed - w))]; } if (!isBar(a) || Math.hypot(...v) < 0.5) return [k, u]; const o = sf.on(a.tr, p), q = { f: p.f, x: p.x, y: p.y }; sf.step(q, v[0] * 0.1, v[1] * 0.1); const z = sf.on(a.tr, q); if (!o || !z) return [k, u]; const w = (z[0] - o[0]) / 0.1; return [k, t + (u - t) * (a.speed / Math.max(1, a.speed - w))]; }); }
// その場所に次に来る、体の動きでよける物。[よけ方, 来る時刻]
const ceil = (sf, a, p, t, vy) => { if (sf.deckCell(p, t) < 0) return []; const w = sf.decks[0].f(t)[1] + vy, d = a.y - p.y; if (Math.abs(d) < a.half + 0.05) return [["high", t]]; return d * w > 0 && Math.abs(w) > 0.2 ? [["high", t + (Math.abs(d) - a.half) / Math.abs(w)]] : []; };
export function acts(sf, a, p, t) {
  if (a.type === "ceil") return ceil(sf, a, p, t, 0); if (a.type === "spring") return t < a.go + 0.16 ? [["low", a.go + 0.08]] : []; if (a.type === "belt" || a.type === "lap") { const l = wayAt(sf, a, p); return l < 0 ? [] : [[a.m, a.go + l / a.speed]]; }
  if (isBar(a)) { if (a.type === "door" && !a.sill) return []; const o = sf.on(a.tr, p); if (!o || (a.type === "door" && !a.open.includes(Math.floor(o[1])))) return []; return [[a.type === "split" ? a.modes[Math.max(0, Math.min(a.modes.length - 1, Math.floor(o[1])))] : DUCKS.includes(a.type) ? "high" : "low", a.go + (o[0] + a.muz) / a.speed]]; }
  if (a.type === "up") { const d = sf.dist(p, sf.at(a.c)); return d < RING.r0 || d > a.r1 ? [] : [["low", a.go + (d - RING.r0) / RING.speed]]; }
  if (a.type === "sweep") { const m = sf.at(a.c), r = sf.dist(p, m); if (r < 0.5 || r > T.sweep.len + 0.1) return []; const x = sf.plane(p), y = sf.plane(m), f = Math.atan2(x[1] - y[1], x[0] - y[0]), t0 = Math.max(a.go, t - 0.24), out = []; for (const [z, k] of [[0, "low"], [Math.PI, "high"]]) { const u = t0 + mod((f - z - armAt(a, t0)) * a.dir, TAU) / a.om; if (u < a.stop + 0.2) out.push([k, u]); } return out; }
  return [];
}
const BIG = 65535, FULL = 1, ACT = 2, RIDE = 4;
// 逃げ道：待つ・上下左右へ 1 マス・1 マスの穴を跳ぶ・ずれる列に乗る・動く橋に乗り降りする、を 0.05 秒刻みで調べる。跳ぶ・しゃがむ物が通る間は、待てるが動けない
// stay＝そこで待つのは損をしないマス（目標）。score＝終わりに居たい所（小さいほど良い）。two＝始めの動きが違う逃げ道が 2 本以上あるかも調べる（返り値の ways に数）
export function plan({ sf, t, p, fl, known, score = null, stay = null, min = sf.kind === "ring" ? 3.6 : 0, margin = PLAN.margin, two = false }) {
  const N = sf.N, NN = sf.all, W = sf.W, H = sf.H, d = PLAN.dt, mv0 = Math.round(1 / SPEED / d), mvD = Math.ceil(mv0 * 1.15), ring = sf.kind === "ring", arcs = [...Array(sf.H).keys()].map((j) => (ring ? sf.arc(j + 0.5) : 1)), steps = arcs.map((r) => [Math.max(mv0, Math.ceil((r / SPEED / d) * 1.02)), Math.ceil(Math.max(AIR, (2 * r) / SPEED) / d)]);
  const flows = sf.flow && [...sf.flow].map((v) => { const s = (x) => Math.ceil((1.03 / x) / d), y = s(Math.sqrt(SPEED * SPEED - v * v)); return [s(SPEED + v), s(SPEED - v), y, y]; });   // 横へ流れる床：向きごとの、1 マス歩くのにかかる刻み
  const end = Math.min(t + Math.max(min, PLAN.max), Math.max(t + min, ring ? t : fl.last(t), ...known.map((a) => a.end)) + PLAN.rest), n = Math.ceil((end - t) / d) + mv0 + 1, haz = new Uint8Array((n + 1) * NN), atk = new Uint8Array((n + 1) * NN), step = (v) => Math.max(0, Math.min(n + 1, v)), mark = (c, a, b, v, L = haz) => { for (let s = step(Math.floor((a - t) / d)), e = step(Math.ceil((b - t) / d)); s < e; s++) L[s * NN + c] |= v; };
  const list = []; for (let c = 0; c < N; c++) { const a = fl.a[c], b = fl.b[c]; if (!(a === -Infinity && b === Infinity)) list.push(c); if (a !== Infinity && b > t) mark(c, a - margin, b + margin, FULL); } for (let c = N; c < NN; c++) list.push(c);
  const ride = []; for (const s of fl.slides) { if (s.t1 <= t) continue; const s0 = Math.floor((s.t0 - t) / d), s1 = Math.ceil((s.t1 - t) / d); for (let q = 0; q < W; q++) { const c = fl.line(s, q); if (!list.includes(c)) list.push(c); for (let k = 0; k <= n; k++) haz[k * NN + c] = 0; if (!s.old[q]) mark(c, -1e9, s.t0, FULL); mark(c, s.t0, s.t1, RIDE); if (!(q > 0 && s.old[q - 1])) mark(c, s.t1, q === 0 && s.wrap ? s.t1 + RISE * 0.6 + margin : 1e9, FULL); if (q < W - 1 && s.old[q]) ride.push([c, fl.line(s, q + 1), s0, s1]); } }
  const riding = new Map(ride.map((r) => [r[0] + "," + r[2], r]));
  for (const a of known) for (const q of a.cells) if (q.b > t) { const v = q.k === "full" ? FULL : ACT; mark(q.c, q.a - margin, q.b + margin, v); mark(q.c, q.a - margin, q.b + margin, v, atk); }
  // 別々の攻撃が続けて来て、跳んだ足が着く前にしゃがむ、などになる所は、そのマスに居られないと見る
  const seq = new Map(); for (const a of known) for (const q of a.cells) if (q.k === "act" && q.b > t) { const L = seq.get(q.c); if (L) L.push(q); else seq.set(q.c, [q]); }
  const clash = (x, y) => { const m = (x.a + x.b) / 2, w = (y.a + y.b) / 2; return w >= m && (x.m === "high" ? y.m === "low" && w - x.b < AIR / 2 - 0.08 : y.m === "high" ? y.a - m < JUMP_DUCK - 0.14 : w - m > 0.14 && w - m < JUMP_GAP - 0.12); }, bad2 = (c, a, b) => { mark(c, a, b, FULL); mark(c, a, b, FULL, atk); };
  for (const [c, L] of seq) for (const y of L) { let bad = L.find((x) => x !== y && clash(x, y)); if (bad) { bad2(c, Math.max(bad.a, t) - margin, y.b + margin); continue; } for (let q = 0; q < 4 && !bad; q++) bad = seq.get(sf.T[0][c * 4 + q])?.find((x) => x.at !== y.at && x.a + x.b < y.a + y.b - 0.3 && clash(x, y)); if (bad) bad2(c, y.a - margin, y.b + margin); }   // 隣のマスで別の攻撃を跳んでから、ここへ移って来た時も
  const DK = sf.decks, dn = DK ? sf.dn : 1, dw = DK ? DK[0].w : 0, dh = DK ? DK[0].h : 0, hm = (dh - 1) / 2, by = DK && DK.map((D) => [...Array(n + 1).keys()].map((s) => D.f(t + s * d)));   // 動く橋・列車：下に来た床の攻撃と、低い天井を写す
  if (DK) DK.forEach((D, q) => { const ceil = D === DK[0] && DK.length === 1; for (let s = 0; s <= n; s++) for (let r = 0; r < dh; r++) { const y = by[q][s][0] + r - hm, j0 = Math.max(0, Math.floor(y - 0.499)), j1 = Math.min(H - 1, Math.floor(y + 0.499)), low = ceil && CEIL.some((h) => Math.abs(y - h) < T.ceil.half + 0.2) ? ACT : 0; for (let i = 0; i < dw; i++) { const v = atk[s * NN + j0 * W + D.x0 + i] | atk[s * NN + j1 * W + D.x0 + i] | low, k = s * NN + N + q * dn + r * dw + i; haz[k] |= v; atk[k] |= v; } } });
  const own = sf.now; sf.now = t; let c0 = fl.under(p, t); if (c0 < 0) c0 = sf.cellOf(p); if (c0 < 0) { sf.now = own; return null; } const m0 = sf.at(c0); sf.now = own; let s0 = Math.min(n, Math.ceil(Math.hypot(p.x - m0.x, p.y - m0.y) / SPEED / d));
  const on = fl.slides.length && fl.slideOn(p, t); if (on) { const u = fl.under(p, t), r = ride.find((q) => q[0] === u); if (!r) return null; c0 = r[1]; s0 = Math.min(n, r[3]); } else for (let s = 0; s < s0; s++) if (haz[s * NN + c0] & FULL) return null;
  const back = new Int32Array((n + 1) * NN).fill(-1), cost = new Uint16Array((n + 1) * NN).fill(BIG), way = two ? new Uint8Array((n + 1) * NN) : null, wait1 = s0 + Math.round(0.5 / d), free = !stay, hop = free ? 1 : mv0, [nb, nd] = sf.T; back[s0 * NN + c0] = -2; cost[s0 * NN + c0] = 0;
  let now = 0, bit = 0; const put = (u, me, k) => { if (way) way[u] |= bit; if (k < cost[u]) { cost[u] = k; back[u] = me; } }, open = (u, k) => cost[u] > k || (way && (way[u] | bit) !== way[u]);
  for (let s = s0; s < n; s++) for (const c of list) {
    const me = s * NN + c, w = cost[me]; if (w === BIG) continue; const set = way ? way[me] : 0, first = (q) => (bit = set || 1 << q), r = riding.size && riding.get(c + "," + s);
    if (r && r[3] <= n) { let ok = true; for (let k = s; ok && k <= r[3]; k++) ok = !(atk[k * NN + c] | atk[k * NN + r[1]]); if (ok) { bit = set || 16; put(r[3] * NN + r[1], me, w + 1); } }
    if (haz[me] & (FULL | RIDE)) continue; bit = set || (s >= wait1 ? 16 : 0); { const u = me + NN, k = w + (free || stay.has(c) ? 0 : 1); if (!free && k === cost[u]) back[u] = me; put(u, me, k); }   // 目標へ向かう時は、同じ手間なら先に歩いて後で待つ
    if (c >= N) {   // 橋・列車の上：となりへ・岸へ・となりの車両へ跳ぶ
      const z = Math.floor((c - N) / dn), q = (c - N) % dn, i = q % dw, r2 = Math.floor(q / dw), D = DK[z]; for (let e = 0; e < 4; e++) { const x = i + (e === 0) - (e === 1), y = r2 + (e === 2) - (e === 3); first(e); if (y < 0 || y >= dh) continue; let u, m = mv0; if (x >= 0 && x < dw) u = N + z * dn + y * dw + x; else if (DK.length > 1) {
          const z2 = z + (e === 0 ? 1 : -1), hp = Math.ceil(AIR / d); if (z2 < 0 || z2 >= DK.length || s + hp > n) continue; const [y0, v0] = by[z][s], r3 = Math.round(y0 + r2 - hm + v0 * AIR - by[z2][s + hp][0] + hm); if (r3 < 0 || r3 >= dh) continue; u = N + z2 * dn + r3 * dw + (e === 0 ? 0 : dw - 1); if (!open((s + hp) * NN + u, w + hop * 2 + 1)) continue; let ok = true; const g0 = Math.max(0, Math.min(H - 1, Math.floor(y0 + r2 - hm))) * W + (e === 0 ? D.x0 + dw : D.x0 - 1); for (let k = 0; ok && k <= hp; k++) if (atk[(s + k) * NN + c] | atk[(s + k) * NN + u] | atk[(s + k) * NN + g0]) ok = false; if (ok) put((s + hp) * NN + u, me, w + hop * 2 + 1); continue;
        } else { m = mvD; if (s + m > n) continue; u = Math.floor(by[z][s + m][0] + r2 - hm) * W + D.x0 + x; } if (s + m > n || !open((s + m) * NN + u, w + hop)) continue; let ok = true; for (let k = 0; ok && k <= m; k++) if ((k <= m / 2 && haz[(s + k) * NN + c]) || (k >= m / 2 && haz[(s + k) * NN + u])) ok = false; if (ok) put((s + m) * NN + u, me, w + hop); } continue;
    }
    const lane = ring ? steps[Math.floor(c / W)] : steps[0], fw = flows && flows[Math.floor(c / W)];
    if (DK && DK.length === 1) { const D = DK[0], b1 = by[0], i = c % W, x = i === D.x0 - 1 ? 0 : i === D.x0 + dw ? dw - 1 : -1, y = Math.floor(c / W) + 0.5; if (x >= 0 && s + mvD <= n && Math.abs(y - b1[s + (mvD >> 1)][0]) < 1.3) { const r2 = Math.round(y - b1[s + mvD][0]) + 1; if (r2 >= 0 && r2 < dh) { const e = N + r2 * dw + x; first(x ? 1 : 0); if (open((s + mvD) * NN + e, w + hop)) { let ok = true; for (let k = 0; ok && k <= mvD; k++) if ((k <= mvD / 2 && haz[(s + k) * NN + c]) || (k >= mvD / 2 && haz[(s + k) * NN + e])) ok = false; if (ok) put((s + mvD) * NN + e, me, w + hop); } } } }
    for (let q = 0; q < 4; q++) {
      const e = nb[c * 4 + q]; if (e < 0) continue; first(q); const mv = fw ? fw[q] : q < 2 ? lane[0] : mv0, hp = q < 2 ? lane[1] : Math.ceil(AIR / d); if (s + mv > n) continue; let u = (s + mv) * NN + e, ok = true;
      if (open(u, w + hop)) { for (let k = 0; ok && k <= mv; k++) if ((k <= mv / 2 && haz[(s + k) * NN + c]) || (k >= mv / 2 && haz[(s + k) * NN + e])) ok = false; if (ok) put(u, me, w + hop); }
      if (s + hp > n || !(haz[(s + (hp >> 1)) * NN + e] & FULL) || atk[(s + (hp >> 1)) * NN + e]) continue; const f = nb[e * 4 + nd[c * 4 + q]]; if (f < 0) continue; u = (s + hp) * NN + f; if (!open(u, w + hop * 2 + 1)) continue; ok = true;   // 穴の上を跳ぶ
      for (let k = 0; ok && k <= hp; k++) if (atk[(s + k) * NN + c] | atk[(s + k) * NN + e] | atk[(s + k) * NN + f] || (k <= 4 && haz[(s + k) * NN + c]) || (k >= hp - 6 && haz[(s + k) * NN + f])) ok = false; if (ok) put(u, me, w + hop * 2 + 1);
    }
  }
  let best = -1, bs = 1e9, all = 0; for (const c of list) { const k = cost[n * NN + c]; if (k === BIG || haz[n * NN + c] & FULL || (ring && fl.a[c] > t && fl.a[c] < t + n * d + 1.4)) continue; if (way) all |= way[n * NN + c]; const s = k + (score ? score[c] : 0); if (s < bs) { bs = s; best = c; } }
  if (best < 0) return null; const path = []; for (let q = n * NN + best; q >= 0; q = back[q]) path.push({ t: t + Math.floor(q / NN) * d, c: q % NN }); path.reverse(); path.ways = all.toString(2).replace(/0/g, "").length; path.end = t + n * d; return path;
}
