// GRID DODGE 3D 試作 v2（12-24）：75 秒、6 方向の攻撃と掃引から逃げる。端に出る盾を取りに行くか選ぶ。
// ?seed=241224 で同じ盤と波。?demo は最初の見本（後ろの弾 → 掃引の 8 秒）。?bot=dodge|new|item|perfect で自動の手。?noitem で盾なし。?debug で window.__gd
import { DT, TIME, HP } from "./rules.js";
import { Game } from "./game.js";
import { DEMO } from "./waves.js";
import { View } from "./view.js";
import { SND, wake, sound } from "./audio.js";
import { bind, read } from "./input.js";
import * as B from "./bots.js";
const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), NAME = { front: "前", back: "後ろ", left: "左", right: "右", up: "上", down: "下", sweep: "掃引" };
const demo = Q.has("demo"), BOT = { dodge: () => B.dodge({ seed }), new: () => B.dodge({ ...B.NEW, seed }), item: () => B.dodge({ seed, greedy: true }), perfect: () => B.perfect() }[Q.get("bot")];
let seed = parseInt(Q.get("seed")) || 1 + Math.floor(Math.random() * 999999), game, bot = null, on = false, acc = 0, last = 0, beat = -1, hold = false;
const view = new View($("c"));
function make() { game = new Game({ seed, items: !Q.has("noitem"), ...(demo ? { script: DEMO, time: 8.6, itemTimes: [4.6] } : {}) }); bot = BOT ? BOT() : null; view.setBoard(game.floor); beat = -1; acc = 0; hud(); }
function start(fresh) { if (fresh) seed = 1 + Math.floor(Math.random() * 999999); wake(); make(); on = true; for (const k of ["start", "end"]) $(k).hidden = true; }
let shown = ""; function hud() { const s = `${game.hp}|${Math.ceil(game.time - game.t)}|${game.shield}`; if (s === shown) return; shown = s; $("hp").innerHTML = [...Array(HP).keys()].map((k) => `<i class="${k < game.hp ? "" : "off"}"></i>`).join("") + `<i class="guard${game.shield ? "" : " none"}"></i>`; $("hp").setAttribute("aria-label", `残り体力 ${game.hp}${game.shield ? "・盾あり" : ""}`); $("time").textContent = Math.max(0, Math.ceil(game.time - game.t)); }
function finish() {
  on = false; const q = game.stat, win = game.state === "clear"; $("endT").textContent = win ? `${game.time} 秒 生き残った` : `${game.t.toFixed(1)} 秒で終了`; const hit = Object.entries(q.hitBy).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${NAME[k]} ${n}`).join("・");
  $("endD").innerHTML = `<span>当たった攻撃：${hit || "なし"}</span><span>取った盾：${q.items} / ${q.seen}${q.blocked ? `（${q.blocked} 回防いだ）` : ""}</span><span>盤の番号：${seed}</span>`; setTimeout(() => { $("end").hidden = false; $("again").focus({ preventScroll: true }); }, win ? 500 : 350);
}
function events() {
  for (const o of game.out) {
    if (o.e === "warn") SND.warn[o.a.type](o.a); else if (o.e === "go") SND.go[o.a.type](); else if (o.e === "hit" || o.e === "block") { SND[o.e](); const f = $("flash"); f.className = o.e; requestAnimationFrame(() => requestAnimationFrame(() => (f.className = ""))); } else if (SND[o.e]) SND[o.e]();
    if (o.e === "clear" || o.e === "over") finish();
  }
  game.out.length = 0; const s = game.attacks.find((a) => a.type === "sweep"); if (s) { const n = Math.floor((game.t - s.go) / s.gap); if (n >= 0 && n < 5 && n + s.id * 10 !== beat) { beat = n + s.id * 10; SND.column(s.dir > 0 ? n : 4 - n); } }
}
function tick(n) { for (let k = 0; k < n && game.state === "play"; k++) game.step(...(bot ? bot(game) : read())); events(); hud(); }
function fit() { const r = $("stage").getBoundingClientRect(); view.resize(Math.round(r.width), Math.round(r.height)); }
bind({ area: $("touch"), ring: $("joy"), active: () => on, enter: () => { if (!$("start").hidden) start(false); else if (!$("end").hidden) start(false); } });
$("go").onclick = () => start(false); $("again").onclick = () => start(false); $("other").onclick = () => start(true); $("mute").onclick = () => { sound.muted = !sound.muted; $("mute").textContent = sound.muted ? "音 切" : "音 入"; };
addEventListener("resize", fit); make(); fit(); document.addEventListener("visibilitychange", () => { last = 0; });
function frame(now) { requestAnimationFrame(frame); if (document.hidden) return; const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now; if (on && !hold) { acc += dt; const n = Math.floor(acc / DT + 1e-6); acc -= n * DT; if (n) tick(n); } view.draw(game, hold ? 0 : dt); }
requestAnimationFrame(frame); if (Q.has("auto")) start(false);
if (Q.has("debug")) window.__gd = { get g() { return game; }, view, start, tick, set hold(v) { hold = v; }, run(t, f) { hold = true; while (game.t < t && game.state === "play") { if (f) f(game); tick(1); } } };
