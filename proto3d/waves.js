// 75 秒の攻撃の予定（設計書の 3）。時刻と種類は始める時に種で決まる。狙う場所は、出す時に決める（game.js）
import { TYPES } from "./rules.js";
import { rng } from "./rng.js";
export function waves(seed) {
  const r = rng(seed, 2), E = [], add = (t, type, o = {}) => E.push({ t, type, ...o });
  const pair = () => r.pick([["front", "left"], ["front", "right"], ["back", "left"], ["back", "right"], ["left", "up"], ["right", "down"], ["front", "down"], ["back", "up"], ["front", "up"], ["back", "down"]]);
  TYPES.forEach((k, n) => add([0.6, 3.5, 6.7, 9.1, 11.5, 13.1][n], k));   // 前の攻撃が消えてから次を出す（重ねると見送られ、後ろの弾の練習が抜けた）
  //                                                   // 0〜15：1 つずつ、印と弾の関係を覚える
  for (const t of [15.4, 18, 20.5, 23]) { const [a, b] = r.shuffle(pair()); add(t, a); add(t + 0.35, b); }   // 15〜25：2 方向の組
  const d = r() < 0.5 ? 1 : -1;
  add(25, "sweep", { dir: d, gap: 0.65 }); add(30, "sweep", { dir: -d, gap: 0.65 }); add(31.7, "up");         // 25〜35：掃引
  let bag = []; for (let t = 35.2, n = 0; t < 44.2; t += 1.5, n++) { if (!bag.length) bag = r.shuffle(["front", "back", "left", "right", "up", "down"]); add(t, bag.shift()); if (n % 2) add(t + 0.45, r.pick(["up", "down"])); }   // 35〜45
  for (const [t, s] of [[45.4, d], [50.4, -d]]) { add(t, "sweep", { dir: s, gap: 0.62 }); add(t + 1.9, r.pick(["left", "right", "down"])); }   // 45〜55
  add(55.3, r.pick(["front", "back"])); add(57.2, r.pick(["left", "right"]));                         // 55〜60：一息
  for (const [t, s] of [[60.2, r() < 0.5 ? 1 : -1], [65.2, r() < 0.5 ? 1 : -1], [70.0, r() < 0.5 ? 1 : -1]]) { add(t, "sweep", { dir: s, gap: 0.55 }); add(t + 1.5, r.pick(["front", "back", "down"])); if (t < 70) add(t + 2.4, r.pick(["up", "down"])); }   // 60〜75：山場
  return E.sort((a, b) => a.t - b.t);
}
// 最初の見本：後ろからの弾 → 左からの掃引（途中に盾）の 8.6 秒
export const DEMO = [{ t: 0.8, type: "back", mine: true }, { t: 4.0, type: "sweep", dir: 1, gap: 0.65 }];
