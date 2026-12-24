// GRID DODGE 3D 試作 v3（本人 12-24：試作 1 の画角・マウスで 360 度の視点・面の目標を達成すると次の面へ）
// ?stage=1〜3 でその面から。?seed= で同じ攻撃。?bot=goal|perfect で自動の手。?auto で始めの画面を飛ばす。?debug で window.__gd
import { DT, HP, LANE, STAGES } from "./rules.js";
import { Game } from "./game.js";
import { View } from "./view.js";
import { bind, read, lock, locked, toBoard, view as look } from "./input.js";
import { SND, wake, sound, blip } from "../v2/audio.js";
import * as B from "./bots.js";
const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), NAME = { front: "横からの弾", back: "横からの弾", left: "横からの弾", right: "横からの弾", up: "上から", down: "下から", sweep: "掃引" };
const seed0 = parseInt(Q.get("seed")) || 1 + Math.floor(Math.random() * 999999), first = Math.max(0, Math.min(STAGES.length - 1, (parseInt(Q.get("stage")) || 1) - 1));
let stage = first, tries = 0, game, bot = null, mode = "title", acc = 0, last = 0, hold = false, total = { t: 0, hits: 0, tries: 1 }; const canvas = $("c"), view = new View(canvas);
try { look.sens = +localStorage.getItem("gd3sens") || 1; } catch { /* 覚えておけない時は、ふつうの速さ */ }
function make() { game = new Game({ seed: seed0 + stage * 101 + tries * 7, stage }); bot = Q.get("bot") ? B[Q.get("bot")]({ seed: seed0 }) : null; look.yaw = 0; look.pitch = innerWidth < innerHeight ? 0.9 : 0.78; view.setBoard(game); acc = 0; shown = ""; hud(); }
const card = (id) => { for (const k of ["title", "pause", "over", "end"]) $(k).hidden = k !== id; };
function banner(small, big) { const b = $("banner"); b.innerHTML = `<small>${small}</small>${big}`; b.classList.remove("on"); void b.offsetWidth; b.classList.add("on"); }
function play() { mode = "play"; card(""); last = 0; document.activeElement?.blur?.(); }
async function enter(fresh) { wake(); if (fresh) { make(); intro(); } play(); if (!bot) await lock(canvas); }
const intro = () => banner(`面 ${stage + 1} / ${STAGES.length}　${game.st.name}`, game.st.text);
function pause() { if (mode !== "play") return; mode = "pause"; card("pause"); $("resume").focus({ preventScroll: true }); }
const count = () => { const n = game.goals.length; return `${game.st.unit} ${n - game.left.length} / ${n}`; };
let shown = ""; function hud() { const s = `${game.hp}|${game.open}|${count()}`; if (s === shown) return; shown = s; $("hp").innerHTML = [...Array(HP).keys()].map((k) => `<i class="${k < game.hp ? "" : "off"}"></i>`).join(""); $("hp").setAttribute("aria-label", `残り体力 ${game.hp}`); $("goal").innerHTML = game.open ? "出口が開いた。緑の光へ" : `<b>${count()}</b>`; $("goal").classList.toggle("open", game.open); }
function events() {
  for (const o of game.out) {
    if (o.e === "warn") { const a = o.a; if (LANE.includes(a.type)) { const [x, y] = view.source(a), w = Math.atan2(x - game.x, y - game.y) - look.yaw; blip(Math.cos(w) < -0.3 ? 440 : 760, 0.1, "square", 0.05, { pan: 0.8 * Math.sin(w) }); } else SND.warn[a.type](a); }   // 弾の予告：来る側から鳴る。背中の側は低い音
    else if (o.e === "go") SND.go[o.a.type](); else if (o.e === "hit") { SND.hit(); const f = $("flash"); f.className = "hit"; requestAnimationFrame(() => requestAnimationFrame(() => (f.className = ""))); }
    else if (o.e === "goal") { SND.item(); view.burst(o.q); } else if (o.e === "tick") blip(500 + o.q.p * 110, 0.06, "sine", 0.06); else if (o.e === "open") { SND.clear(); banner("達成", "出口が開いた"); }
    else if (o.e === "clear") next(); else if (o.e === "over") over();
  }
  game.out.length = 0;
}
function tally() { total.t += game.t; total.hits += game.stat.hits; }
function next() {
  tally(); if (stage + 1 < STAGES.length) { mode = "between"; banner(`面 ${stage + 1}`, "クリア"); setTimeout(() => { stage++; tries = 0; make(); intro(); mode = "play"; last = 0; if (document.hidden) pause(); }, 1300); return; }
  mode = "end"; SND.clear(); document.exitPointerLock?.(); $("endD").innerHTML = `<span>かかった時間：${Math.floor(total.t / 60)} 分 ${Math.floor(total.t % 60)} 秒</span><span>当たった回数：${total.hits}</span><span>やり直し：${total.tries - 1} 回</span>`; setTimeout(() => { card("end"); $("again").focus({ preventScroll: true }); }, 900);
}
function over() { tally(); mode = "over"; SND.over(); document.exitPointerLock?.(); const by = {}; for (const k in game.stat.hitBy) by[NAME[k]] = (by[NAME[k]] || 0) + game.stat.hitBy[k]; $("overD").innerHTML = `<span>${count()}</span><span>当たった攻撃：${Object.entries(by).map(([k, n]) => `${k} ${n}`).join("・")}</span>`; setTimeout(() => { card("over"); $("retry").focus({ preventScroll: true }); }, 500); }
// 画面の外から来る弾（橙）と、画面の外の目標（緑）を、縁の矢印で知らせる
const arrows = [...Array(6)].map(() => { const e = document.createElement("i"); e.className = "arr"; $("edge").append(e); return e; });
function edge() {
  let n = 0; const show = (i, j, cls, w = 1) => { const a = view.off(i, j, look); if (a === null || n >= arrows.length) return; const e = arrows[n++], W2 = innerWidth / 2, H2 = innerHeight / 2, far = cls === "goal" ? 1 : 0.8, rx = Math.min(W2 - 26, 370) * far, ry = Math.min(H2 - 84, 290) * far;   // 目標は外の輪、弾は内の輪（同じ向きでも重ならない）
    e.className = `arr on ${cls}`; e.style.transform = `translate(${W2 + Math.sin(a) * rx}px, ${H2 - Math.cos(a) * ry}px) rotate(${a}rad) scale(${w})`; };
  if (mode === "play") {
    for (const a of game.attacks) if (LANE.includes(a.type)) { const near = a.cells.some((q) => q.c === game.cell && q.b > game.t); if (game.t < a.go + 0.8) show(...view.source(a), near ? "danger" : "warn", near ? 1.25 : 0.8); }   // 今いるマスを通る弾は大きく
    const G = game.open ? [{ i: game.gate % 9, j: Math.floor(game.gate / 9) }] : game.left, D = (q) => Math.hypot(q.i + 0.5 - game.x, q.j + 0.5 - game.y); if (G.length) { const q = G.reduce((a, b) => (D(b) < D(a) ? b : a)); if (G.every((o) => view.off(o.i + 0.5, o.j + 0.5, look) !== null)) show(q.i + 0.5, q.j + 0.5, "goal"); }
  }
  for (; n < arrows.length; n++) arrows[n].className = "arr";
}
function tick(n) { for (let k = 0; k < n && game.state === "play"; k++) game.step(...(bot ? bot(game) : read(DT))); events(); hud(); }
bind({ el: canvas, ring: $("joy"), active: () => mode === "play", key: (c) => { if (c === "KeyP" || c === "Escape") { if (mode === "play") { document.exitPointerLock?.(); pause(); } } if (c === "Enter" || c === "Space") { if (mode === "title") enter(true); else if (mode === "pause") enter(false); else if (mode === "over" && !$("over").hidden) retry(); } } });
document.addEventListener("pointerlockchange", () => { if (!locked(canvas) && mode === "play" && !bot) pause(); });   // Esc で固定が外れたら止める
const retry = () => { tries++; total.tries++; enter(true); };
$("go").onclick = () => enter(true); $("resume").onclick = () => enter(false); $("retry").onclick = retry; $("again").onclick = () => { stage = 0; tries = 0; total = { t: 0, hits: 0, tries: 1 }; enter(true); };
const redo = () => { tries++; total.tries++; tally(); enter(true); }; $("redo").onclick = redo; $("menu").onclick = () => { document.exitPointerLock?.(); pause(); }; $("mute").onclick = () => { sound.muted = !sound.muted; $("mute").textContent = sound.muted ? "音：切" : "音：入"; };
for (const b of document.querySelectorAll("[data-sens]")) b.onclick = () => { look.sens = +b.dataset.sens; try { localStorage.setItem("gd3sens", b.dataset.sens); } catch { /* 覚えないだけ */ } sens(); };
function sens() { for (const b of document.querySelectorAll("[data-sens]")) b.setAttribute("aria-pressed", String(+b.dataset.sens === look.sens)); } sens();
const fit = () => view.resize(innerWidth, innerHeight); addEventListener("resize", fit); document.addEventListener("visibilitychange", () => { last = 0; if (document.hidden) pause(); });
make(); fit(); card("title"); $("go").focus({ preventScroll: true });
function frame(now) { requestAnimationFrame(frame); if (document.hidden) return; const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now; if (mode === "play" && !hold) { acc += dt; const n = Math.floor(acc / DT + 1e-6); acc -= n * DT; if (n) tick(n); } view.draw(game, hold ? 0 : dt, look); edge(); }
requestAnimationFrame(frame); if (Q.has("auto")) { play(); intro(); }
if (Q.has("debug")) window.__gd = { get g() { return game; }, get mode() { return mode; }, look, view, tick, toBoard, set hold(v) { hold = v; }, run(t) { hold = true; while (game.t < t && game.state === "play") tick(1); } };
