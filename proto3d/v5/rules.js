// GRID DODGE 3D 試作 v5 の決まりの数字と、床の形
// 本人 12-24：面で区切らず、動く床の上で障害物をよけながら目標を次々こなす・ジャンプとしゃがみは簡単すぎた・障害物にもっと迫力
// 長さは「マス」、時間は「秒」、高さ（z）だけは画面の長さ（1 マス＝S）。x（i）は左→右、y（j）は手前→奥
export const W = 9, H = 9, N = W * H, DT = 1 / 60, S = 2.4;
export const SPEED = 1 / 0.35, HP = 5, INVUL = 1.3, EDGE = 0.14, MUZZLE = 1;
export const AIR = 0.74, PEAK = 1.5, BUFFER = 0.14, DUCK_IN = 0.09, DUCK_SPEED = 0.5;   // 跳んでいる秒数・頂点の高さ・早めに押しても効く秒数・しゃがみ切るまで・しゃがみ歩きの速さ
export const LOW_TOP = 0.95, RING_TOP = 0.5, HIGH_BOTTOM = 1.42;   // 跳び越える物の上の端（棒と床の波・衝撃の輪）、くぐる壁の下の端。人は立って 2.1、しゃがんで 1.25
export const LANE = ["front", "back", "left", "right"], BAR = ["low", "high", "surge"];   // surge＝床そのものが盛り上がって走って来る波（跳ぶ）
const lane = { warn: 1.35, speed: 6, half: 0.42, max: 3 }, bar = { warn: 1.45, speed: 5, max: 3 };
export const T = {
  front: lane, back: lane, left: lane, right: lane, mega: { warn: 1.9, speed: 5, half: 1.1, max: 1 },   // mega＝3 列をまとめて削る大きなドリル
  low: { ...bar, half: 0.2 }, high: { ...bar, half: 0.24 }, surge: { ...bar, half: 0.24, max: 1 },
  up: { warn: 1.3, hold: 0.3, max: 2 }, down: { warn: 1.2, rise: 0.1, hold: 0.55, max: 3 },
};
export const RING = { r0: 0.62, r1: 3.6, speed: 4, half: 0.14 };   // ハンマーが落ちた所から床を走る衝撃の輪（跳ぶ）
export const PLAN = { dt: 0.05, react: 0.35, margin: 0.1, rest: 0.4, apart: 0.4 };   // apart＝同じマスで跳ぶ・しゃがむが続く時の、間の秒数
export const PAD_TIME = 3, BREATH = 2.6, HIGH_ITEM = 0.55, SLIDE = 0.95, SINK_WARN = 1.7, RISE = 0.7;   // 装置に立つ合計の秒数・始めに攻撃が来ない秒数・高いかけらに届く高さ・床の列がずれる秒数・沈む前に震える秒数・せり上がる秒数
// 進むほど速く・多くなる。lv＝こなした目標の数
export const pace = (lv) => { const p = Math.min(1, lv / 12), m = (a, b) => a + (b - a) * p; return { p, warn: m(1, 0.78), speed: m(1, 1.25), every: m(2, 1.05), bar: m(4.6, 2.9), cap: Math.round(m(2, 5)), floor: m(4.2, 2.4), aim: m(0.5, 0.65) }; };
// 棒の組。1 つ目の列が始め、進むと長い組が混ざる。同じ所から続けて来る（跳んですぐしゃがむ、など）
export const COMBO = [[["low"], ["high"]], [["low", "high"], ["high", "low"], ["surge"]], [["low", "low"], ["high", "high"], ["surge", "high"], ["low", "high", "low"], ["high", "low", "high"]]];
export const TYPES = [[...LANE, "up"], [...LANE, "up", "down"], [...LANE, "up", "down", "mega"]];
export const GOAL = {
  collect: { name: "かけらを集める", text: "緑のかけらを集める。高い物は跳んで取る", unit: "かけら" }, light: { name: "マスを光らせる", text: "全部のマスを踏んで光らせる", unit: "マス" },
  pads: { name: "装置を動かす", text: "緑の装置の上に、合わせて 3 秒ずつ立つ", unit: "装置" }, carry: { name: "電池を運ぶ", text: "電池を 1 つずつ、緑の台へ運ぶ", unit: "電池" },
};
// 地図：上が奥。# 床　o かけら　O 高いかけら　P 装置　C 電池　D 電池を差す台　. 床なし
export const MAPS = [
  { goal: "collect", map: ["..#####..", ".o#####o.", ".#######.", "####O####", "#########", "#########", ".#######.", ".o#####o.", "..#####.."] },
  { goal: "light", map: [".........", ".........", "..#####..", "..#####..", "..##.##..", "..#####..", "..#####..", ".........", "........."] },
  { goal: "pads", map: ["###...###", "#P#####P#", "#########", ".###.###.", ".##...##.", ".###.###.", "#########", "####P####", "###...###"] },
  { goal: "carry", map: ["...###...", ".C#####C.", ".#######.", "####.####", "###.D.###", "####.####", ".#######.", ".###C###.", "...###..."].map((r, k) => (k === 4 ? "####D####" : r)) },
  { goal: "collect", map: ["o###.###O", "####.####", ".#######.", "..#####..", "..##O##..", "..#####..", ".#######.", "####.####", "O###.###o"] },
  { goal: "light", map: [".........", ".#######.", ".#.....#.", ".#.###.#.", ".#######.", ".#.###.#.", ".#.....#.", ".#######.", "........."].map((r, k) => ([2, 6].includes(k) ? ".##...##." : r)) },
  { goal: "pads", map: ["....#....", "..#####..", ".###P###.", ".#######.", "#########", ".#######.", ".P#####P.", "..#####..", "....#...."] },
  { goal: "carry", map: ["C#######C", "#########", "##.....##", "##.###.##", "####D####", "##.###.##", "##.....##", "#########", "####C####"] },
  { goal: "collect", map: [".........", "#########", "O#######o", "#########", "####O####", "#########", "o#######O", "#########", "........."] },
  { goal: "light", map: ["....#....", "...###...", "..#####..", ".###.###.", "..#####..", ".###.###.", "..#####..", "...###...", "....#...."] },
];
export const idx = (i, j) => j * W + i;
export const cellAt = (x, y) => idx(Math.max(0, Math.min(W - 1, Math.floor(x))), Math.max(0, Math.min(H - 1, Math.floor(y))));
export function readMap(m) {
  const floor = new Uint8Array(N), goals = []; let dock = -1;
  m.map.forEach((row, r) => [...row].forEach((ch, i) => {
    const c = idx(i, H - 1 - r); if (ch === ".") return; floor[c] = 1; if (ch === "D") dock = c;
    if ("oOPC".includes(ch) || m.goal === "light") goals.push({ c, high: ch === "O", done: false, p: 0 });
  }));
  return { floor, goals, dock };
}
