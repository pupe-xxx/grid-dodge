// 続けて遊ぶ計算だけ（画面も音も知らない）。step() を毎秒 60 回呼ぶ。起きた事は out に積む
import { DT, SPEED, HP, INVUL, EDGE, AIR, PEAK, BUFFER, DUCK_IN, DUCK_SPEED, GRACE, T, BAR, PLAN, PAD_TIME, BREATH, HIGH_ITEM, SLIDE, SINK_WARN, RISE, SHIFT, SWAP, FOLD, COMBO, ORDER, SECT, LANES, FLAT, CUBE, pace } from "./rules.js";
import { rng } from "./rng.js";
import { Floor } from "./floor.js";
import { makeAttack, touches, plan, planNew } from "./danger.js";
import { DX, DY } from "./surface.js";
import { load, goals, GOAL, RUN } from "./stages.js";
const FALL = 0.6, HOLE = 13, mod = (a, n) => ((a % n) + n) % n, cp = (p) => ({ f: p.f, x: p.x, y: p.y });
export class Game {
  // lv＝こなした数から始める、at＝順番の何番目から（0 広い床・1 ドーナツ・2 サイコロ）、part＝サイコロの段（0 展開図・1 外側・2 中）、level＝難しさ、endless＝当たっても終わらず、16 秒ごとに次へ
  constructor({ seed = 1, lv = 0, at = 0, part = 0, level = 1, endless = false, stay = false } = {}) {
    Object.assign(this, { seed, lv, level, endless, stay, r: rng(seed, 10), n: 0, t: 0, vx: 0, vy: 0, cx: 0, cy: 0, z: 0, air: 0, want: 0, duck: 0, fall: 0, hp: HP, inv: 0, attacks: [], out: [], log: [], state: "play", id: 0, plot: null, hold: null, noPick: 0, on: null, trans: null, ft: 0, floorKind: null, barN: 0 });
    this.stat = { hits: 0, falls: 0, hitBy: {}, by: {}, floor: {}, skipped: 0, planMs: 0, missions: [] }; this.run = at; this.part = part; this.enter();
  }
  get cell() { return this.sf.cellOf(this.p); }
  get tile() { return this.fl.under(this.p, this.t); }
  get left() { return this.goals.filter((q) => !q.done); }
  get pace() { return pace(this.lv, this.level); }
  get kind() { return this.sf.kind; }
  get dead() { return this.goals.length - this.left.length; }
  // ---- 床の入れ替え
  enter() {
    const [kind, k] = RUN[this.run % RUN.length], L = load(kind, k); this.sf = L.sf; this.marks = L.L; this.fl = new Floor(L.sf, L.solid); this.stage = kind; this.map = k; if (kind === "cube" && this.part) this.sf.setFold(this.part === 1 ? -1 : 1);
    this.p = kind === "ring" ? { f: 0, x: 0.5, y: 2.5 } : { f: 0, x: this.sf.W / 2, y: this.sf.H / 2 }; this.vx = this.vy = this.cx = this.cy = this.z = this.air = this.duck = 0; this.way = null; this.safe = this.cell; if (kind === "ring") this.ringInit(); this.begin(); this.out.push({ e: "swap", yaw: kind === "ring" ? Math.PI / 2 : 0 });
  }
  begin() {   // 今の床で、次の目標を始める
    const [g, L, dock] = goals(this.stage, this.stage === "cube" ? this.part : this.map, this.marks, this.sf); this.goal = g; this.g = GOAL[g]; this.goals = L; this.dock = dock; this.hold = null; this.mt = this.t; this.mhits = this.stat.hits; this.kinds = 3; this.kt = this.t; this.fresh = []; this.plot = null; const t = this.t + (this.t ? BREATH * 0.6 : BREATH); this.next = t; this.barAt = t + 1.2; this.floorAt = t + 3.5; this.ft = 0; this.floorKind = null; if (g === "shoot") this.nextCell(); this.out.push({ e: "mission" });
  }
  done() {
    this.lv++; this.stat.missions.push([this.goal, +(this.t - this.mt).toFixed(1), this.stat.hits - this.mhits]); if (this.hp < HP) { this.hp++; this.out.push({ e: "heal" }); } this.out.push({ e: "done" }); this.attacks = []; this.plot = null; this.on = null; this.hold = null; this.way = null;
    if (this.stage === "cube" && this.part < 2) { this.part++; for (let c = 0; c < this.fl.N; c++) if (this.fl.a[c] > this.t && this.fl.a[c] !== Infinity) this.fl.a[c] = this.fl.b[c] = Infinity; this.trans = { kind: "fold", t0: this.t, dur: this.part === 2 ? FOLD * 1.7 : FOLD, from: this.sf.fold, to: this.part === 1 ? -1 : 1 }; this.sf.closed = false; this.out.push({ e: "fold", inside: this.part === 2 }); } else { this.part = 0; this.trans = { kind: "shift", t0: this.t, dur: SHIFT, from: cp(this.p), sf: this.sf, z: this.z }; this.out.push({ e: "shift", next: RUN[(this.run + 1) % RUN.length][0] }); }
  }
  transStep(mx, my, jump, duck) {
    const q = this.trans, u = (this.t - q.t0) / q.dur; if (q.kind === "fold") { const e = Math.max(0, Math.min(1, (u - 0.1) / 0.85)), s = e * e * (3 - 2 * e); if (u < 1) this.sf.setFold(q.from + (q.to - q.from) * s * 0.9999); this.sf.closed = false; if (this.fall) this.falling(); else this.move(mx, my, jump, duck); if (u >= 1 && !this.fall) { this.sf.setFold(q.to); this.trans = null; const c = this.cell; if (c < 0) this.p = this.sf.at(this.safe); this.out.push({ e: "folded" }); this.begin(); } return; }
    if (!q.swapped && this.t - q.t0 >= SWAP) { q.swapped = true; this.run++; this.enter(); } if (u >= 1) { this.trans = null; this.mt = this.t; this.next = this.t + 0.7; this.barAt = this.t + 1.8; this.out.push({ e: "land", big: true }); }
  }
  hasFloor(p) { return this.fl.under(p, this.t) >= 0; }
  probe(dx, dy) { const q = cp(this.p); this.sf.step(q, dx, dy); return this.hasFloor(q); }
  free(dx = 0, dy = 0) { return this.probe(dx - EDGE, dy) && this.probe(dx + EDGE, dy) && this.probe(dx, dy - EDGE) && this.probe(dx, dy + EDGE); }
  go(dx, dy) { const k = this.sf.step(this.p, dx, dy); if (!k) return; for (let q = 0; q < k; q++) [this.vx, this.vy] = [-this.vy, this.vx]; this.out.push({ e: "turn", k }); }   // 面をまたぐと、向きの数え方が回る
  step(mx = 0, my = 0, jump = false, duck = false) {
    if (this.state !== "play") return; this.n++; this.t = this.n * DT; this.inv = Math.max(0, this.inv - DT); this.noPick = Math.max(0, this.noPick - DT); this.floorStep(); if (this.trans) return this.transStep(mx, my, jump, duck);
    if (this.fall) this.falling(); else this.move(mx, my, jump, duck); this.direct();
    for (const a of this.attacks) { if (!a.fired && this.t >= a.go) { a.fired = true; this.out.push({ e: "go", a }); } if (a.boom && !a.blew && this.t >= a.boom) { a.blew = true; this.out.push({ e: "boom", a }); } if (!this.fall && touches(a, this)) this.hit(a.type, a); }
    this.attacks = this.attacks.filter((a) => this.t < a.end + 0.8); if (this.state === "play" && !this.fall) this.goalStep(); if (this.endless && !this.stay && !this.trans && this.t - this.mt > 16) this.done();
  }
  move(mx, my, jump, duck) {
    this.want = jump ? BUFFER : Math.max(0, this.want - DT); if (this.want > 0 && !this.air) { this.air = AIR; this.want = 0; this.out.push({ e: "jump" }); }
    let land = false; if (this.air) { this.air -= DT; if (this.air <= 1e-6) { this.air = 0; land = true; } const u = 1 - this.air / AIR; this.z = this.air ? 4 * PEAK * u * (1 - u) : 0; }
    this.duck = Math.max(0, Math.min(1, this.duck + (duck && !this.air ? DT : -DT) / DUCK_IN));
    const s = !this.air && this.fl.slides.length && this.fl.slideOn(this.p, this.t), cv = s ? s.dir / SLIDE : 0; this.cx = s && s.row ? cv : 0; this.cy = s && !s.row ? cv : 0; if (s) this.go(this.cx * DT, this.cy * DT);   // ずれる床に運ばれる
    if (land && !this.hasFloor(this.p)) for (let k = 0, best = 9; k < 16; k++) for (const r of [0.12, 0.23, GRACE]) { const a = (k * Math.PI) / 8, dx = Math.cos(a) * (r + EDGE * 0.4), dy = Math.sin(a) * (r + EDGE * 0.4); if (r < best && this.probe(dx, dy)) { best = r; this.save = [dx, dy]; } }   // 端に少し足りない時は、つかまって乗る
    if (this.save) { this.go(...this.save); this.save = null; } if (land && this.hasFloor(this.p)) this.out.push({ e: "land" });
    if (!this.air && !this.hasFloor(this.p)) { this.fall = FALL; this.vx = this.vy = 0; this.out.push({ e: "fall" }); return; }
    const l = Math.hypot(mx, my), k = (l > 1 ? 1 / l : 1) * SPEED * (this.duck > 0.5 ? DUCK_SPEED : 1), e = this.air ? 0.16 : 0.5; this.vx += (mx * k - this.vx) * e; this.vy += (my * k - this.vy) * e; const dx = this.vx * DT, dy = this.vy * DT;
    if (this.air) return this.go(dx, dy);   // 跳んでいる間は、床の外へも出られる。1 マスの穴なら向こうに届く
    const ok = this.free() ? (x, y) => this.free(x, y) : (x, y) => this.probe(x, y); if (ok(dx, dy)) return this.go(dx, dy); if (ok(dx, 0)) this.go(dx, 0); else this.vx = 0; if (ok(0, dy)) this.go(0, dy); else this.vy = 0;
  }
  falling() { this.fall -= DT; this.z = -22 * (FALL - this.fall) ** 2; if (this.fall > 0) return; this.fall = 0; this.z = 0; this.stat.falls++; this.p = this.sf.at(this.near(true)); this.air = 0; this.way = null; this.inv = 0; if (!this.trans) this.hit("fall", null); this.inv = 1.6; this.out.push({ e: "back" }); }
  near(calm) {   // 近くの、しばらく動かない床
    const t = this.t, sf = this.sf, p = this.p; let b = -1, d = 1e9; for (let c = 0; c < sf.N; c++) { if (!this.fl.solid(c, t)) continue; const q = sf.at(c), ring = sf.kind === "ring"; if (!ring && !this.fl.steady(c, t)) continue; if (this.fl.slides.some((s) => Math.floor(s.row ? q.y : q.x) === s.k)) continue; let l = sf.near(p, q) ? sf.dist(p, q) : 9 + sf.dist({ ...p, f: q.f }, q); if (ring && this.fl.a[c] - t < 4.5) l += 40; if (calm && this.attacks.some((a) => a.cells.some((z) => z.c === c && z.b > t && z.a < t + 1.3))) l += 6; if (l < d) { d = l; b = c; } } return b < 0 ? this.safe : b;
  }
  // ---- 目標
  finish(q) { q.done = true; this.out.push({ e: "goal", q }); if (!this.left.length) this.done(); }
  goalStep() {
    const c = this.tile, k = this.goal, q = c < 0 ? null : this.goals.find((g) => g.c === c && !g.done); this.on = null; if (this.endless) return; if (c >= 0 && !this.air) this.safe = this.cell;
    if (k === "shoot") { for (const g of [...this.goals.filter((g) => !g.done && g.c >= 0).slice(0, 1).map((g) => ["c", g]), ...(this.dock >= 0 ? [["dock", this]] : [])]) if (this.fl.a[g[1][g[0]]] - this.t < 1.2) g[1][g[0]] = this.ahead(9); }   // 床が削れてくる前に、先へ移る
    if (q && (k === "collect" || k === "keys") && (!q.high || this.z > HIGH_ITEM)) return this.finish(q); if (q && (k === "light" || k === "lamps") && !this.air) return this.finish(q);
    if (q && k === "pads") { this.on = q; const b = Math.floor(q.p * 2); q.p += DT; if (Math.floor(q.p * 2) !== b) this.out.push({ e: "tick", q }); if (q.p >= PAD_TIME) this.finish(q); return; }
    if (k !== "carry" && k !== "escape" && k !== "shoot") return;
    if (this.hold) { if (c === this.dock) { const h = this.hold; this.hold = null; h.c = c; if (k === "shoot") { this.dock = -1; this.out.push({ e: "shoot", c }); h.done = true; if (this.left.length) this.nextCell(); } this.finish(h); } } else if (q && !this.noPick) { this.hold = q; q.c = -1; this.out.push({ e: "pick", q }); if (k === "shoot") this.dock = this.ahead(6); }
  }
  ahead(n) { const s = Math.floor(this.p.x), r = this.r; for (let k = 0; k < 60; k++) { const c = this.sf.c(0, mod(s + n + r.int(5), SECT), r.int(LANES)); if (this.fl.solid(c, this.t) && this.fl.a[c] - this.t > 5) return c; } return this.sf.c(0, mod(s + 5, SECT), 2); }
  nextCell() { const q = this.left[0]; if (q) q.c = this.ahead(5); }
  hit(type, a) {
    if (this.inv > 0) return; this.inv = INVUL; this.hp--; this.stat.hits++; this.stat.hitBy[type] = (this.stat.hitBy[type] || 0) + 1; this.log.push([+this.t.toFixed(2), "当", type]); this.out.push({ e: "hit", a, type });
    if (this.hold && this.goal !== "shoot") { const h = this.hold; h.c = this.near(); this.hold = null; this.noPick = 0.8; this.out.push({ e: "drop", q: h }); } if (this.hp <= 0 && !this.endless) { this.state = "over"; this.out.push({ e: "over" }); }
  }
  // ---- 床
  ringInit() {   // ドーナツ：割れ目の先から順に、時計回りに削れていく。削れた所は、しばらくすると戻る
    this.rv = 1.45 + 0.35 * Math.min(1.1, this.pace.p); this.r0 = this.t + (this.trans ? SHIFT - SWAP : 0.6); this.rf = -9; const F = this.fl; for (let c = 0; c < this.sf.N; c++) if (F.a[c] === Infinity) { const [i, j] = this.sf.ij(c), k = i >= 39 ? i - 48 : i; if (k < -9 + 0) continue; F.a[c] = this.r0 + (k + 9 + j * 0.12 + ((c * 7) % 5) * 0.09) / this.rv; F.b[c] = F.a[c] + HOLE / this.rv; }
  }
  front(t = this.t) { return this.rf + Math.max(0, t - this.r0) * this.rv; }   // 今、何番目の区切りまで削れたか
  floorStep() {
    const t = this.t, F = this.fl; if (this.stage === "ring") { for (let c = 0; c < F.N; c++) if (F.b[c] !== Infinity && t >= F.b[c]) { F.a[c] += SECT / this.rv; F.b[c] = F.a[c] + HOLE / this.rv; } return; }
    for (const s of [...F.slides]) if (t >= s.t1) { const move = F.commit(s), go = (c) => (move.has(c) ? move.get(c) : c); for (const q of this.goals) if (q.c >= 0) q.c = go(q.c); if (this.dock >= 0) this.dock = go(this.dock); this.out.push({ e: "slid" }); }
    if (this.goal !== "light" && this.goal !== "lamps") for (const q of this.goals) if (!q.done && q.c >= 0 && t >= F.a[q.c] && F.a[q.c] > t - 0.1 && !F.slides.length) { const p = this.p; this.p = this.sf.at(q.c); q.c = this.near(); this.p = p; } F.settle(t);
  }
  score() {   // 逃げ道の終わりに居たい所：ドーナツは削れる所から離れた先、ほかは今の近く
    if (this.stage !== "ring") return null; const f = this.front(this.t + 3), S0 = new Float32Array(this.sf.N); for (let c = 0; c < S0.length; c++) { const d = mod((c % SECT) - f, SECT); S0[c] = d < 34 ? Math.max(0, 12 - d) * 6 : 200; } return S0;
  }
  accept(f, fresh = []) { const way = this.route(); if (!way) return false; const t0 = performance.now(), ok = planNew({ sf: this.sf, t: this.t, fl: f, known: this.attacks.filter((b) => b.end > this.t), fresh, way, score: this.score() }); this.stat.planMs = Math.max(this.stat.planMs, performance.now() - t0); if (!ok) return false; this.way = ok; this.fl = f; return true; }
  floorPlot() {   // 目標の途中で床を動かす：列がずれる（広い床だけ）・一部が沈んで戻る
    const r = this.r, f = this.fl.copy(), t = this.t, sf = this.sf, W = sf.W, keep = new Set([this.dock, ...(this.goal === "light" || this.goal === "lamps" ? [] : this.left.map((q) => q.c))]), P = this.pace;
    if (this.floorKind ??= this.stage === "flat" && r() < 0.62 ? "slide" : "sink", this.floorKind === "slide" && this.ft < 26) {
      const row = r() < 0.5, k = r.int(W), dir = r() < 0.5 ? 1 : -1, all = [...Array(W).keys()], can = (s) => { const L = all.map((q) => f.line(s, q)); return L.every((c) => f.steady(c, t)) && L.filter((c) => f.solid(c, t)).length > 4 && !(keep.has(L[W - 1]) && f.solid(L[W - 1], t)); }; if (f.slides.length || !can({ row, k, dir })) return false;
      f.addSlide(row, k, dir, t + 1.25); if (P.p > 0.3 && r() < 0.5) { const k2 = k < 7 ? k + 2 : k - 2; if (can({ row, k: k2, dir: -dir })) f.addSlide(row, k2, -dir, t + 1.25); } if (!this.accept(f)) return false; this.count("slide"); this.out.push({ e: "slide" }); return true;
    }
    const m = sf.at(sf.c(this.p.f, r.int(W), r.int(sf.H))), kind = r.int(3), stay = 1.6 + r() * 1.4; let L = []; for (let c = 0; c < sf.N; c++) { const q = sf.at(c); if (q.f !== m.f) continue; const dx = Math.abs(q.x - m.x), dy = Math.abs(q.y - m.y); if (kind === 0 ? Math.max(dx, dy) <= 1 : kind === 1 ? (dx === 0 || dy === 0) && dx + dy <= 3 : dy === 0) L.push([c, kind === 2 ? q.x : dx + dy]); }
    L = L.filter(([c]) => { const q = sf.at(c); return f.solid(c, t) && f.steady(c, t) && !keep.has(c) && !f.slides.some((s) => Math.floor(s.row ? q.y : q.x) === s.k); }); if (L.length < 3) return false; for (const [c, d] of L) f.sink(c, t + SINK_WARN + d * 0.12, t + SINK_WARN + d * 0.12 + stay); if (!this.accept(f)) return false; this.count("sink"); this.out.push({ e: "sinks" }); return true;
  }
  count(k) { this.stat.floor[k] = (this.stat.floor[k] || 0) + 1; }
  // ---- 攻撃と床の動きを出す係：間をあけて 1 つずつ。2 コマに 1 案だけ調べる（重い計算を固めない）
  direct() {
    if (this.fall || this.n % 2 || this.trans) return; const P = this.pace, t = this.t, O = ORDER[this.stage]; if (this.kinds < O.length && t - this.kt > 7) { this.kt = t; this.fresh.push(O[this.kinds++]); }
    if (!this.plot) {
      if (t >= this.barAt) { this.plot = { bar: this.combo(), k: 0 }; this.barAt = t + P.bar * (0.8 + 0.4 * this.r()) + (this.plot.bar.length - 1) * 0.6; }
      else if (t >= this.next) { this.plot = { type: this.fresh.shift() || this.r.pick(O.slice(0, this.kinds)), k: 0 }; this.next = t + P.every * (0.8 + 0.4 * this.r()); }
      else if (t >= this.floorAt && this.stage !== "ring") { if (this.floorPlot() || ++this.ft > 40) { this.floorKind = null; this.floorAt = t + P.floor * (0.7 + 0.6 * this.r()); this.ft = 0; } return; }
      if (!this.plot) return this.keepWay();
    }
    const w = this.plot, L = this.candidate(w); w.k++; if (L && L.every((a) => this.fits(a, L)) && this.accept(this.fl, L)) { for (const a of L) { a.id = ++this.id; this.attacks.push(a); this.stat.by[a.type] = (this.stat.by[a.type] || 0) + 1; this.out.push({ e: "warn", a, first: a === L[0] }); this.log.push([+t.toFixed(2), a.type]); } this.plot = null; return; }
    if (w.bar && w.k === 24 && w.bar.length > 1) w.bar = w.bar.slice(0, 1); if (w.k >= (w.bar ? 36 : 14)) { this.plot = null; this.stat.skipped++; }
  }
  keepWay() { if (this.way && this.stage === "ring" && this.way[this.way.length - 1].t < this.t + 1.6) this.accept(this.fl); }
  combo() { const n = this.barN++; if (n < 3 && this.lv < 2 && this.level < 2) return [["low"], ["high"], ["wave"]][n]; const u = this.r(), p = this.pace.p, a = Math.max(0.05, 0.4 - p * 0.5), b = Math.max(0.35, 0.95 - p * 0.55); return this.r.pick(COMBO[u < a ? 0 : u < b ? 1 : 2]); }
  // 棒・壁の通り道：広い床は端から、ドーナツは前か後ろから、サイコロは今居る面の端から隣の面まで
  track() { const r = this.r, sf = this.sf; if (this.stage === "ring") { const s = Math.floor(this.p.x), front = r() < 0.7; return front ? sf.track(sf.ringRow(s + 12, 1), 1, 24) : sf.track(sf.ringRow(s - 8, 0), 0, 30); } const d = r.int(4), f = this.stage === "flat" ? 0 : Math.max(0, this.p.f); return sf.track(sf.edgeRow(f, d), d, this.stage === "flat" ? FLAT : CUBE * 2); }
  candidate(w) {
    const r = this.r, P = this.pace, t = this.t, sf = this.sf, o = { w: P.warn, v: P.speed }, mk = (type, q) => makeAttack(sf, type, t, { ...o, ...q }); if (w.bar) { const tr = this.track(), g = T.low.speed * P.speed * (0.86 - 0.12 * Math.min(1, P.p)); let gap = 0; return w.bar.map((k, n) => { if (n) gap += g * (P.p > 0.5 && r() < 0.35 ? 1.5 : 1); return mk(k, { tr, gap, nth: n }); }); }   // 間が 1 つだけ長い組が混ざる（同じ拍で押すと当たる）
    const O = ORDER[this.stage], type = w.k < 9 ? w.type : r.pick(O.slice(0, this.kinds)), lead = r() < 0.5 ? 0.45 : 0, q = cp(this.p); sf.step(q, this.vx * lead, this.vy * lead); let me = sf.cellOf(q); if (me < 0) me = this.safe; const aim = r() < P.aim && w.k < 6, solid = (c) => c >= 0 && this.fl.solid(c, t), some = (n) => { for (let k = 0; k < 20; k++) { const m = sf.at(me), a = 2 * Math.PI * r(), l = n * Math.sqrt(r()); sf.step(m, Math.cos(a) * l, Math.sin(a) * l); const c = sf.cellOf(m); if (solid(c)) return c; } return -1; };
    if (type === "drill" || type === "ball" || type === "mega") {
      if (this.stage === "ring" && type === "drill" && r() < 0.6) { const c = aim ? me : some(5), i = c < 0 ? 0 : sf.ij(c)[0]; return [0, 2].map((k) => mk("drill", { tr: sf.track([sf.c(0, mod(i + k * (r() < 0.5 ? 1 : 2), SECT), 0)], 2, LANES), lane: 0, half: 0.42, gap: k * 0.6 })); }   // 真ん中の機械から外へ
      const tr = this.track(), on = sf.on(tr, sf.at(me)), l = aim && on ? Math.floor(on[1]) : r.int(tr.w); if (type === "mega") return [mk("mega", { tr, lane: Math.max(1, Math.min(tr.w - 2, l)) })]; if (type === "drill") return [mk("drill", { tr, lane: l })];
      const s = r() < 0.5 ? 1 : -1; return [0, 1, 2].map((k) => [l + s * (k - 1) * (tr.w > 5 ? 1 : 1.5) | 0, k]).filter(([e]) => e >= 0 && e < tr.w).map(([e, k]) => mk("ball", { tr, lane: e, gap: k * 1.9 }));   // 鉄球：となりの列を、ずれて転がって来る
    }
    if (type === "door") { const tr = this.track(), on = sf.on(tr, sf.at(me)), c = Math.max(0, Math.min(tr.w - 1, (on ? Math.floor(on[1]) : tr.w >> 1) + r.int(7) - 3)), n = tr.w > 5 ? 2 : 1, a = Math.min(tr.w - n, c), open = [...Array(n).keys()].map((k) => a + k); if (tr.w > 9) { const b = mod(a + 5 + r.int(4), tr.w - 1); open.push(b, b + 1); } return [mk("door", { tr, open, sill: P.p > 0.55 && r() < 0.5 })]; }
    if (type === "cutter") return this.cutter(me, mk); if (type === "bomb") { const n = P.p > 0.7 ? 3 : P.p > 0.25 ? 2 : 1, L = [], used = new Set(); for (let k = 0; k < n; k++) { const c = k || !aim ? some(3.5) : me; if (c < 0 || used.has(c)) continue; used.add(c); L.push(makeAttack(sf, "bomb", t + k * 0.28, { ...o, c })); } return L.length ? L : null; }
    if (type === "sweep") { let c = -1; if (this.stage === "cube") c = sf.c(this.p.f, 3, 3); else for (let k = 0; k < 8 && c < 0; k++) { const e = some(3), [i, j] = e < 0 ? [0, 0] : sf.ij(e); if (i > 2 && j > 2 && i < 10 && j < 10 && sf.dist(sf.at(e), this.p) > 1.2) c = e; } if (c < 0 || sf.dist(sf.at(c), this.p) < 1.1 || c === this.dock) return null; const m = sf.plane(sf.at(c)), y = sf.plane(this.p); return [mk("sweep", { c, th: Math.atan2(y[1] - m[1], y[0] - m[0]) + Math.PI / 2 * (r() < 0.5 ? 1 : -1), dir: r() < 0.5 ? 1 : -1, om: (2 * Math.PI) / P.spin, turns: 2.25 })]; }
    const c = aim ? me : some(3); if (!solid(c)) return null; if (type === "down" && P.p > 0.4) { const L = [0, 1, 2].map((k) => { let e = c, d = w.k % 4; for (let q = 0; q < k && e >= 0; q++) { const z = sf.nb(e, d); if (z >= 0) d = sf.nd(e, d); e = z; } return e; }).filter(solid); return L.map((e, k) => makeAttack(sf, "down", t + k * 0.16, { ...o, c: e })); } return [mk(type, { c })];
  }
  cutter(me, mk) {   // 丸のこの道：5〜6 マス離れた所から、曲がりながら今居るマスを通り抜ける
    const r = this.r, sf = this.sf, back = (c, d, n) => { const L = []; for (let k = 0, run = 0; k < n; k++) { const e = sf.nb(c, d); if (e < 0) { const o = [2, 3, 0, 1].filter((q) => (q >> 1) !== (d >> 1) && sf.nb(c, q) >= 0); if (!o.length) break; d = r.pick(o); run = 0; k--; if (L.length > 30) break; continue; } const nd = sf.nd(c, d); L.push([c, d, e, nd]); c = e; d = nd; if (++run > 1 && r() < 0.42) { const o = [0, 1, 2, 3].filter((q) => (q >> 1) !== (d >> 1) && sf.nb(c, q) >= 0); if (o.length) { d = r.pick(o); run = 0; } } } return L; };
    const d = r.int(4), A = back(me, d, 6), B = back(me, d ^ 1, 9); if (A.length < 5 || B.length < 5) return null; const path = []; for (const [, , e, nd] of A.reverse()) path.push({ c: e, d: nd ^ 1 }); for (const [c, q] of B) path.push({ c, d: q }); path.push({ c: B[B.length - 1][2], d: B[B.length - 1][3] }); for (let k = 0; k < path.length - 1; k++) { if (sf.nb(path[k].c, path[k].d) !== path[k + 1].c) return null; path[k].e = sf.nd(path[k].c, path[k].d); } return [mk("cutter", { path })];
  }
  fits(a, group) {
    const L = this.attacks.filter((b) => b.end > this.t), P = this.pace, bar = a.nth !== undefined, V = (k) => ["up", "down", "bomb", "sweep"].includes(k); if (L.length >= P.cap + (bar ? 4 : 2) || L.filter((b) => b.type === a.type).length + group.filter((b) => b.type === a.type).length > T[a.type].max) return false;
    const gap = (b) => (b.type === "high" ? Math.max(P.apart, 0.26) : Math.max(P.apart, 0.36)), mine = new Map(); for (const q of a.cells) if (q.k === "act") mine.set(q.c, [...(mine.get(q.c) || []), q]); if (mine.size) for (const b of [...L, ...group]) { if (b === a) continue; for (const p of b.cells) { if (p.k !== "act" || !mine.has(p.c)) continue; for (const q of mine.get(p.c)) if (q.a < p.b + gap(b) && p.a < q.b + gap(a)) return false; } }   // 跳ぶ・しゃがむが重ならない
    if (!bar) for (const q of a.cells) { if (q.k !== "full") continue; let n = 0; for (const b of L) if (b.cells.some((p) => p.c === q.c && p.k === "full" && p.b > this.t)) { n++; if (V(a.type) && V(b.type)) return false; } if (n > 1) return false; } return true;
  }
  route() {
    const L = this.way, k = L ? L.findIndex((q) => q.t > this.t) : -1, c = L && L[k < 0 ? L.length - 1 : k].c; if (L) { const v = this.sf.toward(this.p, c); if ((v[0] || v[1] || this.cell === c) && Math.hypot(...v) < (this.air ? 2.2 : 1.15)) return k < 0 ? [{ t: this.t, c }] : L.slice(k); }
    return this.air && !this.hasFloor(this.p) ? null : plan({ sf: this.sf, t: this.t, p: this.p, fl: this.fl, known: this.attacks.filter((b) => b.end > this.t), score: this.score() });
  }
}
