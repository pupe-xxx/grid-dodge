// 動く床。マスごとに「床が無い時間」[gA, gB) を 1 つだけ持ち、列ごとのずれ（slide）を別に持つ。攻撃と同じように、前もって予定を立てる
import { W, H, N, SLIDE, SINK_WARN, RISE, idx } from "./rules.js";
const INF = Infinity;
export class Floor {
  constructor(mask) { this.a = new Float64Array(N); this.b = new Float64Array(N); this.slides = []; for (let c = 0; c < N; c++) { this.a[c] = mask[c] ? INF : -INF; this.b[c] = INF; } }
  copy() { const f = Object.create(Floor.prototype); f.a = this.a.slice(); f.b = this.b.slice(); f.slides = this.slides.slice(); return f; }
  solid(c, t) { return t < this.a[c] || t >= this.b[c]; }
  steady(c, t) { return this.a[c] === INF || (this.a[c] === -INF && this.b[c] === INF) || t >= this.b[c]; }   // この先の予定が無い
  settle(t) { for (let c = 0; c < N; c++) if (this.b[c] !== INF && t >= this.b[c]) { this.a[c] = this.b[c] = INF; } }
  line(s, q) { const k = s.dir > 0 ? q : W - 1 - q; return s.row ? idx(k, s.k) : idx(s.k, k); }   // ずれる向きに数えて q 番目のマス
  slideOn(x, y, t) { for (const s of this.slides) if (t >= s.t0 && t < s.t1 && Math.floor(s.row ? y : x) === s.k) return s; return null; }
  // その場所を支えているマス（ずれている最中は、ずれる前の番号）。無ければ -1
  under(x, y, t) {
    if (x < 0 || y < 0 || x >= W || y >= H) return -1; const s = this.slideOn(x, y, t); if (!s) { const c = idx(Math.floor(x), Math.floor(y)); return this.solid(c, t) ? c : -1; }
    const v = s.row ? x : y, q = Math.floor((s.dir > 0 ? v : W - v) - (t - s.t0) / (s.t1 - s.t0)); return q < 0 || q >= W - 1 || !s.old[q] ? -1 : this.line(s, q);
  }
  sink(c, t0, back = INF) { this.a[c] = t0; this.b[c] = back; }
  rise(c, t) { this.a[c] = -INF; this.b[c] = t; }
  addSlide(row, k, dir, t0) { const s = { row, k, dir, t0, t1: t0 + SLIDE, old: [] }; for (let q = 0; q < W; q++) s.old.push(this.solid(this.line(s, q), t0)); s.wrap = s.old[W - 1]; this.slides.push(s); return s; }
  // ずれ終わった列を、次の形に書き直す。返り値は「前のマス → 今のマス」
  commit(s) {
    this.slides = this.slides.filter((q) => q !== s); const move = new Map(); for (let q = 0; q < W; q++) { const c = this.line(s, q), was = q > 0 && s.old[q - 1]; this.a[c] = was ? INF : -INF; this.b[c] = INF; move.set(c, this.line(s, (q + 1) % W)); }
    if (s.wrap) this.rise(this.line(s, 0), s.t1 + RISE * 0.6); return move;
  }
  last(t) { let m = t; for (let c = 0; c < N; c++) { if (this.a[c] > t && this.a[c] !== INF) m = Math.max(m, this.a[c]); if (this.b[c] > t && this.b[c] !== INF) m = Math.max(m, this.b[c]); } for (const s of this.slides) m = Math.max(m, s.t1 + RISE); return m; }
  // 絵のための、マスの高さと横のずれ。[高さ, 横 x, 横 y, 警告 0〜1]
  look(c, t, o) {
    o[0] = o[1] = o[2] = o[3] = 0; const i = c % W, j = (c - i) / W, a = this.a[c], b = this.b[c];
    for (const s of this.slides) if ((s.row ? j : i) === s.k) {
      const q = s.dir > 0 ? (s.row ? i : j) : W - 1 - (s.row ? i : j); if (!s.old[q]) { o[0] = -99; return o; } if (t < s.t0) { if (q === W - 1) o[3] = Math.max(0, 1 - (s.t0 - t) / SINK_WARN); return o; }
      const u = (t - s.t0) / (s.t1 - s.t0), e = q === W - 1 ? (t - s.t0) * 1.1 : u; o[s.row ? 1 : 2] = e * s.dir; if (q === W - 1) o[0] = -14 * (t - s.t0) ** 2; return o;
    }
    if (t < a) { if (a !== INF) o[3] = Math.max(0, 1 - (a - t) / SINK_WARN); return o; } if (t >= b) return o;
    const up = b - t, dn = t - a; if (up < RISE) { const u = 1 - up / RISE; o[0] = -9 * (1 - u) ** 3 + (u > 0.6 ? 0.18 * Math.sin(((u - 0.6) / 0.4) * Math.PI) : 0); } else o[0] = dn < 1.2 ? -16 * dn * dn : -99; return o;
  }
}
