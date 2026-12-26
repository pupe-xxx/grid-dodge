// GRID DODGE 3D 試作 v11 の決まりの数字
// 本人 12-24：もっと画期的に変わる床（ドーナツ・サイコロ）・障害物を増やす・1 マスの穴は跳び越えられる・衝撃波を分かりやすく・跳ぶとしゃがむはまだ簡単
// 本人 12-25：急いでも攻撃が追いつく・ほかの床の形も・衝撃波をもっと分かりやすく・緑の道は無し・避けられない時の手。設計は Codex（Vault の design/2026-12-25_立体版v7の設計）
// 長さは「マス」、時間は「秒」、高さ（z）だけは画面の長さ（1 マス＝S）
export const DT = 1 / 60, S = 2.4, SPEED = 1 / 0.35, HP = 5, INVUL = 1.3, EDGE = 0.14, MUZZLE = 1;
export const AIR = 0.74, PEAK = 1.5, BUFFER = 0.14, DUCK_IN = 0.09, DUCK_SPEED = 0.5;
export const GRACE = 0.34;   // 着地が床の端から少し足りなくても、乗れる長さ（1 マスの穴は楽に越えられ、2 マスは越えられない）
export const LOW_TOP = 0.95, RING_TOP = 0.7, HIGH_BOTTOM = 1.42;   // 跳び越える物の上の端（棒と衝撃波・ハンマーの輪）、くぐる物の下の端。人は立って 2.1、しゃがんで 1.25
export const FLAT = 13, SECT = 48, LANES = 5, R0 = 5.1, CUBE = 7;   // 広い床の 1 辺・ドーナツの区切りの数と幅と内側の半径・サイコロの 1 辺
export const BAR = ["low", "high", "wave", "roll"], DUCKS = ["high", "roll", "ceil"];   // DUCKS＝しゃがんでくぐる物
const lane = { warn: 1.3, speed: 6, half: 0.42, max: 4 }, bar = { warn: 1.4, speed: 5.2, max: 4 };
export const T = {
  drill: lane, mega: { warn: 1.8, speed: 5, half: 1.1, max: 1 }, ball: { warn: 1.4, speed: 4.6, half: 0.45, max: 4 },
  low: { ...bar, half: 0.2 }, high: { ...bar, half: 0.24 }, wave: { ...bar, half: 0.22 }, door: { warn: 1.7, speed: 4.4, half: 0.22, max: 1 }, split: { warn: 1.5, speed: 5.2, half: 0.22, max: 1 },
  up: { warn: 1.3, hold: 0.85, max: 2 }, down: { warn: 1.2, rise: 0.1, hold: 0.55, max: 4 },
  bomb: { warn: 1.2, fuse: 1.45, blast: 0.35, reach: 3, max: 4 }, cutter: { warn: 1.3, speed: 3.7, half: 0.45, max: 2 }, sweep: { warn: 1.7, len: 3.35, half: 0.3, max: 1 },
  train: { warn: 0, speed: 2.5, half: 0.75, long: 1.5, max: 1 }, ceil: { half: 0.24, max: 2 },
  belt: { warn: 1.7, speed: 4.4, half: 0.22, max: 1 }, lap: { warn: 1.7, speed: 4.6, half: 0.22, max: 2 }, roll: { warn: 1.6, speed: 3, half: 0.24, max: 3 }, push: { warn: 1.6, out: 1, reach: 2.5, hold: 0.5, back: 0.5, max: 2 },
};
export const RING = { r0: 0.62, r1: 4.4, speed: 4, half: 0.14 };   // ハンマーが落ちた所から走る衝撃の輪（跳ぶ）
export const PLAN = { dt: 0.05, react: 0.5, margin: 0.1, rest: 0.4, max: 7 };
export const MINWARN = { split: 1.4, ball: 1.6, door: 1.6, mega: 1.6 }, WARN = 1.2;   // 予告から届くまでの、難しくても守る下限（秒）
export const JUMP_GAP = 0.95, JUMP_DUCK = 0.7;   // 別々に跳ぶ物の間隔・跳び越えてから、くぐる物が来るまで（跳び始めから 1.05 秒）
export const TWOWAY = ["ball", "door"];   // 逃げ道が 2 本以上ある時だけ出す物（無ければ見送る）。盾は v8 でやめた（本人 12-25）
export const WIDER = { eight: 1.35, bridge: 0.85, cars: 0.9 };   // 床ごとの、攻撃の間隔の倍率
export const TURN_WARN = 2, TURN_REST = 0.8;   // 8 の字：行きの 4 門を抜けて真ん中へ戻ってから、門が反転するまで・反転してから新しい門の攻撃が出るまで
export const EIGHT = 19, BANK = [17, 15], CEIL = [5.5, 9.5], DECK = { x0: 6, w: 5, h: 3, lo: 2.5, hi: 12.5, v: 1, rest: 0.6 };   // 8 の字の 1 辺・渡り橋の床・橋の上の低い天井・動く橋
export const CARS = { n: 5, w: 3, h: 7, H: 11, amp: 2, v: 1, rest: 0.6 }, FLOW = { v: 1.3, n: 13, a: 4, w: 5, stop: 0.5, warn: 1.8, min: 5, more: 2, items: 8 };   // 並走列車（5 台、幅 3×長さ 7、前後に 2 マスずつ動く）・十字の工場（真ん中 5×5 と、長さ 4・幅 5 の腕 4 本。毎秒 1.3 マス流れ、5〜7 秒ごとに向きが変わる。変わる時は stop 秒止まる。本人 12-26：列車と似ていた）
export const SHAKE = { cube: { every: 6.5, min: 4.2 }, eight: { every: 9, min: 5 }, flow: { every: 9, min: 5 } };   // サイコロの全部の面に来る攻撃：目標を 1・3・5・7・9 個こなした時と、この秒数ごと。前の回から min 秒はあける
export const PAD_TIME = 2, BREATH = 1.6, HIGH_ITEM = 0.55, SLIDE = 0.95, SINK_WARN = 1.7, RISE = 0.7, SHIFT = 2.9, SWAP = 1.15, FOLD = 3.2;   // SHIFT＝別の床へ飛ぶ秒数、SWAP＝その途中で床が入れ替わる時、FOLD＝サイコロを組み立てる秒数
export const LEVEL = [["やさしい", -0.15], ["ふつう", 0.6], ["むずかしい", 1.1]];   // 「ふつう」の始めが、v5 で目標を 5 つこなした所と同じくらい
export const pace = (lv, d = 1) => paceAt(Math.min(1.25, LEVEL[d][1] + lv / 14));
export const paceAt = (p) => { const m = (a, b) => a + (b - a) * p; return { p, warn: m(1, 0.76), speed: m(1, 1.25), every: m(2.1, 1.05), bar: m(4.4, 2.6), cap: Math.round(m(2, 5)), floor: m(4.4, 2.8), aim: m(0.5, 0.65), apart: m(0.4, 0.16), spin: m(3.9, 2.7) }; };
// 3 つの遊び方（設計 v13）。試合＝7 つの床を 1 回ずつ。難しさは決めたまま、床の始めに全回復、体力 0 でもこなした目標を残して戻る
// サバイバル＝13 段。目標を進めながら up 秒生き残ると 1 段上がり、体力 0 で drop 段下がる。idle 秒進まないと時計が止まる。床をこなしても回復しない
export const MATCH = { hp: [7, 6, 5], heal: [9, 2, 0], again: [false, false, true], time: [220, 250, 300], miss: [4, 6, 8] }, SURV = { hp: 5, max: 13, up: 45, idle: 20, drop: 2 }, DOWN = 2, BACK_INV = 2;
export const rankP = (k) => 0.1 + (k - 1) * 0.11;
// 棒の組。同じ所から続けて来る。進むと長い組が混ざる。衝撃波はいつも 1 本目で、後ろに黄色い物を続けない（見分けるため）
export const COMBO = [[["low"], ["high"], ["wave"]], [["low", "high"], ["high", "low"], ["wave", "high"], ["low", "low"]], [["low", "low", "high"], ["high", "low", "low"], ["wave", "high", "high"], ["low", "high", "low", "high"], ["high", "low", "high"], ["wave", "high"]]];
export const beat = (a, b, tight) => (a === "high" ? (b === "high" ? 0.62 : 0.74) : b === "high" ? 0.8 : 1.02) + (1 - tight) * 0.16;   // 前の棒から次の棒までの秒
// 攻撃の役割：here＝今居る所から動かす、path＝このまま進むと通る所、gate＝目標の手前。10 組ごとに 3・4・3 で混ぜる
export const ROLE = { here: ["up", "bomb", "down", "sweep"], path: ["drill", "ball", "cutter", "mega"], gate: ["door"] }, DECKCARDS = ["here", "here", "here", "path", "path", "path", "path", "gate", "gate", "gate"];
// 出てくる順。10 秒ほどで 1 種類ずつ増える
export const ORDER = { flat: ["drill", "up", "bomb", "door", "cutter", "sweep", "ball", "down", "mega"], ring: ["ball", "up", "door", "drill", "bomb", "down", "cutter"], cube: ["drill", "bomb", "cutter", "door", "sweep", "up", "ball", "down"], eight: ["drill", "bomb", "door", "up", "ball", "cutter", "down"], bridge: ["drill", "bomb", "ball", "up", "down", "door"], flow: ["drill", "bomb", "ball", "up", "door", "cutter", "down", "sweep"], cars: ["ball", "drill", "mega", "door"] };
// 当たった時の違い（本人 12-26：とげの棒と衝撃波の違いが無い）：とげの棒＝体力が 2 減る。黄色い波（衝撃波・ハンマーの輪）＝体力は減らず、波の向きへ 2 マス飛ばされる（床が無ければ落ちる）
export const HURT = { low: 2 }, TOSS = 2.8, LEAD = 0.35;   // LEAD＝床の組み替えが終わる何秒前から、1 発目の予告を始めるか
export const NAME = { drill: "ドリル", mega: "大ドリル", ball: "鉄球", low: "とげの棒", high: "くぐる壁", wave: "衝撃波", door: "穴あき壁", split: "左右で違う壁", up: "ハンマー", down: "槍", bomb: "爆弾", cutter: "走る丸のこ", sweep: "回る腕", train: "貨車", ceil: "低い天井", belt: "取り巻く輪", lap: "輪を回る棒", roll: "検品ローラー", push: "荷押し板", none: "なし", fall: "落ちた" };
