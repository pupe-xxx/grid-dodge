// 自動の手：perfect＝計算した逃げ道のとおり（当たったら決まりが間違い）、goal＝予告に気付いてから逃げつつ、目標へ向かう
import { rng } from "./rng.js";
import { plan, acts } from "./danger.js";
import { deckAt } from "./surface.js";
import { go, along, act, follow } from "./pilot.js";
export const perfect = () => (g) => (g.trans ? [0, 0, false, false] : follow(g));
export const still = () => () => [0, 0, false, false];
const ground = (g) => (e) => g.fl.solid(e, g.t) || (g.sf.deck && g.sf.deckCell(g.sf.at(e), g.t) >= 0);   // 動く橋の、今ある所も床と見る
const field = (g) => { const A = g.aims(); if (!A.length) return null; const D = g.sf.field(A.flatMap((a) => a.cells), ground(g)); if (g.sf.deck) { const y0 = deckAt(g.t)[0]; for (let c = 0; c < g.sf.N; c++) if (D[c] > 900) { const q = g.sf.at(c); D[c] = 20 + Math.abs(q.y - y0) + (q.x < 5 ? 3 - q.x : q.x - 8); } } return D; };
// rush＝0.5：走りながら、離れてよける物は道を選んでよけ、棒・壁・輪は走ったまま跳ぶ・しゃがむ（人の走り方に近い）。1：離れてよける攻撃を見ずに目標へ走り、跳ぶ・しゃがむだけする。2：何も見ずに走る（本人 12-25：急ぐと攻撃が追いつかない、の確かめ）
// slow＝気付くまでの最長、wob＝立つ所のずれ、think＝考え直す間、off＝跳ぶ・しゃがむの時刻のずれ、mix＝跳ぶとしゃがむを取り違える割合
export function goal({ slow = 0.7, wob = 0.14, think = 0.3, off = 0.08, mix = 0, seed = 7, rush = 0 } = {}) {
  const r = rng(seed, 77), late = new Map(), slip = new Map(); let path = null, when = -9, seen = "", ox = 0, oy = 0; const err = (a) => { if (!slip.has(a.id)) slip.set(a.id, r() < mix ? 9 : (r() + r() - 1) * 2 * off); return slip.get(a.id); };
  return (g) => {
    if (g.trans) { path = null; return [0, 0, false, false]; } const S = g.attacks.filter((a) => { if (!late.has(a.id)) late.set(a.id, 0.3 + (slow - 0.3) * r()); return g.t - a.at >= late.get(a.id) && a.end > g.t; }), key = S.map((a) => a.id).join() + g.fl.slides.length + g.goal + (g.hold ? 1 : 0) + g.left.length + (g.leg ? `${g.leg.from}${g.leg.got}${g.leg.arch}` : ""), m = g.cell >= 0 ? g.sf.at(g.cell) : g.p, mid = Math.hypot(g.p.x - m.x, g.p.y - m.y) < 0.3;
    if (!g.air && !g.fall && (key !== seen || (g.t - when > think && mid))) { seen = key; when = g.t; ox = (r() - 0.5) * 2 * wob; oy = (r() - 0.5) * 2 * wob; const D = field(g), S0 = g.score(); let score = S0, stay = null; if (D) { score = new Float32Array(g.sf.all); for (let k = 0; k < g.sf.all; k++) score[k] = D[k < g.sf.N ? k : g.sf.cellOf(g.sf.at(k))] * 40 + (S0 ? S0[k] * 8 : 0); stay = new Set(g.aims().flatMap((a) => (a.kind === "arch" ? [2, 7, 12].map((q) => g.sf.N + q) : a.cells))); } const P = { sf: g.sf, t: g.t, p: g.p, fl: g.fl, known: rush >= 1 ? [] : rush ? S.map((a) => ({ ...a, cells: a.cells.filter((q) => q.k === "full") })) : S, stay, score, min: 2.6 }; path = plan({ ...P, margin: 0.06 }) || plan({ ...P, margin: 0 }) || path; }
    const [j, d] = rush > 1 ? [false, false] : act(g, S, err, 0.14), up = g.goal === "collect" && g.goals.some((q) => q.high && !q.done && q.c === g.tile) && !S.some((a) => acts(g.sf, a, g.p, g.t).some(([, u]) => Math.abs(u - g.t) < 0.8)), [c, hop] = path ? along(g, path) : [g.cell, false]; return [...go(g, c, hop || g.air ? 0 : ox, hop || g.air ? 0 : oy), j || up || hop, d, false];
  };
}
// 走り続ける手：一番近い目標を決めたら、見通せる所はまっすぐ走り、穴と黄色は走ったまま跳び、紫はしゃがんで走る。離れてよける攻撃は見ない（v6 とも比べられるよう、game の aims が無ければ left を使う）
export const runner = ({ off = 0.03, seed = 7, blind = 0 } = {}) => {
  const r = rng(seed, 79), slip = new Map(), err = (a) => { if (!slip.has(a.id)) slip.set(a.id, (r() + r() - 1) * 2 * off); return slip.get(a.id); }; let aim = null, D = null, when = -9, last = -1;
  return (g) => {
    if (g.trans) { aim = null; return [0, 0, false, false]; } const sf = g.sf, solid = (e) => g.fl.solid(e, g.t) || (sf.deck && sf.deckCell(sf.at(e), g.t) >= 0), L = g.aims ? g.aims().map((a) => a.cells) : g.hold ? [[g.dock]] : g.left.filter((q) => q.c >= 0).map((q) => [q.c]); if (!L.length) return [0, 0, false, false]; const [j0, d0] = act(g, g.attacks, err, 0.1), me = g.cell < 0 ? g.safe : g.cell; if (g.air && last >= 0 && !solid(me)) return [...go(g, last), false, false];
    if (g.t - when > 0.25 || !D) { when = g.t; const same = aim && L.find((q) => q.some((c) => aim.includes(c))); if (same) { aim = same; D = sf.field(aim, solid); } else { let b = 1e9; for (const q of L) { const E = sf.field(q, solid); if (E[me] < b) { b = E[me]; aim = q; D = E; } } } } if (!D || D[me] > 900) return [0, 0, j0, d0]; if (!aim.some((c) => L.some((q) => q.includes(c)))) { when = -9; return [0, 0, j0, d0]; }
    let q = me, to = -1, gap = false; for (let k = 0; k < 6; k++) { let b = -1, w = 0; for (let d = 0; d < 4; d++) { let e = sf.nb(q, d), h = 0; if (e >= 0 && !solid(e)) { e = sf.nb(e, sf.nd(q, d)); h = 1; } if (e >= 0 && solid(e) && D[e] < D[q] && (b < 0 || D[e] < D[b])) { b = e; w = h; } } if (b < 0) break; if (to >= 0) { const m = sf.at(b); if (w || !sf.near(g.p, m)) break; const [x, y] = sf.toward(g.p, b), n = Math.ceil(Math.hypot(x, y) / 0.3); let ok = true; for (let i = 1; ok && i < n; i++) ok = g.probe((x * i) / n, (y * i) / n); if (!ok) break; } else gap = !!w; to = b; q = b; if (w) break; }
    if (to < 0) { const high = g.goals.some((x) => x.high && !x.done && x.c === me); return [...go(g, me), j0 || high, d0]; } last = to; const v = go(g, to), hop = gap && !g.air && !g.probe(v[0] * 0.3, v[1] * 0.3); return [...v, j0 || hop, d0];
  };
};
