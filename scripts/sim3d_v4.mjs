// 3D 試作 v4 の自動の確かめ：node scripts/sim3d_v4.mjs [種の数=200]
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { Game } from "../proto3d/v4/game.js"; import { STAGES } from "../proto3d/v4/rules.js"; import * as B from "../proto3d/v4/bots.js";
const HANDS = { "逃げ道のとおり（60 秒）": [() => B.perfect(), { endless: true }, 60], "立ち止まる": [() => B.still(), {}, 90], "慣れた手": [(s) => B.goal({ seed: s }), {}, 180], "不慣れな手": [(s) => B.goal({ seed: s, slow: 1.5, wob: 0.3, think: 0.9, off: 0.26 }), {}, 180] };
if (isMainThread) {
  const n = +(process.argv[2] || 200), P = 6, R = {}, t0 = Date.now(); await Promise.all([...Array(P).keys()].map((k) => new Promise((ok, ng) => { const w = new Worker(new URL(import.meta.url), { workerData: { k, P, n } }); w.on("message", (m) => { for (const h in m) (R[h] ??= []).push(...m[h]); }); w.on("exit", ok); w.on("error", ng); })));
  const avg = (L, f) => L.reduce((s, q) => s + f(q), 0) / (L.length || 1); let bad = 0; const say = (ok, s) => { console.log(ok ? "○" : "×", s); if (!ok) bad++; };
  for (const key in R) { const L = R[key], C = L.filter((q) => q.clear), by = {}; for (const q of L) for (const k in q.hitBy) by[k] = (by[k] || 0) + q.hitBy[k]; const s = C.map((q) => q.t).sort((a, b) => a - b); console.log(`${key}：クリア ${(100 * avg(L, (q) => q.clear)).toFixed(0)}%・かかった秒 中央 ${(s[s.length >> 1] || 0).toFixed(0)}（最短 ${(s[0] || 0).toFixed(0)}）・当たった ${avg(L, (q) => q.hits).toFixed(2)} 回・攻撃 ${avg(L, (q) => (q.count / q.t) * 60).toFixed(0)}/分・見送り ${avg(L, (q) => q.skipped).toFixed(1)}・${JSON.stringify(by)}`); }
  const at = (h, s) => R[`面 ${s + 1} ${h}`]; for (let s = 0; s < STAGES.length; s++) { const p = at("逃げ道のとおり（60 秒）", s); say(p.every((q) => !q.hits), `面 ${s + 1}：逃げ道のとおりなら当たらない（当たった種 ${p.filter((q) => q.hits).length} / ${n}）`); say(at("立ち止まる", s).every((q) => !q.clear), `面 ${s + 1}：立ち止まるだけではクリアできない`); }
  console.log(`逃げ道の計算 1 回の最長 ${Math.max(...Object.values(R).flat().map((q) => q.planMs)).toFixed(1)} ミリ秒・全部で ${((Date.now() - t0) / 1000).toFixed(0)} 秒`); process.exitCode = bad ? 1 : 0;
} else {
  const { k, P, n } = workerData, o = {}; for (let st = 0; st < STAGES.length; st++) for (const h in HANDS) { const [mk, opt, lim] = HANDS[h], key = `面 ${st + 1} ${h}`; o[key] = []; for (let s = 1 + k; s <= n; s += P) { const g = new Game({ seed: s, stage: st, ...opt }), f = mk(s); while (g.state === "play" && g.t < lim) { g.step(...f(g)); g.out.length = 0; } o[key].push({ clear: g.state === "clear" ? 1 : 0, t: g.t, hits: g.stat.hits, hitBy: g.stat.hitBy, skipped: g.stat.skipped, count: Object.values(g.stat.by).reduce((a, b) => a + b, 0), planMs: g.stat.planMs }); } }
  parentPort.postMessage(o);
}
