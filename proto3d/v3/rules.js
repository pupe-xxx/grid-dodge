// GRID DODGE 3D 試作 v3 の決まりの数字と、面の形（本人 12-24：試作 1 の画角・マウスで 360 度・面の目標を達成すると次の面へ）
// 長さは「マス」、時間は「秒」。x（i）は左→右、y（j）は手前→奥。視点が回っても、盤の向きは変わらない
export const W = 9, H = 9, N = W * H, DT = 1 / 60;
export const SPEED = 2.5, HP = 3, INVUL = 1.2, EDGE = 0.14, MUZZLE = 0.7;
export const LANE = ["front", "back", "left", "right"];
// 予告は試作 2 より長い（視点を回して見る時間の分）
export const T = {
  front: { warn: 1.5, speed: 5, max: 1 }, back: { warn: 1.5, speed: 5, max: 1 }, left: { warn: 1.5, speed: 5, max: 1 }, right: { warn: 1.5, speed: 5, max: 1 },
  up: { warn: 1.4, hold: 0.25, max: 2 }, down: { warn: 1.35, rise: 0.1, hold: 0.55, max: 2 }, sweep: { warn: 1.8, hold: 0.16, gap: 0.6, max: 1 },
};
export const PLAN = { dt: 0.05, react: 0.35, margin: 0.1, rest: 0.4 };
export const PAD_TIME = 4, BREATH = 3;   // 装置の上に立つ合計の秒数・面の始めに攻撃が来ない秒数
// 地図：上が奥。# 床　S 始まり　G 出口　o かけら　P 装置　X 結晶（割れるまで歩けない）　. 床なし
// every＝攻撃の間（始め→60 秒後）、aim＝いる行・列・マスを狙う割合、sweep＝掃引の間隔（0 はなし）
export const STAGES = [
  { goal: "collect", name: "かけらを集める", text: "緑のかけらを 5 つ集める", unit: "かけら", every: [1.9, 1.2], cap: 2, aim: 0.5, sweep: 0, types: ["front", "back", "left", "right", "up"],
    map: ["...#G#...", ".o#####o.", ".#######.", ".###o###.", ".#######.", ".#######.", ".o#####o.", ".#######.", "...#S#..."] },
  { goal: "pads", name: "装置を動かす", text: "緑の装置の上に、合わせて 4 秒ずつ立つ", unit: "装置", every: [1.7, 1.15], cap: 3, aim: 0.55, sweep: 14, types: ["front", "back", "left", "right", "up", "down"],
    map: ["...#G#...", "#########", "#P#####P#", "###...###", "###...###", "###...###", "#########", "####P####", "...#S#..."] },
  { goal: "crystals", name: "結晶を割らせる", text: "結晶と同じ列に立って弾を誘い、結晶に当てる", unit: "結晶", every: [1.9, 1.25], cap: 3, aim: 0.8, sweep: 0, types: ["front", "back", "left", "right", "front", "back", "left", "right", "up", "down"],
    map: ["...#G#...", ".##X####.", ".#######.", ".######X.", ".#######.", ".X######.", ".#######.", ".####X##.", "...#S#..."] },
];
export const idx = (i, j) => j * W + i;
export const cellAt = (x, y) => idx(Math.max(0, Math.min(W - 1, Math.floor(x))), Math.max(0, Math.min(H - 1, Math.floor(y))));
export function readMap(st) {
  const tile = new Uint8Array(N), floor = new Uint8Array(N), goals = []; let start = 0, gate = 0;
  st.map.forEach((row, r) => [...row].forEach((ch, i) => { const c = idx(i, H - 1 - r); if (ch === ".") return; tile[c] = 1; floor[c] = ch === "X" ? 0 : 1; if (ch === "S") start = c; if (ch === "G") gate = c; if ("oPX".includes(ch)) goals.push({ c, i, j: H - 1 - r, done: false, p: 0 }); }));
  return { tile, floor, goals, start, gate };
}
