// GRID DODGE 3D 試作 v4（本人 12-24：ジャンプ・しゃがみ・マスを光らせる面・障害物の質を上げる）
// ?stage=1〜4 でその面から。?seed= で同じ攻撃。?bot=goal|perfect で自動の手。?auto で始めの画面を飛ばす。?debug で window.__gd
import { DT, HP, W, LANE, BAR, STAGES } from "./rules.js";
import { Game } from "./game.js";
import { View } from "./view.js";
import { loadKit } from "./kit.js";
import { bind, read, clear, lock, locked, toBoard, view as look } from "./input.js";
import { SND, wake, sound, blip, hum } from "./audio.js";
import * as B from "./bots.js";
const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), NAME = { front: "ドリル", back: "ドリル", left: "ドリル", right: "ドリル", low: "低い棒", high: "高い棒", up: "ハンマー", down: "槍" };
const seed0 = parseInt(Q.get("seed")) || 1 + Math.floor(Math.random() * 999999), first = Math.max(0, Math.min(STAGES.length - 1, (parseInt(Q.get("stage")) || 1) - 1));
let stage = first, tries = 0, game, bot = null, mode = "title", acc = 0, last = 0, hold = false, total = { t: 0, hits: 0, tries: 1 }; const canvas = $("c"), go = $("go"); go.disabled = true;
const kit = await loadKit((k) => (go.textContent = `読み込み中 ${Math.round(k * 100)}%`)).catch((e) => { go.textContent = "読み込めませんでした。開き直してください"; throw e; }), view = new View(canvas, kit);
try { look.sens = +localStorage.getItem("gd3sens") || 1; } catch { /* 覚えておけない時は、ふつうの速さ */ }
function make() { game = new Game({ seed: seed0 + stage * 101 + tries * 7, stage }); bot = Q.get("bot") ? B[Q.get("bot")]({ seed: seed0 }) : null; look.yaw = 0; look.pitch = innerWidth < innerHeight ? 0.9 : 0.78; view.setBoard(game); acc = 0; clear(); run = 0; shown = ""; hud(); }
const card = (id) => { for (const k of ["title", "pause", "over", "end"]) $(k).hidden = k !== id; };
function banner(small, big) { const b = $("banner"); b.innerHTML = `<small>${small}</small>${big}`; b.classList.remove("on"); void b.offsetWidth; b.classList.add("on"); }
function play() { mode = "play"; card(""); last = 0; document.activeElement?.blur?.(); }
async function enter(fresh) { wake(); if (fresh) { make(); intro(); } play(); if (!bot) await lock(canvas); }
const intro = () => banner(`面 ${stage + 1} / ${STAGES.length}　${game.st.name}`, game.st.text);
function pause() { if (mode !== "play") return; mode = "pause"; card("pause"); $("resume").focus({ preventScroll: true }); }
const count = () => { const n = game.goals.length; return `${game.st.unit} ${n - game.left.length} / ${n}`; };
let shown = ""; function hud() { const s = `${game.hp}|${game.open}|${count()}`; if (s === shown) return; shown = s; $("hp").innerHTML = [...Array(HP).keys()].map((k) => `<i class="${k < game.hp ? "" : "off"}"></i>`).join(""); $("hp").setAttribute("aria-label", `残り体力 ${game.hp}`); $("goal").innerHTML = game.open ? "出口が開いた。緑の光へ" : `<b>${count()}</b>`; $("goal").classList.toggle("open", game.open); }
const aim = (x, y) => Math.atan2(x - game.x, y - game.y) - look.yaw, seen = { low: 0, high: 0 }; let run = 0, combo = 0;
function events() {
  for (const o of game.out) {
    view.event(o, game); const a = o.a, w = a && a.type !== "up" && a.type !== "down" ? aim(...view.source(a)) : 0, pan = 0.8 * Math.sin(w), kind = a && (LANE.includes(a.type) ? "drill" : a.type), loud = a?.i !== undefined && a.j !== undefined ? Math.max(0.15, 1 - Math.hypot(a.i + 0.5 - game.x, a.j + 0.5 - game.y) / 8) : 1;
    if (o.e === "warn") { SND.warn[kind](pan, Math.cos(w) < -0.3); if (kind in seen) seen[kind]++; }   // 予告：来る側から鳴る。ドリルは、背中の側だと低い音
    else if (o.e === "go") SND.go[kind](kind === "drill" ? pan : loud); else if (o.e === "hit") { SND.hit(); const f = $("flash"); f.className = "hit"; requestAnimationFrame(() => requestAnimationFrame(() => (f.className = ""))); }
    else if (o.e === "goal") { if (game.st.goal === "light") SND.tile(combo++); else SND.item(); } else if (o.e === "tick") blip(500 + o.q.p * 110, 0.06, "sine", 0.06); else if (o.e === "open") { SND.clear(); banner("達成", "出口が開いた"); }
    else if (o.e === "jump" || o.e === "land" || o.e === "pick" || o.e === "drop") SND[o.e](); else if (o.e === "clear") next(); else if (o.e === "over") over();
  }
  game.out.length = 0;
}
// 機械の音は、近いほど大きく、来る側から
function hums() { const live = mode === "play" && !hold; for (const [k, L] of [["drill", LANE], ["low", ["low"]], ["high", ["high"]]]) { const [d, p] = live ? view.near(L, game) : [99, 0]; hum(k, d > 12 ? 0 : { drill: 0.3, low: 0.5, high: 0.13 }[k] / (1 + d * d * 0.16), 0.8 * Math.sin(p - look.yaw)); } }
// 頭の上の合図：低い棒は「跳ぶ」、高い棒は「しゃがむ」。輪が縮み切る時に棒が来る
const cueEl = $("cue"); let ducked = false; function cue() {
  const c = mode === "play" ? view.cue(game) : null; if (!c) { cueEl.className = ""; return; } const p = view.head(), x = Math.max(60, Math.min(innerWidth - 60, (p.x * 0.5 + 0.5) * innerWidth)), y = Math.max(96, Math.min(innerHeight - 60, (0.5 - p.y * 0.5) * innerHeight)), ok = c.type === "low" ? game.z > 0.1 : game.duck > 0.9;
  cueEl.className = `on ${c.type}${ok ? " ok" : ""}${c.s < 0.45 ? " now" : ""}`; cueEl.style.transform = `translate(${x}px, ${y}px)`; cueEl.style.setProperty("--k", (1 + Math.max(0, c.s) * 0.9).toFixed(3)); cueEl.lastElementChild.textContent = seen[c.type] <= 3 ? (c.type === "low" ? "ジャンプ" : "しゃがむ") : "";
}
function tally() { total.t += game.t; total.hits += game.stat.hits; }
function next() {
  tally(); if (stage + 1 < STAGES.length) { mode = "between"; banner(`面 ${stage + 1}`, "クリア"); setTimeout(() => { stage++; tries = 0; make(); intro(); mode = "play"; last = 0; if (document.hidden) pause(); }, 1300); return; }
  mode = "end"; SND.clear(); document.exitPointerLock?.(); $("endD").innerHTML = `<span>かかった時間：${Math.floor(total.t / 60)} 分 ${Math.floor(total.t % 60)} 秒</span><span>当たった回数：${total.hits}</span><span>やり直し：${total.tries - 1} 回</span>`; setTimeout(() => { card("end"); $("again").focus({ preventScroll: true }); }, 900);
}
function over() { tally(); mode = "over"; SND.over(); document.exitPointerLock?.(); const by = {}; for (const k in game.stat.hitBy) by[NAME[k]] = (by[NAME[k]] || 0) + game.stat.hitBy[k]; $("overD").innerHTML = `<span>${count()}</span><span>当たった攻撃：${Object.entries(by).map(([k, n]) => `${k} ${n}`).join("・")}</span>`; setTimeout(() => { card("over"); $("retry").focus({ preventScroll: true }); }, 500); }
// 画面の外から来る弾（橙）と、画面の外の目標（緑）を、縁の矢印で知らせる
const arrows = [...Array(6)].map(() => { const e = document.createElement("i"); e.className = "arr"; $("edge").append(e); return e; });
const spot = (c) => ({ i: c % W, j: Math.floor(c / W) }); function edge() {
  let n = 0; const show = (i, j, cls, w = 1) => { const a = view.off(i, j, look); if (a === null || n >= arrows.length) return; const e = arrows[n++], W2 = innerWidth / 2, H2 = innerHeight / 2, far = cls === "goal" ? 1 : 0.8, rx = Math.min(W2 - 26, 370) * far, ry = Math.min(H2 - 84, 290) * far;   // 目標は外の輪、弾は内の輪（同じ向きでも重ならない）
    e.className = `arr on ${cls}`; e.style.transform = `translate(${W2 + Math.sin(a) * rx}px, ${H2 - Math.cos(a) * ry}px) rotate(${a}rad) scale(${w})`; };
  if (mode === "play") {
    for (const a of game.attacks) if (LANE.includes(a.type)) { const near = a.cells.some((q) => q.c === game.cell && q.b > game.t); if (game.t < a.go + 0.8) show(...view.source(a), near ? "danger" : "warn", near ? 1.25 : 0.8); } else if (BAR.includes(a.type) && a.cells.some((q) => q.c === game.cell && q.b > game.t)) show(...view.source(a), a.type, 1.25);   // 今いるマスを通る弾は大きく
    const G = game.open ? [game.gate].map(spot) : game.hold ? [game.dock].map(spot) : game.left, D = (q) => Math.hypot(q.i + 0.5 - game.x, q.j + 0.5 - game.y); if (G.length) { const q = G.reduce((a, b) => (D(b) < D(a) ? b : a)); if (G.every((o) => view.off(o.i + 0.5, o.j + 0.5, look) !== null)) show(q.i + 0.5, q.j + 0.5, "goal"); }
  }
  for (; n < arrows.length; n++) arrows[n].className = "arr";
}
function tick(n) { for (let k = 0; k < n && game.state === "play"; k++) game.step(...(bot ? bot(game) : read(DT))); events(); hud(); const d = game.duck > 0.5; if (d && !ducked) SND.duck(); ducked = d; }
bind({ el: canvas, ring: $("joy"), jump: $("jump"), duck: $("duck"), active: () => mode === "play", key: (c) => { if (c === "KeyP" || c === "Escape") { if (mode === "play") { document.exitPointerLock?.(); pause(); } } if (c === "Enter" || c === "Space") { if (mode === "title" && !go.disabled) enter(true); else if (mode === "pause") enter(false); else if (mode === "over" && !$("over").hidden) retry(); } } });
document.addEventListener("pointerlockchange", () => { if (!locked(canvas) && mode === "play" && !bot) pause(); });   // Esc で固定が外れたら止める
const retry = () => { tries++; total.tries++; enter(true); };
go.onclick = () => enter(true); $("resume").onclick = () => enter(false); $("retry").onclick = retry; $("again").onclick = () => { stage = 0; tries = 0; total = { t: 0, hits: 0, tries: 1 }; enter(true); };
const redo = () => { tries++; total.tries++; tally(); enter(true); }; $("redo").onclick = redo; $("menu").onclick = () => { document.exitPointerLock?.(); pause(); }; $("mute").onclick = () => { sound.muted = !sound.muted; $("mute").textContent = sound.muted ? "音：切" : "音：入"; };
for (const b of document.querySelectorAll("[data-sens]")) b.onclick = () => { look.sens = +b.dataset.sens; try { localStorage.setItem("gd3sens", b.dataset.sens); } catch { /* 覚えないだけ */ } sens(); };
function sens() { for (const b of document.querySelectorAll("[data-sens]")) b.setAttribute("aria-pressed", String(+b.dataset.sens === look.sens)); } sens();
const fit = () => view.resize(innerWidth, innerHeight); addEventListener("resize", fit); document.addEventListener("visibilitychange", () => { last = 0; if (document.hidden) pause(); });
make(); fit(); card("title"); view.warm(); go.disabled = false; go.textContent = "はじめる"; go.focus({ preventScroll: true });
function frame(now) { requestAnimationFrame(frame); if (document.hidden) return; const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now; if (mode === "play" && !hold) { acc += dt; const n = Math.floor(acc / DT + 1e-6); acc -= n * DT; if (n) tick(n); } view.draw(game, hold || mode === "pause" ? 0 : dt, look); if (!hold) view.tune(dt); edge(); cue(); hums(); }
requestAnimationFrame(frame); if (Q.has("auto")) { play(); intro(); }
if (Q.has("debug")) window.__gd = { get g() { return game; }, get mode() { return mode; }, look, view, tick, toBoard, read, set hold(v) { hold = v; }, run(t) { hold = true; while (game.t < t && game.state === "play") tick(1); } };
