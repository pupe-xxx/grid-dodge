// 自動の手：perfect＝計算した逃げ道のとおり（当たったら決まりが間違い）、goal＝予告に気付いてから逃げつつ、目標へ向かう
import { W, AIR } from "./rules.js";
import { rng } from "./rng.js";
import { plan, arrive } from "./danger.js";
const go = (g, c, ox = 0, oy = 0) => { const dx = (c % W) + 0.5 + ox - g.x, dy = Math.floor(c / W) + 0.5 + oy - g.y, l = Math.hypot(dx, dy); return l < 0.03 ? [0, 0] : [dx / Math.max(l, 0.08), dy / Math.max(l, 0.08)]; };
const along = (g, p) => { let k = -1; while (k + 1 < p.length && p[k + 1].t <= g.t + 1e-6) k++; return p[Math.min(p.length - 1, k + 1)].c; };
// 棒が来た時の、跳ぶ・しゃがむ。err＝秒のずれ
const act = (g, L, err = () => 0) => { let jump = false, duck = false; for (const a of L) { if (a.type !== "low" && a.type !== "high") continue; const u = arrive(a, g.x, g.y) - g.t + err(a); if (a.type === "low" && u <= AIR / 2 && u > 0.02 && !g.air) jump = true; if (a.type === "high" && u < 0.4 && u > -0.15) duck = true; } return [jump, duck]; };
export const perfect = () => (g) => [...(g.way ? go(g, along(g, g.way)) : [0, 0]), ...act(g, g.attacks)];
export const still = () => () => [0, 0, false, false];
function aim(g) {
  if (g.open) return g.gate; if (g.hold) return g.dock; const D = (c) => Math.abs((c % W) + 0.5 - g.x) + Math.abs(Math.floor(c / W) + 0.5 - g.y);
  return g.left.map((q) => q.c).reduce((a, c) => (a < 0 || D(c) < D(a) ? c : a), -1);
}
export function goal({ slow = 0.7, wob = 0.14, think = 0.3, off = 0.08, seed = 7 } = {}) {
  const r = rng(seed, 77), late = new Map(), slip = new Map(); let path = null, when = -9, seen = "", ox = 0, oy = 0; const err = (a) => { if (!slip.has(a.id)) slip.set(a.id, (r() + r() - 1) * 2 * off); return slip.get(a.id); };
  return (g) => {
    const S = g.attacks.filter((a) => { if (!late.has(a.id)) late.set(a.id, 0.3 + (slow - 0.3) * r()); return g.t - a.at >= late.get(a.id) && a.end > g.t; }), key = S.map((a) => a.id).join(), mid = Math.hypot((g.x % 1) - 0.5, (g.y % 1) - 0.5) < 0.3;
    if (!g.over && (key !== seen || (g.t - when > think && mid))) { seen = key; when = g.t; ox = (r() - 0.5) * 2 * wob; oy = (r() - 0.5) * 2 * wob; const P = { t: g.t, x: g.x, y: g.y, floor: g.floor, known: S, target: aim(g), min: 2.4 }; path = plan({ ...P, margin: 0.06 }) || plan({ ...P, margin: 0 }) || path; }
    const [j, d] = act(g, S, err), up = g.st.goal === "collect" && g.goals.some((q) => q.high && !q.done && q.c === g.cell) && !S.some((a) => a.type === "low" || a.type === "high");
    return [...(path ? go(g, along(g, path), ox, oy) : [0, 0]), j || up, d];
  };
}
