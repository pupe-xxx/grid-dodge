// 3D 試作 v2 の自動の確かめ：node scripts/sim3d.mjs [種の数=1000]。設計書の 8 の表を数で出す
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { Game } from "../proto3d/v2/game.js";
import { DEMO } from "../proto3d/v2/waves.js";
import { TYPES } from "../proto3d/v2/rules.js";
import * as B from "../proto3d/v2/bots.js";
const HANDS = { "立ち止まる・中央": () => B.still(2.5, 3.5), "立ち止まる・端": () => B.still(0.5, 3.5), "立ち止まる・格子の交点": () => B.still(2, 3), "逃げる": (s) => B.dodge({ seed: s }), "逃げる・不慣れ": (s) => B.dodge({ ...B.NEW, seed: s }), "盾を狙う": (s) => B.dodge({ greedy: true, seed: s }), "逃げ道のとおり": () => B.perfect(), "逃げ道のとおり・1 マスずつ": () => B.perfectHop() };
export function play(seed, hand, o = {}) { const g = new Game({ seed, grid: hand.endsWith("1 マスずつ"), ...o }), f = HANDS[hand](seed); while (g.state === "play") { g.step(...f(g)); g.out.length = 0; } return g; }
if (isMainThread) {
  const n = +(process.argv[2] || 1000), P = 6, t0 = Date.now(), R = {};
  await Promise.all([...Array(P).keys()].map((k) => new Promise((ok, ng) => { const w = new Worker(new URL(import.meta.url), { workerData: { k, P, n } }); w.on("message", (m) => { for (const h in m) (R[h] ??= []).push(...m[h]); }); w.on("exit", ok); w.on("error", ng); })));
  const avg = (l, f) => l.reduce((s, q) => s + f(q), 0) / l.length; let bad = 0; const say = (ok, s) => { console.log(ok ? "○" : "×", s); if (!ok) bad++; };
  for (const h in HANDS) { const L = R[h], hb = {}, by = {}; for (const q of L) { for (const k in q.hitBy) hb[k] = (hb[k] || 0) + q.hitBy[k]; for (const k in q.by) by[k] = (by[k] || 0) + q.by[k]; }
    console.log(`${h}：クリア ${(100 * avg(L, (q) => q.clear)).toFixed(1)}%・生き残り ${avg(L, (q) => q.t).toFixed(1)} 秒・初めて当たる ${avg(L.filter((q) => q.first >= 0), (q) => q.first).toFixed(1)} 秒・歩いた ${avg(L, (q) => q.walk / q.t * 60).toFixed(1)} マス/分・端に ${avg(L, (q) => q.edge / q.t * 100).toFixed(0)}%・盾 ${avg(L, (q) => q.items).toFixed(2)}/${avg(L, (q) => q.seen).toFixed(2)}・見送り ${avg(L, (q) => q.skipped).toFixed(2)}・当たった割合 ${Object.keys(by).map((k) => `${k} ${(100 * (hb[k] || 0) / by[k]).toFixed(0)}%`).join(" ")}`); }
  say(R["逃げ道のとおり"].every((q) => q.clear && q.first < 0), `逃げ道のとおりに歩けば、一度も当たらない（当たった種 ${R["逃げ道のとおり"].filter((q) => q.first >= 0).length} / ${n}）`);
  say(R["逃げ道のとおり・1 マスずつ"].every((q) => q.clear && q.first < 0), `1 マスずつ動く形でも、逃げ道のとおりなら一度も当たらない（当たった種 ${R["逃げ道のとおり・1 マスずつ"].filter((q) => q.first >= 0).length} / ${n}）`);
  say(R["立ち止まる・格子の交点"].every((q) => q.first >= 0), `格子の交点に立ち続けて全部よけた種 ${R["立ち止まる・格子の交点"].filter((q) => q.first < 0).length}`);
  say(["立ち止まる・中央", "立ち止まる・端", "立ち止まる・格子の交点"].every((h) => avg(R[h], (q) => q.clear) < 0.05), "立ち止まる手のクリアは 5% 未満");
  const c = avg(R["逃げる・不慣れ"], (q) => q.clear); say(c >= 0.4 && c <= 0.9, `不慣れな手のクリア ${(100 * c).toFixed(1)}%（目安 40〜90%。慣れた手は ${(100 * avg(R["逃げる"], (q) => q.clear)).toFixed(1)}%）`);
  const m = avg(R["盾を狙う"], (q) => q.walk / q.t) / avg(R["逃げる"], (q) => q.walk / q.t) - 1; say(m >= 0.15, `盾を狙う手は、同じ腕の逃げる手より ${(100 * m).toFixed(0)}% 多く歩く（目安 15%）`);
  say(Object.values(R).flat().every((q) => q.six === 6), `最初の 15 秒に、6 方向が 1 回ずつ出る（抜けた回 ${Object.values(R).flat().filter((q) => q.six !== 6 && q.t > 15).length}）`);
  let same = true; for (let s = 1; s <= 20; s++) if (JSON.stringify(play(s, "逃げる").log) !== JSON.stringify(play(s, "逃げる").log)) same = false; say(same, "同じ種・同じ操作で、同じ結果になる（20 種）");
  const D = play(3, "逃げる", { script: DEMO, time: 8.6, itemTimes: [4] }); console.log("最初の見本", JSON.stringify(D.log));
  console.log(`逃げ道の計算 1 回の最長 ${Math.max(...Object.values(R).flat().map((q) => q.planMs)).toFixed(1)} ミリ秒・全部で ${((Date.now() - t0) / 1000).toFixed(0)} 秒`); process.exitCode = bad ? 1 : 0;
} else {
  const { k, P, n } = workerData, o = {}; for (const h in HANDS) { o[h] = []; for (let s = 1 + k; s <= n; s += P) { const g = play(s, h), q = g.stat; o[h].push({ clear: g.state === "clear" ? 1 : 0, t: g.t, first: q.first, walk: q.walk, edge: q.edge, items: q.items, seen: q.seen, skipped: q.skipped, hitBy: q.hitBy, by: q.by, planMs: q.planMs, six: g.t < 15 ? 6 : new Set(g.log.filter((l) => l[0] < 15).map((l) => l[1]).filter((k) => TYPES.includes(k))).size }); } } parentPort.postMessage(o);
}
