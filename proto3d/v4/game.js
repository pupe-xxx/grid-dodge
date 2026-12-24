// 1 つの面の計算だけ（画面も音も知らない）。step() を毎秒 60 回呼ぶ。起きた事は out に積む
import { W, H, DT, SPEED, HP, INVUL, EDGE, AIR, PEAK, BUFFER, DUCK_IN, DUCK_SPEED, T, LANE, BAR, PLAN, PAD_TIME, BREATH, HIGH_ITEM, STAGES, idx, cellAt, readMap } from "./rules.js";
import { rng } from "./rng.js";
import { makeAttack, touches, plan, planNew } from "./danger.js";
export class Game {
  constructor({ seed = 1, stage = 0, endless = false } = {}) {
    const st = STAGES[stage]; Object.assign(this, readMap(st)); this.st = st; this.stage = stage; this.seed = seed; this.endless = endless; this.r = rng(seed, 10 + stage); this.n = this.t = 0;
    this.x = (this.start % W) + 0.5; this.y = Math.floor(this.start / W) + 0.5; this.vx = this.vy = 0; this.z = 0; this.air = 0; this.want = 0; this.over = false; this.duck = 0;   // air＝着地までの残り秒数、over＝穴の上を跳んでいる、duck＝しゃがみ具合 0〜1
    this.hp = HP; this.inv = 0; this.attacks = []; this.out = []; this.log = []; this.state = "play"; this.open = false; this.next = BREATH; this.barAt = BREATH + st.bar * 0.45; this.barN = 0; this.id = 0; this.plot = null; this.hold = null; this.noPick = 0;
    this.stat = { hits: 0, hitBy: {}, by: {}, skipped: 0, planMs: 0, openAt: 0 };
  }
  get cell() { return cellAt(this.x, this.y); }
  get left() { return this.goals.filter((q) => !q.done); }
  hasFloor(x, y) { const i = Math.floor(x), j = Math.floor(y); return i >= 0 && j >= 0 && i < W && j < H && !!this.floor[idx(i, j)]; }
  free(x, y) { return this.hasFloor(x - EDGE, y) && this.hasFloor(x + EDGE, y) && this.hasFloor(x, y - EDGE) && this.hasFloor(x, y + EDGE); }
  step(mx = 0, my = 0, jump = false, duck = false) {
    if (this.state !== "play") return; this.n++; this.t = this.n * DT; this.inv = Math.max(0, this.inv - DT); this.noPick = Math.max(0, this.noPick - DT);
    this.move(mx, my, jump, duck); if (!this.open) this.direct();
    for (const a of this.attacks) { if (!a.fired && this.t >= a.go) { a.fired = true; this.out.push({ e: "go", a }); } if (touches(a, this)) this.hit(a); }
    this.attacks = this.attacks.filter((a) => this.t < a.end + 0.6); if (this.state === "play") this.goalStep();   // 0.6 秒は、盤を抜けて去る姿を見せるため（当たりは無い）
  }
  move(mx, my, jump, duck) {
    this.want = jump ? BUFFER : Math.max(0, this.want - DT); if (this.want > 0 && !this.air) { this.air = AIR; this.want = 0; this.out.push({ e: "jump" }); }
    if (this.air) { this.air = this.air - DT; if (this.air <= 1e-6) { this.air = 0; this.over = false; this.out.push({ e: "land" }); } const u = 1 - this.air / AIR; this.z = this.air ? 4 * PEAK * u * (1 - u) : 0; }
    this.duck = Math.max(0, Math.min(1, this.duck + (duck && !this.air ? DT : -DT) / DUCK_IN));
    if (this.over) { this.x += this.vx * DT; this.y += this.vy * DT; if (this.free(this.x, this.y)) this.over = false; return; }   // 穴の上では向きを変えられない。着く所は、跳び出す時に床と確かめてある
    const l = Math.hypot(mx, my), k = (l > 1 ? 1 / l : 1) * SPEED * (this.duck > 0.5 ? DUCK_SPEED : 1), e = this.air ? 0.2 : 0.5; this.vx += (mx * k - this.vx) * e; this.vy += (my * k - this.vy) * e;
    const nx = this.x + this.vx * DT, ny = this.y + this.vy * DT; if (this.free(nx, ny)) { this.x = nx; this.y = ny; return; }
    if (this.air && Math.hypot(this.vx, this.vy) > SPEED * 0.7) for (const q of [1, 1.12, 1.25, 1.4]) if (this.free(this.x + this.vx * q * this.air, this.y + this.vy * q * this.air)) { this.vx *= q; this.vy *= q; this.over = true; this.x += this.vx * DT; this.y += this.vy * DT; return; }   // 向こう岸に届く時だけ、床の外へ出る（落ちる事はない）
    if (this.free(nx, this.y)) this.x = nx; else this.vx = 0; if (this.free(this.x, ny)) this.y = ny; else this.vy = 0;
  }
  finish(q) { if (this.endless) return; q.done = true; this.out.push({ e: "goal", q }); this.log.push([+this.t.toFixed(2), "目標", q.c]); if (!this.left.length) { this.open = true; this.stat.openAt = this.t; this.plot = null; this.out.push({ e: "open" }); } }
  goalStep() {
    const c = this.cell, k = this.st.goal, q = this.goals.find((g) => g.c === c && !g.done); this.on = null;
    if (q && k === "collect" && (!q.high || this.z > HIGH_ITEM)) this.finish(q);
    if (q && k === "light" && !this.air) this.finish(q);
    if (q && k === "pads") { this.on = q; const b = Math.floor(q.p * 2); q.p += DT; if (Math.floor(q.p * 2) !== b) this.out.push({ e: "tick", q }); if (q.p >= PAD_TIME) this.finish(q); }
    if (k === "carry") {
      if (this.hold) { if (c === this.dock) { const h = this.hold; this.hold = null; this.finish(h); } }
      else if (q && !this.noPick && !this.endless) { this.hold = q; q.c = -1; this.out.push({ e: "pick", q }); }
    }
    if (this.open && c === this.gate) { this.state = "clear"; this.out.push({ e: "clear" }); }
  }
  hit(a) {
    if (this.inv > 0) return; this.inv = INVUL; this.hp--; this.stat.hits++; this.stat.hitBy[a.type] = (this.stat.hitBy[a.type] || 0) + 1; this.log.push([+this.t.toFixed(2), "当", a.type]); this.out.push({ e: "hit", a });
    if (this.hold) { const h = this.hold; let c = this.cell; if (!this.floor[c]) c = this.goalHome(h); h.c = c; h.i = c % W; h.j = Math.floor(c / W); this.hold = null; this.noPick = 0.8; this.out.push({ e: "drop", q: h }); }
    if (this.hp <= 0 && !this.endless) { this.state = "over"; this.out.push({ e: "over" }); }
  }
  goalHome(h) { return idx(h.i, h.j); }   // 穴の上で当たった時は、元の置き場へ戻る
  // 攻撃を出す係：間をあけて 1 つずつ。1 コマに 1 案だけ調べる（重い計算を 1 コマに固めない）
  direct() {
    if (!this.plot) {
      if (this.t >= this.barAt) { this.plot = { type: this.st.bars[this.barN++ % this.st.bars.length], bar: true, k: 0 }; if (this.barN >= this.st.bars.length * 2) this.plot.type = this.r.pick(this.st.bars); this.barAt = this.t + this.st.bar * (0.8 + 0.4 * this.r()); }   // 始めの 2 回りは順番どおり（覚えるため）、その後は混ぜる
      else if (this.t >= this.next) { const u = Math.min(1, this.t / 60), [a, b] = this.st.every; this.plot = { type: this.r.pick(this.st.types), k: 0 }; this.next = this.t + (a + (b - a) * u) * (0.85 + 0.3 * this.r()); }
      if (!this.plot) return;
    }
    const w = this.plot, a = this.candidate(w); w.k++; if (a && this.fits(a)) {
      const way = this.route(), t0 = performance.now(), ok = way && planNew({ t: this.t, floor: this.floor, known: this.attacks.filter((b) => b.end > this.t), fresh: [a], way }); this.stat.planMs = Math.max(this.stat.planMs, performance.now() - t0);
      if (ok) { this.way = ok; a.id = ++this.id; this.attacks.push(a); this.stat.by[a.type] = (this.stat.by[a.type] || 0) + 1; this.out.push({ e: "warn", a }); this.log.push([+this.t.toFixed(2), a.type, a.i ?? a.from ?? "", a.j ?? ""]); this.plot = null; return; }
    }
    if (w.k >= (w.bar ? 40 : 12)) { this.plot = null; this.stat.skipped++; }
  }
  candidate(w) {
    const r = this.r; if (w.bar) return makeAttack(w.type, this.t, { from: r.pick(LANE) }); const type = w.k < 6 ? w.type : r.pick(this.st.types);
    const lead = r() < 0.5 ? 0.45 : 0, c = cellAt(this.x + this.vx * lead, this.y + this.vy * lead), aim = r() < this.st.aim && w.k < 5, i = aim ? c % W : r.int(W), j = aim ? Math.floor(c / W) : r.int(H), col = type === "front" || type === "back";
    if (LANE.includes(type)) { let n = 0; for (let q = 0; q < W; q++) n += this.floor[col ? idx(i, q) : idx(q, j)]; return n < 3 ? null : makeAttack(type, this.t, col ? { i } : { j }); }
    return this.floor[idx(i, j)] ? makeAttack(type, this.t, { i, j }) : null;
  }
  fits(a) {
    const L = this.attacks.filter((b) => b.end > this.t), bar = BAR.includes(a.type), V = (k) => k === "up" || k === "down"; if (L.length >= this.st.cap + (bar ? 1 : 0) || L.filter((b) => b.type === a.type).length >= T[a.type].max) return false;
    for (const b of L) if (bar && BAR.includes(b.type)) { const m = new Map(b.cells.map((q) => [q.c, q])); for (const q of a.cells) { const p = m.get(q.c); if (this.floor[q.c] && q.a < p.b + PLAN.apart && p.a < q.b + PLAN.apart) return false; } }
    if (!bar) for (const q of a.cells) { let n = 0; for (const b of L) if (!BAR.includes(b.type) && b.cells.some((p) => p.c === q.c && p.b > this.t)) { n++; if (V(a.type) && V(b.type)) return false; } if (n > 1) return false; }
    return true;
  }
  route() {
    const L = this.way, k = L ? L.findIndex((q) => q.t > this.t) : -1, c = L && L[k < 0 ? L.length - 1 : k].c;
    if (L && Math.abs((c % W) + 0.5 - this.x) + Math.abs(Math.floor(c / W) + 0.5 - this.y) < 1.1) return k < 0 ? [{ t: this.t, c }] : L.slice(k);
    return this.over ? null : plan({ t: this.t, x: this.x, y: this.y, floor: this.floor, known: this.attacks.filter((b) => b.end > this.t) });
  }
}
