// 決めた道のとおりに、人と同じ操作（歩く・跳ぶ・しゃがむ）で動かす手。攻撃を出す前の「本当に避けられるか」の確かめと、自動の手の両方で使う
import { AIR, DUCK_IN } from "./rules.js";
import { acts, actsMoving } from "./danger.js";
export const go = (g, c, ox = 0, oy = 0) => {   // ずれる床に乗っている間は、板の真ん中に留まる（運んでもらう）
  let v = g.sf.toward(g.p, c); const s = g.fl.slides.length && g.fl.slideOn(g.p, g.t); if (s && !g.air) { const u = (g.t - s.t0) / (s.t1 - s.t0), q = g.tile, W = g.sf.W; if (q >= 0 && (c === q || c === q + (s.row ? s.dir : s.dir * W))) { const m = g.sf.at(q); v = [m.x + (s.row ? s.dir * u : 0) - g.p.x, m.y + (s.row ? 0 : s.dir * u) - g.p.y]; ox = oy = 0; } }
  const dx = v[0] + ox, dy = v[1] + oy, l = Math.hypot(dx, dy); return l < 0.03 ? [0, 0] : [dx / Math.max(l, 0.08), dy / Math.max(l, 0.08)];
};
const edge = (g, c) => { const v = g.sf.toward(g.p, c), l = Math.hypot(...v) || 1; return !g.probe((v[0] / l) * 0.3, (v[1] / l) * 0.3); };
export const along = (g, p) => { let k = -1; while (k + 1 < p.length && p[k + 1].t <= g.t + 1e-6) k++; const a = p[Math.min(p.length - 1, k + 1)], b = p[Math.max(0, k)], hop = a.t - b.t > 0.6 && a.c !== b.c; return hop ? [a.c, !g.air && g.sf.cellOf(g.p) === b.c && (g.t - b.t < 0.1 || edge(g, a.c))] : [g.fl.slides.length && a.t - g.t > 0.36 ? b.c : a.c, false]; };   // [向かうマス, 穴を跳び始めるか]
export const act = (g, L, err = () => 0, pad = 0, lead = 0.3, to = -1) => {
  let jump = false, duck = false; for (const a of g.fixed?.length ? [...L, ...g.fixed] : L) for (const [k, at] of to >= 0 ? acts(g.sf, a, a.type === "ceil" ? g.p : g.sf.at(to), g.t) : actsMoving(g.sf, a, g.p, [g.vx, g.vy], g.t)) { const u = at - g.t + err(a), slow = a.type === "sweep" || a.type === "ceil"; if (k === "low" && u <= AIR / 2 && u > 0.02 && !g.air) jump = true; if (k === "high" && u < (slow ? 0.3 : lead) + DUCK_IN && u > (slow ? -0.2 : -0.08) - pad) duck = true; }
  return [jump, duck];
};
// g.keep＝{ until, mx, my }：気付くまでの間は、今の歩きを続ける。その後は g.way のとおり
export function follow(g) {
  if (g.keep && g.t < g.keep.until - 1e-6) return [g.keep.mx, g.keep.my, ...act(g, g.attacks, undefined, 0, 0.12)];
  let [c, hop] = g.way ? along(g, g.way) : [g.tile, false]; if (!g.air) g.leap = hop ? c : -1; else if (g.leap >= 0) c = g.leap; else if (g.cell >= 0 && !g.probe(...g.sf.toward(g.p, c).map((v, k, L) => (v / (Math.hypot(...L) || 1)) * 0.6))) c = g.tile >= 0 ? g.tile : g.cell;
  const [j, d] = act(g, g.attacks, undefined, 0, 0.09, c); return [...go(g, c), j || hop, d];
}
