// 操作：矢印・WASD と、画面のどこでも指を置いて動かす丸（直径 112px。中心の 8px は動かさず、36px で最高速）
const keys = new Set(); let joy = null; const DEAD = 8, FULL = 36, RIM = 56;
export function bind({ area, ring, active, enter }) {
  const knob = ring.firstElementChild;
  addEventListener("keydown", (e) => { if (e.target.closest?.("button") && (e.code === "Enter" || e.code === "Space")) return; keys.add(e.code); if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault(); if ((e.code === "Enter" || e.code === "Space") && !e.repeat) enter(); });
  addEventListener("keyup", (e) => keys.delete(e.code)); addEventListener("blur", () => { keys.clear(); end(); });
  const end = () => { joy = null; ring.classList.remove("on"); ring.style.left = ring.style.top = ""; knob.style.transform = ""; };
  area.addEventListener("pointerdown", (e) => { if (!active() || joy) return; area.setPointerCapture(e.pointerId); joy = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 }; const r = area.getBoundingClientRect(), k = (v, a, b) => Math.max(a + RIM, Math.min(b - RIM, v)); ring.style.left = k(e.clientX, r.left, r.right) + "px"; ring.style.top = k(e.clientY, r.top, r.bottom) + "px";   // 円は、指を置ける所からはみ出さない
    ring.classList.add("on"); });
  area.addEventListener("pointermove", (e) => { if (e.pointerId !== joy?.id) return; const dx = e.clientX - joy.x0, dy = e.clientY - joy.y0, l = Math.hypot(dx, dy), k = l > RIM - 20 ? (RIM - 20) / l : 1; joy.x = dx; joy.y = dy; knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`; });
  for (const n of ["pointerup", "pointercancel"]) area.addEventListener(n, (e) => { if (e.pointerId === joy?.id) end(); });
  area.addEventListener("contextmenu", (e) => e.preventDefault());
}
export function read() {   // 右が +x、奥が +y
  const on = (...c) => (c.some((k) => keys.has(k)) ? 1 : 0); let x = on("ArrowRight", "KeyD") - on("ArrowLeft", "KeyA"), y = on("ArrowUp", "KeyW") - on("ArrowDown", "KeyS");
  if (joy) { const l = Math.hypot(joy.x, joy.y); if (l > DEAD) { const k = Math.min(1, (l - DEAD) / (FULL - DEAD)) / l; x += joy.x * k; y -= joy.y * k; } } return [x, y];
}
