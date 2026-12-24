// 自動の手：perfect＝計算した逃げ道のとおり（当たったら決まりが間違い）、goal＝予告に気付いてから逃げつつ、目標へ向かう
import { AIR, DUCK_IN } from "./rules.js";
import { rng } from "./rng.js";
import { plan, acts, actsMoving } from "./danger.js";
const go = (g, c, ox = 0, oy = 0) => {   // ずれる床に乗っている間は、板の真ん中に留まる（運んでもらう）
  let v = g.sf.toward(g.p, c); const s = g.fl.slides.length && g.fl.slideOn(g.p, g.t); if (s && !g.air) { const u = (g.t - s.t0) / (s.t1 - s.t0), q = g.tile, W = g.sf.W; if (q >= 0 && (c === q || c === q + (s.row ? s.dir : s.dir * W))) { const m = g.sf.at(q); v = [m.x + (s.row ? s.dir * u : 0) - g.p.x, m.y + (s.row ? 0 : s.dir * u) - g.p.y]; ox = oy = 0; } }
  const dx = v[0] + ox, dy = v[1] + oy, l = Math.hypot(dx, dy); return l < 0.03 ? [0, 0] : [dx / Math.max(l, 0.08), dy / Math.max(l, 0.08)]; };
const edge = (g, c) => { const v = g.sf.toward(g.p, c), l = Math.hypot(...v) || 1; return !g.probe((v[0] / l) * 0.3, (v[1] / l) * 0.3); };
const along = (g, p) => { let k = -1; while (k + 1 < p.length && p[k + 1].t <= g.t + 1e-6) k++; const a = p[Math.min(p.length - 1, k + 1)], b = p[Math.max(0, k)], hop = a.t - b.t > 0.6 && a.c !== b.c; return hop ? [a.c, !g.air && g.sf.cellOf(g.p) === b.c && (g.t - b.t < 0.1 || edge(g, a.c))] : [g.fl.slides.length && a.t - g.t > 0.36 ? b.c : a.c, false]; };   // [向かうマス, 穴を跳び始めるか]
const act = (g, L, err = () => 0, pad = 0, lead = 0.3, to = -1) => { let jump = false, duck = false; for (const a of L) for (const [k, at] of to >= 0 ? acts(g.sf, a, g.sf.at(to), g.t) : actsMoving(g.sf, a, g.p, [g.vx, g.vy], g.t)) { const u = at - g.t + err(a); if (k === "low" && u <= AIR / 2 && u > 0.02 && !g.air) jump = true; if (k === "high" && u < (a.type === "sweep" ? 0.3 : lead) + DUCK_IN && u > (a.type === "sweep" ? -0.2 : -0.08) - pad) duck = true; } return [jump, duck]; };
export const perfect = () => { let to = -1; return (g) => { if (g.trans) return [0, 0, false, false]; let [c, hop] = g.way ? along(g, g.way) : [g.cell, false]; if (!g.air) to = hop ? c : -1; else if (to >= 0) c = to; else if (g.cell >= 0 && !g.probe(...g.sf.toward(g.p, c).map((v, k, L) => (v / (Math.hypot(...L) || 1)) * 0.6))) c = g.cell; const [j, d] = act(g, g.attacks, undefined, 0, 0.09, c); return [...go(g, c), j || hop, d]; }; };
export const still = () => () => [0, 0, false, false];
function aim(g) { if (g.hold) return g.dock; const L = g.left.filter((q) => q.c >= 0); if (g.goal === "shoot") return L.length ? L[0].c : -1; if (L.length < 2) return L.length ? L[0].c : -1; const c = g.cell < 0 ? g.safe : g.cell, D = g.sf.field(c, (e) => g.fl.solid(e, g.t)); return L.reduce((a, q) => (a < 0 || D[q.c] < D[a] ? q.c : a), -1); }
// slow＝気付くまでの最長、wob＝立つ所のずれ、think＝考え直す間、off＝跳ぶ・しゃがむの時刻のずれ、mix＝跳ぶとしゃがむを取り違える割合
export function goal({ slow = 0.7, wob = 0.14, think = 0.3, off = 0.08, mix = 0, seed = 7 } = {}) {
  const r = rng(seed, 77), late = new Map(), slip = new Map(); let path = null, when = -9, seen = "", ox = 0, oy = 0; const err = (a) => { if (!slip.has(a.id)) slip.set(a.id, r() < mix ? 9 : (r() + r() - 1) * 2 * off); return slip.get(a.id); };
  return (g) => {
    if (g.trans) { path = null; return [0, 0, false, false]; } const S = g.attacks.filter((a) => { if (!late.has(a.id)) late.set(a.id, 0.3 + (slow - 0.3) * r()); return g.t - a.at >= late.get(a.id) && a.end > g.t; }), key = S.map((a) => a.id).join() + g.fl.slides.length + g.goal + (g.hold ? 1 : 0) + g.left.length, m = g.cell >= 0 ? g.sf.at(g.cell) : g.p, mid = Math.hypot(g.p.x - m.x, g.p.y - m.y) < 0.3;
    if (!g.air && !g.fall && (key !== seen || (g.t - when > think && mid))) { seen = key; when = g.t; ox = (r() - 0.5) * 2 * wob; oy = (r() - 0.5) * 2 * wob; const c = aim(g); let score = g.score(); if (c >= 0) { const D = g.sf.field(c, (e) => g.fl.solid(e, g.t) || g.fl.b[e] < g.t + 2); score = Float32Array.from(D, (v, k) => v * 40 + (score ? score[k] * 8 : 0)); } const P = { sf: g.sf, t: g.t, p: g.p, fl: g.fl, known: S, stay: c, score, min: 2.6 }; path = plan({ ...P, margin: 0.06 }) || plan({ ...P, margin: 0 }) || path; }
    const [j, d] = act(g, S, err, 0.14), up = ["collect", "keys"].includes(g.goal) && g.goals.some((q) => q.high && !q.done && q.c === g.tile) && !S.some((a) => acts(g.sf, a, g.p, g.t).some(([, u]) => Math.abs(u - g.t) < 0.8)), [c, hop] = path ? along(g, path) : [g.cell, false]; return [...go(g, c, hop || g.air ? 0 : ox, hop || g.air ? 0 : oy), j || up || hop, d];
  };
}
