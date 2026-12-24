// 床の形と目標。1 つの遊びの中で、広い床・ドーナツ・8 の字・渡り橋・サイコロと、止まらずに移っていく
import { Surface } from "./surface.js";
import { FLAT, SECT, LANES, EIGHT, BANK } from "./rules.js";
export const STAGE = { flat: "広い床", ring: "ドーナツ", eight: "8 の字の交差点", bridge: "動く渡り橋", cube: "サイコロ" };
export const GOAL = {
  collect: { name: "かけらを集める", text: "緑のかけらを集める。すき間は跳んで越える", unit: "かけら" }, light: { name: "マスを光らせる", text: "緑の印のマスを、全部踏んで光らせる", unit: "マス" },
  pads: { name: "装置を動かす", text: "緑の装置の上に、合わせて 2 秒ずつ立つ", unit: "装置" }, carry: { name: "電池を運ぶ", text: "電池を 1 つずつ、緑の台へ運ぶ", unit: "電池" },
  shoot: { name: "真ん中の機械を壊す", text: "床が後ろから削れていく。止まらずに回り、電池を拾って砲台へ", unit: "命中" },
  loops: { name: "2 つの回路をつなぐ", text: "輪にある 2 つの門を通って、真ん中へ戻る。貨車に気を付けて", unit: "回路" },
  relay: { name: "橋で電気を送る", text: "動く橋に乗って渡る。岸の装置 → 橋の門 → 向こうの装置で 1 回", unit: "送電" },
  lamps: { name: "6 つの面を光らせる", text: "サイコロの外側を歩く。面のふちを越えると、裏まで歩ける", unit: "マス" },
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
// サイコロの 6 つの面の床（穴は跳べる幅）。L 光らせるマス
const FACE = [
  ["#######", "#L#####", "##.#.##", "#######", "##.#.##", "#####L#", "#######"], ["#######", "##.####", "#L.#L##", "#######", "##..###", "#######", "#######"], ["#######", "####.##", "##L#.##", "#.#####", "#.##L##", "#######", "#######"],
  ["#######", "#L...##", "#######", "#######", "#######", "##...L#", "#######"], ["#######", "#.###.#", "#.#L#.#", "#######", "#.#L#.#", "#.###.#", "#######"], ["#######", "##.#.##", "#L#####", "##.#.##", "####L##", "##.#.##", "#######"],
];
const CRACK = [7, 19, 31, 43];   // ドーナツの割れ目（跳んで越える）
// 8 の字：幅 3 の四角い輪を 2 つ、斜めに重ねる。真ん中の 3×3 が共通の交差点（i・j は左下からの番号、真ん中は 9）
const E0 = (EIGHT - 1) / 2, inRing = (x, y) => x >= -9 && x <= 1 && y >= -1 && y <= 9 && !(x >= -6 && x <= -2 && y >= 2 && y <= 6), eight = (i, j) => { const x = i - E0, y = j - E0, a = inRing(x, y), b = inRing(-x, -y); return (a && !(x <= -7 && y === 6)) || (b && !(x >= 7 && y === -6)); };
export const GATES = [[[[-9, 4], [-8, 4], [-7, 4]], [[-4, 7], [-4, 8], [-4, 9]]], [[[7, -4], [8, -4], [9, -4]], [[4, -9], [4, -8], [4, -7]]]].map((R) => R.map((G) => G.map(([x, y]) => [x + E0, y + E0])));   // 左の輪・右の輪の門（通路の幅 3 マスずつ）
export const HUB = [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((x) => [x + E0, y + E0]));
// 8 の字の通路：[1 列目の 3 マス, 向き, 長さ]。棒や壁はこの上を走る
export const HALLS = [[-9, -7, -1, 9, 1], [-9, 1, 7, 9, 0], [-1, 1, -9, 9, 1], [-9, 9, -1, 1, 0], [7, 9, -9, 1, 1], [-1, 9, -9, -7, 0]].map(([a, b, c, d, v]) => ({ x0: a + E0, x1: b + E0, y0: c + E0, y1: d + E0, v }));
export function load(kind, k = 0) {
  const sf = kind === "eight" ? new Surface("flat", EIGHT, EIGHT) : kind === "bridge" ? new Surface("flat", ...BANK) : new Surface(kind), solid = new Uint8Array(sf.N), L = {}, put = (ch, c) => (L[ch] ??= []).push(c);
  if (kind === "flat") MAPS[k].map.forEach((row, r) => [...row].forEach((ch, i) => { if (ch === ".") return; const c = sf.c(0, i, FLAT - 1 - r); solid[c] = 1; put(ch, c); }));
  if (kind === "ring") for (let i = 0; i < SECT; i++) for (let j = 0; j < LANES; j++) if (!CRACK.includes(i)) solid[sf.c(0, i, j)] = 1;
  if (kind === "eight") for (let i = 0; i < EIGHT; i++) for (let j = 0; j < EIGHT; j++) if (eight(i, j)) solid[sf.c(0, i, j)] = 1;
  if (kind === "bridge") { sf.deck = true; for (let i = 0; i < BANK[0]; i++) for (let j = 0; j < BANK[1]; j++) if (i < 3 || i > 7) solid[sf.c(0, i, j)] = 1; }
  if (kind === "cube") FACE.forEach((m, f) => m.forEach((row, r) => [...row].forEach((ch, i) => { if (ch === ".") return; const c = sf.c(f, i, m.length - 1 - r); solid[c] = 1; put(ch, c); })));
  return { sf, solid, L };
}
const item = (c, high = false) => ({ c, high, done: false, p: 0 });
// 目標の一覧。cells＝どれを踏んでもよいマス。loops は need（先に済ませる物）、relay は今どの岸に触れるか（game.js が動かす）
export function goals(kind, k, L, sf) {   // [目標の種類, 目標の一覧, 台]
  const C = (G) => G.map(([i, j]) => sf.c(0, i, j));
  if (kind === "flat") { const g = MAPS[k].goal, q = { collect: "oO", light: "L", pads: "P", carry: "C" }[g]; return [g, [...q].flatMap((ch) => (L[ch] || []).map((c) => item(c, ch === "O"))), L.D ? L.D[0] : -1]; }
  if (kind === "ring") return ["shoot", [0, 1, 2].map(() => item(-1)), -1];
  if (kind === "eight") return ["loops", GATES.flatMap((R, r) => { const g = R.map((G) => ({ ...item(C(G)[1]), cells: C(G), side: r })); return [...g, { ...item(C(HUB)[4]), cells: C(HUB), side: r, need: g, hub: true }]; }), -1];
  if (kind === "bridge") return ["relay", [0, 1, 2, 3].map((n) => ({ ...item(-1), side: n % 2 })), -1];
  return ["lamps", L.L.map((c) => item(c)), -1];
}
// 順番：始めの 7 つで全部の形を見せ、その後も広い床をはさみながら回す
export const RUN = [["flat", 0], ["ring", 0], ["eight", 0], ["bridge", 0], ["flat", 2], ["cube", 0], ["flat", 3], ["eight", 0], ["flat", 1], ["bridge", 0], ["ring", 0], ["flat", 4], ["cube", 0], ["flat", 5], ["eight", 0], ["flat", 6], ["bridge", 0], ["flat", 7]];
