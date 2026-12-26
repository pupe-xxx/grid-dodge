// 続けて遊ぶ計算だけ（画面も音も知らない）。step() を毎秒 60 回呼ぶ。起きた事は out に積む
import { DT, SPEED, HP, INVUL, EDGE, AIR, PEAK, BUFFER, DUCK_IN, DUCK_SPEED, GRACE, T, PLAN, MUZZLE, PAD_TIME, BREATH, HIGH_ITEM, SLIDE, SINK_WARN, RISE, SHIFT, SWAP, COMBO, ORDER, ROLE, DECKCARDS, SECT, LANES, CUBE, WARN, MINWARN, TWOWAY, CEIL, DECK, SHAKE, FLOW, CARS, TURN_WARN, TURN_REST, WIDER, LEVEL, HURT, TOSS, LEAD, MATCH, SURV, DOWN, BACK_INV, pace, paceAt, rankP, beat } from "./rules.js";
import { rng } from "./rng.js";
import { Floor } from "./floor.js";
import { makeAttack, touches, plan, dangerAt } from "./danger.js";
import { DX, DY, deckStart, carStart, deckAt } from "./surface.js";
import { load, goals, GOAL, GOALX, RUN, HALLS, HUB, GATEKIND, GATEMODE, GATE_S, LOOP, routeAt, routeS, drawBag, schedule } from "./stages.js";
import { follow, act } from "./pilot.js";
const CARDS = { eight: ["gate", "gate", "gate", "gate", "gate", "path", "path", "path", "here", "here"], flow: ["here", "path", "path", "path", "path", "gate", "gate", "gate"], cars: ["here", "here", "path", "path", "path", "gate", "gate", "gate"], cube: ["here", "here", "path", "path", "path", "gate", "gate", "gate", "gate"] };   // 床ごとの、攻撃の役割の割合
const BAR1 = ["low", "high", "wave"], FALL = 0.6, HOLE = 13, mod = (a, n) => ((a % n) + n) % n, cp = (p) => ({ f: p.f, x: p.x, y: p.y }), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export class Game {
  // lv＝こなした数から始める、at＝順番の何番目から、level＝難しさ、endless＝当たっても終わらず、16 秒ごとに次へ、tough＝当たっても終わらない
  constructor({ seed = 1, lv = 0, at = 0, level = 1, endless = false, stay = false, tough = false, rule = "", route = null, rank = 1, only = "" } = {}) {   // rule＝match（試合）・surv（サバイバル）・drill（練習）。route＝床の並び、rank＝サバイバルの段、only＝練習で出す攻撃（none＝出さない）
    Object.assign(this, { seed, lv, level, endless, stay, tough, r: rng(seed, 10), n: 0, t: 0, vx: 0, vy: 0, mx: 0, my: 0, cx: 0, cy: 0, dv: 0, z: 0, air: 0, want: 0, duck: 0, fall: 0, hp: HP, inv: 0, inp: [0, 0], keep: null, leap: -1, attacks: [], fixed: [], out: [], log: [], state: "play", id: 0, plot: null, cards: [], lastRole: "", hold: null, noPick: 0, on: null, trans: null, ft: 0, spin: 0, floorKind: null, toss: false, fy: 0, first: true, used: {}, ghosting: false, barN: 0, pathN: 0, rule, rank, only, clock: 0, down: 0, gauge: 0, prog: 0, floors: [] });
    this.route = route || (rule === "surv" ? [] : RUN); this.max = rule === "match" ? MATCH.hp[level] : rule === "surv" ? SURV.hp : HP; this.hp = this.max; if (rule === "surv") this.bag = rng(seed, 30);
    this.stat = { hits: 0, falls: 0, hitBy: {}, by: {}, role: {}, floor: {}, skipped: 0, planMs: 0, planN: 0, planSum: 0, missions: [] }; this.run = at; this.enter();
  }
  get cell() { return this.on2(this.p); }
  on2(p) { const q = this.sf.decks ? this.sf.deckCell(p) : -1; return q >= 0 ? q : this.sf.cellOf(p); }   // 動く橋・列車の上なら、その番号
  get tile() { return this.fl.under(this.p, this.t); }
  get left() { return this.goals.filter((q) => !q.done); }
  get pace() { return this.rule === "surv" ? paceAt(rankP(this.rank)) : this.rule ? paceAt(LEVEL[this.level][1]) : pace(this.lv, this.level); }
  spot(n) { const L = this.route; if (this.rule === "surv") while (L.length <= n) L.push(...drawBag(this.bag, L.length ? L[L.length - 1][0] : "")); return L[n % L.length]; }   // n 番目の床
  get kind() { return this.sf.kind; }
  get dead() { return this.goals.length - this.left.length; }
  // ---- 床の入れ替え
  enter() {
    const [kind, k] = this.spot(this.run), L = load(kind, k), sf = (this.sf = L.sf); sf.now = this.t; const t1 = this.t + (this.trans ? SHIFT - SWAP : 0); if (kind === "bridge") deckStart(t1); if (kind === "cars") carStart(t1 + 1); if (kind === "flow") { sf.sched = schedule(rng(this.seed + this.run * 57, 50), t1); this.spawnAt = t1 - 1.4; } this.marks = L.L; this.fl = new Floor(sf, L.solid); this.gateN = 0; this.land = [...L.solid.keys()].filter((c) => L.solid[c]); this.stage = kind; this.map = k; this.hub = kind === "eight" ? HUB.map(([i, j]) => sf.c(0, i, j)) : []; this.hubD = kind === "eight" ? sf.field(this.hub, (c) => !!L.solid[c]) : null; this.armed = false; this.fixed = kind === "bridge" ? (this.only === "none" ? [] : CEIL).map((y, k2) => ({ type: "ceil", y, half: T.ceil.half, id: -1 - k2, at: 0, end: Infinity, cells: [] })) : [];
    this.p = kind === "ring" ? { f: 0, x: 0.5, y: 2.5 } : kind === "bridge" ? this.only === "ceil" ? { f: 0, x: DECK.x0 + DECK.w / 2, y: deckAt(this.t)[0] } : { f: 0, x: DECK.x0 - 1.5, y: 7.5 } : kind === "cars" ? { f: 0, x: 1.5, y: CARS.H / 2 } : this.only === "lap" ? sf.at(this.land.find((c) => this.hubD[c] > 5.5 && this.hubD[c] < 7.5)) : { f: 0, x: sf.W / 2, y: sf.H / 2 }; this.vx = this.vy = this.mx = this.my = this.cx = this.cy = this.dv = this.fx = this.fy = this.z = this.air = this.duck = 0; this.way = this.keep = null; this.inp = [0, 0]; this.toss = false; this.leap = -1; this.safe = this.cell; if (kind === "ring") this.ringInit(); this.begin(); this.out.push({ e: "swap", yaw: ["ring", "bridge", "cars"].includes(kind) ? Math.PI / 2 : 0 });
  }
  begin() {   // 今の床で、次の目標を始める
    const [g, L, dock] = goals(this.stage, this.map, this.marks, this.sf, rng(this.seed + this.run * 131, 20)); this.goal = g; this.prog = this.t; this.now = { stage: this.stage, map: this.map, rank: this.rank, t: this.clock, hits: this.stat.hits, falls: this.stat.falls, backs: 0 }; this.g = { ...GOAL[g], ...GOALX[this.stage] }; this.goals = L; this.dock = dock; this.hold = null; this.mt = this.t; this.mhits = this.stat.hits; this.kinds = this.pace.p < 0.3 ? 4 : 99; this.used = {}; this.first = true; this.kt = this.t; this.plot = null; const t = this.t + (this.t ? BREATH * 0.6 : BREATH); this.next = this.t; this.gateT = -9; this.padT = -9; this.floorAt = t + 3.5; this.ft = 0; this.floorKind = null; this.leg = { from: 0 }; this.landed = 0; this.quake = { n: 0, at: this.rule === "drill" ? -9 : t - 2, dead: 0, due: false }; this.cards = []; const back = this.endless && this.seed % 2 ? 1 : 0; this.loop = g === "loops" ? { leg: back, turnAt: 0, flip: true, s: back * LOOP } : null; if (g === "shoot") this.nextCell(); this.out.push({ e: "mission" });
  }
  done() {
    this.lv++; const F = this.now; this.floors.push({ ...F, t: this.clock - F.t, hits: this.stat.hits - this.stat.falls - F.hits + F.falls, falls: this.stat.falls - F.falls }); this.stat.missions.push([this.goal, +(this.t - this.mt).toFixed(1), this.stat.hits - this.mhits]); const up = this.rule === "match" ? MATCH.heal[this.level] : this.rule ? 0 : 1; if (up && this.hp < this.max) { this.hp = Math.min(this.max, this.hp + up); this.out.push({ e: "heal" }); }   // やさしい＝全回復、ふつう＝2、むずかしい＝回復なし（本人 12-26）
    this.out.push({ e: "done" }); this.toss = false; this.attacks = []; this.plot = null; this.on = null; this.hold = null; this.way = this.keep = null; this.down = 0; if (this.rule === "match" && this.run + 1 >= this.route.length) { this.state = "clear"; this.out.push({ e: "allclear" }); return; }
    this.trans = { kind: "shift", t0: this.t, dur: SHIFT, from: cp(this.p), sf: this.sf, z: this.z }; this.out.push({ e: "shift", next: this.spot(this.run + 1)[0] });
  }
  transStep() {
    const q = this.trans, u = (this.t - q.t0) / q.dur; if (!q.swapped && this.t - q.t0 >= SWAP) { q.swapped = true; this.run++; this.enter(); } if (q.swapped && this.t - q.t0 >= q.dur - LEAD) this.direct();   // 動けるようになる時には、1 発目の予告が始まっている（本人 12-26）
    if (u >= 1) { this.trans = null; this.mt = this.t; this.out.push({ e: "land", big: true }); }
  }
  hasFloor(p) { return this.fl.under(p, this.t) >= 0; }
  probe(dx, dy) { const q = cp(this.p); this.sf.step(q, dx, dy); return this.hasFloor(q); }
  free(dx = 0, dy = 0) { return this.probe(dx - EDGE, dy) && this.probe(dx + EDGE, dy) && this.probe(dx, dy - EDGE) && this.probe(dx, dy + EDGE); }
  go(dx, dy) { const f = this.p.f; if (this.sf.kind === "ring") return this.goRing(dx, dy); const k = this.sf.step(this.p, dx, dy); if (!k && f === this.p.f) return; for (let q = 0; q < k; q++) { [this.vx, this.vy] = [-this.vy, this.vx]; [this.mx, this.my] = [-this.my, this.mx]; this.inp = [-this.inp[1], this.inp[0]]; if (this.keep) this.keep = { ...this.keep, mx: -this.keep.my, my: this.keep.mx }; } this.out.push({ e: "turn", k }); }   // 面をまたぐと、向きの数え方が回る
  goRing(dx, dy) {   // ドーナツ：進むと床の向きの数え方（前＝円の接線）が回る。走る勢いは画面の向きのまま保つので、前を押すとまっすぐ進む。spin＝画面が見ている向きを直す分
    const a = (2 * Math.PI * dx) / this.sf.arc(this.p.y) / SECT, c = Math.cos(a), s = Math.sin(a), rot = (x, y) => [x * c - y * s, y * c + x * s]; this.sf.step(this.p, dx, dy); this.spin += a; [this.vx, this.vy] = rot(this.vx, this.vy); [this.mx, this.my] = rot(this.mx, this.my); this.inp = rot(...this.inp); if (this.keep) { const [mx, my] = rot(this.keep.mx, this.keep.my); this.keep = { ...this.keep, mx, my }; }
  }
  step(mx = 0, my = 0, jump = false, duck = false) {
    if (this.state !== "play") return; this.n++; this.t = this.n * DT; this.sf.now = this.t; this.inv = Math.max(0, this.inv - DT); this.noPick = Math.max(0, this.noPick - DT); this.floorStep(); if (this.trans) return this.transStep(); if (this.rule) this.clock += DT; if (this.down) { if (this.t < this.down) return; this.revive(); } if (this.rule === "surv") this.climb(); this.inp = [mx, my];
    if (this.fall) this.falling(); else this.move(...this.inp, jump, duck); const e = DT / 0.15; this.mx += (this.vx - this.mx) * e; this.my += (this.vy - this.my) * e; this.direct();
    for (const a of this.attacks) { if (!a.fired && this.t >= a.go) { a.fired = true; this.out.push({ e: "go", a }); } if (a.boom && !a.blew && this.t >= a.boom) { a.blew = true; this.out.push({ e: "boom", a }); } if (!this.fall && touches(a, this)) this.hit(a.type, a); }
    for (const a of this.fixed) if (!this.fall && touches(a, this)) this.hit(a.type, a);
    if (this.rule === "drill") for (const a of this.attacks) if (this.t >= a.end && !a.over) { a.over = true; if (!this.attacks.some((b) => b.grp === a.grp && !b.over)) { if (a.grp !== this.hitG) this.stat.passed = (this.stat.passed || 0) + 1; } }   // 練習：よけた回数
    this.attacks = this.attacks.filter((a) => this.t < a.end + 0.8); if (this.state === "play" && !this.fall && !this.down) this.goalStep(); if (this.endless && !this.down && !this.stay && !this.trans && this.t - this.mt > 16) this.done();
  }
  // 体力 0 から戻る：こなした目標も、運んでいる物も残す。8 の字は、つないだ線の続きへ
  revive() {
    this.down = 0; if (this.rule === "match" && MATCH.again[this.level]) { const F = this.now; this.enter(); this.now = F; Object.assign(this, { hp: this.max, inv: BACK_INV, fall: 0, want: 0 }); this.out.push({ e: "revive", again: true }); return; }   // むずかしい：その床の最初から（本人 12-26）
    if (this.loop) { const q = routeAt(this.loop.s); this.p = { f: 0, x: q.x + this.sf.W / 2, y: q.y + this.sf.H / 2 }; } this.p = this.sf.at(this.near(true)); const q = this.loop && this.gate(); if (q) q.st = 0, q.inn = false;
    Object.assign(this, { hp: this.max, inv: BACK_INV, fall: 0, air: 0, z: 0, vx: 0, vy: 0, mx: 0, my: 0, dv: 0, fx: 0, fy: 0, toss: false, want: 0, duck: 0, leap: -1, way: null, keep: null, next: this.t + 0.15, first: true, prog: this.t }); this.out.push({ e: "back" }, { e: "revive" });
  }
  climb() { if (this.rank >= SURV.max) { this.gauge = 0; return; } if (this.t - this.prog < SURV.idle) this.gauge += DT; if (this.gauge >= SURV.up) { this.gauge -= SURV.up; this.rank++; this.out.push({ e: "rank", up: true }); } }   // サバイバル：進みながら生き残った時間で上がる
  move(mx, my, jump, duck) {
    this.want = jump ? BUFFER : Math.max(0, this.want - DT); if (this.want > 0 && !this.air) { this.air = AIR; this.want = 0; this.out.push({ e: "jump" }); }
    let land = false; if (this.air) { this.air -= DT; if (this.air <= 1e-6) { this.air = 0; land = true; this.toss = false; } const u = 1 - this.air / AIR; this.z = this.air ? 4 * PEAK * u * (1 - u) : 0; }
    this.duck = Math.max(0, Math.min(1, this.duck + (duck && !this.air ? DT : -DT) / DUCK_IN));
    const s = !this.air && this.fl.slides.length && this.fl.slideOn(this.p, this.t), cv = s ? s.dir / SLIDE : 0; this.cx = s && s.row ? cv : 0; this.cy = s && !s.row ? cv : 0; if (s) this.go(this.cx * DT, this.cy * DT); if (this.sf.flow) { if (!this.air) [this.fx, this.fy] = this.hasFloor(this.p) ? this.sf.flowAt(this.p) : [0, 0]; if (this.fx || this.fy) { this.cx += this.fx; this.cy += this.fy; this.go(this.fx * DT, this.fy * DT); } } if (!this.air) this.dv = this.fl.carry(this.p, this.t); if (this.dv) this.go(0, this.dv * DT);   // ずれる床・動く橋に運ばれる（橋から跳んだ時は、橋の速さを保つ）
    if (land && !this.hasFloor(this.p)) for (let k = 0, best = 9; k < 16; k++) for (const r of [0.12, 0.23, GRACE]) { const a = (k * Math.PI) / 8, dx = Math.cos(a) * (r + EDGE * 0.4), dy = Math.sin(a) * (r + EDGE * 0.4); if (r < best && this.probe(dx, dy)) { best = r; this.save = [dx, dy]; } }   // 端に少し足りない時は、つかまって乗る
    if (this.save) { this.go(...this.save); this.save = null; } if (land && this.hasFloor(this.p)) this.out.push({ e: "land" });
    if (!this.air && !this.hasFloor(this.p)) { this.fall = FALL; this.vx = this.vy = 0; this.out.push({ e: "fall" }); return; }
    const l = Math.hypot(mx, my), k = (l > 1 ? 1 / l : 1) * SPEED * (this.duck > 0.5 ? DUCK_SPEED : 1), e = this.toss ? 0 : this.air ? 0.16 : 0.5; this.vx += (mx * k - this.vx) * e; this.vy += (my * k - this.vy) * e; const dx = this.vx * DT, dy = this.vy * DT;
    if (this.air) return this.go(dx, dy);   // 跳んでいる間は、床の外へも出られる。1 マスの穴なら向こうに届く
    const ok = this.free() ? (x, y) => this.free(x, y) : (x, y) => this.probe(x, y); if (ok(dx, dy)) return this.go(dx, dy); if (ok(dx, 0)) this.go(dx, 0); else this.vx = 0; if (ok(0, dy)) this.go(0, dy); else this.vy = 0;
  }
  falling() { this.toss = false; this.fall -= DT; this.z = -22 * (FALL - this.fall) ** 2; if (this.fall > 0) return; this.fall = 0; this.z = 0; this.stat.falls++; if (this.loop) { const q = routeAt(this.loop.s); this.p = { f: 0, x: q.x + this.sf.W / 2, y: q.y + this.sf.H / 2 }; this.p = this.sf.at(this.near()); } else this.p = this.sf.at(this.near(true)); this.air = 0;   // 8 の字は、つないだ線の続きへ戻す（先へ戻すと、線が途切れて進めなくなる）
    this.dv = 0; this.way = this.keep = null; this.inv = 0; if (!this.trans) this.hit("fall", null); this.inv = 1.6; const q = this.loop && this.gate(); if (q) q.st = 0, q.inn = false; this.out.push({ e: "back" }); }
  get lost() { const L = this.loop; if (!L || this.trans) return false; const q = routeAt(L.s); return Math.hypot(q.x + this.sf.W / 2 - this.p.x, q.y + this.sf.H / 2 - this.p.y) > 7; }   // 8 の字：つないだ線の続きから離れている
  near(calm) {   // 近くの、しばらく動かない床
    const t = this.t, sf = this.sf, p = this.p; if (this.stage === "cars") return sf.N + clamp(Math.floor((p.x + 0.5) / (CARS.w + 1)), 0, CARS.n - 1) * sf.dn + ((CARS.h - 1) / 2) * CARS.w + 1; let b = -1, d = 1e9; for (let c = 0; c < sf.N; c++) { if (!this.fl.solid(c, t)) continue; const q = sf.at(c), ring = sf.kind === "ring"; if (!ring && !this.fl.steady(c, t)) continue; if (this.stage === "bridge" && q.x > sf.W / 2 !== !!this.leg.from) continue; if (this.fl.slides.some((s) => Math.floor(s.row ? q.y : q.x) === s.k)) continue; let l = sf.near(p, q) ? sf.dist(p, q) : 9 + sf.dist({ ...p, f: q.f }, q); if (ring && this.fl.a[c] - t < 4.5) l += 40; if (calm && this.attacks.some((a) => a.cells.some((z) => z.c === c && z.b > t && z.a < t + 1.3))) l += 6; if (l < d) { d = l; b = c; } } return b < 0 ? this.safe : b;
  }
  // ---- 目標
  finish(q) { q.done = true; this.prog = this.t; this.out.push({ e: "goal", q }); if (!this.left.length) this.done(); }
  // 今めざせる所の一覧。{ q：目標, c：代表のマス, cells：どれを踏んでもよいマス, kind：形 }
  aims(bot) {
    const sf = this.sf, k = this.goal; if (this.hold) return this.dock >= 0 ? [{ q: this.hold, c: this.dock, cells: [this.dock], kind: "dock" }] : [];
    if (k === "relay") { const q = this.left[0]; return q ? [{ q, c: q.c, cells: [q.c], kind: "pole" }] : []; }
    if (k === "loops") {   // 線から離れたら、門でなく線の続きを指す。自動の手は、いつも線に沿って走る
      const L = this.loop, q = this.gate(), g = q ? GATE_S[q.k] : L.leg ? 0 : LOOP, v = L.leg ? -1 : 1, far = Math.abs(g - L.s); if (!this.lost && (!bot || far < 6)) return this.seq().slice(0, 1);
      for (let e = this.lost ? 0 : 4; e < far + 1; e++) { const z = routeAt(L.s + v * Math.min(e, far)), x = z.x + sf.W / 2, y = z.y + sf.H / 2, cells = [...Array(sf.N).keys()].filter((c) => { const a = sf.at(c); return Math.hypot(a.x - x, a.y - y) < 1.3 && this.fl.solid(c, this.t); }); if (cells.length) return [{ q: this, c: cells[Math.floor(cells.length / 2)], cells, kind: "hub" }]; }
      return this.seq().slice(0, 1);
    }
    return this.left.filter((q) => q.c >= 0).map((q) => ({ q, c: q.c, cells: q.cells || [q.c], kind: k }));
  }
  // 8 の字：次に通る門（この向きの 4 つを抜けたら null＝真ん中へ戻る）と、その先に踏む所の並び
  gate() { const L = this.loop; return this.goals.slice(L.leg * 4, L.leg * 4 + 4).find((q) => !q.done) || null; }   // 帰りは 2 つだけ
  get rest() { const L = this.loop; return !!L && L.turnAt > 0 && this.t < L.turnAt + TURN_REST; }   // 折り返しの間は、門の攻撃・輪を回る棒・貨車を新しく出さない
  seq() {
    const L = this.loop, out = [], hub = { q: { c: this.hub[4] }, c: this.hub[4], cells: this.hub, kind: "hub" }, add = (leg) => { for (const q of this.goals.slice(leg * 4, leg * 4 + 4)) if (!q.done) { if (!q.st) out.push({ q, c: q.c, cells: q.front, kind: "gate" }); out.push({ q, c: q.c, cells: q.exit, kind: "gate" }); } out.push(hub); }; add(L.leg); if (!L.leg) add(1); return out;
  }
  loopStep(c) {
    const L = this.loop, t = this.t, p = this.p, q = this.gate(); if (L.leg && !L.flip && t >= L.turnAt) { L.flip = true; this.out.push({ e: "flip" }); }
    // 道の続きから 6 マス先までだけを読む（角を斜めに跳ぶ分の余裕）。輪を飛ばして門だけを通っても、進んだ事にも抜けた事にもならない
    const x = p.x - this.sf.W / 2, y = p.y - this.sf.H / 2, g = q ? GATE_S[q.k] : L.leg ? 0 : LOOP, [s, w] = L.leg ? routeS(x, y, Math.max(g, L.s - 6), L.s) : routeS(x, y, L.s, Math.min(g, L.s + 6)); if (w < 2.4) L.s = L.leg ? Math.min(L.s, s) : Math.max(L.s, s); const here = Math.abs(L.s - g) < (q ? 0.4 : 1.9);
    if (!q) {   // 4 つ抜けたら、真ん中の 3×3 へ戻る。行きの後は 2 秒で全部の門が反転し、帰りの後は達成
      if (c < 0 || this.air || !here || !this.hub.includes(c)) return; if (L.leg) { L.s = 0; return this.done(); }
      L.leg = 1; L.s = LOOP; L.turnAt = t + TURN_WARN; L.flip = false; this.quake.due = false; this.quake.at = Math.max(this.quake.at, L.turnAt + TURN_REST - SHAKE.eight.min); if (this.plot?.role === "gate") this.plot = null; this.out.push({ e: "turnback" }); return;
    }
    if (!L.flip) return;
    const u = (p.x - q.x) * DX[q.d] + (p.y - q.y) * DY[q.d], l = q.d >= 2 ? p.x - q.x : p.y - q.y, o = Math.floor(u + 0.5); if (Math.abs(l) > 1.5 || o < -2 || o > 1) q.st = 0; else if (o === -2) q.st = 1; else if (u >= 0.95 && q.st && here) { q.done = true; q.inn = false; L.s = g; this.prog = t; this.out.push({ e: "goal", q }); if (L.leg && !this.gate()) this.done(); return; }   // 門：手前から入って、出口まで抜けたら済み。裏から入っても数えない
    const inn = !!q.st && o >= -1; if (inn !== !!q.inn) { q.inn = inn; this.out.push({ e: "gate", q }); }
  }
  goalStep() {
    const c = this.tile, k = this.goal; this.on = null; if (this.endless) return; if (c >= 0 && (c < this.sf.N || this.stage === "cars") && !this.air) this.safe = c;
    if (k === "relay") { if (c < 0 || this.air || c >= this.sf.N) return; const e = this.p.x > this.sf.W / 2 ? 1 : 0; if (e !== this.leg.from) { this.leg.from = e; this.landed++; } const q = this.left[0]; if (q && c === q.c) this.finish(q); return; }
    if (k === "loops") return this.loopStep(c);
    const q = c < 0 ? null : this.goals.find((g) => !g.done && (g.ride ? g.c >= 0 && Math.hypot(g.x - this.p.x, g.y - this.p.y) < 0.85 : g.c === c));
    if (k === "shoot") { for (const g of [...this.goals.filter((g) => !g.done && g.c >= 0).slice(0, 1).map((g) => ["c", g]), ...(this.dock >= 0 ? [["dock", this]] : [])]) if (this.fl.a[g[1][g[0]]] - this.t < 1.2) g[1][g[0]] = this.ahead(9); }   // 床が削れてくる前に、先へ移る
    if (q && k === "collect" && (!q.high || this.z > HIGH_ITEM)) return this.finish(q); if (q && (k === "light" || k === "lamps") && !this.air) return this.finish(q);
    if (q && k === "pads") { if (this.air) return; this.on = q; const b = Math.floor(q.p * 2); q.p += DT; this.prog = this.t; if (Math.floor(q.p * 2) !== b) this.out.push({ e: "tick", q }); if (q.p >= PAD_TIME) this.finish(q); return; }
    if (k !== "carry" && k !== "shoot") return;
    if (this.hold) { if (c === this.dock) { const h = this.hold; this.hold = null; h.c = c; if (k === "shoot") { this.dock = -1; this.out.push({ e: "shoot", c }); h.done = true; if (this.left.length) this.nextCell(); } this.finish(h); } } else if (q && !this.noPick) { this.hold = q; this.prog = this.t; q.c = -1; this.out.push({ e: "pick", q }); if (k === "shoot") this.dock = this.ahead(6); }
  }
  ahead(n) { const s = Math.floor(this.p.x), r = this.r; for (let k = 0; k < 60; k++) { const c = this.sf.c(0, mod(s + n + r.int(5), SECT), r.int(LANES)); if (this.fl.solid(c, this.t) && this.fl.a[c] - this.t > 5) return c; } return this.sf.c(0, mod(s + 5, SECT), 2); }
  nextCell() { const q = this.left[0]; if (q) q.c = this.ahead(5); }
  hit(type, a) {
    if (this.inv > 0) return; this.inv = INVUL; const wave = type === "wave" || (type === "up" && !dangerAt(a, this.cell, this.t)); if (wave) this.throw_(a); else this.hp = Math.max(0, this.hp - this.hurt(type, a)); this.stat.hits++; this.stat.hitBy[type] = (this.stat.hitBy[type] || 0) + 1; this.log.push([+this.t.toFixed(2), "当", type]); this.hitG = a?.grp; this.out.push({ e: "hit", a, type, wave });
    const ko = this.hp <= 0 && !this.endless && !this.tough; if (this.hold && this.goal !== "shoot" && !(ko && this.rule)) { const h = this.hold; h.c = this.near(); this.hold = null; this.noPick = 0.8; this.out.push({ e: "drop", q: h }); } if (ko && this.rule) { this.down = this.t + DOWN; this.now.backs++; this.stat.backs = (this.stat.backs || 0) + 1; this.attacks = []; this.plot = null; this.way = this.keep = null; this.duck = 0; this.out.push({ e: "down" }); if (this.rule === "surv" && this.rank > 1) { this.rank = Math.max(1, this.rank - SURV.drop); this.out.push({ e: "rank", up: false }); } } else if (ko) { this.state = "over"; this.out.push({ e: "over" }); }
  }
  hurt(type, a) { const o = type === "split" && this.sf.on(a.tr, this.p); return (type === "lap" && a.m === "low") || (o && a.modes[Math.min(a.modes.length - 1, Math.floor(o[1]))] === "low") ? HURT.low : HURT[type] || 1; }   // とげの棒の形をした物は、どの床でも 2 減る
  throw_(a) {   // 黄色い波：進む向き（ハンマーの輪は外向き）へ、2 マス飛ばされる。飛んでいる間は動かせない。床に運ばれる速さは消す（ベルトの上でも、どちら向きでも 2 マス）
    let x, y; if (a.tr) { const o = this.sf.on(a.tr, this.p), d = a.tr.dirs[Math.max(0, Math.min(a.tr.len - 1, Math.floor(o ? o[0] : 0)))]; [x, y] = [DX[d], DY[d]]; } else { const v = this.sf.toward(this.p, a.c), l = Math.hypot(...v) || 1; [x, y] = [-v[0] / l, -v[1] / l]; }
    Object.assign(this, { toss: true, air: AIR, duck: 0, want: 0, fx: 0, fy: 0, dv: 0, vx: x * TOSS, vy: y * TOSS, mx: x * TOSS, my: y * TOSS, way: null, keep: null, leap: -1 });
  }
  // 十字の工場：荷物は、流れの上手の腕の先から出て、ベルトと一緒に動く。止まった腕に残った荷物は、また流れるまでそこに居る。先まで行くと落ちて、後でまた来る
  rideStep() {
    const t = this.t, sf = this.sf, b = sf.beltAt(t), v = FLOW.v * DT; for (const q of this.goals) if (!q.done && q.c >= 0 && b.d >= 0 && sf.onLine(q, b.d)) { q.x += DX[b.d] * v; q.y += DY[b.d] * v; q.c = sf.cellOf({ f: 0, x: q.x, y: q.y }); if (q.c < 0) q.gone = t; }
    if (b.d < 0 || t < this.spawnAt) return; const out = this.goals.filter((q) => !q.done && q.c >= 0).length, q = this.goals.find((g) => !g.done && g.c < 0 && t - g.gone > 0.7); if (!q || out >= 4 || b.left < 0.8) return; const r = this.rideR ??= rng(this.seed, 60), L = sf.armRow(b.d); let k = r.int(L.length); if (k === this.rideK) k = (k + 2) % L.length; this.rideK = k; Object.assign(q, sf.at(L[k]), { c: L[k], born: t }); q.x -= DX[b.d] * 0.3; q.y -= DY[b.d] * 0.3; this.spawnAt = t + 1.1 + r() * 0.6;
  }
  // ---- 床
  ringInit() {   // ドーナツ：割れ目の先から順に、時計回りに削れていく。削れた所は、しばらくすると戻る
    this.rv = (1.45 + 0.35 * Math.min(1.1, this.pace.p)) * 0.7; this.crossN = 0; this.r0 = this.t + (this.trans ? SHIFT - SWAP : 0.6); this.rf = -9; const F = this.fl; for (let c = 0; c < this.sf.N; c++) if (F.a[c] === Infinity) { const [i, j] = this.sf.ij(c), k = i >= 39 ? i - 48 : i; if (k < -9 + 0) continue; F.a[c] = this.r0 + (k + 9 + j * 0.12 + ((c * 7) % 5) * 0.09) / this.rv; F.b[c] = F.a[c] + HOLE / this.rv; }
  }
  front(t = this.t) { return this.rf + Math.max(0, t - this.r0) * this.rv; }   // 今、何番目の区切りまで削れたか
  floorStep() {
    const t = this.t, F = this.fl; if (this.stage === "flow" && !this.ghosting) this.rideStep(); if (this.stage === "ring") { for (let c = 0; c < F.N; c++) if (F.b[c] !== Infinity && t >= F.b[c]) { F.a[c] += SECT / this.rv; F.b[c] = F.a[c] + HOLE / this.rv; } return; }
    for (const s of [...F.slides]) if (t >= s.t1) { const move = F.commit(s), go = (c) => (move.has(c) ? move.get(c) : c); for (const q of this.goals) if (q.c >= 0) q.c = go(q.c); if (this.dock >= 0) this.dock = go(this.dock); this.out.push({ e: "slid" }); }
    if (["collect", "pads", "carry"].includes(this.goal)) for (const q of this.goals) if (!q.done && q.c >= 0 && t >= F.a[q.c] && F.a[q.c] > t - 0.1 && !F.slides.length) { const p = this.p; this.p = this.sf.at(q.c); q.c = this.near(); this.p = p; } F.settle(t);
  }
  score() {   // 逃げ道の終わりに居たい所：ドーナツは削れる所から離れた先、ほかは今の近く
    if (this.stage !== "ring") return null; const f = this.front(this.t + 3), S0 = new Float32Array(this.sf.N); for (let c = 0; c < S0.length; c++) { const d = mod((c % SECT) - f, SECT); S0[c] = d < 34 ? Math.max(0, 12 - d) * 6 : 200; } return S0;
  }
  // 新しい攻撃や床の動きを出してよいか。気付くまでの 0.5 秒は今の歩きを続け（始まっている跳ぶ・しゃがむは引き継ぐ）、そこから逃げ道を探し、
  // 見つけた道を本物と同じ動きの計算でなぞって、1 回も当たらない時だけ出す。two＝始めの動きが違う逃げ道が 2 本以上ある時だけ
  ghost(f, fresh) { const g = Object.create(Game.prototype); Object.assign(g, this); g.p = cp(this.p); g.sf = Object.create(this.sf); g.fl = f.copy(); g.fl.sf = g.sf; g.goals = []; g.dock = -1; g.out = []; g.stat = { falls: 0, floor: {} }; g.attacks = this.attacks.filter((b) => b.end > this.t).concat(fresh); g.leap = -1; g.keep = null; g.ghosting = true; g.hush = this.trans ? this.trans.t0 + this.trans.dur : 0; return g; }
  shadow(mx, my, jump, duck) { this.n++; this.t = this.n * DT; this.sf.now = this.t; this.floorStep(); if (this.t < this.hush) return false; this.inp = [mx, my]; this.move(...this.inp, jump, duck); this.out.length = 0; if (this.fall) return true; for (const a of this.attacks) if (touches(a, this)) return true; for (const a of this.fixed) if (touches(a, this)) return true; return false; }
  accept(f, fresh = [], two = false) {   // 左右で避け方が違う物（split）は、跳ぶ側だけ・しゃがむ側だけの、どちらでも逃げ道がある時だけ出す
    const sides = fresh.some((a) => a.type === "split") ? ["low", "high"] : [];
    const t0 = performance.now(), end = this.t + PLAN.react; let ok = false; for (const [mx, my] of [this.inp, [0, 0]]) {
      const g = this.ghost(f, fresh); let bad = false; g.inp = [mx, my]; for (let k = 0; !bad && k < 90 && (g.t < end - 1e-6 || g.air); k++) bad = g.shadow(...g.inp, ...act(g, g.attacks, undefined, 0, 0.12)); if (bad) { if (!mx && !my) break; continue; }
      const until = g.t, way = plan({ sf: g.sf, t: g.t, p: g.p, fl: g.fl, known: g.attacks.filter((a) => a.end > g.t), score: this.score(), two }); if (!way || (two && way.ways < 2)) break; if (sides.some((m) => !plan({ sf: g.sf, t: g.t, p: g.p, fl: g.fl, known: g.attacks.filter((a) => a.end > g.t).map((a) => (a.type === "split" ? { ...a, cells: a.cells.map((q) => (q.m === m ? q : { ...q, k: "full" })) } : a)) }))) break;
      g.way = way; g.keep = null; for (let k = 0; !bad && g.t < way.end; k++) bad = g.shadow(...follow(g)); if (bad) { this.stat.ghostBad = (this.stat.ghostBad || 0) + 1; break; } this.way = way; this.keep = { until, mx, my }; this.leap = -1; this.fl = f; ok = true; break;
    }
    const ms = performance.now() - t0; this.stat.planMs = Math.max(this.stat.planMs, ms); this.stat.planN++; this.stat.planSum += ms; return ok;
  }
  floorPlot() {   // 目標の途中で床を動かす：列がずれる（広い床だけ）・一部が沈んで戻る
    const r = this.r, f = this.fl.copy(), t = this.t, sf = this.sf, W = sf.W, keep = new Set([this.dock, ...(this.goal === "light" || this.goal === "lamps" ? [] : this.left.map((q) => q.c)), ...this.hub]), P = this.pace;
    if (this.floorKind ??= this.stage === "flat" && r() < 0.62 ? "slide" : "sink", this.floorKind === "slide" && this.ft < 26) {
      const row = r() < 0.5, k = r.int(W), dir = r() < 0.5 ? 1 : -1, all = [...Array(W).keys()], can = (s) => { const L = all.map((q) => f.line(s, q)); return L.every((c) => f.steady(c, t)) && L.filter((c) => f.solid(c, t)).length > 4 && !(keep.has(L[W - 1]) && f.solid(L[W - 1], t)); }; if (f.slides.length || !can({ row, k, dir })) return false;
      f.addSlide(row, k, dir, t + 1.25); if (P.p > 0.3 && r() < 0.5) { const k2 = k < 7 ? k + 2 : k - 2; if (can({ row, k: k2, dir: -dir })) f.addSlide(row, k2, -dir, t + 1.25); } if (!this.accept(f)) return false; this.count("slide"); this.out.push({ e: "slide" }); return true;
    }
    const narrow = this.stage === "eight" || this.stage === "bridge", m = sf.at(narrow ? r.pick(this.land) : sf.c(this.p.f, r.int(W), r.int(sf.H))), kind = r.int(narrow ? 2 : 3), stay = 1.6 + r() * 1.4; let L = []; for (let c = 0; c < sf.N; c++) { const q = sf.at(c); if (q.f !== m.f) continue; const dx = Math.abs(q.x - m.x), dy = Math.abs(q.y - m.y); if (kind === 0 ? Math.max(dx, dy) <= 1 : kind === 1 ? (dx === 0 || dy === 0) && dx + dy <= 3 : dy === 0) L.push([c, kind === 2 ? q.x : dx + dy]); }
    L = L.filter(([c]) => { const q = sf.at(c); return f.solid(c, t) && f.steady(c, t) && !keep.has(c) && !f.slides.some((s) => Math.floor(s.row ? q.y : q.x) === s.k); }); if (this.stage === "bridge") { const E = L.filter(([c]) => [DECK.x0 - 1, DECK.x0 + DECK.w].includes(c % W)); if (E.length > 2) return false; } if (L.length < 3) return false; for (const [c, d] of L) f.sink(c, t + SINK_WARN + d * 0.12, t + SINK_WARN + d * 0.12 + stay); if (!this.accept(f)) return false; this.count("sink"); this.out.push({ e: "sinks" }); return true;
  }
  count(k) { this.stat.floor[k] = (this.stat.floor[k] || 0) + 1; }
  // ---- 攻撃を出す係：役割の札を 1 枚ずつめくり、間をあけて 1 組ずつ出す。1 回に 1 案だけ調べる（重い計算を固めない）
  direct() {
    if (this.fall || this.down || (this.n % 3 && !this.first) || (this.trans && !this.trans.swapped)) return; if (this.only) return this.solo(); const P = this.pace, t = this.t, O = ORDER[this.stage]; if (this.kinds < O.length && t - this.kt > 5) { this.kt = t; this.kinds++; }
    if (!this.rest) { if (this.stage === "eight" && this.train()) return; if (SHAKE[this.stage] && this.shake()) return; }
    if (!this.plot) {
      const pickQ = this.stage === "eight" && t >= this.next - 0.5 ? this.toward() : null; if (pickQ || t >= this.next) { this.plot = pickQ ? { role: "gate", k: 0, q: pickQ } : { role: this.card(), k: 0 }; if (this.rest && this.plot.role === "gate") this.plot.role = "path"; this.next = t + ((WIDER[this.stage] || 1) * (0.8 + 0.4 * this.r())) / (1 / P.every + 1 / P.bar); }
      else if (t >= this.floorAt && this.goal !== "dodge" && !["ring", "flow", "cars"].includes(this.stage)) { if (this.floorPlot() || ++this.ft > 26) { this.floorKind = null; this.floorAt = t + P.floor * (0.7 + 0.6 * this.r()); this.ft = 0; } return; }
      if (!this.plot) return this.keepWay();
    }
    const w = this.plot, L = this.candidate(w), k = w.k++, two = !!L && TWOWAY.includes(L[0].type); if (L && L.every((a) => this.fits(a, L)) && !this.crowd(L) && this.accept(this.fl, L, two)) { const grp = ++this.id; for (const a of L) { a.id = ++this.id; a.grp = grp; a.role = w.role; this.attacks.push(a); this.stat.by[a.type] = (this.stat.by[a.type] || 0) + 1; this.out.push({ e: "warn", a, first: a === L[0] }); this.log.push([+t.toFixed(2), a.type]); } this.stat.role[w.role] = (this.stat.role[w.role] || 0) + 1; if (w.gate) this.gateT = t; if (L[0].type === "split") w.q.sp = t; if (w.land) this.gateN = w.land; if (w.ring) this.crossN++; this.first = false; for (const k of new Set(L.map((a) => a.type))) this.used[k] = (this.used[k] || 0) + 1; if (L.length > 1) this.next += (L.length - 1) * 0.35; this.plot = null; return; }
    if (w.k >= 13) { this.plot = null; this.stat.skipped++; if (this.first) this.next = t; }
  }
  // 練習：決めた 1 種類だけを、3 秒ほどおきに出す。床ごとの物は、いつもの出し方のまま間を詰める
  solo() {
    const o = this.only, t = this.t, q = this.quake; if (o === "none" || o === "ceil") return this.keepWay(); this.kinds = 99; if (o === "train") { if (t >= this.next && this.train()) this.next = t + 5; return; }
    if (["belt", "lap"].includes(o)) { if (t >= this.next && t - q.at > 4.2) q.due = true; this.shake(); return; }
    if (!this.plot) { if (t >= this.next - 1e-6) this.plot = o === "split" || o === "roll" ? { role: "path", k: 0 } : o === "door" ? { role: "gate", k: 0, door: true } : ROLE.here.includes(o) || o === "push" ? { role: "here", k: 0, type: o } : BAR1.includes(o) ? { role: "path", k: 0, type: "bar", bars: [o] } : { role: "path", k: 0, type: o }; if (!this.plot) return this.keepWay(); }
    const w = this.plot, L = o === "split" || o === "roll" ? this.lesson(o) : this.candidate(w); w.k++; if (L && L.every((a) => a.type === o) && L.every((a) => this.fits(a, L)) && this.accept(this.fl, L, TWOWAY.includes(o))) { const grp = ++this.id; for (const a of L) { a.id = ++this.id; a.grp = grp; a.role = w.role; this.attacks.push(a); this.out.push({ e: "warn", a, first: a === L[0] }); } this.stat.by[o] = (this.stat.by[o] || 0) + 1; this.first = false; this.plot = null; this.next = t + 2.6 + this.r() * 0.8; } else if (w.k >= 7) { this.plot = null; this.next = t + 0.1; }   // 出せなかった時は、すぐ次の案を試す
  }
  inside(c) { if (c < 0) return c; const [i, j] = this.sf.ij(c); return this.sf.c(0, clamp(i, 3, this.sf.W - 4), clamp(j, 3, this.sf.H - 4)); }   // 端に居ても、腕が床に収まる所へ寄せる
  // 練習の平らな床で、床ごとの物を出す：検品ローラー（5 列分）と、左右で違う壁（床の幅いっぱい）
  lesson(o) {
    const P = this.pace, warn = Math.max(MINWARN[o] || WARN, T[o].warn * P.warn) + (o === "split" ? 0.4 : 0), v = T[o].speed * P.speed, F = this.foresee(), m = this.meet(this.tracks(F.at(1.6), true), F.at, warn, v, MUZZLE, 0.8); if (!m) return null; const tr = o === "roll" ? this.sf.part(m.tr, m.lane, 5) : m.tr, n = clamp(m.lane + (this.r() < 0.5 ? 0 : 1), 2, m.tr.w - 2); return [makeAttack(this.sf, o, this.t, { v: P.speed, warn: m.warn, tr, gap: 0, nth: 0, ...(o === "split" ? { modes: [...Array(m.tr.w).keys()].map((l) => (l < n ? "high" : "low")) } : {}) })];
  }
  // 8 の字：左右で避け方が違う門へ、今まさに向かっているか（このまま進むと 1.4 秒後に門のすぐ手前に居る）。1 つの門へ出すのは 4 秒に 1 回まで
  toward() { if (this.rest || Math.hypot(this.mx, this.my) < 1.2) return null; const q = this.gate(); if (!q || GATEKIND[q.k] !== "split" || this.t - (q.sp ?? -9) < 4 || this.sf.dist(this.sf.at(q.c), this.p) >= 9) return null; const p = this.foresee().at(1.4), u = (p.x - q.x) * DX[q.d] + (p.y - q.y) * DY[q.d], l = Math.abs(q.d >= 2 ? p.x - q.x : p.y - q.y); return l < 1.5 && u > -5 && u < 0.5 ? q : null; }
  fresh(L) { const n = (k) => this.used[k] || 0, m = Math.min(...L.map(n)); return this.r.pick(L.filter((k) => n(k) === m)); }   // この床でまだ出していない（少ない）種類から選ぶ。どの床でも、いろいろな攻撃が出る
  card() { if (!this.cards.length) for (let k = 0; k < 40; k++) { const L = [...(CARDS[this.stage] || DECKCARDS)]; for (let i = L.length - 1; i > 0; i--) { const j = this.r.int(i + 1); [L[i], L[j]] = [L[j], L[i]]; } this.cards = L; const all = [...this.lastRole.split(","), ...L]; if (all.every((q, i) => i < 2 || this.stage === "eight" || !(q === all[i - 1] && q === all[i - 2]))) break; } const q = this.cards.shift(); this.lastRole = `${this.lastRole.split(",").pop()},${q}`; return q; }   // 同じ役割は続けて 2 組まで
  keepWay() { if (this.way && this.stage === "ring" && this.way[this.way.length - 1].t < this.t + 1.6) this.accept(this.fl); }
  combo(gate) { const n = this.barN++; if (n < 3 && this.lv < 2 && this.level < 2) return [["low"], ["high"], ["wave"]][n]; const u = this.r(), p = this.pace.p, a = Math.max(0.05, 0.4 - p * 0.5), b = Math.max(0.35, 0.95 - p * 0.55), L = COMBO[u < a ? 0 : u < b || (this.stage === "ring") ? 1 : 2]; for (let k = 0; k < 6; k++) { const q = this.r.pick(L); if (gate ? q[0] !== "low" : q[0] !== "wave") return q; } return this.r.pick(L); }   // 目標の手前＝衝撃波・くぐる壁から、通り道＝とげの棒から始まる組
  // このまま進むと、いつどこに居るか（0.1 秒おき、4 秒先まで）。向かっている目標を見分け、そこへ（見通せる所はまっすぐ）走り、着いたら次の目標へ
  foresee() {
    if (this.stage === "bridge") return this.foreseeDeck();
    const sf = this.sf, fl = this.fl, t = this.t, v = Math.hypot(this.mx, this.my), p0 = cp(this.p), solid = (c) => c >= 0 && (c >= sf.N || fl.solid(c, t)), out = [p0], route = []; const seq = this.goal === "loops" ? this.seq() : null; let aims = this.aims(), c = this.on2(p0), first = 0; if (c < 0) c = this.safe;
    const down = (D, q, d0) => { let b = -1, bd = 0, w = 1; for (let d = 0; d < 4; d++) { let e = sf.live(q, d), z = d, k = 1; if (e >= 0 && !solid(e)) { z = sf.ldir(q, d); e = sf.live(e, z); k = 2; } if (e >= 0 && solid(e) && D[e] < D[q] && (b < 0 || D[e] < D[b] || (D[e] === D[b] && d === d0))) { b = e; bd = d; w = k; } } return b < 0 ? null : [b, w, bd]; };
    for (let n = 0; n < (seq ? 5 : 3) && aims.length && route.length < 12; n++) {
      let D = null, A = aims, q = c, d0 = -1; if (!n && v >= 1.5 && aims.length > 1) { let bs = 1e9; for (const a of aims) { const E = sf.field(a.cells, solid); if (E[c] > 900) continue; let q2 = c, hx = 0, hy = 0; for (let k = 0; k < 3; k++) { const z = down(E, q2, -1); if (!z) break; if (sf.at(q2).f === p0.f) { hx += DX[z[2]] * z[1]; hy += DY[z[2]] * z[1]; } q2 = z[0]; } const s = E[c] - (5 * (hx * this.mx + hy * this.my)) / (v * (Math.hypot(hx, hy) || 1)); if (s < bs) { bs = s; D = E; A = [a]; } } } D ??= sf.field(aims.flatMap((a) => a.cells), solid); if (D[c] > 900) break;
      while (D[q] > 0 && route.length < 16) { const z = down(D, q, d0); if (!z) break; route.push(z); d0 = sf.ldir(q, z[2]); q = z[0]; } if (!n) first = route.length; c = q; aims = aims.filter((a) => (n || A.length > 1 ? !a.cells.includes(q) : !A.includes(a))); if (seq) aims = seq.slice(n + 1, n + 2); if (this.goal === "pads" || this.hold) break;
    }
    if (v < 1) return { still: true, route: route.slice(0, first), at: () => p0 };
    const p = cp(p0), sees = (q) => { if (!sf.near(p, q)) return false; const [x, y] = sf.toward(p, this.on2(q)), l = Math.hypot(x, y), n = Math.ceil(l / 0.3); for (let k = 1; k < n; k++) { const z = cp(p); sf.step(z, (x * k) / n, (y * k) / n); if (!solid(this.on2(z))) return false; } return true; }, pull = (x, y, l, s) => { const [fx, fy] = sf.flowAt(p, t + s), u = (x * fx + y * fy) / l; return (u + Math.sqrt(SPEED * SPEED - fx * fx - fy * fy + u * u)) / SPEED; };
    if (route.length) { let i = 0; for (let k = 0; k < 40; k++) { let left = SPEED * 0.1; if (sf.flow && i < route.length) { const [x, y] = sf.toward(p, route[i][0]), l = Math.hypot(x, y); if (l > 0.05) left *= pull(x, y, l, k * 0.1); } for (let u = 0; u < 4 && left > 1e-3 && i < route.length; u++) { if (k % 3 === 0 && !u) while (i + 1 < route.length && i + 1 !== first && sees(sf.at(route[i + 1][0]))) i++; const [x, y] = sf.toward(p, route[i][0]), l = Math.hypot(x, y); if (l < left + 0.05) { left -= l; Object.assign(p, sf.at(route[i][0])); i++; } else { sf.step(p, (x / l) * left, (y / l) * left); left = 0; } } out.push(cp(p)); } }
    else for (let k = 0; k < 40; k++) { const e = cp(p); sf.step(e, this.mx * 0.1, this.my * 0.1); if (!solid(this.on2(e))) { const z = cp(e); sf.step(z, this.mx / v, this.my / v); if (!solid(this.on2(z))) break; } Object.assign(p, e); out.push(cp(p)); }
    return { still: false, route: route.slice(0, first), at: (s) => out[Math.min(out.length - 1, Math.round(s * 10))] };
  }
  // 渡り橋：岸の奥の装置へ寄ってから、橋で反対の岸へ渡る、と読む
  foreseeDeck() {
    const sf = this.sf, D = sf.decks[0], x1 = D.x0 + D.w, v = Math.hypot(this.mx, this.my), p = cp(this.p), out = [cp(p)], route = [], lands = [], L = this.left; let n = 0, was = p.x > sf.W / 2 ? 1 : 0; if (v < 1) { const y0 = D.f(this.t)[0], on = sf.deckCell(p, this.t) >= 0; return { still: true, route, lands, at: (s) => (on ? { ...p, y: p.y + D.f(this.t + s)[0] - y0 } : p) }; }
    for (let k = 1; k <= 40; k++) {
      const t = this.t + k * 0.1, [y0, dv] = D.f(t), q = L[Math.min(n, L.length - 1)], T1 = sf.at(q.c), side = q.side, deck = p.x >= D.x0 && p.x < x1; let left = SPEED * 0.1, tx, ty; if (deck) { p.y += dv * 0.1; p.x += (side ? 1 : -1) * left; if (p.x < D.x0 || p.x >= x1) lands.push(k * 0.1); }
      else { const here = p.x > sf.W / 2 ? 1 : 0, mid = here ? x1 + 1.5 : D.x0 - 1.5, out2 = here ? p.x > x1 + 2.6 : p.x < D.x0 - 2.6, edge = here ? x1 + 0.4 : D.x0 - 0.4; if (n >= L.length) [tx, ty] = [p.x, p.y]; else if (here === side) [tx, ty] = Math.abs(p.y - T1.y) > 0.9 ? [mid, out2 ? p.y : T1.y] : [T1.x, T1.y]; else [tx, ty] = out2 ? [mid, p.y] : [edge, clamp(y0, 1, sf.H - 1)];
        const dx = tx - p.x, dy = ty - p.y, l = Math.hypot(dx, dy); if (here !== side && n < L.length && Math.abs(p.x - edge) < 0.2 && Math.abs(p.y - y0) < 1.2) p.x += (side ? 1 : -1) * left; else if (l > 1e-3) { const m = Math.min(1, left / l); p.x += dx * m; p.y += dy * m; } if (here === side && l < 0.3 && tx === T1.x) n++; }
      const c = sf.cellOf(p); if (!lands.length && c >= 0 && c !== route[route.length - 1]?.[0]) route.push([c, 1, 0]); out.push(cp(p));
    }
    return { still: false, route, lands, at: (s) => out[Math.min(40, Math.round(s * 10))] };
  }
  hall(h, d) { const { x0, x1, y0, y1 } = h, sf = this.sf, L = d === 0 ? [2, 1, 0].map((k) => sf.c(0, x0, y0 + k)) : d === 1 ? [0, 1, 2].map((k) => sf.c(0, x1, y0 + k)) : d === 2 ? [0, 1, 2].map((k) => sf.c(0, x0 + k, y0)) : [2, 1, 0].map((k) => sf.c(0, x0 + k, y1)); return sf.track(L, d, d < 2 ? x1 - x0 + 1 : y1 - y0 + 1); }
  // 通り道の候補。wide＝床の幅いっぱいの物（棒・壁）、そうでなければ 1 列の物
  tracks(p, wide) {
    const sf = this.sf, r = this.r, all = [0, 1, 2, 3]; if (this.stage === "ring") { const s = Math.floor(this.p.x); return [sf.track(sf.ringRow(s + 12, 1), 1, 24), sf.track(sf.ringRow(s - 8, 0), 0, 30)]; } if (this.stage === "flow") return all.map((d) => sf.track(sf.armRow(d), d, FLOW.n));
    if (this.stage === "eight" && wide) return HALLS.filter((h) => p.x >= h.x0 && p.x < h.x1 + 1 && p.y >= h.y0 && p.y < h.y1 + 1).flatMap((h) => (h.v ? [2, 3] : [0, 1]).map((d) => this.hall(h, d)));
    if (this.stage !== "cube") return all.map((d) => sf.track(sf.edgeRow(0, d), d, d < 2 ? sf.W : sf.H));
    return [...new Set([this.p.f, p.f])].flatMap((f) => all.map((d) => { const n = r() < 0.4 && f === this.p.f ? CUBE : 0, [L, e] = n ? sf.back(sf.edgeRow(f, d), d, n) : [sf.edgeRow(f, d), d]; return sf.track(L, e, CUBE * 4); }));   // サイコロ：3 つの面を続けて通る。前の面から来る物も混ぜる
  }
  // 人がそこを通る時刻と、攻撃がそこへ届く時刻が合う組を選ぶ（予告を出した後は変えない）
  meet(trs, pos, min, speed, muz = MUZZLE, spread = 1.1, far = this.rule === "drill" ? 6.5 : 4) { let b = null; for (const tr of trs) for (let s = min + 0.1; s < far; s += 0.1) { const on = this.sf.on(tr, pos(s)); if (!on) continue; const w = s - (on[0] + muz) / speed; if (w < min) continue; if (w < min + 0.9) { const v = s + spread * this.r() - (this.stage === "cube" ? [1.4, 2, 2.6, 3.2, 3.8].filter((z) => this.sf.on(tr, pos(z))).length * 0.8 : 0); if (!b || v < b.v) b = { tr, lane: clamp(Math.floor(on[1]), 0, tr.w - 1), warn: w, v }; } break; } return b; }
  // 1 列の物を近くから出す：これから通るマスから、端か床の切れ目まで後ろへたどり、そこを出口にする。遠くの端から出すより、読みが外れにくい。wide＝となりの列も使う数
  cross(pos, min, speed, muz, wide = 0, s0 = 0, not = -1) {
    const sf = this.sf, r = this.r, solid = (c) => c >= 0 && this.fl.solid(c, this.t), v = Math.hypot(this.mx, this.my) || 1; let b = null; for (let s = Math.max(s0, min + 0.2); s < min + 2; s += 0.1) { const c = sf.cellOf(pos(s)); if (!solid(c)) continue; for (let d = 0; d < 4; d++) { if (d === not) continue; let q = c, e = d, n = 0; for (; n < 7; n++) { const z = sf.nb(q, e ^ 1); if (z < 0 || !solid(z)) break; e = sf.nd(q, e ^ 1) ^ 1; q = z; } if (n > 6 || (n < 1 && s < min + 0.35) || (sf.closed && sf.at(q).f === sf.opp(this.p.f))) continue; const w = s - (n + 0.5 + muz) / speed; if (w < min || w > min + 0.45 || (this.p.f === sf.at(q).f && sf.dist(sf.at(q), this.p) < 1.2)) continue; const side = sf.closed ? 0 : Math.abs(DX[d] * this.mx + DY[d] * this.my) / v, k = s + side * 0.7 + r() * 0.5; if (!b || k < b.k) b = { q, e, n, w, s, k, d }; } }
    if (!b) return null; let row = [b.q], lane = 0; for (let k = 1; k <= wide; k++) for (const g of [0, 1]) { const right = [3, 2, 0, 1][b.e], z = sf.nb(g ? row[row.length - 1] : row[0], g ? right : right ^ 1); if (z < 0 || sf.at(z).f !== sf.at(b.q).f) continue; if (g) row.push(z); else { row = [z, ...row]; lane++; } } const tr = sf.track(row, b.e, sf.closed ? 18 : 20); return { tr, lane, warn: b.w, s: b.s, d: b.d };
  }
  candidate(w) {
    const r = this.r, P = this.pace, t = this.t, sf = this.sf, O = ORDER[this.stage].slice(0, this.kinds), late = w.k > 3 ? 0.35 : 0, few = w.k > 6, F = this.foresee(), can = (role) => ROLE[role].filter((k) => O.includes(k)), mw = (type) => Math.max(MINWARN[type] || WARN, T[type].warn * P.warn) + late, sp = (type) => T[type].speed * P.speed, mk = (type, q) => makeAttack(sf, type, t, { v: P.speed, warn: mw(type), ...q });
    let role = w.k > 9 ? r.pick(DECKCARDS) : w.role; if (role === "here" && this.stage !== "cars" && (!can("here").length || this.tile >= sf.N)) role = "path"; w.gate = false;
    const bars = (pos, gate) => { const L = (w.bars ??= this.combo(gate)), v = sp("low"), m = this.meet(this.tracks(pos(1.6), true), pos, mw("low"), v); if (!m) return null; let gap = 0; const use = w.k > 7 ? L.slice(0, 1) : L; const out = use.map((k, n) => { if (n) gap += beat(use[n - 1], k, P.p) * v * (P.p > 0.5 && r() < 0.3 ? 1.35 : 1); return mk(k, { tr: m.tr, gap, nth: n, warn: m.warn }); }); if (this.stage === "cube" && w.k < 6 && P.p > 0.2 && (w.pair ??= r() < 0.6)) { const t2 = this.tracks({ ...this.p }, true).find((q) => q.dirs[0] >> 1 !== m.tr.dirs[0] >> 1 && q.rows.length > 20 && ![...q.where.keys()].every((c) => m.tr.where.has(c))); if (t2) out.push(mk(use[0], { tr: t2, gap: 0, nth: 0, warn: m.warn })); } return out; };   // 間が 1 つだけ長い組が混ざる（同じ拍で押すと当たる）
    if (this.stage === "bridge" && w.k < 6) for (let i = 0; i < F.lands.length; i++) {   // 2 回目からは、着く岸の奥から壁か棒が来る。着く時刻に合わせ、1 つ先の岸まで読んで置く。跳ぶ・しゃがむをしないと走り抜けられない
      const n = this.landed + i, at = F.lands[i]; if (n < 1 || n <= this.gateN) continue;
      const type = (n + (w.k > 2)) % 2 ? "high" : "low", v = sp(type), d = (this.leg.from + i) % 2 ? 0 : 1, tr = sf.track(sf.edgeRow(0, d), d, sf.W); let b = null; for (let s = Math.max(0.1, at - 0.6); s < at + 0.9; s += 0.1) { const on = sf.on(tr, F.at(s)); if (!on) continue; const wn = s - (on[0] + MUZZLE) / v; if (wn >= mw(type) && wn < mw(type) + 1.6 && (!b || Math.abs(s - at) < Math.abs(b.s - at))) b = { s, wn }; }
      if (b) { w.land = n; return [mk(type, { tr, gap: 0, nth: 0, warn: b.wn })]; }
    } w.land = false;
    const own = this.special(w, F, role, mk, mw, sp); if (own) return own; if (role === "here" && this.stage === "cars") role = "path";
    if (this.stage === "ring" && this.hold && this.crossN < 2 && w.k < 5 && !F.still) {   // 砲台の 2〜4 マス手前を、真ん中の機械から外へ横切るドリル（1 回の挑戦で 2 組まで）
      const i = sf.ij(this.dock)[0], L2 = [2, 3, 4].map((k) => sf.track([sf.c(0, mod(i - k, SECT), 0)], 2, LANES)), m = this.meet(L2, F.at, mw("drill"), sp("drill"), MUZZLE, 0.4); if (m) { w.ring = true; return [0, 2].map((k) => mk("drill", { tr: k ? sf.track([sf.c(0, mod(sf.ij(m.tr.rows[0][0])[0] + 2, SECT), 0)], 2, LANES) : m.tr, lane: 0, gap: k * 0.6, warn: m.warn })); }
    } w.ring = false;
    if (role === "gate") {   // 目標の 2〜4 マス手前。同じ目標の手前を狙うのは 6 秒に 1 組まで
      const R = F.route, near = R.length >= 3 && t - this.gateT > 6, i = near ? Math.max(0, R.length - 1 - (2 + r.int(3))) : -1; let s0 = 0; for (let k = 0; k <= i; k++) s0 += R[k][1] > 1 ? AIR : 1 / SPEED; const e = near ? sf.at(R[i][0]) : null, pos = near ? (s) => (Math.abs(s - s0) < 0.36 || s > s0 ? e : F.at(s)) : F.at; w.gate = near;
      if (can("gate").length && (w.door ??= r() < 0.42)) { const m = this.meet(this.tracks(pos(1.8), true), pos, mw("door"), sp("door")); if (!m) return null; const W = m.tr.w, n = (W > 5 ? 2 : 1) + (few && W > 3 ? 1 : 0), off = (W > 5 ? 2 + r.int(2) : 1 + r.int(2)) * (r() < 0.5 ? 1 : -1), a = clamp(m.lane + off, 0, W - n), open = [...Array(n).keys()].map((k) => a + k); if (W > 9) { const b = mod(a + 5 + r.int(4), W - 1); open.push(b, b + 1); } return [mk("door", { tr: m.tr, open: [...new Set(open)], sill: P.p > 0.55 && !few && r() < 0.5, warn: m.warn })]; }
      return bars(pos, true);
    }
    if (role === "path") {
      const L = can("path"), type = (w.type === "bar" || L.includes(w.type)) && w.k < 7 ? w.type : (w.type = !L.length || r() < 0.26 ? "bar" : this.fresh(L)); if (type === "bar") return bars(F.at, false);
      if (type === "cutter") return this.cutter(F, mk, mw("cutter"), sp("cutter"));
      const cross = this.pathN++ % 2 === 0, v = Math.hypot(this.mx, this.my) || 1, muz = MUZZLE + (type === "mega" ? 0.6 : 0); let trs = this.tracks(F.at(1.6), false); if (cross && !F.still) { const q = trs.filter((tr) => this.stage !== "cube" && Math.abs(DX[tr.dirs[0]] * this.mx + DY[tr.dirs[0]] * this.my) < 0.5 * v); if (q.length) trs = q; }
      if (this.stage === "ring" && type === "drill" && r() < 0.6) { const L2 = [...Array(10).keys()].map((k) => sf.track([sf.c(0, mod(Math.floor(this.p.x) + k, SECT), 0)], 2, LANES)), m = this.meet(L2, F.at, mw("drill"), sp("drill"), muz, 0.4); return m && [0, 2].map((k) => mk("drill", { tr: k ? sf.track([sf.c(0, mod(sf.ij(m.tr.rows[0][0])[0] + 2, SECT), 0)], 2, LANES) : m.tr, lane: 0, gap: k * 0.6, warn: m.warn })); }   // 真ん中の機械から外へ
      if (type !== "mega" && !F.still && this.stage !== "ring" && w.k < 9) { const near = this.cross(F.at, mw(type), sp(type), muz, type === "ball" ? 1 : 0); if (near) {
        if (type === "ball") { const s = near.lane && r() < 0.5 ? -1 : 1, L2 = [near.lane, near.lane + s, near.lane - s].filter((e) => e >= 0 && e < near.tr.w).slice(0, few ? 2 : 3); return L2.map((e, k) => mk("ball", { tr: near.tr, lane: e, gap: k * 1.7, warn: near.warn })); }
        const L2 = [mk("drill", { tr: near.tr, lane: 0, warn: near.warn })], two = P.p > 0.2 && !few && this.cross(F.at, near.warn, sp(type), muz, 0, near.s + 0.45, near.d); if (two) L2.push(mk("drill", { tr: two.tr, lane: 0, warn: two.warn })); return L2; } }   // ドリルは、違う向きから時間差で 2 本
      const m = this.meet(trs, F.at, mw(type), sp(type), muz); if (!m) return null; if (type === "mega") return [mk("mega", { tr: m.tr, lane: clamp(m.lane, 1, m.tr.w - 2), warn: m.warn })]; if (type === "drill") return [mk("drill", { tr: m.tr, lane: m.lane, warn: m.warn })];
      const s = r() < 0.5 ? 1 : -1; return [0, 1, 2].slice(0, few ? 2 : 3).map((k) => [m.lane + s * k, k]).filter(([e]) => e >= 0 && e < m.tr.w).map(([e, k]) => mk("ball", { tr: m.tr, lane: e, gap: k * 1.9, warn: m.warn }));   // 鉄球：となりの列を、ずれて転がって来る
    }
    const solid = (c) => c >= 0 && this.fl.solid(c, t), me = solid(this.cell) ? this.cell : this.safe, ahead = (n) => { if (F.still || r() < 0.4) return some(n); const c = sf.cellOf(F.at(mw("bomb") + r() * 1.3)); return solid(c) ? c : some(n); }, some = (n) => { for (let k = 0; k < 20; k++) { const m = sf.at(me), a = 2 * Math.PI * r(), l = n * Math.sqrt(r()); sf.step(m, Math.cos(a) * l, Math.sin(a) * l); const c = sf.cellOf(m); if (solid(c)) return c; } return -1; }, type = can("here").includes(w.type) && w.k < 7 ? w.type : (w.type = this.fresh(can("here"))), aim = r() < 0.55 && w.k < 6 && !(this.on && t - this.padT < 5); if (this.on && aim) this.padT = t;
    if (type === "bomb") { const n = few ? 1 : P.p > 0.7 ? 3 : P.p > 0.25 ? 2 : 1, L = [], used = new Set(); for (let k = 0; k < n; k++) { const c = k || !aim ? ahead(3) : me; if (c < 0 || used.has(c)) continue; used.add(c); L.push(makeAttack(sf, "bomb", t + k * 0.28, { warn: mw("bomb"), c })); } return L.length ? L : null; }
    if (type === "sweep") { let c = -1; if (this.stage === "cube") c = sf.c(this.p.f, 3, 3); else for (let k = 0; k < 8 && c < 0; k++) { const e = this.only ? this.inside(some(3)) : some(3), [i, j] = e < 0 ? [0, 0] : sf.ij(e); if (i > 2 && j > 2 && i < 10 && j < 10 && sf.dist(sf.at(e), this.p) > 1.2) c = e; } if (c < 0 || sf.dist(sf.at(c), this.p) < 1.1 || c === this.dock) return null; const m = sf.plane(sf.at(c)), y = sf.plane(this.p); return [mk("sweep", { c, th: Math.atan2(y[1] - m[1], y[0] - m[0]) + Math.PI / 2 * (r() < 0.5 ? 1 : -1), dir: r() < 0.5 ? 1 : -1, om: (2 * Math.PI) / P.spin, turns: this.only ? 1.4 : 2.25 })]; }
    const c = aim && (F.still || r() < 0.5) ? me : ahead(2); if (!solid(c)) return null; if (type === "down" && P.p > 0.4) { const L = [0, 1, 2].map((k) => { let e = c, d = w.k % 4; for (let q = 0; q < k && e >= 0; q++) { const z = sf.nb(e, d); if (z >= 0) d = sf.nd(e, d); e = z; } return e; }).filter(solid); return L.map((e, k) => makeAttack(sf, "down", t + k * 0.16, { warn: mw("down"), c: e })); } return [mk(type, { c })];
  }
  // 床ごとの専用の攻撃。当てはまらなければ null（ふつうの攻撃を選ぶ）
  special(w, F, role, mk, mw, sp) {
    const sf = this.sf, r = this.r, P = this.pace, t = this.t; if (w.k > 6) return null;
    if (this.stage === "eight" && role === "gate" && !F.still) {   // 門の奥から、通る向きと逆に来る。門ごとに決まっている：0＝跳ぶ棒、1＝左 1 列が跳ぶ・右 2 列がしゃがむ、2＝しゃがむ壁、3＝左 2 列が跳ぶ・右 1 列がしゃがむ
      const e0 = this.rest ? null : this.gate(), L = e0 && (!w.q || w.k > 7 || e0 === w.q) ? [{ q: e0, h: HALLS.find((h) => e0.x > h.x0 && e0.x < h.x1 + 1 && e0.y > h.y0 && e0.y < h.y1 + 1 && !!h.v === e0.d >= 2) }] : []; for (const { q, h } of L) { const n = q.k, type = GATEKIND[n]; if (type === "split" && !w.q) continue; const tr = this.hall(h, q.d ^ 1), near = (s) => { const p = F.at(s); return Math.abs(p.x - q.x) < 3 && Math.abs(p.y - q.y) < 3 ? p : { f: 0, x: -99, y: -99 }; }, m = ((w.k < 4 || type === "split") && this.meet([tr], near, mw(type), sp(type))) || (type !== "split" && this.meet([tr], F.at, mw(type), sp(type))); if (!m) continue; if (type === "split") return [mk(type, { tr: m.tr, gap: 0, nth: 0, warn: m.warn, gate: n, modes: q.leg ? [...GATEMODE[n]].reverse() : GATEMODE[n] })]; const two = P.p > 0.3 && w.k < 4 && r() < 0.6, k2 = type === "low" ? "high" : "low"; return [mk(type, { tr: m.tr, gap: 0, nth: 0, warn: m.warn, gate: n }), ...(two ? [mk(k2, { tr: m.tr, gap: beat(type, k2, P.p) * sp(type), nth: 1, warn: m.warn })] : [])]; } return null; }
    if (this.stage === "flow" && role !== "here" && (w.roll ??= r() < 0.22)) {   // 検品ローラー：流れの下手から、荷物と向かい合って来る
      const m = this.meet([this.line(sf.beltAt(t).face ^ 1)], F.at, mw("roll"), sp("roll"), MUZZLE, 0.6); return m && [mk("roll", { tr: m.tr, gap: 0, nth: 0, warn: m.warn })]; }
    if (this.stage === "cars" && role === "here" && (w.spear ??= r() < 0.45)) {   // 車両の幅いっぱいの槍：居る列か、その 1 つ隣。床と一緒に動く
      const c = this.tile; if (c < sf.N) return null; const q = (c - sf.N) % sf.dn, row = clamp(Math.floor(q / CARS.w) + (w.k % 3) - 1, 0, CARS.h - 1), c0 = c - q + row * CARS.w; return [0, 1, 2].map((i) => makeAttack(sf, "down", t + i * 0.12, { warn: mw("down"), c: c0 + (this.my < 0 ? 2 - i : i), deck: true })); }
    if (this.stage === "cars" && role !== "gate" && (role === "here" || this.only === "push" || r() < 0.4)) {   // 荷押し板：居る車両（か、次に乗る車両）の、近い方の端から出る
      const warn = mw("push"), p = F.at(warn + 0.5), q = sf.deckCell(F.still ? this.p : { ...p, y: this.p.y }), c = q >= 0 ? q : this.tile; if (c < sf.N) return null; const car = Math.floor((c - sf.N) / sf.dn), row = Math.floor(((c - sf.N) % sf.dn) / CARS.w); return [mk("push", { car, side: w.k % 2 ? (row >= 3 ? 0 : 1) : row >= 3 ? 1 : 0, warn })]; }
    return null;
  }
  // 床の全部に同時に来る攻撃。通路・面・ベルトを替えても逃げられないので、跳ぶかしゃがむしかない。サイコロ＝取り巻く輪（低い黄＝跳ぶ、高い紫＝しゃがむを交互に）、8 の字＝2 つの輪を同時に一周する棒、十字の工場＝縦と横の検品ローラーが 1 秒ずれて真ん中を通る
  shake() {
    const sf = this.sf, r = this.r, q = this.quake, t = this.t, P = this.pace, K = SHAKE[this.stage]; if (this.dead > q.dead) { if (this.stage === "cube" && this.dead % 2) q.due = true; q.dead = this.dead; } if (t - q.at > K.every - 1.5 * P.p) q.due = true; if (!q.due || t - q.at < K.min || this.n % 6 || this.attacks.some((a) => a.type === "belt" && t < a.end + 0.4)) return false;
    if (this.stage === "eight" && t - q.at < K.every + 5 && [this.gate()].some((z) => z && GATEKIND[z.k] === "split" && !z.sp && sf.dist(sf.at(z.c), this.p) < 11)) return false;   // 左右で違う門へ向かう間は、輪を回る棒を待たせる
    const L = [0, 0.3, 0.6][(q.k = ((q.k ?? -1) + 1) % 3)], mk = (type, o) => makeAttack(sf, type, t, { v: P.speed, warn: T[type].warn + L, ...o }); let G;
    if (this.stage === "eight") { const face = this.loop.leg ? 1 : -1, m = r() < 0.5 ? "low" : "high", m2 = m === "low" ? "high" : "low", two = P.p > 0.7 && q.k === 0; G = [0, 1].flatMap((side) => [mk("lap", { side, dir: side ? -face : face, m }), ...(two ? [mk("lap", { side, dir: side ? -face : face, m: m2, warn: T.lap.warn + L + beat(m, m2, P.p) })] : [])]); }
    else if (this.stage === "flow") { const d = sf.beltAt(t).face ^ 1, e = ((d >> 1) ^ 1) * 2 + r.int(2); G = [mk("roll", { tr: this.line(d), gap: 0, nth: 0 }), mk("roll", { tr: this.line(e), gap: T.roll.speed * P.speed * 1.05, nth: 1 })]; }
    else G = [mk("belt", { f0: r.pick([0, 1, 2, 3, 4, 5].filter((f) => { const l = sf.level(f, this.p); return l > 3 && l < 11; })), m: q.n % 2 ? "high" : "low" })];
    if (!this.accept(this.fl, G)) return false; q.due = false; q.at = t; q.n++; const grp = ++this.id; for (const a of G) { a.id = ++this.id; a.grp = grp; a.role = "path"; a.all = true; this.attacks.push(a); this.out.push({ e: "warn", a, first: a === G[0] }); } this.stat.by[G[0].type] = (this.stat.by[G[0].type] || 0) + 1; return true;
  }
  line(d) { return this.sf.track(this.sf.armRow(d), d, FLOW.n); }   // 十字の工場：向き d の、端から端まで（幅 5）
  cutter(F, mk, min, v) {   // 丸のこの道：3〜6 マス離れた所から、曲がりながら、これから通るマスを通り抜ける
    const r = this.r, sf = this.sf, n = 3 + r.int(2), me = sf.cellOf(F.at(min + n / v)); if (me < 0) return null; const back = (c, d, n) => { const L = []; for (let k = 0, run = 0; k < n; k++) { const e = sf.nb(c, d); if (e < 0) { const o = [2, 3, 0, 1].filter((q) => (q >> 1) !== (d >> 1) && sf.nb(c, q) >= 0); if (!o.length) break; d = r.pick(o); run = 0; k--; if (L.length > 30) break; continue; } const nd = sf.nd(c, d); L.push([c, d, e, nd]); c = e; d = nd; if (++run > 1 && r() < 0.42) { const o = [0, 1, 2, 3].filter((q) => (q >> 1) !== (d >> 1) && sf.nb(c, q) >= 0); if (o.length) { d = r.pick(o); run = 0; } } } return L; };
    const d = r.int(4), A = back(me, d, n), B = back(me, d ^ 1, 9); if (A.length < n || B.length < 5) return null; const path = []; for (const [, , e, nd] of A.reverse()) path.push({ c: e, d: nd ^ 1 }); for (const [c, q] of B) path.push({ c, d: q }); path.push({ c: B[B.length - 1][2], d: B[B.length - 1][3] }); for (let k = 0; k < path.length - 1; k++) { if (sf.nb(path[k].c, path[k].d) !== path[k + 1].c) return null; path[k].e = sf.nd(path[k].c, path[k].d); } return sf.dist(sf.at(path[0].c), this.p) < 2 || (sf.closed && sf.at(path[0].c).f === sf.opp(this.p.f)) ? null : [mk("cutter", { path, warn: min })];
  }
  // 8 の字の貨車：交差点まで 6 マスになったら、早く来る物（1.7 秒後）か遅く来る物（3.5 秒後）を 1 つ出す。交差点へ戻る 1 回につき 1 つまで
  train() {
    const d = this.cell < 0 ? 99 : this.hubD[this.cell]; if (this.only === "train" ? d < 15 : d > 7 && d < 90) this.armed = 6; if (!this.armed || (d > 6.5 && this.only !== "train") || this.attacks.some((a) => a.type === "train")) return false; const a = makeAttack(this.sf, "train", this.t, { arrive: this.t + (this.r() < 0.5 ? 1.7 : 3.5), dir: this.r() < 0.5 ? 1 : -1, speed: T.train.speed }); this.armed--; if (!this.accept(this.fl, [a])) return true; this.armed = 0; a.id = a.grp = ++this.id; a.role = "gate"; this.attacks.push(a); this.stat.by.train = (this.stat.by.train || 0) + 1; this.out.push({ e: "warn", a, first: true }); return true;
  }
  crowd(L) {   // 目の前 3 マス以内で、同時に相手にする攻撃は 2 組まで
    const sf = this.sf, near = (c) => sf.dist(sf.at(c), this.p) < 3, span = (A) => { let a = 1e9, b = -1; for (const q of A) for (const z of q.cells) if (near(z.c)) { a = Math.min(a, z.a); b = Math.max(b, z.b); } return [a, b]; }, [x, y] = span(L); if (y < 0) return false; const G = new Map(); for (const a of this.attacks) if (a.end > this.t) G.set(a.grp, [...(G.get(a.grp) || []), a]); let n = 0; for (const A of G.values()) { const [a, b] = span(A); if (a < y && x < b) n++; } return n >= 2;
  }
  fits(a, group) {
    const sf0 = this.sf, L = this.attacks.filter((b) => b.end > this.t), P = this.pace, bar = a.nth !== undefined, V = (k) => ["up", "down", "bomb", "sweep"].includes(k); const own = L.filter((b) => !b.all); if (own.length >= P.cap + (bar ? 4 : 2) || own.filter((b) => b.type === a.type).length + group.filter((b) => b.type === a.type).length > T[a.type].max) return false;
    const gap = (b, c) => (b.m === "high" ? 0.4 : c.m === "high" ? 0.62 : 0.86), mine = new Map(); for (const q of a.cells) if (q.k === "act") mine.set(q.c, [...(mine.get(q.c) || []), q]); if (mine.size) for (const b of [...L, ...group]) { if (b === a) continue; for (const p of b.cells) { if (p.k !== "act" || !mine.has(p.c)) continue; for (const q of mine.get(p.c)) if (q.a < p.b + gap(p, q) && p.a < q.b + gap(q, p) && !(group.includes(b))) return false; } }   // 跳ぶ・しゃがむが重ならない
    if (!bar) for (const q of a.cells) { if (q.k !== "full") continue; let n = 0; for (const b of L) if (b.cells.some((p) => p.c === q.c && p.k === "full" && p.b > this.t)) { n++; if (V(a.type) && V(b.type)) return false; } if (n > 1) return false; }
    if (this.stage === "eight" && bar) for (const b of L) if (b.type === "train" && a.cells.some((q) => q.b > b.arrive - 0.4 && q.a < b.arrive + 2.2 && this.hub.includes(q.c))) return false;
    if (this.stage === "bridge" && a.tr) for (const q of a.cells) { const i = q.c % sf0.W, y = Math.floor(q.c / sf0.W) + 0.5, b = sf0.decks[0].f((q.a + q.b) / 2)[0]; if (i >= DECK.x0 && i < DECK.x0 + DECK.w && Math.abs(y - b) < 2 && CEIL.some((h) => Math.abs(b - h) < 2.2) && (q.k === "act" ? q.m === "low" : false)) return false; }   // 橋が低い天井を通る間は、跳ぶ物を重ねない
    return true;
  }
}
