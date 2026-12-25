// 動く床。マスごとに「床が無い時間」[a, b) を 1 つだけ持ち、広い床の列のずれ（slide）を別に持つ。攻撃と同じように、前もって予定を立てる
import { SLIDE, SINK_WARN, RISE } from "./rules.js";
import { deckAt } from "./surface.js";
const INF = Infinity;
export class Floor {
  constructor(sf, solid) { const N = sf.N; this.sf = sf; this.N = N; this.W = sf.W; this.a = new Float64Array(N); this.b = new Float64Array(N); this.slides = []; for (let c = 0; c < N; c++) { this.a[c] = solid[c] ? INF : -INF; this.b[c] = INF; } }
  copy() { const f = Object.create(Floor.prototype); Object.assign(f, this); f.a = this.a.slice(); f.b = this.b.slice(); f.slides = this.slides.slice(); return f; }
  solid(c, t) { return c >= this.N || t < this.a[c] || t >= this.b[c]; }
  steady(c, t) { return c >= this.N || this.a[c] === INF || (this.a[c] === -INF && this.b[c] === INF) || t >= this.b[c]; }
  settle(t) { for (let c = 0; c < this.N; c++) if (this.b[c] !== INF && t >= this.b[c]) this.a[c] = this.b[c] = INF; }
  line(s, q) { const k = s.dir > 0 ? q : this.W - 1 - q; return s.row ? s.k * this.W + k : k * this.W + s.k; }
  slideOn(p, t) { for (const s of this.slides) if (t >= s.t0 && t < s.t1 && Math.floor(s.row ? p.y : p.x) === s.k) return s; return null; }
  under(p, t) {   // その場所を支えているマス（ずれている最中は、ずれる前の番号）。無ければ -1
    if (this.sf.deck) { const q = this.sf.deckCell(p, t); if (q >= 0) return q; } const c = this.sf.cellOf(p); if (c < 0) return -1; const s = this.slides.length && this.slideOn(p, t); if (!s) return this.solid(c, t) ? c : -1;
    const v = s.row ? p.x : p.y, q = Math.floor((s.dir > 0 ? v : this.W - v) - (t - s.t0) / (s.t1 - s.t0)); return q < 0 || q >= this.W - 1 || !s.old[q] ? -1 : this.line(s, q);
  }
  carry(p, t) { return this.sf.deck && this.sf.deckCell(p, t) >= 0 ? deckAt(t)[1] : 0; }   // 動く橋が運ぶ速さ（y）
  sink(c, t0, back = INF) { this.a[c] = t0; this.b[c] = back; }
  rise(c, t) { this.a[c] = -INF; this.b[c] = t; }
  addSlide(row, k, dir, t0) { const s = { row, k, dir, t0, t1: t0 + SLIDE, old: [] }; for (let q = 0; q < this.W; q++) s.old.push(this.solid(this.line(s, q), t0)); s.wrap = s.old[this.W - 1]; this.slides.push(s); return s; }
  commit(s) {   // ずれ終わった列を、次の形に書き直す。返り値は「前のマス → 今のマス」
    this.slides = this.slides.filter((q) => q !== s); const move = new Map(), W = this.W; for (let q = 0; q < W; q++) { const c = this.line(s, q), was = q > 0 && s.old[q - 1]; this.a[c] = was ? INF : -INF; this.b[c] = INF; move.set(c, this.line(s, (q + 1) % W)); }
    if (s.wrap) this.rise(this.line(s, 0), s.t1 + RISE * 0.6); return move;
  }
  last(t) { let m = t; for (let c = 0; c < this.N; c++) { if (this.a[c] > t && this.a[c] !== INF) m = Math.max(m, this.a[c]); if (this.b[c] > t && this.b[c] !== INF) m = Math.max(m, this.b[c]); } for (const s of this.slides) m = Math.max(m, s.t1 + RISE); return m; }
  // 絵のための、マスの高さと横のずれ。[高さ, 横 x, 横 y, 警告 0〜1]
  look(c, t, o) {
    o[0] = o[1] = o[2] = o[3] = 0; if (c >= this.N) return o; const a = this.a[c], b = this.b[c], W = this.W;
    if (this.slides.length) { const i = c % W, j = Math.floor(c / W); for (const s of this.slides) if ((s.row ? j : i) === s.k) {
      const q = s.dir > 0 ? (s.row ? i : j) : W - 1 - (s.row ? i : j); if (!s.old[q]) { o[0] = -99; return o; } if (t < s.t0) { if (q === W - 1) o[3] = Math.max(0, 1 - (s.t0 - t) / SINK_WARN); return o; }
      const u = (t - s.t0) / (s.t1 - s.t0), e = q === W - 1 ? (t - s.t0) * 1.1 : u; o[s.row ? 1 : 2] = e * s.dir; if (q === W - 1) o[0] = -14 * (t - s.t0) ** 2; return o;
    } }
    if (t < a) { if (a !== INF) o[3] = Math.max(0, 1 - (a - t) / SINK_WARN); return o; } if (t >= b) return o;
    const up = b - t, dn = t - a; if (up < RISE) { const u = 1 - up / RISE; o[0] = -9 * (1 - u) ** 3 + (u > 0.6 ? 0.18 * Math.sin(((u - 0.6) / 0.4) * Math.PI) : 0); } else o[0] = dn < 1.2 ? -16 * dn * dn : -99; return o;
  }
}
