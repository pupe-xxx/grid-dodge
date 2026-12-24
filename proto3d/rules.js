// GRID DODGE 3D 試作 v2 の決まりの数字（設計：Codex の設計書 12-24。Vault の grid-dodge/design/3D試作v2）。
// 長さは「マス」、時間は「秒」。盤は横 5（i：左→右）・奥行き 7（j：手前→奥）。位置 (x, y) も同じ向き。
export const W = 5, H = 7, N = W * H;
export const DT = 1 / 60;            // 遊びの計算は毎秒 60 回に固定（同じ種・同じ操作なら同じ結果）
export const SPEED = 2.5;            // 歩く速さ
export const HOP = 0.11;               // 1 マスずつ動く形（比べる用。?walk=step）：1 マスにかかる時間。2D の実験場（MOVE）と同じ
export const TIME = 75, HP = 3, INVUL = 1.0;
export const EDGE = 0.14;            // 足元の中心は、床の縁からこれだけ内側まで
export const MUZZLE = 0.7;           // 発射口：盤の縁からの距離
export const T = {
  front: { warn: 1.15, speed: 5.0, max: 1 },
  back: { warn: 1.35, speed: 4.5, max: 1 },
  left: { warn: 1.10, speed: 5.0, max: 1 },
  right: { warn: 1.10, speed: 5.0, max: 1 },
  up: { warn: 1.20, hold: 0.25, max: 2 },
  down: { warn: 1.15, rise: 0.10, hold: 0.55, max: 2 },
  sweep: { warn: 1.40, hold: 0.16, gap: 0.65, gapLast: 0.55, max: 1 },
};
export const TYPES = ["front", "back", "left", "right", "up", "down"];
export const ITEM_LIFE = 4, ITEM_TIMES = [17, 32, 47, 62];
export const PLAN = { dt: 0.05, react: 0.30, margin: 0.10, rest: 0.40 };   // 逃げ道の計算：刻み・気付くまで・前後の余裕・終わった後に立てる時間
export const cap = (t) => (t < 15 ? 1 : t < 25 ? 2 : 3);                   // 同時に出す攻撃の数（掃引は 1 つと数える）
export const idx = (i, j) => j * W + i;
// 足元の中心がいるマス。境目は右・奥のマスに属する（どこにも属さない所を作らない）
export const cellAt = (x, y) => idx(Math.max(0, Math.min(W - 1, Math.floor(x))), Math.max(0, Math.min(H - 1, Math.floor(y))));
