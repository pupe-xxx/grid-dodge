// 遊び方の画面：始め（試合・サバイバル・練習）・結果・自己ベスト。遊びの計算は game.js、つなぎは main.js
import { NAME, LEVEL, MATCH, SURV } from "./rules.js";
import { STAGE, GOAL, GOALX, MAPS, PLAIN } from "./stages.js";
const $ = (id) => document.getElementById(id);
export const clockOf = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`, span = (s) => `${Math.floor(s / 60)} 分 ${String(Math.floor(s % 60)).padStart(2, "0")} 秒`;
// 練習の障害物。よけ方が同じ物をまとめて並べる。[種類, 出す床, 一言]
export const BOOK = [
  ["跳ぶ", "y", [["low", "flat", "当たると体力が 2 減る。足もとに来る前に跳ぶ"], ["wave", "flat", "体力は減らないが、2 マス飛ばされる。跳び越える"]]],
  ["しゃがむ", "v", [["high", "flat", "紫の壁が通り過ぎるまでしゃがむ"], ["ceil", "bridge", "橋の上の低い天井を、しゃがんだまま通る"], ["roll", "flat", "ゆっくり来るローラーの下をくぐる"]]],
  ["通り道から離れる", "o", [["drill", "flat", "予告の直線から横へ逃げる"], ["mega", "flat", "太いドリル。早めに大きく離れる"], ["ball", "flat", "転がって来る道を見て、横へ逃げる"], ["cutter", "flat", "刃が走る線から離れる。曲がって来る"], ["push", "cars", "板が伸びて来る先から逃げる"], ["train", "eight", "踏切が光ったら、貨車が交差点を横切る"]]],
  ["危ない範囲から出る", "o", [["down", "flat", "印の付いた床からすぐ離れる"], ["bomb", "flat", "十字に燃える。まっすぐの線から外れる"], ["sweep", "flat", "回る腕の届かない所へ。跳ぶ・くぐるも効く"], ["up", "flat", "落ちる所を離れ、広がる輪を跳ぶ。輪に当たると外へ飛ばされる"]]],
  ["よけ方を選ぶ", "g", [["door", "flat", "白い枠の空いた所に合わせて通り抜ける"], ["split", "flat", "左右で違う壁。自分の側が黄なら跳ぶ、紫ならしゃがむ"], ["belt", "cube", "面を回って来る輪。黄なら跳ぶ、紫ならしゃがむ"], ["lap", "eight", "輪の通路を回る棒。黄なら跳ぶ、紫ならしゃがむ"]]],
];
export const TIP = Object.fromEntries(BOOK.flatMap(([, , L]) => L.map(([k, , t]) => [k, t])));
const FLOORS = [["flat", 0], ["flat", 1], ["flat", 2], ["flat", 3], ["flow", 0], ["ring", 0], ["eight", 0], ["bridge", 0], ["cars", 0], ["cube", 0]];
export const floorName = (k, m) => (k === "flat" ? `広い床：${GOAL[MAPS[m].goal].name}` : STAGE[k]);
const goalText = (k, m) => (GOALX[k] || GOAL[k === "flat" ? MAPS[m].goal : { ring: "shoot", eight: "loops", bridge: "relay", cube: "lamps" }[k]])?.text || "";   // その床で、何をすれば終わるか
// ---- 自己ベスト（この端末の中だけ）
const KEY = "gd3rec2"; export const rec = (() => { try { return { m: [], plays: 0, last: "", s: null, rank: 0, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return { m: [], plays: 0, last: "", s: null, rank: 0 }; } })();
const keepRec = () => { try { localStorage.setItem(KEY, JSON.stringify(rec)); } catch { /* 覚えないだけ */ } };
const MEDAL = ["", "銅", "銀", "金"];
export function judge(level, q) { const fast = q.t <= MATCH.time[level], neat = q.miss <= MATCH.miss[level]; return { fast, neat, medal: q.backs ? 1 : fast || neat ? 3 : 2 }; }
// サバイバル：復帰せずに 1 床を丸ごと突破した最高の段と、その段以上で続けて突破した数
export function climbed(floors) { const top = Math.max(0, ...floors.filter((f) => !f.backs).map((f) => f.rank)); let run = 0, best = 0; for (const f of floors) { run = !f.backs && f.rank >= top ? run + 1 : 0; best = Math.max(best, run); } return { top, run: top ? best : 0 }; }
const worst = (by) => Object.entries(by).filter(([k]) => k !== "fall").sort((a, b) => b[1] - a[1])[0]?.[0] || "";
const row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
const rowsOf = (L, sv) => `<details><summary>床ごとの結果</summary><table><tr><th>床</th>${sv ? "<th>段</th>" : ""}<th>時間</th><th>当たり</th><th>落下</th><th>復帰</th></tr>${L.map((f) => `<tr><td>${floorName(f.stage, f.map)}</td>${sv ? `<td>${f.rank}</td>` : ""}<td>${clockOf(f.t)}</td><td>${f.hits}</td><td>${f.falls}</td><td>${f.backs}</td></tr>`).join("")}</table></details>`;
export function resultMatch(game, level) {
  const q = { t: game.clock, hits: game.stat.hits - game.stat.falls, falls: game.stat.falls, backs: game.stat.backs || 0 }; q.miss = q.hits + q.falls; const J = judge(level, q), old = rec.m[level], d = old ? q.t - old.t : 0, bad = worst(game.stat.hitBy);
  const next = J.medal === 1 ? `復帰を 0 回にすると銀（今回 ${q.backs} 回）` : J.fast && J.neat ? "速さも正確さも達成！" : [!J.fast && `あと ${Math.ceil(q.t - MATCH.time[level])} 秒速い`, !J.neat && `あと ${q.miss - MATCH.miss[level]} 回ミスを減らす`].filter(Boolean).join("か、") + (J.medal === 2 ? "と金" : "と両方達成");
  if (game.route.length < 7) void 0; else if (!old || J.medal > old.medal || (J.medal === old.medal && q.t < old.t)) rec.m[level] = { t: Math.min(q.t, old?.t ?? 1e9), medal: Math.max(J.medal, old?.medal || 0), miss: Math.min(q.miss, old?.miss ?? 1e9) }; else { old.t = Math.min(old.t, q.t); old.miss = Math.min(old.miss, q.miss); } rec.plays++; rec.last = GOAL[MAPS[(game.route.find(([k]) => k === "flat") || [0, 0])[1]].goal] ? MAPS[(game.route.find(([k]) => k === "flat") || [0, 0])[1]].goal : ""; if (game.route.length > 6) keepRec();
  $("resH").innerHTML = `全 ${game.route.length} ステージ クリア！<i class="medal m${J.medal}">${MEDAL[J.medal]}</i>`; $("resS").innerHTML = `${LEVEL[level][0]}　<b>${span(q.t)}</b>${old ? `<em class="${d < 0 ? "up" : ""}">${d < 0 ? `自己ベスト更新　−${Math.ceil(-d)} 秒` : `自己ベストまで ${Math.ceil(d)} 秒`}</em>` : `<em class="up">初めての記録</em>`}`;
  $("resD").innerHTML = row("当たり", `${q.hits} 回`) + row("落下", `${q.falls} 回`) + row("復帰", `${q.backs} 回`); $("resM").innerHTML = `<span class="${J.fast ? "on" : ""}">${J.fast ? "✓" : "・"} 速さ（${clockOf(MATCH.time[level])} 以内）</span><span class="${J.neat ? "on" : ""}">${J.neat ? "✓" : "・"} 正確さ（当たりと落下が ${MATCH.miss[level]} 回以下）</span><p>${next}</p>`; $("resT").innerHTML = rowsOf(game.floors);
  $("resA").textContent = "もう一度遊ぶ"; return { bad, text: `GRID DODGE 試合・${LEVEL[level][0]}：${MEDAL[J.medal]}\n${span(q.t)}・当たり ${q.hits}・落下 ${q.falls}・復帰 ${q.backs}` };
}
export function resultSurv(game) {
  const C = climbed(game.floors), old = rec.s, up = C.top && (!old || C.top > old.top || (C.top === old.top && C.run > old.run)), bad = worst(game.stat.hitBy); if (up) rec.s = C; rec.rank = game.rank; keepRec();
  $("resH").innerHTML = C.top ? `最高突破 ${C.top} 段${up ? `<i class="medal m3">更新</i>` : ""}` : "今回の記録は無し"; $("resS").innerHTML = C.top ? `${C.top} 段以上を、復帰せずに続けて <b>${C.run} 床</b>${!up && old ? `<em>自己ベスト ${old.top} 段・${old.run} 床</em>` : ""}` : "復帰せずに 1 つの床を最後まで終えると、その時の段が記録になる";
  $("resD").innerHTML = row("こなした床", `${game.floors.length} 床`) + row("遊んだ時間", span(game.clock)) + row("復帰", `${game.stat.backs || 0} 回`); $("resM").innerHTML = `<p>終えた時の段：${game.rank} 段${bad ? `　苦手な物：${NAME[bad]}` : ""}</p>`; $("resT").innerHTML = game.floors.length ? rowsOf(game.floors, true) : "";
  $("resA").textContent = `${game.rank} 段から続ける`; return { bad, text: `GRID DODGE サバイバル：最高突破 ${C.top} 段・連続 ${C.run} 床\n${game.floors.length} 床・${span(game.clock)}・復帰 ${game.stat.backs || 0}` };
}
// ---- 始めの画面・段選び・練習の一覧。start({ rule, level, rank, only, route }) で遊び始める
export function wireMenus({ card, start }) {
  const best = (k) => { const q = rec.m[k]; return q ? `<i class="medal m${q.medal}">${MEDAL[q.medal]}</i>${clockOf(q.t)}` : ""; }, HOW = ["攻撃が少なめ<br>床ごとに全回復", "床ごとに<br>2 回復", "回復なし<br>やられたら床の<br>最初から"]; let rank = rec.rank || 1, atk = true;
  const title = () => { document.querySelectorAll("[data-match]").forEach((b) => (b.innerHTML = `<b>${LEVEL[+b.dataset.match][0]}</b><small>体力 ${MATCH.hp[+b.dataset.match]}</small><small class="how">${HOW[+b.dataset.match]}</small><small>${best(+b.dataset.match)}</small>`)); $("bestS").innerHTML = rec.s ? `自己ベスト ${rec.s.top} 段・続けて ${rec.s.run} 床` : "どこまで難しくしても続けられるか"; };
  const ranks = () => { $("rankN").textContent = `${rank} 段`; document.querySelectorAll("[data-dan]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.dan === rank))); $("rankM").disabled = rank <= 1; $("rankP").disabled = rank >= SURV.max; const l = $("rankL"); l.hidden = !rec.rank; l.textContent = `前回の続き（${rec.rank} 段）`; };
  $("floorsL").innerHTML = FLOORS.map(([k, m], n) => `<button type="button" data-floor="${n}"><b>${floorName(k, m)}</b><small>${goalText(k, m)}</small></button>`).join(""); $("bookL").innerHTML = BOOK.map(([t, c, L]) => `<h3 class="${c}">${t}</h3><div class="book">${L.map(([k, , s]) => `<button type="button" data-only="${k}" class="b-${c}"><b>${NAME[k]}</b><small>${s}</small></button>`).join("")}</div>`).join("");
  const solo = (k) => { const at = BOOK.flatMap((b) => b[2]).find((q) => q[0] === k)?.[1] || "flat"; start({ rule: "drill", level: 0, only: k, route: [[at, at === "flat" ? PLAIN : 0]] }); };
  document.addEventListener("click", (e) => { const b = e.target.closest?.("button"); if (!b) return; const q = b.dataset; if (q.match) start({ rule: "match", level: +q.match }); else if (q.open) { card(q.open); $(q.open).querySelector("button:not([data-open])")?.focus({ preventScroll: true }); $(q.open).firstElementChild.scrollTop = 0; } else if (q.dan) { rank = +q.dan; ranks(); } else if (q.atk) { atk = q.atk === "1"; document.querySelectorAll("[data-atk]").forEach((z) => z.setAttribute("aria-pressed", String((z.dataset.atk === "1") === atk))); } else if (q.floor) start({ rule: "drill", level: 0, only: atk ? "" : "none", route: [FLOORS[+q.floor]] }); else if (q.only) solo(q.only); });
  $("rankM").onclick = () => { rank = Math.max(1, rank - 1); ranks(); }; $("rankP").onclick = () => { rank = Math.min(SURV.max, rank + 1); ranks(); }; $("rankL").onclick = () => { rank = rec.rank; ranks(); }; $("rankGo").onclick = () => start({ rule: "surv", level: rank >= 9 ? 2 : 1, rank });
  // 下に続きがある間だけ、下端に「↓ 続き」を出す
  document.querySelectorAll(".card > div").forEach((d) => { const m = document.createElement("div"); m.className = "more"; m.textContent = "↓ 下に続きます"; d.append(m); const f = () => d.classList.toggle("cut", d.scrollHeight - d.scrollTop - d.clientHeight > 24); d.addEventListener("scroll", f, { passive: true }); new ResizeObserver(f).observe(d); new MutationObserver(f).observe(d.parentElement, { attributes: true, attributeFilter: ["hidden"] }); d.addEventListener("toggle", f, true); });
  const put = () => { title(); ranks(); }; put(); return { put, solo };
}
