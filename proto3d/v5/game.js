// 続けて遊ぶ計算だけ（画面も音も知らない）。step() を毎秒 60 回呼ぶ。起きた事は out に積む
import { W, H, N, DT, SPEED, HP, INVUL, EDGE, AIR, PEAK, BUFFER, DUCK_IN, DUCK_SPEED, T, LANE, PLAN, PAD_TIME, BREATH, HIGH_ITEM, SLIDE, SINK_WARN, RISE, COMBO, TYPES, GOAL, MAPS, pace, idx, readMap, cellAt } from "./rules.js";
import { rng } from "./rng.js";
import { Floor } from "./floor.js";
import { makeAttack, touches, plan, planNew } from "./danger.js";
const FALL = 0.6;
export class Game {
  // lv＝こなした数から始める（続きから・確かめ用）、only＝その目標だけ、endless＝当たっても終わらず、12 秒ごとに次の目標へ
  constructor({ seed = 1, lv = 0, only = null, endless = false } = {}) {
    Object.assign(this, { seed, lv, only, endless, r: rng(seed, 10), n: 0, t: 0, x: 4.5, y: 4.5, vx: 0, vy: 0, cx: 0, cy: 0, z: 0, air: 0, want: 0, over: false, duck: 0, fall: 0, hp: HP, inv: 0, attacks: [], out: [], log: [], state: "play", id: 0, plot: null, hold: null, noPick: 0, on: null });   // cx・cy＝床に運ばれる速さ、over＝穴の上を跳んでいる、fall＝落ちている残り秒数
    this.next = BREATH; this.barAt = BREATH + 1.6; this.barN = 0; this.floorAt = BREATH + 3; this.leave = null; this.wait = 0; this.stat = { hits: 0, falls: 0, hitBy: {}, by: {}, floor: {}, skipped: 0, planMs: 0, missions: [] };
    this.order = MAPS.map((_, k) => k); this.mk = 0; const m = this.pickMap(), q = readMap(m); this.fl = new Floor(q.floor); this.begin(m, q); if (!q.floor[idx(4, 4)]) [this.x, this.y] = [2.5, 6.5];
    this.safe = this.cell;
  }
  get cell() { return cellAt(this.x, this.y); }   // 盤の上の番号（攻撃が来る所）
  get tile() { return this.fl.under(this.x, this.y, this.t); }   // 乗っている床板の番号（ずれている最中は、ずれる前の番号）
  get left() { return this.goals.filter((q) => !q.done); }
  get pace() { return pace(this.lv); }
  pickMap() {   // 始めの 4 つは順番どおり（覚えるため）、その後は混ぜる。同じ目標は続けない
    if (this.only) { const L = MAPS.filter((m) => m.goal === this.only); return L[this.mk++ % L.length]; }
    if (this.mk < 4) return MAPS[this.mk++]; const L = MAPS.filter((m) => m !== this.m && m.goal !== this.m.goal && m !== this.before); this.before = this.m; this.mk++; return this.r.pick(L);
  }
  begin(m, q) { this.m = m; this.goal = m.goal; this.g = GOAL[m.goal]; this.goals = q.goals; this.dock = q.dock; this.hold = null; this.mt = this.t; this.mhits = this.stat.hits; this.out.push({ e: "mission" }); }
  hasFloor(x, y) { return this.fl.under(x, y, this.t) >= 0; }
  free(x, y) { return this.hasFloor(x - EDGE, y) && this.hasFloor(x + EDGE, y) && this.hasFloor(x, y - EDGE) && this.hasFloor(x, y + EDGE); }
  step(mx = 0, my = 0, jump = false, duck = false) {
    if (this.state !== "play") return; this.n++; this.t = this.n * DT; this.inv = Math.max(0, this.inv - DT); this.noPick = Math.max(0, this.noPick - DT); this.floorStep();
    if (this.fall) this.falling(); else this.move(mx, my, jump, duck); this.direct();
    for (const a of this.attacks) { if (!a.fired && this.t >= a.go) { a.fired = true; this.out.push({ e: "go", a }); } if (!this.fall && touches(a, this)) this.hit(a.type, a); }
    this.attacks = this.attacks.filter((a) => this.t < a.end + 0.7); if (this.state === "play" && !this.fall) this.goalStep();   // 0.7 秒は、盤を抜けて去る姿を見せるため（当たりは無い）
    if (this.endless && this.t - this.mt > 12) this.advance();
  }
  move(mx, my, jump, duck) {
    this.want = jump ? BUFFER : Math.max(0, this.want - DT); if (this.want > 0 && !this.air) { this.air = AIR; this.want = 0; this.out.push({ e: "jump" }); }
    if (this.air) { this.air -= DT; if (this.air <= 1e-6) { this.air = 0; this.over = false; this.out.push({ e: "land" }); } const u = 1 - this.air / AIR; this.z = this.air ? 4 * PEAK * u * (1 - u) : 0; }
    this.duck = Math.max(0, Math.min(1, this.duck + (duck && !this.air ? DT : -DT) / DUCK_IN));
    const s = !this.air && this.fl.slideOn(this.x, this.y, this.t), cv = s ? s.dir / SLIDE : 0; this.cx = s && s.row ? cv : 0; this.cy = s && !s.row ? cv : 0; this.x += this.cx * DT; this.y += this.cy * DT;   // ずれる床に運ばれる
    if (this.over) { this.x += this.vx * DT; this.y += this.vy * DT; if (this.free(this.x, this.y)) this.over = false; return; }   // 穴の上では向きを変えられない
    if (!this.air && !this.hasFloor(this.x, this.y)) { this.fall = FALL; this.vx = this.vy = 0; this.out.push({ e: "fall" }); return; }
    const l = Math.hypot(mx, my), k = (l > 1 ? 1 / l : 1) * SPEED * (this.duck > 0.5 ? DUCK_SPEED : 1), e = this.air ? 0.2 : 0.5; this.vx += (mx * k - this.vx) * e; this.vy += (my * k - this.vy) * e;
    const ok = this.free(this.x, this.y) ? (x, y) => this.free(x, y) : (x, y) => this.hasFloor(x, y), nx = this.x + this.vx * DT, ny = this.y + this.vy * DT; if (ok(nx, ny)) { this.x = nx; this.y = ny; return; }   // 隣の床が消えて端に残った時は、真ん中が床の上なら動ける
    if (this.air && Math.hypot(this.vx, this.vy) > SPEED * 0.6) for (const q of [1, 1.12, 1.25, 1.4]) if (this.free(this.x + this.vx * q * this.air, this.y + this.vy * q * this.air)) { this.vx *= q; this.vy *= q; this.over = true; this.x += this.vx * DT; this.y += this.vy * DT; return; }   // 向こう岸に届く時だけ、床の外へ出る
    if (ok(nx, this.y)) this.x = nx; else this.vx = 0; if (ok(this.x, ny)) this.y = ny; else this.vy = 0;
  }
  falling() {   // 落ちたら 1 回当たったのと同じ。近くの、しばらく動かない床へ戻る
    this.fall -= DT; this.z = -22 * (FALL - this.fall) ** 2; if (this.fall > 0) return; this.fall = 0; this.z = 0; this.stat.falls++; const c = this.near(this.x, this.y, true); this.x = (c % W) + 0.5; this.y = Math.floor(c / W) + 0.5; this.over = false; this.air = 0; this.way = null; this.inv = 0; this.hit("fall", null); this.inv = 1.6; this.out.push({ e: "back" });
  }
  near(x, y, calm) { let b = -1, d = 1e9; for (let c = 0; c < N; c++) { const i = c % W, j = (c - i) / W; if (!this.fl.solid(c, this.t) || !this.fl.steady(c, this.t) || this.fl.slides.some((s) => (s.row ? j : i) === s.k)) continue; const busy = calm && this.attacks.some((a) => a.cells.some((q) => q.c === c && q.b > this.t && q.a < this.t + 1.3)) ? 6 : 0, l = Math.hypot(i + 0.5 - x, j + 0.5 - y) + busy; if (l < d) { d = l; b = c; } } return b < 0 ? this.safe : b; }
  // ---- 目標
  finish(q) { q.done = true; this.out.push({ e: "goal", q }); if (this.left.length) return; this.lv++; this.stat.missions.push([this.goal, +(this.t - this.mt).toFixed(1), this.stat.hits - this.mhits]); if (this.lv % 2 === 0 && this.hp < HP) { this.hp++; this.out.push({ e: "heal" }); } this.out.push({ e: "done" }); this.advance(); }
  // 次の目標へ：止まらずに、床の形だけが変わっていく。来る床が先、去る床が後
  advance() {
    const m = this.pickMap(), q = readMap(m), dir = this.r.int(4), far = (c) => { const i = c % W, j = Math.floor(c / W); return [j, H - 1 - j, i, W - 1 - i][dir]; }, t = this.t; this.begin(m, q); const f = this.fl.copy(), gone = [];
    for (let c = 0; c < N; c++) { if (this.fl.slides.some((s) => (s.row ? Math.floor(c / W) : c % W) === s.k)) { if (q.floor[c] !== +this.fl.solid(c, t)) gone.push([c, q.floor[c]]); continue; } if (q.floor[c]) { if (f.a[c] === -Infinity && f.b[c] === Infinity) f.rise(c, t + RISE + 0.15 + far(c) * 0.09); else if (f.a[c] !== Infinity && f.b[c] === Infinity && f.a[c] > t) f.a[c] = Infinity; else if (f.a[c] !== Infinity && f.b[c] === Infinity) f.rise(c, t + RISE + 0.15 + far(c) * 0.09); } else gone.push([c, 0]); }
    this.fl = f; this.leave = gone; this.wait = t + 0.5; this.leaveDir = far;   // 去る床は、来る床がそろい始めてから（leaveStep）
  }
  leaveStep() {
    if (!this.leave || this.t < this.wait || this.fl.slides.length) return false; const f = this.fl.copy(), t = this.t, rest = [];
    for (const [c, up] of this.leave) { if (up) { if (!f.solid(c, t) && f.b[c] === Infinity) f.rise(c, t + RISE + 0.1); continue; } if (f.a[c] === Infinity) f.sink(c, t + SINK_WARN + this.leaveDir(c) * 0.13); else if (f.b[c] !== Infinity && f.b[c] > t) { if (f.a[c] !== -Infinity && f.a[c] <= t && f.b[c] - t > RISE) f.b[c] = Infinity; else rest.push([c, 0]); } }
    if (this.accept(f)) { this.leave = rest.length ? rest : null; this.wait = t + 1; this.stat.floor.morph = (this.stat.floor.morph || 0) + 1; this.out.push({ e: "shift" }); } else this.wait = t + 0.35; return true;
  }
  accept(f, fresh = []) { const way = this.route(); if (!way) return false; const t0 = performance.now(), ok = planNew({ t: this.t, fl: f, known: this.attacks.filter((b) => b.end > this.t), fresh, way }); this.stat.planMs = Math.max(this.stat.planMs, performance.now() - t0); if (!ok) return false; this.way = ok; this.fl = f; return true; }
  goalStep() {
    const c = this.tile, k = this.goal, q = c < 0 ? null : this.goals.find((g) => g.c === c && !g.done); this.on = null; if (this.endless) return; if (c >= 0 && !this.air) this.safe = this.cell;
    if (q && k === "collect" && (!q.high || this.z > HIGH_ITEM)) this.finish(q);
    else if (q && k === "light" && !this.air) this.finish(q);
    else if (q && k === "pads") { this.on = q; const b = Math.floor(q.p * 2); q.p += DT; if (Math.floor(q.p * 2) !== b) this.out.push({ e: "tick", q }); if (q.p >= PAD_TIME) this.finish(q); }
    else if (k === "carry") { if (this.hold) { if (c === this.dock) { const h = this.hold; this.hold = null; h.c = c; this.finish(h); } } else if (q && !this.noPick) { this.hold = q; q.c = -1; this.out.push({ e: "pick", q }); } }
  }
  hit(type, a) {
    if (this.inv > 0) return; this.inv = INVUL; this.hp--; this.stat.hits++; this.stat.hitBy[type] = (this.stat.hitBy[type] || 0) + 1; this.log.push([+this.t.toFixed(2), "当", type]); this.out.push({ e: "hit", a, type });
    if (this.hold) { const h = this.hold; h.c = this.near(this.x, this.y); this.hold = null; this.noPick = 0.8; this.out.push({ e: "drop", q: h }); }
    if (this.hp <= 0 && !this.endless) { this.state = "over"; this.out.push({ e: "over" }); }
  }
  // ---- 床
  floorStep() {
    const t = this.t; for (const s of [...this.fl.slides]) if (t >= s.t1) { const move = this.fl.commit(s), go = (c) => (move.has(c) ? move.get(c) : c); for (const q of this.goals) if (q.c >= 0) q.c = go(q.c); if (this.dock >= 0) this.dock = go(this.dock); this.out.push({ e: "slid" }); }
    if (this.goal !== "light") for (const q of this.goals) if (!q.done && q.c >= 0 && t >= this.fl.a[q.c] && this.fl.a[q.c] > t - 0.1 && !this.fl.slides.length) q.c = this.near((q.c % W) + 0.5, Math.floor(q.c / W) + 0.5);   // 落とした電池の床が沈む時は、隣へ移る
    this.fl.settle(t);
  }
  // 目標の途中で床を動かす：列がずれる・一部が沈んで戻る
  floorPlot() {
    const r = this.r, f = this.fl.copy(), t = this.t, keep = new Set([this.dock, ...(this.goal === "light" ? [] : this.left.map((q) => q.c))]), P = this.pace;
    if (this.floorKind ??= r() < 0.62 ? "slide" : "sink", this.floorKind === "slide" && this.ft < 26) {
      const row = r() < 0.5, k = r.int(W), dir = r() < 0.5 ? 1 : -1, s0 = { row, k, dir }, L = [...Array(W).keys()].map((q) => f.line(s0, q)); if (L.some((c) => !f.steady(c, t)) || L.filter((c) => f.solid(c, t)).length < 4 || (keep.has(L[W - 1]) && f.solid(L[W - 1], t)) || f.slides.length) return false;
      f.addSlide(row, k, dir, t + 1.25); if (P.p > 0.3 && r() < 0.5) { const k2 = k < 5 ? k + 2 : k - 2, s1 = { row, k: k2, dir: -dir }, M = [...Array(W).keys()].map((q) => f.line(s1, q)); if (M.every((c) => f.steady(c, t)) && M.filter((c) => f.solid(c, t)).length > 3 && !(keep.has(M[W - 1]) && f.solid(M[W - 1], t))) f.addSlide(row, k2, -dir, t + 1.25); }
      if (!this.accept(f)) return false; this.count("slide"); this.out.push({ e: "slide" }); return true;
    }
    const i0 = r.int(W), j0 = r.int(H), kind = r.int(3), stay = 1.6 + r() * 1.4; let L = [];   // 四角・十字・線の順にめくれて沈む
    for (let c = 0; c < N; c++) { const i = c % W, j = (c - i) / W, dx = Math.abs(i - i0), dy = Math.abs(j - j0), d = Math.max(dx, dy); if (kind === 0 ? d <= 1 : kind === 1 ? (dx === 0 || dy === 0) && dx + dy <= 3 : dy === 0) L.push([c, kind === 2 ? i : dx + dy]); }
    L = L.filter(([c]) => f.solid(c, t) && f.steady(c, t) && !keep.has(c) && !f.slides.some((s) => (s.row ? Math.floor(c / W) : c % W) === s.k)); if (L.length < 3) return false; for (const [c, d] of L) f.sink(c, t + SINK_WARN + d * 0.12, t + SINK_WARN + d * 0.12 + stay);
    if (!this.accept(f)) return false; this.count("sink"); this.out.push({ e: "shift" }); return true;
  }
  count(k) { this.stat.floor[k] = (this.stat.floor[k] || 0) + 1; }
  // ---- 攻撃と床の動きを出す係：間をあけて 1 つずつ。2 コマに 1 案だけ調べる（重い計算を固めない）
  direct() {
    if (this.fall || this.n % 2 || this.leaveStep()) return; const P = this.pace, t = this.t;
    if (!this.plot) {
      if (t >= this.barAt) { this.plot = { bar: this.combo(), k: 0 }; this.barAt = t + P.bar * (0.8 + 0.4 * this.r()) + (this.plot.bar.length - 1) * 0.6; }
      else if (t >= this.next) { this.plot = { type: this.r.pick(this.types()), k: 0 }; this.next = t + P.every * (0.8 + 0.4 * this.r()); }
      else if (t >= this.floorAt && !this.leave) { if (this.floorPlot() || ++this.ft > 40) { this.floorKind = null; this.floorAt = t + P.floor * (0.7 + 0.6 * this.r()); this.ft = 0; } return; }
      if (!this.plot) return;
    }
    const w = this.plot, L = this.candidate(w); w.k++; if (L && L.every((a) => this.fits(a, L)) && this.accept(this.fl, L)) { for (const a of L) { a.id = ++this.id; this.attacks.push(a); this.stat.by[a.type] = (this.stat.by[a.type] || 0) + 1; this.out.push({ e: "warn", a, first: a === L[0] }); this.log.push([+t.toFixed(2), a.type, a.i ?? a.from ?? "", a.j ?? ""]); } this.plot = null; return; }
    if (w.bar && w.k === 24 && w.bar.length > 1) w.bar = w.bar.slice(0, 1); if (w.k >= (w.bar ? 40 : 12)) { this.plot = null; this.stat.skipped++; }
  }
  ft = 0; floorKind = null;   // 床の動きを探した回数と、次に出す種類
  types() { return TYPES[this.lv < 2 ? 0 : this.lv < 4 ? 1 : 2]; }
  combo() { const n = this.barN++; if (n < 4 && this.lv < 3) return [["low"], ["high"], ["low"], ["high"]][n]; const u = this.r(), k = this.lv < 2 ? (u < 0.55 ? 0 : 1) : this.lv < 5 ? (u < 0.25 ? 0 : u < 0.85 ? 1 : 2) : u < 0.1 ? 0 : u < 0.5 ? 1 : 2; return this.r.pick(COMBO[k]); }
  candidate(w) {
    const r = this.r, P = this.pace, o = { w: P.warn, v: P.speed }; if (w.bar) { const from = r.pick(LANE), gap = T.low.speed * P.speed * (0.84 - 0.12 * P.p); return w.bar.map((k, n) => makeAttack(k, this.t, { from, gap: n * gap, nth: n, ...o })); }
    const type = w.k < 6 ? w.type : r.pick(this.types()), lead = r() < 0.5 ? 0.45 : 0, c = cellAt(this.x + this.vx * lead, this.y + this.vy * lead), aim = r() < P.aim && w.k < 5, i = aim ? c % W : r.int(W), j = aim ? Math.floor(c / W) : r.int(H), solid = (q) => this.fl.solid(q, this.t);
    if (type === "mega") { const from = r.pick(LANE), q = Math.max(1, Math.min(W - 2, from === "front" || from === "back" ? i : j)); return [makeAttack("mega", this.t, { from, ...(from === "front" || from === "back" ? { i: q } : { j: q }), ...o })]; }
    if (LANE.includes(type)) { const col = type === "front" || type === "back"; let n = 0; for (let q = 0; q < W; q++) n += solid(col ? idx(i, q) : idx(q, j)); return n < 3 ? null : [makeAttack(type, this.t, { ...(col ? { i } : { j }), ...o })]; }
    return solid(idx(i, j)) ? [makeAttack(type, this.t, { i, j, ...o })] : null;
  }
  fits(a, group) {
    const L = this.attacks.filter((b) => b.end > this.t), bar = !!a.nth || a.nth === 0, V = (k) => k === "up" || k === "down"; if (L.length >= this.pace.cap + (bar ? 2 : 0) || L.filter((b) => b.type === a.type).length + group.filter((b) => b.type === a.type).length > T[a.type].max) return false;
    const mine = new Map(); for (const q of a.cells) if (q.k !== "full") mine.set(q.c, q);
    for (const b of [...L, ...group]) { if (b === a) continue; for (const p of b.cells) { const q = p.k !== "full" && mine.get(p.c); if (q && q.a < p.b + PLAN.apart && p.a < q.b + PLAN.apart) return false; } }   // 跳ぶ・しゃがむが重ならない
    if (!bar) for (const q of a.cells) { if (q.k !== "full") continue; let n = 0; for (const b of L) if (b.cells.some((p) => p.c === q.c && p.k === "full" && p.b > this.t)) { n++; if (V(a.type) && V(b.type)) return false; } if (n > 1) return false; }
    return true;
  }
  route() {
    const L = this.way, k = L ? L.findIndex((q) => q.t > this.t) : -1, c = L && L[k < 0 ? L.length - 1 : k].c;
    if (L && Math.abs((c % W) + 0.5 - this.x) + Math.abs(Math.floor(c / W) + 0.5 - this.y) < 1.1) return k < 0 ? [{ t: this.t, c }] : L.slice(k);
    return this.over ? null : plan({ t: this.t, x: this.x, y: this.y, fl: this.fl, known: this.attacks.filter((b) => b.end > this.t) });
  }
}
