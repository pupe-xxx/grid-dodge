// 操作：矢印・WASD と、画面のどこでも指を置いて動かす丸（直径 112px。中心の 8px は動かさず、36px で最高速）
// 1 マスずつ動く形（stepMode）では、1 回押す・1 回なぞると 1 マス。押したまま・指を置いたままなら HOLD 秒後から続けて動く。動いている間に押した分は 2 つまで覚えておく
const DIR = { ArrowRight: [1, 0], KeyD: [1, 0], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1] }, HOLD = 250, SWIPE = 22;
let stepMode = false, press = [], held = null, since = 0;
export function setStep(v) { stepMode = v; press = []; held = null; }
const push = (d, key) => { if (press.length < 2) press.push(d); held = { d, key }; since = performance.now(); };
const keys = new Set(); let joy = null; const DEAD = 8, FULL = 36, RIM = 56;
export function bind({ area, ring, active, enter }) {
  const knob = ring.firstElementChild;
  addEventListener("keydown", (e) => { if (e.target.closest?.("button") && (e.code === "Enter" || e.code === "Space")) return; keys.add(e.code); if (DIR[e.code] && !e.repeat && active()) push(DIR[e.code], e.code); if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault(); if ((e.code === "Enter" || e.code === "Space") && !e.repeat) enter(); });
  addEventListener("keyup", (e) => { keys.delete(e.code); if (held?.key === e.code) { const k = [...keys].reverse().find((c) => DIR[c]); held = k ? { d: DIR[k], key: k } : null; since = performance.now(); } }); addEventListener("blur", () => { keys.clear(); press = []; held = null; end(); });
  const end = () => { joy = null; if (held?.key === "touch") held = null; ring.classList.remove("on"); ring.style.left = ring.style.top = ""; knob.style.transform = ""; };
  area.addEventListener("pointerdown", (e) => { if (!active() || joy) return; area.setPointerCapture(e.pointerId); joy = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0, ax: e.clientX, ay: e.clientY }; const r = area.getBoundingClientRect(), k = (v, a, b) => Math.max(a + RIM, Math.min(b - RIM, v)); ring.style.left = k(e.clientX, r.left, r.right) + "px"; ring.style.top = k(e.clientY, r.top, r.bottom) + "px";   // 円は、指を置ける所からはみ出さない
    ring.classList.add("on"); });
  area.addEventListener("pointermove", (e) => { if (e.pointerId !== joy?.id) return; const dx = e.clientX - joy.x0, dy = e.clientY - joy.y0, l = Math.hypot(dx, dy), k = l > RIM - 20 ? (RIM - 20) / l : 1; joy.x = dx; joy.y = dy; if (stepMode) swipe(e); knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`; });
  for (const n of ["pointerup", "pointercancel"]) area.addEventListener(n, (e) => { if (e.pointerId === joy?.id) end(); });
  area.addEventListener("contextmenu", (e) => e.preventDefault());
}
function swipe(e) {   // 同じ向きへなぞり続ける間は 1 マスのまま。向きを変えたら、もう 1 マス
  const dx = e.clientX - joy.ax, dy = e.clientY - joy.ay; if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
  const d = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, -Math.sign(dy)]; joy.ax = e.clientX; joy.ay = e.clientY;
  if (held?.key !== "touch" || held.d[0] !== d[0] || held.d[1] !== d[1]) push(d, "touch");
}
export function readStep(ready) {   // ready＝次の 1 マスを始められる
  if (press.length) return ready ? press.shift() : press[0];
  return held && performance.now() - since > HOLD ? held.d : [0, 0];
}
export function read() {   // 右が +x、奥が +y
  const on = (...c) => (c.some((k) => keys.has(k)) ? 1 : 0); let x = on("ArrowRight", "KeyD") - on("ArrowLeft", "KeyA"), y = on("ArrowUp", "KeyW") - on("ArrowDown", "KeyS");
  if (joy) { const l = Math.hypot(joy.x, joy.y); if (l > DEAD) { const k = Math.min(1, (l - DEAD) / (FULL - DEAD)) / l; x += joy.x * k; y -= joy.y * k; } } return [x, y];
}
