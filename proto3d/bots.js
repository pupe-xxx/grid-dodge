// 自動で遊ぶ手。人の代わりに、難しさと決まりの穴を測る（画面でも ?bot=dodge で見られる）
import { W, HOP, SPEED, DT } from "./rules.js";
import { rng } from "./rng.js";
import { plan } from "./danger.js";
const go = (g, c) => { const dx = (c % W) + 0.5 - g.x, dy = Math.floor(c / W) + 0.5 - g.y, l = Math.hypot(dx, dy); return l < 0.02 ? [0, 0] : [dx / Math.max(l, 0.05), dy / Math.max(l, 0.05)]; };
const along = (g, path) => { let k = -1; while (k + 1 < path.length && path[k + 1].t <= g.t + 1e-6) k++; return path[Math.min(path.length - 1, k + 1)].c; };   // 計算した道の、次に行くマス
export const still = (x, y) => (g) => { const dx = x - g.x, dy = y - g.y, l = Math.hypot(dx, dy); return l < 0.02 ? [0, 0] : [dx / Math.max(l, 0.1), dy / Math.max(l, 0.1)]; };
// 逃げる手：印に気付くまで 0.3〜slow 秒かかり、気付いた印だけで近くの安全な所を選ぶ。think 秒ごとに考え直し、足は wob だけずれる。
// 慣れた手＝dodge()、不慣れな手＝dodge(NEW)。盾を狙う手は、盾への道があれば取るまでその道を続ける
export const NEW = { slow: 1.15, think: 1.0, wob: 0.26 };
export function dodge({ greedy = false, slow = 0.85, think = 0.5, wob = 0.16, seed = 7 } = {}) {
  const r = rng(seed, 77), late = new Map(); let path = null, seen = "", ox = 0, oy = 0, when = 0, forItem = null;
  return (g) => {
    const S = g.attacks.filter((a) => { if (!late.has(a.id)) late.set(a.id, 0.3 + (slow - 0.3) * r()); return g.t - a.at >= late.get(a.id); }), want = greedy && g.item, key = S.map((a) => a.id).join(",") + (want ? "盾" : "");
    const mid = Math.hypot((g.x % 1) - 0.5, (g.y % 1) - 0.5) < 0.3, keep = forItem && forItem === g.item;
    if (key !== seen || (g.t - when > think && mid && !keep)) {
      seen = key; when = g.t; ox = (r() - 0.5) * 2 * wob; oy = (r() - 0.5) * 2 * wob; const P = { t: g.t, x: g.x, y: g.y, floor: g.floor, known: S };
      const get = want && [0.06, 0].map((margin) => () => plan({ ...P, goal: g.item.c, goalBy: g.item.until - 0.1, margin })).reduce((p, f) => p || f(), null);
      const next = get || plan({ ...P, margin: 0.06 }) || plan({ ...P, margin: 0 }); if (next || !path) { path = next; forItem = get ? g.item : null; }   // 考え直して道が無ければ、前に決めた道を続ける
    }
    if (!path) return [0, 0]; const c = along(g, path), dx = (c % W) + 0.5 + ox - g.x, dy = Math.floor(c / W) + 0.5 + oy - g.y, l = Math.hypot(dx, dy); return l < 0.04 ? [0, 0] : [dx / Math.max(l, 0.1), dy / Math.max(l, 0.1)];
  };
}
// 逃げ道を検査する手：攻撃を出す時に「逃げられる」と決めた道（0.3 秒は気付かずに歩き続ける）のとおりに歩く。これが当たるなら、決まりか計算が間違っている
export function perfect() { return (g) => (g.way ? go(g, along(g, g.way)) : [0, 0]); }
// 同じ検査を、1 マスずつ動く形で：道がマスの境を越える時刻に、跳ぶ途中の真ん中を合わせる
export function perfectHop() {
  return (g) => {
    const p = g.way, c = g.cell; if (!p || g.to) return [0, 0]; let k = -1; while (k + 1 < p.length && p[k + 1].t <= g.t + DT) k++;
    const q = p.slice(k + 1).find((o) => o.c !== c); if (!q || g.t + DT < q.t - 0.5 / SPEED - HOP / 2) return [0, 0];
    const dx = (q.c % W) - (c % W), dy = Math.floor(q.c / W) - Math.floor(c / W); return dx ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
  };
}
