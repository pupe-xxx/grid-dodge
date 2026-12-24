// 床の形と目標。1 つの遊びの中で、広い床 → ドーナツ → サイコロ（展開図 → 外側 → 中）と、止まらずに移っていく
import { Surface } from "./surface.js";
import { FLAT, SECT, LANES } from "./rules.js";
export const GOAL = {
  collect: { name: "かけらを集める", text: "緑のかけらを集める。すき間は跳んで越える", unit: "かけら" }, light: { name: "マスを光らせる", text: "緑の印のマスを、全部踏んで光らせる", unit: "マス" },
  pads: { name: "装置を動かす", text: "緑の装置の上に、合わせて 2 秒ずつ立つ", unit: "装置" }, carry: { name: "電池を運ぶ", text: "電池を 1 つずつ、緑の台へ運ぶ", unit: "電池" },
  shoot: { name: "真ん中の機械を壊す", text: "床が後ろから削れていく。止まらずに回り、電池を拾って砲台へ", unit: "命中" },
  keys: { name: "鍵を 5 つ集める", text: "展開図の先にある鍵を集めると、サイコロが組み上がる", unit: "鍵" },
  lamps: { name: "6 つの面を光らせる", text: "サイコロの外側を歩く。面のふちを越えると、裏まで歩ける", unit: "マス" }, escape: { name: "サイコロから出る", text: "壁も天井も歩ける。電池を 3 つ、緑の台へ", unit: "電池" },
};
const M = 6, ax = (i) => Math.abs(i - M), grid = (f) => Array.from({ length: FLAT }, (_, r) => Array.from({ length: FLAT }, (_, i) => f(i, FLAT - 1 - r)).join(""));
// 上が奥。# 床　o かけら　O 高いかけら　L 光らせるマス　P 装置　C 電池　D 台　. 床なし。1 マスのすき間は跳んで越える
export const MAPS = [
  { goal: "collect", map: ["####.###.####", "#o##.###.##o#", "####.#O#.####", "####.###.####", ".............", "###.#####.###", "###.#####.###", "###.#####.###", ".............", "####.###.####", "####.#O#.####", "#o##.###.##o#", "####.###.####"] },
  { goal: "light", map: grid((i, j) => { const d = Math.max(ax(i), ax(j)), e = Math.min(ax(i), ax(j)); return d === 2 || d === 5 ? "." : (d === 4 && (e === 4 || e === 0)) || (d === 1 && e === 1) ? "L" : "#"; }) },
  { goal: "pads", map: grid((i, j) => { const d = Math.max(ax(i), ax(j)), e = Math.min(ax(i), ax(j)); return d === 3 && e < 3 ? "." : d === 5 && e === 0 && j !== 1 ? "P" : d < 3 || e < 3 || (d < 6 && e > 3) ? "#" : "."; }) },
  { goal: "carry", map: grid((i, j) => (i === M && j === M ? "D" : [[1, 11], [11, 11], [6, 1]].some(([a, b]) => a === i && b === j) ? "C" : [3, 9].includes(i) || [3, 9].includes(j) ? "." : "#")) },
  { goal: "collect", map: grid((i, j) => ([[0, 11], [6, 12], [12, 1], [6, 0], [2, 2]].some(([a, b]) => a === i && b === j) ? (i === 6 ? "O" : "o") : (i + j + 2) % 5 === 1 ? "." : "#")) },
  { goal: "light", map: grid((i, j) => { const e = ax(i), d = ax(j); return e === 3 && d !== 0 && d !== 5 ? "." : j === 6 && [1, 6, 11].includes(i) ? "L" : [1, 11].includes(i) && [1, 11].includes(j) ? "L" : i === 6 && [2, 10].includes(j) ? "L" : e > 4 && d > 5 ? "." : "#"; }) },
  { goal: "pads", map: grid((i, j) => { const e = ax(i) + ax(j); return e === 4 && ax(i) !== 0 ? "." : (i === 1 && j === 6) || (i === 11 && j === 6) || (i === 6 && j === 11) ? "P" : e > 8 ? "." : "#"; }) },
  { goal: "carry", map: grid((i, j) => (i === M && j === M ? "D" : [[0, 6], [12, 6], [6, 12]].some(([a, b]) => a === i && b === j) ? "C" : ax(i) % 3 === 2 && ax(j) !== 1 ? "." : ax(i) > 3 && ax(j) > 4 ? "." : "#")) },
];
// サイコロの 6 つの面の床（穴は跳べる幅）。K 鍵　k 高い鍵　L 光らせるマス　B 電池　D 台
const FACE = [
  ["#######", "#L###D#", "##.#.##", "#######", "##.#.##", "#####L#", "#######"].map((r) => r.replace("D", "#")),
  ["#######", "##.####", "#L.#L##", "###K.##", "##..###", "######B", "#######"], ["#######", "####.##", "##L#.##", "#.#K###", "#.##L##", "#######", "#######"],
  ["#######", "#L...##", "#######", "###k###", "#######", "##...L#", "#######"], ["#######", "#.###.#", "#.#L#.#", "###k##B", "#.#L#.#", "#.###.#", "#######"], ["#######", "##.#.##", "#L###B#", "##.K.##", "####L##", "##.#.##", "#######"],
];
const CRACK = [7, 19, 31, 43];   // ドーナツの割れ目（跳んで越える）
export function load(kind, k = 0) {
  const sf = new Surface(kind === "ring" ? "ring" : kind === "cube" ? "cube" : "flat"), solid = new Uint8Array(sf.N), L = {}, put = (ch, c) => (L[ch] ??= []).push(c);
  if (kind === "flat") MAPS[k].map.forEach((row, r) => [...row].forEach((ch, i) => { if (ch === ".") return; const c = sf.c(0, i, FLAT - 1 - r); solid[c] = 1; put(ch, c); }));
  if (kind === "ring") for (let i = 0; i < SECT; i++) for (let j = 0; j < LANES; j++) if (!CRACK.includes(i)) solid[sf.c(0, i, j)] = 1;
  if (kind === "cube") FACE.forEach((m, f) => m.forEach((row, r) => [...row].forEach((ch, i) => { if (ch === ".") return; const c = sf.c(f, i, m.length - 1 - r); solid[c] = 1; put(ch, c); })));
  return { sf, solid, L };
}
const item = (c, high = false) => ({ c, high, done: false, p: 0 });
export function goals(kind, k, L, sf) {   // [目標の種類, 目標の一覧, 台]
  if (kind === "flat") { const g = MAPS[k].goal, q = { collect: "oO", light: "L", pads: "P", carry: "C" }[g]; return [g, [...q].flatMap((ch) => (L[ch] || []).map((c) => item(c, ch === "O"))), L.D ? L.D[0] : -1]; }
  if (kind === "ring") return ["shoot", [0, 1, 2].map(() => item(-1)), -1]; if (k === 0) return ["keys", [...L.K.map((c) => item(c)), ...L.k.map((c) => item(c, true))], -1]; if (k === 1) return ["lamps", L.L.map((c) => item(c)), -1]; return ["escape", L.B.map((c) => item(c)), sf.c(0, 3, 3)];
}
// 順番：始めは決まった順（全部の形を早く見せる）、その後も広い床をはさみながら大きな形を回す
export const RUN = [["flat", 0], ["ring", 0], ["cube", 0], ["flat", 1], ["ring", 0], ["flat", 2], ["cube", 0], ["flat", 3], ["ring", 0], ["flat", 4], ["cube", 0], ["flat", 5], ["ring", 0], ["flat", 6], ["cube", 0], ["flat", 7]];
