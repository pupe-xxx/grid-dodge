// 遊びの計算だけ（画面も音も知らない）。step() を毎秒 60 回呼ぶ。起きた事は out に積む（画面と音が読む）
import { W, H, N, DT, SPEED, HOP, TIME, HP, INVUL, EDGE, T, ITEM_LIFE, ITEM_TIMES, TYPES, PLAN, cap, idx, cellAt } from "./rules.js";
import { rng } from "./rng.js";
import { waves } from "./waves.js";
import { makeAttack, dangerAt, plan, planNew } from "./danger.js";

export function makeFloor(seed) {   // 四隅から 2〜4 マスを欠けさせる。中央の 3 列は必ず残す
  const r = rng(seed, 1), f = new Uint8Array(N).fill(1), C = r.shuffle([[0, 0, 1], [W - 1, 0, 1], [0, H - 1, -1], [W - 1, H - 1, -1]]); let n = 2 + r.int(3);
  for (const [i, j, d] of C) { if (n <= 0) break; f[idx(i, j)] = 0; n--; if (n > 0 && r() < 0.35) { f[idx(i, j + d)] = 0; n--; } }
  return f;
}
export class Game {
  constructor({ seed = 1, items = true, grid = false, script = null, time = TIME, itemTimes = ITEM_TIMES } = {}) {
    this.seed = seed; this.grid = grid; this.to = null; this.floor = makeFloor(seed); this.time = time; this.events = (script || waves(seed)).map((e, n) => ({ ...e, n })); this.items = items ? itemTimes.slice() : [];
    this.n = 0; this.t = 0; this.x = W / 2; this.y = H / 2; this.vx = this.vy = 0; this.hp = HP; this.inv = 0; this.shield = false; this.item = null; this.attacks = []; this.state = "play"; this.out = []; this.log = [];
    this.stat = { by: {}, hitBy: {}, items: 0, seen: 0, skipped: 0, noway: 0, first: -1, walk: 0, edge: 0, cells: new Set(), planMs: 0, blocked: 0 };
  }
  get cell() { return cellAt(this.x, this.y); }
  hasFloor(x, y) { const i = Math.floor(x), j = Math.floor(y); return i >= 0 && j >= 0 && i < W && j < H && !!this.floor[idx(i, j)]; }
  // 足元の中心が動ける所：盤の縁と欠けたマスから EDGE だけ内側
  free(x, y) { return this.hasFloor(x - EDGE, y) && this.hasFloor(x + EDGE, y) && this.hasFloor(x, y - EDGE) && this.hasFloor(x, y + EDGE); }
  step(mx = 0, my = 0) {
    if (this.state !== "play") return;
    const l = Math.hypot(mx, my), k = l > 1 ? 1 / l : 1; this.n++; this.t = this.n * DT; this.inv = Math.max(0, this.inv - DT);
    const ox = this.x, oy = this.y;
    if (this.grid) this.hop(mx, my); else {
      this.vx += (mx * k * SPEED - this.vx) * 0.5; this.vy += (my * k * SPEED - this.vy) * 0.5;
      const nx = this.x + this.vx * DT, ny = this.y + this.vy * DT;
      if (this.free(nx, this.y)) this.x = nx; else this.vx = 0;
      if (this.free(this.x, ny)) this.y = ny; else this.vy = 0;
    }
    this.stat.walk += Math.hypot(this.x - ox, this.y - oy); this.stat.cells.add(this.cell); if (this.cell % W === 0 || this.cell % W === W - 1) this.stat.edge += DT;
    while (this.events.length && this.events[0].t <= this.t) this.spawn(this.events.shift());
    this.stepItem();
    for (const a of this.attacks) {
      if (!a.fired && this.t >= a.go) { a.fired = true; this.out.push({ e: "go", a }); }
      if (dangerAt(a, this.cell, this.t)) this.hit(a);
    }
    this.attacks = this.attacks.filter((a) => this.t < a.end + 0.05);
    if (this.state === "play" && this.t >= this.time) { this.state = "clear"; this.out.push({ e: "clear" }); }
  }
  // 1 マスずつ動く形：マスの真ん中から真ん中へ。動いている間は、次の向きを受け取らない（input.js が 1 つだけ覚えておく）
  hop(mx, my) {
    if (!this.to && (mx || my)) {
      const dx = Math.abs(mx) >= Math.abs(my) ? Math.sign(mx) : 0, dy = dx ? 0 : Math.sign(my), x = this.x + dx, y = this.y + dy;
      if (this.hasFloor(x, y)) this.to = { x, y, dx, dy };
    }
    const q = this.to; if (!q) { this.vx = this.vy = 0; return; }
    this.vx = q.dx * SPEED; this.vy = q.dy * SPEED;   // 狙いの先読み（spawn の lead）は、歩く形と同じ距離にする
    this.x += (q.dx * DT) / HOP; this.y += (q.dy * DT) / HOP;
    if ((q.x - this.x) * q.dx + (q.y - this.y) * q.dy <= 1e-6) { this.x = q.x; this.y = q.y; this.to = null; }
  }
  hit(a) {
    if (this.inv > 0) return; this.inv = INVUL;
    if (this.shield) { this.shield = false; this.stat.blocked++; this.out.push({ e: "block", a }); this.log.push([+this.t.toFixed(3), "盾", a.type]); return; }
    this.hp--; this.stat.hitBy[a.type] = (this.stat.hitBy[a.type] || 0) + 1; if (this.stat.first < 0) this.stat.first = this.t; this.log.push([+this.t.toFixed(3), "当", a.type]); this.out.push({ e: "hit", a });
    if (this.hp <= 0) { this.state = "over"; this.out.push({ e: "over" }); }
  }
  // 出せるかの決まり：同時の数・同じマスの重なり・逃げ道
  fits(a) {
    const L = this.attacks; if (L.length >= cap(this.t) || L.filter((b) => b.type === a.type).length >= T[a.type].max) return false;
    const sweep = L.some((b) => b.type === "sweep") || a.type === "sweep", V = (k) => k === "up" || k === "down";
    if (a.type !== "sweep") for (const q of a.cells) { let n = 0; for (const b of L) if (b.type !== "sweep" && b.cells.some((p) => p.c === q.c && p.b > this.t)) { n++; if (V(a.type) && V(b.type)) return false; } if (n + 1 > (sweep ? 1 : 2)) return false; }
    return true;
  }
  // 今までの道：前に決めた道の上にまだいるなら、その残り。外れていれば、見えている攻撃だけで決め直す
  route() {
    const L = this.way, k = L ? L.findIndex((q) => q.t > this.t) : -1, c = L && L[k < 0 ? L.length - 1 : k].c;
    if (L && Math.abs((c % W) + 0.5 - this.x) + Math.abs(Math.floor(c / W) + 0.5 - this.y) < 1.1) return k < 0 ? [{ t: this.t, c }] : L.slice(k);
    return plan({ t: this.t, x: this.x, y: this.y, floor: this.floor, known: this.attacks });
  }
  spawn(ev) {
    const way = this.route(); if (!way) this.stat.lost = (this.stat.lost || 0) + 1;
    const r = rng(this.seed, 1000 + ev.n);
    for (let k = 0; way && k < 12; k++) {
      const type = k < 8 || ev.type === "sweep" || ev.mine ? ev.type : r.pick(TYPES);   // 8 回だめなら、別の種類で試す
      // 半分は、いるマスか進む先を狙う。決めた後は追わない
      const lead = r() < 0.5 ? 0.45 : 0, c = cellAt(this.x + this.vx * lead, this.y + this.vy * lead), aim = ev.mine || r() < 0.5; let i = aim && k < 4 ? c % W : r.int(W), j = aim && k < 4 ? Math.floor(c / W) : r.int(H);
      if ((type === "up" || type === "down") && !this.floor[idx(i, j)]) continue;
      const a = makeAttack(type, this.t, type === "sweep" ? { dir: k % 2 ? -ev.dir : ev.dir, gap: ev.gap } : type === "front" || type === "back" ? { i } : type === "left" || type === "right" ? { j } : { i, j });
      if (!this.fits(a)) continue;
      const t0 = globalThis.performance ? performance.now() : 0, ok = planNew({ t: this.t, floor: this.floor, known: this.attacks, fresh: [a], way }); if (t0) this.stat.planMs = Math.max(this.stat.planMs, performance.now() - t0);
      if (!ok) { this.stat.noway++; continue; }
      this.way = ok; a.id = ev.n; this.attacks.push(a); this.stat.by[type] = (this.stat.by[type] || 0) + 1; this.log.push([+this.t.toFixed(3), type, a.i ?? "", a.j ?? "", a.dir ?? ""]); this.out.push({ e: "warn", a }); return true;
    }
    this.stat.skipped++; this.log.push([+this.t.toFixed(3), "見送り", ev.type]); return false;
  }
  stepItem() {
    if (this.item) {
      if (this.cell === this.item.c) { this.item = null; this.shield = true; this.stat.items++; this.out.push({ e: "item" }); this.log.push([+this.t.toFixed(3), "盾を取る"]); }
      else if (this.t > this.item.until) { this.item = null; this.out.push({ e: "itemgone" }); }
    }
    if (!this.items.length || this.t < this.items[0]) return;
    const at = this.items[0]; if (this.shield || this.item || this.t > at + 3) { this.items.shift(); return; }   // 持っている間は出さない。置けない時は 3 秒まで待つ
    if (this.n % 12) return;
    const r = rng(this.seed, 5000 + Math.round(at)), ci = this.cell % W, cj = Math.floor(this.cell / W), way = this.route(), far = [], near = []; if (!way) return;
    const from = (c) => Math.min(...way.map((q) => Math.abs((q.c % W) - (c % W)) + Math.abs(Math.floor(q.c / W) - Math.floor(c / W))));   // ふつうに逃げる道から何マス外れるか
    for (const i of [0, W - 1]) for (let j = 0; j < H; j++) if (this.floor[idx(i, j)]) { const d = Math.abs(i - ci) + Math.abs(j - cj); const c = idx(i, j); if (d >= 3 && d <= 5 && from(c) >= 2) far.push(c); else if (d >= 2 && d <= 5) near.push(c); }
    for (const c of [...r.shuffle(far), ...(this.t > at + 1.5 ? r.shuffle(near) : [])]) if (plan({ t: this.t, x: this.x, y: this.y, floor: this.floor, known: this.attacks, goal: c, goalBy: this.t + ITEM_LIFE - 0.3 })) { this.item = { c, from: this.t, until: this.t + ITEM_LIFE }; this.items.shift(); this.stat.seen++; this.out.push({ e: "itemon", c }); return; }
  }
}
export { PLAN };
