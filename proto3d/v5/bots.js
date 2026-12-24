// 自動の手：perfect＝計算した逃げ道のとおり（当たったら決まりが間違い）、goal＝予告に気付いてから逃げつつ、目標へ向かう
import { W, AIR, RING } from "./rules.js";
import { rng } from "./rng.js";
import { plan, arrive, act as how } from "./danger.js";
const go = (g, c, ox = 0, oy = 0) => {   // ずれる床に乗っている間は、板の真ん中に留まる（運んでもらう）
  let X = (c % W) + 0.5, Y = Math.floor(c / W) + 0.5; const s = g.fl.slideOn(g.x, g.y, g.t); if (s && !g.air) { const u = (g.t - s.t0) / (s.t1 - s.t0), q = g.tile; if (q >= 0 && (c === q || c === q + (s.row ? s.dir : s.dir * W))) { X = (q % W) + 0.5 + (s.row ? s.dir * u : 0); Y = Math.floor(q / W) + 0.5 + (s.row ? 0 : s.dir * u); ox = oy = 0; } }
  const dx = X + ox - g.x, dy = Y + oy - g.y, l = Math.hypot(dx, dy); return l < 0.03 ? [0, 0] : [dx / Math.max(l, 0.08), dy / Math.max(l, 0.08)]; };
const along = (g, p) => { let k = -1; while (k + 1 < p.length && p[k + 1].t <= g.t + 1e-6) k++; const a = p[Math.min(p.length - 1, k + 1)], b = p[Math.max(0, k)]; return a.t - g.t > 0.36 ? b.c : a.c; };   // 先の点がまだ遠い（床に乗るのを待つ）時は、今の点に居る
const act = (g, L, err = () => 0, pad = 0) => { let jump = false, duck = false; for (const a of L) { const k = how(a); if (!k) continue; const u = arrive(a, g.x, g.y) - g.t + err(a); if (k === "low" && u <= AIR / 2 && u > 0.02 && !g.air) jump = true; if (k === "high" && u < 0.42 && u > -0.12 - pad) duck = true; } return [jump, duck]; };
export const perfect = () => (g) => [...(g.way ? go(g, along(g, g.way)) : [0, 0]), ...act(g, g.attacks)];
export const still = () => () => [0, 0, false, false];
function aim(g) { if (g.hold) return g.dock; const D = (c) => Math.abs((c % W) + 0.5 - g.x) + Math.abs(Math.floor(c / W) + 0.5 - g.y); return g.left.map((q) => q.c).filter((c) => c >= 0).reduce((a, c) => (a < 0 || D(c) < D(a) ? c : a), -1); }
// slow＝気付くまでの最長、wob＝立つ所のずれ、think＝考え直す間、off＝跳ぶ・しゃがむの時刻のずれ、mix＝跳ぶとしゃがむを取り違える割合
export function goal({ slow = 0.7, wob = 0.14, think = 0.3, off = 0.08, mix = 0, seed = 7 } = {}) {
  const r = rng(seed, 77), late = new Map(), slip = new Map(); let path = null, when = -9, seen = "", ox = 0, oy = 0; const err = (a) => { if (!slip.has(a.id)) slip.set(a.id, r() < mix ? 9 : (r() + r() - 1) * 2 * off); return slip.get(a.id); };
  return (g) => {
    const S = g.attacks.filter((a) => { if (!late.has(a.id)) late.set(a.id, 0.3 + (slow - 0.3) * r()); return g.t - a.at >= late.get(a.id) && a.end > g.t; }), key = S.map((a) => a.id).join() + g.fl.slides.length + g.goal, mid = Math.hypot((g.x % 1) - 0.5, (g.y % 1) - 0.5) < 0.3;
    if (!g.over && !g.fall && (key !== seen || (g.t - when > think && mid))) { seen = key; when = g.t; ox = (r() - 0.5) * 2 * wob; oy = (r() - 0.5) * 2 * wob; const P = { t: g.t, x: g.x, y: g.y, fl: g.fl, known: S, target: aim(g), min: 2.4 }; path = plan({ ...P, margin: 0.06 }) || plan({ ...P, margin: 0 }) || path; }
    const [j, d] = act(g, S, err, 0.14), up = g.goal === "collect" && g.goals.some((q) => q.high && !q.done && q.c === g.tile) && !S.some((a) => how(a) && Math.abs(arrive(a, g.x, g.y) - g.t) < 0.8);
    return [...(path ? go(g, along(g, path), ox, oy) : [0, 0]), j || up, d];
  };
}
