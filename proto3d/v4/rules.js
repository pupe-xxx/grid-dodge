// GRID DODGE 3D 試作 v4 の決まりの数字と、面の形
// 本人 12-24：ジャンプとしゃがみを足す・マスを全部光らせる面を足す・結晶を割る面はやめる（運の要素が強い）
// 長さは「マス」、時間は「秒」、高さ（z）だけは画面の長さ（1 マス＝S）。x（i）は左→右、y（j）は手前→奥
export const W = 9, H = 9, N = W * H, DT = 1 / 60, S = 2.4;
export const SPEED = 2.5, HP = 3, INVUL = 1.2, EDGE = 0.14, MUZZLE = 1;
export const AIR = 0.74, PEAK = 1.4, BUFFER = 0.14, DUCK_IN = 0.09, DUCK_SPEED = 0.5;   // 跳んでいる秒数・頂点の高さ・早めに押しても効く秒数・しゃがみ切るまで・しゃがみ歩きの速さ
export const LOW_TOP = 0.7, HIGH_BOTTOM = 1.42;   // 低い棒の上の端、高い棒の下の端。人は立って 2.1、しゃがんで 1.25
export const LANE = ["front", "back", "left", "right"], BAR = ["low", "high"];
// half＝進む向きの当たりの半分の長さ（マス）
export const T = {
  front: { warn: 1.5, speed: 5, half: 0.42, max: 1 }, back: { warn: 1.5, speed: 5, half: 0.42, max: 1 }, left: { warn: 1.5, speed: 5, half: 0.42, max: 1 }, right: { warn: 1.5, speed: 5, half: 0.42, max: 1 },
  low: { warn: 1.7, speed: 3.4, half: 0.2, max: 1 }, high: { warn: 1.7, speed: 3.4, half: 0.24, max: 1 },
  up: { warn: 1.4, hold: 0.3, max: 2 }, down: { warn: 1.35, rise: 0.1, hold: 0.55, max: 2 },
};
export const PLAN = { dt: 0.05, react: 0.35, margin: 0.1, rest: 0.4, apart: 0.5 };   // apart＝同じマスを棒が 2 本通る時の、間の秒数
export const PAD_TIME = 4, BREATH = 3, HIGH_ITEM = 0.55;   // 装置に立つ合計の秒数・面の始めに攻撃が来ない秒数・高いかけらに届く高さ
// 地図：上が奥。# 床　S 始まり　G 出口　o かけら　O 高いかけら（跳んで取る）　P 装置　C 電池　D 電池を差す台　. 床なし
// every＝攻撃の間（始め→60 秒後）、aim＝いる行・列・マスを狙う割合、bar＝幅いっぱいの棒の間隔、bars＝棒の種類
const L4 = LANE;
export const STAGES = [
  { goal: "collect", name: "かけらを集める", text: "緑のかけらを 5 つ集める。高い物は跳んで取る", unit: "かけら", every: [2, 1.35], cap: 2, aim: 0.5, bar: 7, bars: ["low"], types: [...L4, "up"],
    map: ["...#G#...", ".o#####o.", ".#######.", ".###O###.", ".#######.", ".#######.", ".O#####o.", ".#######.", "...#S#..."] },
  { goal: "light", name: "マスを光らせる", text: "全部のマスを踏んで光らせる", unit: "マス", every: [2.4, 1.7], cap: 2, aim: 0.5, bar: 9, bars: ["high", "low"], types: [...L4, "up"],
    map: [".........", "....G....", ".#######.", ".#######.", ".###.###.", ".###.###.", ".#######.", ".#######.", "....S...."] },
  { goal: "pads", name: "装置を動かす", text: "緑の装置の上に、合わせて 4 秒ずつ立つ", unit: "装置", every: [1.8, 1.25], cap: 3, aim: 0.55, bar: 6, bars: ["low", "high"], types: [...L4, "up", "down"],
    map: ["...#G#...", "#########", "#P#####P#", "###...###", "###...###", "###...###", "#########", "####P####", "...#S#..."] },
  { goal: "carry", name: "電池を運ぶ", text: "電池を 1 つずつ、真ん中の台へ運ぶ。当たると落とす", unit: "電池", every: [1.7, 1.2], cap: 3, aim: 0.6, bar: 5.5, bars: ["low", "high"], types: [...L4, "up", "down"],
    map: ["...#G#...", ".C#####C.", ".#######.", ".##.#.##.", ".###D###.", ".##.#.##.", ".#######.", ".C#####C.", "...#S#..."] },
];
export const idx = (i, j) => j * W + i;
export const cellAt = (x, y) => idx(Math.max(0, Math.min(W - 1, Math.floor(x))), Math.max(0, Math.min(H - 1, Math.floor(y))));
export function readMap(st) {
  const floor = new Uint8Array(N), goals = []; let start = 0, gate = 0, dock = -1;
  st.map.forEach((row, r) => [...row].forEach((ch, i) => {
    const j = H - 1 - r, c = idx(i, j); if (ch === ".") return; floor[c] = 1; if (ch === "S") start = c; if (ch === "G") gate = c; if (ch === "D") dock = c;
    if ("oOPC".includes(ch) || (st.goal === "light" && ch !== "G")) goals.push({ c, i, j, high: ch === "O", done: false, p: 0 });
  }));
  return { floor, goals, start, gate, dock };
}
