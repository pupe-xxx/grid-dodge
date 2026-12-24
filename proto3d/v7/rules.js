// GRID DODGE 3D 試作 v7 の決まりの数字
// 本人 12-24：もっと画期的に変わる床（ドーナツ・サイコロ）・障害物を増やす・1 マスの穴は跳び越えられる・衝撃波を分かりやすく・跳ぶとしゃがむはまだ簡単
// 本人 12-25：急いでも攻撃が追いつく・ほかの床の形も・衝撃波をもっと分かりやすく・緑の道は無し・避けられない時の手。設計は Codex（Vault の design/2026-12-25_立体版v7の設計）
// 長さは「マス」、時間は「秒」、高さ（z）だけは画面の長さ（1 マス＝S）
export const DT = 1 / 60, S = 2.4, SPEED = 1 / 0.35, HP = 5, INVUL = 1.3, EDGE = 0.14, MUZZLE = 1;
export const AIR = 0.74, PEAK = 1.5, BUFFER = 0.14, DUCK_IN = 0.09, DUCK_SPEED = 0.5;
export const GRACE = 0.34;   // 着地が床の端から少し足りなくても、乗れる長さ（1 マスの穴は楽に越えられ、2 マスは越えられない）
export const LOW_TOP = 0.95, RING_TOP = 0.7, HIGH_BOTTOM = 1.42;   // 跳び越える物の上の端（棒と衝撃波・ハンマーの輪）、くぐる物の下の端。人は立って 2.1、しゃがんで 1.25
export const FLAT = 13, SECT = 48, LANES = 5, R0 = 5.1, CUBE = 7;   // 広い床の 1 辺・ドーナツの区切りの数と幅と内側の半径・サイコロの 1 辺
export const BAR = ["low", "high", "wave"];
const lane = { warn: 1.3, speed: 6, half: 0.42, max: 4 }, bar = { warn: 1.4, speed: 5.2, max: 4 };
export const T = {
  drill: lane, mega: { warn: 1.8, speed: 5, half: 1.1, max: 1 }, ball: { warn: 1.4, speed: 4.6, half: 0.45, max: 4 },
  low: { ...bar, half: 0.2 }, high: { ...bar, half: 0.24 }, wave: { ...bar, half: 0.22 }, door: { warn: 1.7, speed: 4.4, half: 0.22, max: 1 },
  up: { warn: 1.3, hold: 0.85, max: 2 }, down: { warn: 1.2, rise: 0.1, hold: 0.55, max: 4 },
  bomb: { warn: 1.2, fuse: 1.45, blast: 0.35, reach: 3, max: 4 }, cutter: { warn: 1.3, speed: 3.7, half: 0.45, max: 2 }, sweep: { warn: 1.7, len: 3.35, half: 0.3, max: 1 },
  train: { warn: 0, speed: 2.5, half: 0.75, long: 1.5, max: 1 }, ceil: { half: 0.24, max: 2 },
};
export const RING = { r0: 0.62, r1: 3.4, speed: 4, half: 0.14 };   // ハンマーが落ちた所から走る衝撃の輪（跳ぶ）
export const PLAN = { dt: 0.05, react: 0.5, margin: 0.1, rest: 0.4, max: 7 };
export const MINWARN = { ball: 1.6, door: 1.6, mega: 1.6 }, WARN = 1.2;   // 予告から届くまでの、難しくても守る下限（秒）
export const JUMP_GAP = 0.95, JUMP_DUCK = 0.7;   // 別々に跳ぶ物の間隔・跳び越えてから、くぐる物が来るまで（跳び始めから 1.05 秒）
export const SHIELD = { time: 0.8, refill: 2 }, SHIELDED = ["ball", "door"];   // 緊急の盾：効く長さ・もう 1 枚もらえるまでの目標の数。効くのは鉄球の列と穴あき壁だけ
export const EIGHT = 19, BANK = [11, 15], CEIL = [5.5, 9.5], DECK = { x0: 3, w: 5, h: 3, lo: 2.5, hi: 12.5, v: 1, rest: 0.6 };   // 8 の字の 1 辺・渡り橋の床・橋の上の低い天井・動く橋
export const PAD_TIME = 2, BREATH = 1.6, HIGH_ITEM = 0.55, SLIDE = 0.95, SINK_WARN = 1.7, RISE = 0.7, SHIFT = 2.9, SWAP = 1.15, FOLD = 3.2;   // SHIFT＝別の床へ飛ぶ秒数、SWAP＝その途中で床が入れ替わる時、FOLD＝サイコロを組み立てる秒数
export const LEVEL = [["やさしい", 0], ["ふつう", 0.4], ["むずかしい", 0.8]];   // 「ふつう」の始めが、v5 で目標を 5 つこなした所と同じくらい
export const pace = (lv, d = 1) => { const p = Math.min(1.15, LEVEL[d][1] + lv / 14), m = (a, b) => a + (b - a) * p; return { p, warn: m(1, 0.76), speed: m(1, 1.25), every: m(2.1, 1.05), bar: m(4.4, 2.6), cap: Math.round(m(2, 5)), floor: m(4.4, 2.8), aim: m(0.5, 0.65), apart: m(0.4, 0.16), spin: m(3.9, 2.7) }; };
// 棒の組。同じ所から続けて来る。進むと長い組が混ざる。衝撃波はいつも 1 本目で、後ろに黄色い物を続けない（見分けるため）
export const COMBO = [[["low"], ["high"], ["wave"]], [["low", "high"], ["high", "low"], ["wave", "high"], ["low", "low"]], [["low", "low", "high"], ["high", "low", "low"], ["wave", "high", "high"], ["low", "high", "low", "high"], ["high", "low", "high"], ["wave", "high"]]];
export const beat = (a, b, tight) => (a === "high" ? (b === "high" ? 0.62 : 0.74) : b === "high" ? 0.8 : 1.02) + (1 - tight) * 0.16;   // 前の棒から次の棒までの秒
// 攻撃の役割：here＝今居る所から動かす、path＝このまま進むと通る所、gate＝目標の手前。10 組ごとに 3・4・3 で混ぜる
export const ROLE = { here: ["up", "bomb", "down", "sweep"], path: ["drill", "ball", "cutter", "mega"], gate: ["door"] }, DECKCARDS = ["here", "here", "here", "path", "path", "path", "path", "gate", "gate", "gate"];
// 出てくる順。10 秒ほどで 1 種類ずつ増える
export const ORDER = { flat: ["drill", "up", "bomb", "door", "cutter", "sweep", "ball", "down", "mega"], ring: ["ball", "up", "door", "drill", "bomb", "down", "cutter"], cube: ["drill", "bomb", "cutter", "door", "sweep", "up", "ball", "down"], eight: ["drill", "bomb", "door", "up", "ball", "cutter", "down"], bridge: ["drill", "bomb", "ball", "up", "down"] };
export const NAME = { drill: "ドリル", mega: "大ドリル", ball: "鉄球", low: "とげの棒", high: "くぐる壁", wave: "衝撃波", door: "穴あき壁", up: "ハンマー", down: "槍", bomb: "爆弾", cutter: "走る丸のこ", sweep: "回る腕", train: "貨車", ceil: "低い天井", fall: "落ちた" };
