// GRID DODGE 3D 試作 v6（本人 12-24：ドーナツとサイコロの床・障害物を足す・1 マスの穴は跳べる・衝撃波を分かりやすく・もっと難しく）
// ?from=ring|cube|out|in でその床から。?lv=8 で進んだ所から。?level=0〜2 難しさ。?seed= で同じ攻撃。?bot=goal|perfect で自動の手。?auto で始めの画面を飛ばす。?debug で window.__gd
import { DT, HP, NAME, LEVEL } from "./rules.js";
import { Game } from "./game.js";
import { View } from "./view.js";
import { loadKit } from "./kit.js";
import { bind, read, clear, lock, locked, toBoard, holdKeys, askLeave, view as look } from "./input.js";
import { SND, wake, sound, blip, hum } from "./audio.js";
import { isBar, isLane } from "./danger.js";
import * as B from "./bots.js";
const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), save = (k, v) => { try { localStorage.setItem(k, v); } catch { /* 覚えないだけ */ } }, keep = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : +v; } catch { return d; } };
const FROM = { "": [0, 0], flat: [0, 0], ring: [1, 0], cube: [2, 0], out: [2, 1], in: [2, 2] }, seed0 = parseInt(Q.get("seed")) || 1 + Math.floor(Math.random() * 999999), lv0 = Math.max(0, parseInt(Q.get("lv")) || 0), STAGE = { flat: "広い床", ring: "ドーナツ", cube: "サイコロ" };
let where = FROM[Q.get("from") || ""] || [0, 0], level = Q.has("level") ? Math.max(0, Math.min(2, +Q.get("level") || 0)) : keep("gd3level6", 1), from = null, tries = 0, game, bot = null, mode = "title", acc = 0, last = 0, hold = false, best = keep("gd3best6", 0); const canvas = $("c"), go = $("go"); go.disabled = true;
const kit = await loadKit((k) => (go.textContent = `読み込み中 ${Math.round(k * 100)}%`)).catch((e) => { go.textContent = "読み込めませんでした。開き直してください"; throw e; }), view = new View(canvas, kit); look.sens = keep("gd3sens", 1) || 1;
function make() { const f = from || { lv: lv0, at: where[0], part: where[1] }; game = new Game({ seed: seed0 + tries * 7, level, ...f }); bot = Q.get("bot") ? B[Q.get("bot")]({ seed: seed0 }) : null; look.yaw = game.stage === "ring" ? Math.PI / 2 : 0; look.pitch = innerWidth < innerHeight ? 0.88 : 0.72; game.out.length = 0; view.init(game); acc = 0; clear(); shown = ""; hud(); }
const card = (id) => { for (const k of ["title", "pause", "over"]) $(k).hidden = k !== id; };
function banner(small, big) { const b = $("banner"); b.innerHTML = `<small>${small}</small>${big}`; b.classList.remove("on"); void b.offsetWidth; b.classList.add("on"); }
function play() { mode = "play"; card(""); last = 0; document.activeElement?.blur?.(); }
async function enter(fresh) { wake(); if (fresh) { make(); intro(); } play(); if (!bot) { await lock(canvas); await holdKeys(); if (!locked(canvas)) lock(canvas); } }
const intro = () => banner(game.g.text, game.g.name);
function pause() { if (mode !== "play") return; mode = "pause"; card("pause"); $("resume").focus({ preventScroll: true }); }
const count = () => { const n = game.goals.length; return `${game.g.unit} ${n - game.left.length} / ${n}`; }, step = () => (game.goal === "shoot" ? (game.hold ? "緑の砲台へ" : "電池を拾う") : game.hold ? "緑の台へ" : "");
let shown = ""; function hud() { const s = `${game.hp}|${game.lv}|${count()}|${step()}|${game.goal}`; if (s === shown) return; shown = s; $("hp").innerHTML = [...Array(HP).keys()].map((k) => `<i class="${k < game.hp ? "" : "off"}"></i>`).join(""); $("hp").setAttribute("aria-label", `残り体力 ${game.hp}`); $("goal").innerHTML = `<span>${game.g.name}</span><b>${count()}</b><em>${step() || `こなした数 ${game.lv}`}</em>`; }
let combo = 0; const BACK = (w) => Math.cos(w) < -0.3;
function events() {
  const L = game.out.splice(0); for (const o of L) {
    if (o.e === "turn") look.yaw -= (o.k * Math.PI) / 2; if (o.e === "swap") look.yaw = o.yaw; view.event(o, game); const a = o.a, c = a?.tr ? view.comes(a, game) : null, w = c === null ? 0 : c - look.yaw, pan = 0.8 * Math.sin(w), c0 = a && (a.c ?? a.path?.[0].c), loud = c0 !== undefined && c0 !== null && a && !a.tr ? Math.max(0.15, 1 - game.sf.dist(game.sf.at(c0), game.p) / 9) : 1;
    if (o.e === "warn") { if (!a.nth) SND.warn[a.type](pan, BACK(w)); } else if (o.e === "go") { if (!a.nth) SND.go[a.type](a.tr ? pan : loud); } else if (o.e === "boom") SND.boom(loud);
    else if (o.e === "hit") { SND.hit(); const f = $("flash"); f.className = "hit"; requestAnimationFrame(() => requestAnimationFrame(() => (f.className = ""))); const now = view.cue(game)[0]; if (o.type === "high" || (o.type === "sweep" && game.z < 0.1 && now?.type === "high")) say("紫は「しゃがむ」", "high"); else if (["low", "wave"].includes(o.type) || (o.type === "up" && game.cell !== a.c) || (o.type === "sweep" && now?.type === "low")) say("黄色は「ジャンプ」", "low"); else if (o.type === "door") say("白い枠の空いた所へ", "way"); else if (o.type === "bomb") say("爆弾は十字に燃える", "red"); }
    else if (o.e === "goal") { if (game.goal === "light" || game.goal === "lamps") SND.tile(combo++); else if (game.goal !== "shoot") SND.item(); } else if (o.e === "tick") blip(500 + o.q.p * 140, 0.06, "sine", 0.06);
    else if (o.e === "done") { SND.clear(); if (game.lv > best) save("gd3best6", (best = game.lv)); } else if (o.e === "shift") { SND.launch(); banner("こなした！", `次は ${STAGE[o.next]}`); } else if (o.e === "fold") { SND.fold(); banner(o.inside ? "今度は内側へ折れる" : "サイコロが組み上がる", o.inside ? "閉じ込められる！" : "外側を歩ける"); } else if (o.e === "mission") { if (game.t > 0 && mode === "play") { missionAt = game.t + (game.trans ? 1.7 : 0.05); } }
    else if (o.e === "over") over(); else if (o.e === "sinks") SND.shift(); else if (SND[o.e] && !["hit", "swap", "turn"].includes(o.e)) SND[o.e]();
  }
  if (missionAt && game.t >= missionAt) { missionAt = 0; intro(); }
}
let missionAt = 0, sayT = 0; function say(t, cls) { const e = $("say"); e.textContent = t; e.className = `on ${cls}`; clearTimeout(sayT); sayT = setTimeout(() => (e.className = ""), 1300); }
function hums() { const live = mode === "play" && !hold && !game.trans; for (const [k, L] of [["drill", ["drill", "mega", "ball", "cutter"]], ["low", ["low", "wave", "door", "sweep"]], ["high", ["high"]]]) { const [d, p] = live ? view.near(L, game) : [99, 0]; hum(k, d > 12 ? 0 : { drill: 0.36, low: 0.6, high: 0.16 }[k] / (1 + d * d * 0.14), 0.8 * Math.sin(p - look.yaw)); } let e = 99; if (live && game.stage === "ring") e = (((game.p.x - game.front()) % 48) + 48) % 48; hum("grind", e > 20 ? 0 : 0.7 / (1 + e * e * 0.05), 0); }   // 機械の音は、近いほど大きく、来る側から
// 頭の上の合図：黄＝跳ぶ人の形、紫＝しゃがむ人の形。輪が縮み切る時に来る。色は当たりの決まりと同じ物が通り過ぎるまで変えず、無事に通った時だけ緑にする。右の小さい印は、その次
const cueEl = $("cue"); let ducked = false, was = null, okT = 0, hits = 0; function cue() {
  const L = mode === "play" && !game.fall ? view.cue(game) : [], c = L[0], now = performance.now(); if (was && (!c || c.id !== was.id || c.type !== was.type || c.s > was.s + 0.5)) { if (was.s < 0.12 && game.stat.hits === hits) okT = now + 220; was = null; } if (c) { if (!was) hits = game.stat.hits; was = c; } const ok = now < okT; if (!c && !ok) { cueEl.className = ""; return; }
  const p = view.head(), x = Math.max(70, Math.min(innerWidth - 90, (p.x * 0.5 + 0.5) * innerWidth)), y = Math.max(172, Math.min(innerHeight - 60, (0.5 - p.y * 0.5) * innerHeight)); if (ok) cueEl.className = "on ok"; else cueEl.className = `on ${c.type}${c.s < 0.4 ? " now" : ""}${L[1] ? ` n-${L[1].type}` : ""}`; cueEl.style.transform = `translate(${x}px, ${y}px)`; cueEl.style.setProperty("--k", (1 + Math.max(0, c ? c.s : 0) * 0.9).toFixed(3));
}
function over() { mode = "over"; SND.over(); document.exitPointerLock?.(); const by = {}; for (const k in game.stat.hitBy) by[NAME[k]] = (by[NAME[k]] || 0) + game.stat.hitBy[k]; $("overD").innerHTML = `<span>こなした目標：<b>${game.lv}</b>（一番多い時 ${Math.max(best, game.lv)}）</span><span>着いた所：${STAGE[game.stage]}・難しさ ${LEVEL[level][0]}</span><span>遊んだ時間：${Math.floor(game.t / 60)} 分 ${Math.floor(game.t % 60)} 秒</span><span>当たった物：${Object.entries(by).map(([k, n]) => `${k} ${n}`).join("・")}</span>`; $("retry").textContent = `ここから続ける（${STAGE[game.stage]}から）`; setTimeout(() => { card("over"); $("retry").focus({ preventScroll: true }); }, 600); }
// 画面の外から来る物（橙・黄・紫）と、画面の外の目標（緑）を、縁の矢印で知らせる
const arrows = [...Array(8)].map(() => { const e = document.createElement("i"); e.className = "arr"; $("edge").append(e); return e; });
function edge() {
  let n = 0; const show = (a, cls, w = 1) => { if (a === null || n >= arrows.length) return; const e = arrows[n++], W2 = innerWidth / 2, H2 = innerHeight / 2, far = cls === "goal" ? 1 : 0.8, rx = Math.min(W2 - 26, 370) * far, ry = Math.min(H2 - 84, 290) * far; e.className = `arr on ${cls}`; e.style.transform = `translate(${W2 + Math.sin(a) * rx}px, ${H2 - Math.cos(a) * ry}px) rotate(${a}rad) scale(${w})`; };
  if (mode === "play" && !game.trans) {
    for (const a of game.attacks) if (a.tr && game.t >= a.at && !a.nth) { const c = view.comes(a, game), mine = isBar(a) ? c !== null : a.cells.some((q) => q.c === game.cell && q.b > game.t); if (c === null || game.t > a.go + 1.2 || (!mine && !isLane(a)) || view.seen(view.source(a, game))) continue; show(c - look.yaw, a.type === "high" ? "high" : a.type === "low" || a.type === "wave" ? "low" : mine ? "danger" : "warn", mine ? 1.25 : 0.8); }
    const G = view.guide(game); if (G.c >= 0) { const p = view.P[G.c]; if (game.stage !== "cube") { const L = game.hold ? [game.dock] : game.left.map((q) => q.c).filter((c) => c >= 0); if (L.every((c) => !view.seen(view.P[c]))) show(view.toward(game, p, look), "goal"); } else if (!view.seen(p) || Math.floor(G.c / 49) !== game.p.f) { const q = G.path[Math.min(2, G.path.length - 1)]; if (q) show(view.toward(game, view.P[q[0]], look), "goal"); } }
  }
  for (; n < arrows.length; n++) arrows[n].className = "arr";
}
function tick(n) { for (let k = 0; k < n && game.state === "play"; k++) { game.step(...(bot ? bot(game) : read(DT))); if (game.out.some((o) => o.e === "turn" || o.e === "swap")) events(); } events(); hud(); const d = game.duck > 0.5; if (d && !ducked) SND.duck(); ducked = d; }
bind({ el: canvas, ring: $("joy"), jump: $("jump"), duck: $("duck"), active: () => mode === "play", guard: () => mode !== "title", key: (c) => { if (c === "KeyP" || c === "Escape") { if (mode === "play") { document.exitPointerLock?.(); pause(); } } if (c === "Enter" || c === "Space") { if (mode === "title" && !go.disabled) enter(true); else if (mode === "pause") enter(false); else if (mode === "over" && !$("over").hidden) retry(); } } });
askLeave(() => mode === "play" && !bot); document.addEventListener("pointerlockchange", () => { if (!locked(canvas) && mode === "play" && !bot) setTimeout(() => { if (!locked(canvas) && mode === "play") pause(); }, 350); });
const retry = () => { tries++; from = { lv: game.lv, at: game.run, part: game.part }; enter(true); }, title = () => { tries++; from = null; mode = "title"; card("title"); make(); go.focus({ preventScroll: true }); };
go.onclick = () => enter(true); $("resume").onclick = () => enter(false); $("retry").onclick = retry; $("again").onclick = $("redo").onclick = title; $("menu").onclick = () => { document.exitPointerLock?.(); pause(); }; $("mute").onclick = () => { sound.muted = !sound.muted; $("mute").textContent = sound.muted ? "音：切" : "音：入"; };
const pick = (sel, get, set) => { const L = [...document.querySelectorAll(sel)], put = () => L.forEach((b) => b.setAttribute("aria-pressed", String(get(b)))); for (const b of L) b.onclick = () => { set(b); put(); }; put(); };
pick("[data-sens]", (b) => +b.dataset.sens === look.sens, (b) => { look.sens = +b.dataset.sens; save("gd3sens", look.sens); }); pick("[data-level]", (b) => +b.dataset.level === level, (b) => { level = +b.dataset.level; save("gd3level6", level); make(); }); pick("[data-from]", (b) => String(FROM[b.dataset.from]) === String(where), (b) => { where = FROM[b.dataset.from]; from = null; make(); });
const fit = () => view.resize(innerWidth, innerHeight); addEventListener("resize", fit); document.addEventListener("visibilitychange", () => { last = 0; if (document.hidden) pause(); });
make(); fit(); card("title"); view.warm(game); go.disabled = false; go.textContent = "はじめる"; go.focus({ preventScroll: true });
function frame(now) { requestAnimationFrame(frame); if (document.hidden) return; const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now; if (mode === "play" && !hold) { acc += dt; const n = Math.floor(acc / DT + 1e-6); acc -= n * DT; if (n) tick(n); } if (!hold) { view.draw(game, mode === "pause" ? 0 : dt, look); view.tune(dt); edge(); cue(); } hums(); }
requestAnimationFrame(frame); if (Q.has("auto")) { play(); intro(); }
if (Q.has("debug")) window.__gd = { get g() { return game; }, get mode() { return mode; }, look, view, tick, toBoard, read, edge, cue, events, set hold(v) { hold = v; }, B, D: await import("./danger.js") };
