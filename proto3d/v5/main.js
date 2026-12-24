// GRID DODGE 3D 試作 v5（本人 12-24：面で区切らず、動く床の上で障害物をよけながら目標を次々こなす。しゃがみは Ctrl）
// ?goal=collect|light|pads|carry でその目標だけ。?lv=8 で進んだ所から。?seed= で同じ攻撃。?bot=goal|perfect で自動の手。?auto で始めの画面を飛ばす。?debug で window.__gd
import { DT, HP, W, LANE, BAR, GOAL } from "./rules.js";
import { Game } from "./game.js";
import { View } from "./view.js";
import { loadKit } from "./kit.js";
import { bind, read, clear, lock, locked, toBoard, holdKeys, askLeave, view as look } from "./input.js";
import { SND, wake, sound, blip, hum } from "./audio.js";
import * as B from "./bots.js";
const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), NAME = { front: "ドリル", back: "ドリル", left: "ドリル", right: "ドリル", mega: "大ドリル", low: "とげの棒", surge: "床の波", high: "くぐる壁", up: "ハンマー", down: "槍", fall: "落ちた" };
const seed0 = parseInt(Q.get("seed")) || 1 + Math.floor(Math.random() * 999999), lv0 = Math.max(0, parseInt(Q.get("lv")) || 0), only = GOAL[Q.get("goal")] ? Q.get("goal") : null;
let from = lv0, tries = 0, game, bot = null, mode = "title", acc = 0, last = 0, hold = false, best = 0; const canvas = $("c"), go = $("go"); go.disabled = true; try { best = +localStorage.getItem("gd3best5") || 0; } catch { /* 覚えておけない時は 0 から */ }
const kit = await loadKit((k) => (go.textContent = `読み込み中 ${Math.round(k * 100)}%`)).catch((e) => { go.textContent = "読み込めませんでした。開き直してください"; throw e; }), view = new View(canvas, kit);
try { look.sens = +localStorage.getItem("gd3sens") || 1; } catch { /* 覚えておけない時は、ふつうの速さ */ }
function make() { game = new Game({ seed: seed0 + tries * 7, lv: from, only }); bot = Q.get("bot") ? B[Q.get("bot")]({ seed: seed0 }) : null; look.yaw = 0; look.pitch = innerWidth < innerHeight ? 0.88 : 0.74; game.out.length = 0; view.init(game); acc = 0; clear(); shown = ""; hud(); }
const card = (id) => { for (const k of ["title", "pause", "over"]) $(k).hidden = k !== id; };
function banner(small, big) { const b = $("banner"); b.innerHTML = `<small>${small}</small>${big}`; b.classList.remove("on"); void b.offsetWidth; b.classList.add("on"); }
function play() { mode = "play"; card(""); last = 0; document.activeElement?.blur?.(); }
async function enter(fresh) { wake(); if (fresh) { make(); intro(""); } play(); if (!bot) { await lock(canvas); await holdKeys(); if (!locked(canvas)) lock(canvas); } }
const intro = (head) => banner(`${head}次の目標：${game.g.name}`, game.g.text);
function pause() { if (mode !== "play") return; mode = "pause"; card("pause"); $("resume").focus({ preventScroll: true }); }
const count = () => { const n = game.goals.length; return `${game.g.unit} ${n - game.left.length} / ${n}`; };
let shown = ""; function hud() { const s = `${game.hp}|${game.lv}|${count()}`; if (s === shown) return; shown = s; $("hp").innerHTML = [...Array(HP).keys()].map((k) => `<i class="${k < game.hp ? "" : "off"}"></i>`).join(""); $("hp").setAttribute("aria-label", `残り体力 ${game.hp}`); $("goal").innerHTML = `<span>${game.g.name}</span><b>${count()}</b><em>こなした数 ${game.lv}</em>`; }
const aim = (x, y) => Math.atan2(x - game.x, y - game.y) - look.yaw; let combo = 0;
function events() {
  const L = game.out.splice(0); for (const o of L) {
    view.event(o, game); const a = o.a, w = a && a.type !== "up" && a.type !== "down" ? aim(...view.source(a)) : 0, pan = 0.8 * Math.sin(w), kind = a && (LANE.includes(a.type) ? "drill" : a.type), loud = a?.i !== undefined && a.j !== undefined ? Math.max(0.15, 1 - Math.hypot(a.i + 0.5 - game.x, a.j + 0.5 - game.y) / 8) : 1;
    if (o.e === "warn") { if (!a.nth) SND.warn[kind](pan, Math.cos(w) < -0.3); }   // 予告：来る側から鳴る。ドリルは、背中の側だと低い音
    else if (o.e === "go") { if (!a.nth) SND.go[kind](kind === "drill" || kind === "mega" ? pan : loud); } else if (o.e === "hit") { SND.hit(); const f = $("flash"); f.className = "hit"; requestAnimationFrame(() => requestAnimationFrame(() => (f.className = ""))); if (o.type === "high") say("壁は「しゃがむ」", "high"); else if (["low", "surge"].includes(o.type) || (o.type === "up" && Math.hypot(a.i + 0.5 - game.x, a.j + 0.5 - game.y) > 0.9)) say("これは「ジャンプ」", "low"); }
    else if (o.e === "goal") { if (game.goal === "light") SND.tile(combo++); else SND.item(); } else if (o.e === "tick") blip(500 + o.q.p * 140, 0.06, "sine", 0.06);
    else if (o.e === "done") { SND.clear(); if (game.lv > best) { best = game.lv; try { localStorage.setItem("gd3best5", best); } catch { /* 覚えないだけ */ } } intro("こなした！　"); } else if (o.e === "over") over(); else if (SND[o.e] && o.e !== "hit") SND[o.e]();
  }
}
// 当たった理由を、足元の近くに短く出す（しゃがむ物と跳ぶ物を取り違えた時に、次は分かるように）
let sayT = 0; function say(t, cls) { const e = $("say"); e.textContent = t; e.className = `on ${cls}`; clearTimeout(sayT); sayT = setTimeout(() => (e.className = ""), 1300); }
// 機械の音は、近いほど大きく、来る側から
function hums() { const live = mode === "play" && !hold; for (const [k, L] of [["drill", [...LANE, "mega"]], ["low", ["low", "surge"]], ["high", ["high"]]]) { const [d, p] = live ? view.near(L, game) : [99, 0]; hum(k, d > 12 ? 0 : { drill: 0.36, low: 0.6, high: 0.16 }[k] / (1 + d * d * 0.14), 0.8 * Math.sin(p - look.yaw)); } }
// 頭の上の合図：黄＝跳ぶ人の形、紫＝しゃがむ人の形。輪が縮み切る時に来る
const cueEl = $("cue"); let ducked = false; function cue() {
  const c = mode === "play" && !game.fall ? view.cue(game) : null; if (!c) { cueEl.className = ""; return; } const p = view.head(), x = Math.max(70, Math.min(innerWidth - 70, (p.x * 0.5 + 0.5) * innerWidth)), y = Math.max(150, Math.min(innerHeight - 60, (0.5 - p.y * 0.5) * innerHeight)), ok = c.type === "low" ? game.z > 0.3 : game.duck > 0.9;
  cueEl.className = `on ${c.type}${ok ? " ok" : ""}${c.s < 0.42 ? " now" : ""}`; cueEl.style.transform = `translate(${x}px, ${y}px)`; cueEl.style.setProperty("--k", (1 + Math.max(0, c.s) * 0.9).toFixed(3));
}
function over() { mode = "over"; SND.over(); document.exitPointerLock?.(); const by = {}; for (const k in game.stat.hitBy) by[NAME[k]] = (by[NAME[k]] || 0) + game.stat.hitBy[k]; $("overD").innerHTML = `<span>こなした目標：<b>${game.lv}</b>（一番多い時 ${Math.max(best, game.lv)}）</span><span>遊んだ時間：${Math.floor(game.t / 60)} 分 ${Math.floor(game.t % 60)} 秒</span><span>当たった物：${Object.entries(by).map(([k, n]) => `${k} ${n}`).join("・")}</span>`; $("retry").textContent = game.lv ? `ここから続ける（${game.lv} こなした所から）` : "もう一度"; $("again").hidden = !game.lv; setTimeout(() => { card("over"); $("retry").focus({ preventScroll: true }); }, 600); }
// 画面の外から来る弾（橙）と、画面の外の目標（緑）を、縁の矢印で知らせる
const arrows = [...Array(7)].map(() => { const e = document.createElement("i"); e.className = "arr"; $("edge").append(e); return e; });
const spot = (c) => ({ i: c % W, j: Math.floor(c / W) }); function edge() {
  let n = 0; const show = (i, j, cls, w = 1) => { const a = view.off(i, j, look); if (a === null || n >= arrows.length) return; const e = arrows[n++], W2 = innerWidth / 2, H2 = innerHeight / 2, far = cls === "goal" ? 1 : 0.8, rx = Math.min(W2 - 26, 370) * far, ry = Math.min(H2 - 84, 290) * far;   // 目標は外の輪、弾は内の輪（同じ向きでも重ならない）
    e.className = `arr on ${cls}`; e.style.transform = `translate(${W2 + Math.sin(a) * rx}px, ${H2 - Math.cos(a) * ry}px) rotate(${a}rad) scale(${w})`; };
  if (mode === "play") {
    for (const a of game.attacks) if (LANE.includes(a.type) || a.type === "mega") { const near = a.cells.some((q) => q.c === game.cell && q.b > game.t); if (game.t < a.go + 0.8) show(...view.source(a), near ? "danger" : "warn", near ? 1.25 : 0.8); } else if (BAR.includes(a.type) && !a.nth && a.cells.some((q) => q.c === game.cell && q.b > game.t)) show(...view.source(a), a.type === "high" ? "high" : "low", 1.25);   // 今いるマスを通る弾は大きく
    const G = game.hold ? [spot(game.dock)] : game.left.filter((q) => q.c >= 0).map((q) => spot(q.c)), D = (q) => Math.hypot(q.i + 0.5 - game.x, q.j + 0.5 - game.y); if (G.length) { const q = G.reduce((a, b) => (D(b) < D(a) ? b : a)); if (G.every((o) => view.off(o.i + 0.5, o.j + 0.5, look) !== null)) show(q.i + 0.5, q.j + 0.5, "goal"); }
  }
  for (; n < arrows.length; n++) arrows[n].className = "arr";
}
function tick(n) { for (let k = 0; k < n && game.state === "play"; k++) game.step(...(bot ? bot(game) : read(DT))); events(); hud(); const d = game.duck > 0.5; if (d && !ducked) SND.duck(); ducked = d; }
bind({ el: canvas, ring: $("joy"), jump: $("jump"), duck: $("duck"), active: () => mode === "play", guard: () => mode !== "title", key: (c) => { if (c === "KeyP" || c === "Escape") { if (mode === "play") { document.exitPointerLock?.(); pause(); } } if (c === "Enter" || c === "Space") { if (mode === "title" && !go.disabled) enter(true); else if (mode === "pause") enter(false); else if (mode === "over" && !$("over").hidden) retry(); } } });
askLeave(() => mode === "play" && !bot);
document.addEventListener("pointerlockchange", () => { if (!locked(canvas) && mode === "play" && !bot) setTimeout(() => { if (!locked(canvas) && mode === "play") pause(); }, 350); });   // Esc で固定が外れたら止める（全画面に替わる時の一瞬の外れは待つ）
const retry = () => { tries++; from = game.lv; enter(true); }, fresh = () => { tries++; from = lv0; enter(true); };
go.onclick = () => enter(true); $("resume").onclick = () => enter(false); $("retry").onclick = retry; $("again").onclick = $("redo").onclick = fresh;
$("menu").onclick = () => { document.exitPointerLock?.(); pause(); }; $("mute").onclick = () => { sound.muted = !sound.muted; $("mute").textContent = sound.muted ? "音：切" : "音：入"; };
for (const b of document.querySelectorAll("[data-sens]")) b.onclick = () => { look.sens = +b.dataset.sens; try { localStorage.setItem("gd3sens", b.dataset.sens); } catch { /* 覚えないだけ */ } sens(); };
function sens() { for (const b of document.querySelectorAll("[data-sens]")) b.setAttribute("aria-pressed", String(+b.dataset.sens === look.sens)); } sens();
const fit = () => view.resize(innerWidth, innerHeight); addEventListener("resize", fit); document.addEventListener("visibilitychange", () => { last = 0; if (document.hidden) pause(); });
make(); fit(); card("title"); view.warm(game); go.disabled = false; go.textContent = "はじめる"; go.focus({ preventScroll: true });
function frame(now) { requestAnimationFrame(frame); if (document.hidden) return; const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now; if (mode === "play" && !hold) { acc += dt; const n = Math.floor(acc / DT + 1e-6); acc -= n * DT; if (n) tick(n); } if (!hold) { view.draw(game, mode === "pause" ? 0 : dt, look); view.tune(dt); } edge(); cue(); hums(); }
requestAnimationFrame(frame); if (Q.has("auto")) { play(); intro(""); }
if (Q.has("debug")) window.__gd = { get g() { return game; }, get mode() { return mode; }, look, view, tick, toBoard, read, set hold(v) { hold = v; }, B, D: await import("./danger.js") };
