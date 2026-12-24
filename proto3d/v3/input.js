// 操作。パソコン：WASD・矢印で歩き、マウスで視点（画面に固定。固定できない時は押したまま動かす）。スマホ：左半分で歩き、右半分で視点
const keys = new Set(), FULL = 40, DEAD = 7, RIM = 56; let stick = null, look = null, held = false;
export const view = { yaw: 0, pitch: 0.78, sens: 1, MIN: 0.3, MAX: 1.32 };
const turn = (dx, dy, k) => { view.yaw += dx * k * view.sens; view.pitch = Math.max(view.MIN, Math.min(view.MAX, view.pitch + dy * k * 0.8 * view.sens)); };
export const locked = (el) => document.pointerLockElement === el;
// マウスを画面に固定する。だめな時は false（押したまま動かす形で遊べる）
export async function lock(el) { if (!el.requestPointerLock || matchMedia("(pointer: coarse)").matches) return false; try { await el.requestPointerLock(); return true; } catch { return false; } }
export function bind({ el, ring, active, key }) {
  const knob = ring.firstElementChild, endStick = () => { stick = null; ring.classList.remove("on"); knob.style.transform = ""; };
  addEventListener("keydown", (e) => { if (e.target.closest?.("button") && (e.code === "Enter" || e.code === "Space")) return; keys.add(e.code); if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault(); if (!e.repeat) key(e.code); });
  addEventListener("keyup", (e) => keys.delete(e.code)); addEventListener("blur", () => { keys.clear(); endStick(); look = null; held = false; });
  addEventListener("mousemove", (e) => { if (!active() || !(locked(el) || held)) return; if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return; turn(e.movementX, e.movementY, 0.0024); });   // 固定した直後に、とびはねた値が来る事がある
  addEventListener("mouseup", () => (held = false));
  el.addEventListener("pointerdown", (e) => {
    if (!active()) return; if (e.pointerType === "mouse") { held = true; if (!locked(el)) lock(el); return; }
    el.setPointerCapture(e.pointerId); if (e.clientX < innerWidth / 2 && !stick) { stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 }; const k = (v, a) => Math.max(RIM, Math.min(a - RIM, v)); ring.style.left = k(e.clientX, innerWidth) + "px"; ring.style.top = k(e.clientY, innerHeight) + "px"; ring.classList.add("on"); }
    else if (!look) look = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  el.addEventListener("pointermove", (e) => {
    if (e.pointerId === stick?.id) { const dx = e.clientX - stick.x0, dy = e.clientY - stick.y0, l = Math.hypot(dx, dy), k = l > FULL ? FULL / l : 1; stick.x = dx; stick.y = dy; knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`; }
    else if (e.pointerId === look?.id) { turn(e.clientX - look.x, e.clientY - look.y, 0.0062); look.x = e.clientX; look.y = e.clientY; }
  });
  for (const n of ["pointerup", "pointercancel"]) el.addEventListener(n, (e) => { if (e.pointerId === stick?.id) endStick(); if (e.pointerId === look?.id) look = null; });
  el.addEventListener("contextmenu", (e) => e.preventDefault());
}
// 視点の向きを前として、盤の向き（右が +x、奥が +y）に直して返す。Q・E でも視点を回せる
export function read(dt) {
  const on = (...c) => (c.some((k) => keys.has(k)) ? 1 : 0); view.yaw += (on("KeyE") - on("KeyQ")) * 2.4 * dt; let r = on("ArrowRight", "KeyD") - on("ArrowLeft", "KeyA"), f = on("ArrowUp", "KeyW") - on("ArrowDown", "KeyS");
  if (stick) { const l = Math.hypot(stick.x, stick.y); if (l > DEAD) { const k = Math.min(1, (l - DEAD) / (FULL - DEAD)) / l; r += stick.x * k; f -= stick.y * k; } }
  return toBoard(r, f);
}
export const toBoard = (r, f) => { const s = Math.sin(view.yaw), c = Math.cos(view.yaw); return [r * c + f * s, f * c - r * s]; };
