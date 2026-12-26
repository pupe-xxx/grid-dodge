// 床の形と目標。1 つの遊びの中で、広い床・ドーナツ・8 の字・渡り橋・サイコロと、止まらずに移っていく
import { Surface, BRIDGE, TRAINS, DX, DY } from "./surface.js";
import { rng } from "./rng.js";
import { FLAT, SECT, LANES, EIGHT, BANK, DECK, CARS, FLOW } from "./rules.js";
export const STAGE = { flat: "広い床", ring: "ドーナツ", eight: "8 の字の交差点", bridge: "動く渡り橋", cube: "サイコロ", flow: "十字の工場", cars: "並走列車" };
export const GOAL = {
  collect: { name: "かけらを集める", text: "緑のかけらを集める。すき間は跳んで越える", unit: "かけら" }, light: { name: "マスを光らせる", text: "緑の印のマスを、全部踏んで光らせる", unit: "マス" },
  pads: { name: "装置を動かす", text: "緑の装置の上に、合わせて 2 秒ずつ立つ", unit: "装置" }, carry: { name: "電池を運ぶ", text: "電池を 1 つずつ、緑の台へ運ぶ", unit: "電池" },
  shoot: { name: "真ん中の機械を壊す", text: "床が後ろから削れていく。止まらずに回り、電池を拾って砲台へ", unit: "命中" },
  loops: { name: "8 の字を往復", text: "行きは 4 つ、折り返して 2 つ。緑の門を順に抜けよう", unit: "門" },
  relay: { name: "岸の奥の装置を点ける", text: "緑に光る装置を、橋で渡りながら 4 つ点ける", unit: "装置" },
  dodge: { name: "よける", text: "よけ方をためす", unit: "回" },
  lamps: { name: "6 つの面を光らせる", text: "緑のマスを全部踏んで光らせる", unit: "マス" },
};
// 床ごとに言い方だけ変える目標
export const GOALX = { flow: { name: "流れて来る荷物を取る", text: "真ん中で踏ん張り、流れて来る緑の荷物を 8 つ取る。流れの向きは変わる", unit: "荷物" }, cars: { name: "列車のランプを点ける", text: "すれ違う列車を跳び移って、緑のランプを全部踏む", unit: "ランプ" } };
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
  { goal: "dodge", plain: true, map: grid(() => "#") },   // 練習用：穴も目標も無い、まっ平らな床（本人 12-26：簡単な普通のマップ）
];
export const PLAIN = MAPS.length - 1;
// サイコロの 6 つの面の床（穴は跳べる幅）。L 光らせるマス
const FACE = [
  ["#######", "#L#####", "##.#.##", "#######", "##.#.##", "#####L#", "#######"], ["#######", "##.####", "#L.#L##", "#######", "##..###", "#######", "#######"], ["#######", "####.##", "##L#.##", "#.#####", "#.##L##", "#######", "#######"],
  ["#######", "#L...##", "#######", "#######", "#######", "##...L#", "#######"], ["#######", "#.###.#", "#.#L#.#", "#######", "#.#L#.#", "#.###.#", "#######"], ["#######", "##.#.##", "#L#####", "##.#.##", "####L##", "##.#.##", "#######"],
];
const CRACK = [7, 19, 31, 43];   // ドーナツの割れ目（跳んで越える）
// 8 の字：幅 3 の四角い輪を 2 つ、斜めに重ねる。真ん中の 3×3 が共通の交差点（i・j は左下からの番号、真ん中は 9）
const E0 = (EIGHT - 1) / 2, inRing = (x, y) => x >= -9 && x <= 1 && y >= -1 && y <= 9 && !(x >= -6 && x <= -2 && y >= 2 && y <= 6), eight = (i, j) => { const x = i - E0, y = j - E0, a = inRing(x, y), b = inRing(-x, -y); return (a && !(x === -4 && y >= 7)) || (b && !(x >= 7 && y === -4)); };
export const GATES = [[[[-1, 4], [0, 4], [1, 4]], [[-9, 4], [-8, 4], [-7, 4]]], [[[4, -1], [4, 0], [4, 1]], [[4, -9], [4, -8], [4, -7]]]].map((R) => R.map((G) => G.map(([x, y]) => [x + E0, y + E0])));   // 渡り橋の装置：[岸（0＝手前・1＝向こう）, 何番目の出っ張り]。岸ごとに 2 つ続けて点けてから渡る（橋の往復だけにしない）
export const DEVICE = [[1, 0], [1, 2], [0, 2], [0, 0]];   // 形の並び。点ける順番は deviceOrder
// 装置を点ける順番は、遊ぶたびに変わる（本人 12-25）。手前の岸から始めて橋を渡る回数が 2〜3 回になる並びだけを使う（1 回だと橋を使わず、4 回だと毎回ただの往復になる）
const crossings = (o) => o.reduce(([at, n], k) => [DEVICE[k][0], n + (DEVICE[k][0] !== at)], [0, 0])[1];
export const deviceOrder = (r) => { for (;;) { const o = r.shuffle([0, 1, 2, 3]), n = crossings(o); if (n === 2 || n === 3) return o; } };
// 左の輪・右の輪の門（通路の幅 3 マスずつ）
export const GDIR = [2, 3, 0, 1];   // 行きに門を通る向き（0 右・1 左・2 奥・3 手前）。1 筆の 8 の字の向き。帰りは全部逆（^ 1）
// 1 筆の 8 の字：真ん中 → 奥 → 左 → 手前 → 右へまっすぐ → 手前 → 左 → 奥 → 真ん中。s＝たどった長さ（マス）、GATE_S＝門の場所
export const ROUTE = [[0, 0], [0, 8], [-8, 8], [-8, 0], [8, 0], [8, -8], [0, -8], [0, 0]], LOOP = 64, GATE_S = [4, 20, 36, 52];
export const routeAt = (s) => { let u = Math.max(0, Math.min(LOOP, s)); for (let k = 1; k < ROUTE.length; k++) { const [a, b] = ROUTE[k - 1], [c, d] = ROUTE[k], l = Math.abs(c - a) + Math.abs(d - b); if (u <= l || k === ROUTE.length - 1) return { x: a + ((c - a) * u) / l, y: b + ((d - b) * u) / l, vx: Math.sign(c - a), vy: Math.sign(d - b) }; u -= l; } };
export const routeS = (x, y, lo, hi) => { let b = lo, w = 1e9; for (let s = lo; s <= hi + 1e-6; s += 0.25) { const q = routeAt(s), d = Math.hypot(q.x - x, q.y - y); if (d < w - 1e-6) { w = d; b = s; } } return [b, w]; };   // 今いる所は、道の何マス目に一番近いか（lo〜hi の間で）
// 門ごとに、奥から来る物。GATEMODE は通り道の列（0＝入る人の右 → 2＝左）ごとの避け方
export const GATEKIND = ["low", "split", "high", "split"], GATEMODE = [null, ["high", "high", "low"], null, ["high", "low", "low"]];
export const HUB = [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((x) => [x + E0, y + E0]));
// 8 の字の通路：[1 列目の 3 マス, 向き, 長さ]。棒や壁はこの上を走る
export const HALLS = [[-9, -7, -1, 9, 1], [-9, 1, 7, 9, 0], [-1, 1, -9, 9, 1], [-9, 9, -1, 1, 0], [7, 9, -9, 1, 1], [-1, 9, -9, -7, 0]].map(([a, b, c, d, v]) => ({ x0: a + E0, x1: b + E0, y0: c + E0, y1: d + E0, v }));
export function load(kind, k = 0) {
  const sf = kind === "eight" ? new Surface("flat", EIGHT, EIGHT) : kind === "bridge" ? new Surface("flat", ...BANK) : kind === "flow" ? new Surface("flat", FLOW.n, FLOW.n) : kind === "cars" ? new Surface("flat", CARS.n * (CARS.w + 1) - 1, CARS.H) : new Surface(kind), solid = new Uint8Array(sf.N), L = {}, put = (ch, c) => (L[ch] ??= []).push(c);
  if (kind === "flat") MAPS[k].map.forEach((row, r) => [...row].forEach((ch, i) => { if (ch === ".") return; const c = sf.c(0, i, FLAT - 1 - r); solid[c] = 1; put(ch, c); }));
  if (kind === "ring") for (let i = 0; i < SECT; i++) for (let j = 0; j < LANES; j++) if (!CRACK.includes(i)) solid[sf.c(0, i, j)] = 1;
  if (kind === "eight") for (let i = 0; i < EIGHT; i++) for (let j = 0; j < EIGHT; j++) if (eight(i, j)) solid[sf.c(0, i, j)] = 1;
  if (kind === "bridge") { sf.decks = BRIDGE; for (let i = 0; i < BANK[0]; i++) for (let j = 0; j < BANK[1]; j++) { const e = i < DECK.x0 ? DECK.x0 - 1 - i : i - DECK.x0 - DECK.w; if (e >= 0 && (e < 3 || j % 5 > 0 && j % 5 < 4)) solid[sf.c(0, i, j)] = 1; } }   // 岸は幅 3、外側に 3×3 の出っ張りが 3 つずつ
  if (kind === "flow") { sf.flow = true; const mid = (v) => v >= FLOW.a && v < FLOW.a + FLOW.w; for (let j = 0; j < FLOW.n; j++) for (let i = 0; i < FLOW.n; i++) if (mid(i) || mid(j)) solid[sf.c(0, i, j)] = 1; }
  if (kind === "cars") sf.decks = TRAINS;
  if (kind === "cube") FACE.forEach((m, f) => m.forEach((row, r) => [...row].forEach((ch, i) => { if (ch === ".") return; const c = sf.c(f, i, m.length - 1 - r); solid[c] = 1; put(ch, c); })));
  return { sf, solid, L };
}
const item = (c, high = false) => ({ c, high, done: false, p: 0 });
// 目標の一覧。cells＝どれを踏んでもよいマス。loops は 8 の字の門（行き 4・折り返して 2。順番どおり）、relay は岸から岸へ渡った回数（game.js が数える）
export function goals(kind, k, L, sf, r = rng(1, 20)) {   // [目標の種類, 目標の一覧, 台]
  const C = (G) => G.map(([i, j]) => sf.c(0, i, j));
  if (kind === "flat") { const g = MAPS[k].goal, q = { collect: "oO", light: "L", pads: "P", carry: "C", dodge: "" }[g]; return [g, [...q].flatMap((ch) => (L[ch] || []).map((c) => item(c, ch === "O"))), L.D ? L.D[0] : -1]; }
  if (kind === "ring") return ["shoot", [0, 1, 2].map(() => item(-1)), -1];
  if (kind === "eight") { const F = GATES.flat(), one = (k, leg) => { const G = F[k], d = GDIR[k] ^ leg, at = (n) => C(G.map(([x, y]) => [x + DX[d] * n, y + DY[d] * n])); return { ...item(C(G)[1]), k, leg, cells: C(G), d, st: 0, x: G[1][0] + 0.5, y: G[1][1] + 0.5, front: at(-2), exit: at(1) }; }; return ["loops", [...[0, 1, 2, 3].map((k) => one(k, 0)), ...[3, 2].map((k) => one(k, 1))], -1]; }   // 行きの 4 門、帰りの 2 門（逆の順・逆の向き。往復 8 門は「長い」：本人 12-25）。front＝入口の手前、exit＝出口。st＝1 なら、正しい入口から入った
  if (kind === "bridge") return ["relay", deviceOrder(r).map((n) => { const [s, k] = DEVICE[n]; return { ...item(sf.c(0, s ? BANK[0] - 1 : 0, 2 + k * 5)), side: s, n }; }), -1];
  if (kind === "flow") return ["collect", [...Array(FLOW.items).keys()].map(() => ({ ...item(-1), ride: true, x: 0, y: 0, gone: -9 })), -1];   // 荷物はベルトに乗って来る（game.js の rideStep）
  if (kind === "cars") return ["light", [[1, 1, 3], [2, 1, 1], [2, 1, 5], [3, 1, 1], [3, 1, 5], [4, 1, 1], [4, 1, 5]].map(([k, i, r]) => item(sf.N + k * sf.dn + r * CARS.w + i)), -1];
  return ["lamps", L.L.map((c) => item(c)), -1];
}
// 順番：始めの 7 つで全部の形を見せ、その後も広い床をはさみながら回す
export const RUN = [["flat", 0], ["flow", 0], ["ring", 0], ["eight", 0], ["bridge", 0], ["cars", 0], ["cube", 0], ["flat", 2], ["ring", 0], ["flow", 0], ["eight", 0], ["flat", 3], ["cars", 0], ["bridge", 0], ["flat", 1], ["cube", 0], ["flat", 4], ["flow", 0], ["eight", 0], ["flat", 5], ["cars", 0], ["ring", 0], ["flat", 6], ["bridge", 0], ["cube", 0], ["flat", 7]];
// 十字の工場の、流れの予定：始めは t1 より前から流れていて、5〜7 秒ごとに別の向きへ。2 回に 1 回以上は、縦と横が入れ替わる
export function schedule(r, t1) { let t = t1 - 9, d = r.int(4), turn = 0; const L = [{ t, d }]; t = t1 + FLOW.min + r() * FLOW.more; for (let k = 0; k < 600; k++) { const side = turn > 0 || r() < 0.65; d = side ? ((d >> 1) ^ 1) * 2 + r.int(2) : d ^ 1; turn = side ? 0 : 1; L.push({ t, d }); t += FLOW.min + r() * FLOW.more; } return L; }
// ---- 遊び方ごとの床の並び（設計 v13 の 2・7）
const KINDS = ["flat", "flow", "ring", "eight", "bridge", "cars", "cube"], apart = (L) => L.every((k, i) => !i || !((k === "eight" && L[i - 1] === "bridge") || (k === "bridge" && L[i - 1] === "eight")));   // 往復する 2 つの床は続けない
const flatMap = (r, not) => r.pick(MAPS.map((m, k) => [m.goal, k]).filter(([g, k]) => g !== not && k !== PLAIN))[1], withMap = (r, L, not) => L.map((k) => [k, k === "flat" ? flatMap(r, not) : 0]);
// 試合：7 つを 1 回ずつ。始めは広い床か工場、終わりはサイコロかドーナツ、間はくじ。初めての試合だけ、広い床の「かけら集め」から
export function drawMatch(r, first = false, not = "") { for (;;) { const a = first ? "flat" : r.pick(["flat", "flow"]), z = r.pick(["cube", "ring"]), L = [a, ...r.shuffle(KINDS.filter((k) => k !== a && k !== z)), z]; if (!apart(L)) continue; const R = withMap(r, L, not); if (first) R[0][1] = 0; return R; } }
// サバイバル：7 つを一巡するごとに引き直す。境目でも同じ床を続けない
export function drawBag(r, prev = "") { for (;;) { const L = r.shuffle(KINDS); if (L[0] !== prev && apart([prev, ...L])) return withMap(r, L, ""); } }
