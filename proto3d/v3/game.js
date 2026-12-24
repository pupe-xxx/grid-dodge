// 1 つの面の計算だけ（画面も音も知らない）。step() を毎秒 60 回呼ぶ。起きた事は out に積む
import { W, H, DT, SPEED, HP, INVUL, EDGE, T, LANE, PAD_TIME, BREATH, STAGES, idx, cellAt, readMap } from "./rules.js";
import { rng } from "../v2/rng.js";
import { makeAttack, dangerAt, plan, planNew } from "./danger.js";
export class Game {
  constructor({ seed = 1, stage = 0, endless = false } = {}) {
    const st = STAGES[stage]; Object.assign(this, readMap(st)); this.st = st; this.stage = stage; this.seed = seed; this.endless = endless; this.r = rng(seed, 10 + stage); this.n = this.t = 0; this.x = (this.start % W) + 0.5; this.y = Math.floor(this.start / W) + 0.5; this.vx = this.vy = 0;
    this.hp = HP; this.inv = 0; this.attacks = []; this.out = []; this.log = []; this.state = "play"; this.open = false; this.next = BREATH; this.sweepAt = st.sweep ? BREATH + st.sweep * 0.6 : Infinity; this.id = 0; this.want = null; this.stat = { hits: 0, hitBy: {}, by: {}, skipped: 0, planMs: 0, walk: 0, openAt: 0 };
  }
  get cell() { return cellAt(this.x, this.y); }
  get left() { return this.goals.filter((q) => !q.done); }
  hasFloor(x, y) { const i = Math.floor(x), j = Math.floor(y); return i >= 0 && j >= 0 && i < W && j < H && !!this.floor[idx(i, j)]; }
  free(x, y) { return this.hasFloor(x - EDGE, y) && this.hasFloor(x + EDGE, y) && this.hasFloor(x, y - EDGE) && this.hasFloor(x, y + EDGE); }
  step(mx = 0, my = 0) {
    if (this.state !== "play") return;
    const l = Math.hypot(mx, my), k = l > 1 ? 1 / l : 1, ox = this.x, oy = this.y; this.n++; this.t = this.n * DT; this.inv = Math.max(0, this.inv - DT);
    this.vx += (mx * k * SPEED - this.vx) * 0.5; this.vy += (my * k * SPEED - this.vy) * 0.5; const nx = this.x + this.vx * DT, ny = this.y + this.vy * DT;
    if (this.free(nx, this.y)) this.x = nx; else this.vx = 0; if (this.free(this.x, ny)) this.y = ny; else this.vy = 0; this.stat.walk += Math.hypot(this.x - ox, this.y - oy);
    if (!this.open) this.direct();
    for (const a of this.attacks) {
      if (!a.fired && this.t >= a.go) { a.fired = true; this.out.push({ e: "go", a }); }
      if (dangerAt(a, this.cell, this.t)) this.hit(a);
      if (this.st.goal === "crystals") for (const q of this.goals) if (!q.done && dangerAt(a, q.c, this.t)) { this.floor[q.c] = 1; this.finish(q); }
    }
    this.attacks = this.attacks.filter((a) => this.t < a.end + 0.05); if (this.state === "play") this.goalStep();
  }
  finish(q) { if (this.endless) return; q.done = true; this.out.push({ e: "goal", q }); this.log.push([+this.t.toFixed(2), "目標", q.c]); if (!this.left.length) { this.open = true; this.stat.openAt = this.t; this.want = null; this.out.push({ e: "open" }); } }
  goalStep() {
    const c = this.cell, q = this.goals.find((g) => g.c === c && !g.done); this.on = null;
    if (q && this.st.goal === "collect") this.finish(q);
    if (q && this.st.goal === "pads") { this.on = q; const b = Math.floor(q.p * 2); q.p += DT; if (Math.floor(q.p * 2) !== b) this.out.push({ e: "tick", q }); if (q.p >= PAD_TIME) this.finish(q); }
    if (this.open && c === this.gate) { this.state = "clear"; this.out.push({ e: "clear" }); }
  }
  hit(a) {
    if (this.inv > 0) return; this.inv = INVUL; this.hp--; this.stat.hits++; this.stat.hitBy[a.type] = (this.stat.hitBy[a.type] || 0) + 1; this.log.push([+this.t.toFixed(2), "当", a.type]); this.out.push({ e: "hit", a });
    if (this.hp <= 0 && !this.endless) { this.state = "over"; this.out.push({ e: "over" }); }
  }
  // 攻撃を出す係：間をあけて 1 つずつ。1 コマに 1 案だけ調べる（重い計算を 1 コマに固めない）
  direct() {
    if (!this.want) {
      if (this.t >= this.sweepAt && !this.attacks.length) { this.want = { type: "sweep", k: 0 }; this.sweepAt = this.t + this.st.sweep; }
      else if (this.t >= this.next && this.t < this.sweepAt - 0.5) this.want = { type: this.r.pick(this.st.types), k: 0 };
      if (!this.want) return; const u = Math.min(1, this.t / 60), [a, b] = this.st.every; this.next = this.t + (a + (b - a) * u) * (0.85 + 0.3 * this.r()) + (this.want.type === "sweep" ? 2.2 : 0);
    }
    const w = this.want, a = this.candidate(w); w.k++; if (a && this.fits(a)) {
      const way = this.route(), t0 = performance.now(), ok = way && planNew({ t: this.t, floor: this.floor, known: this.attacks, fresh: [a], way }); this.stat.planMs = Math.max(this.stat.planMs, performance.now() - t0);
      if (ok) { this.way = ok; a.id = ++this.id; this.attacks.push(a); this.stat.by[a.type] = (this.stat.by[a.type] || 0) + 1; this.out.push({ e: "warn", a }); this.log.push([+this.t.toFixed(2), a.type, a.i ?? "", a.j ?? ""]); this.want = null; return; }
    }
    if (w.k >= 12) { this.want = null; this.stat.skipped++; }
  }
  candidate(w) {
    const r = this.r, type = w.k < 6 || w.type === "sweep" ? w.type : r.pick(this.st.types); if (type === "sweep") return makeAttack(type, this.t, { dir: r() < 0.5 ? 1 : -1, axis: r() < 0.5 ? 1 : 0 });
    const lead = r() < 0.5 ? 0.45 : 0, c = cellAt(this.x + this.vx * lead, this.y + this.vy * lead), aim = r() < this.st.aim && w.k < 5, i = aim ? c % W : r.int(W), j = aim ? Math.floor(c / W) : r.int(H), col = type === "front" || type === "back";
    if (LANE.includes(type)) { let n = 0; for (let q = 0; q < W; q++) n += this.floor[col ? idx(i, q) : idx(q, j)]; if (n < 3) return null; if (!aim && this.goals.some((q) => this.st.goal === "crystals" && !q.done && (col ? q.i === i : q.j === j))) return null; return makeAttack(type, this.t, col ? { i } : { j }); }   // 狙っていない弾では結晶を割らない（立っているだけで進まないように）
    return this.floor[idx(i, j)] ? makeAttack(type, this.t, { i, j }) : null;
  }
  fits(a) {
    const L = this.attacks, sweep = a.type === "sweep" || L.some((b) => b.type === "sweep"), V = (k) => k === "up" || k === "down"; if (L.length >= this.st.cap || L.filter((b) => b.type === a.type).length >= T[a.type].max) return false;
    if (a.type !== "sweep") for (const q of a.cells) { let n = 0; for (const b of L) if (b.type !== "sweep" && b.cells.some((p) => p.c === q.c && p.b > this.t)) { n++; if (V(a.type) && V(b.type)) return false; } if (n + 1 > (sweep ? 1 : 2)) return false; }
    return true;
  }
  route() {
    const L = this.way, k = L ? L.findIndex((q) => q.t > this.t) : -1, c = L && L[k < 0 ? L.length - 1 : k].c;
    if (L && Math.abs((c % W) + 0.5 - this.x) + Math.abs(Math.floor(c / W) + 0.5 - this.y) < 1.1) return k < 0 ? [{ t: this.t, c }] : L.slice(k);
    return plan({ t: this.t, x: this.x, y: this.y, floor: this.floor, known: this.attacks });
  }
}
