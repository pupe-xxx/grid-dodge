// 8 の字の床：道に沿って一周する 1 本の鎖と、4 個の金具（計算だけ）。
// 鎖の上の場所は 0〜64（64 の次は 0）。人が 1 区間（8 マス）進むごとに、鎖は 8 マス手前へ送られるので、すれ違う長さは 16 マス。
// 金具は 16 マスおきに 4 個なので、左の輪で会った 4 個に、右の輪でもう一度会う。1 個に低い棒（黄＝跳ぶ）と高い棒（紫＝しゃがむ）が 1 本ずつ付いていて、正しくよけた方が閉じる
import { DT, MUZZLE, T } from "./rules.js";
import { LOOP, routeAt, routeS } from "./stages.js";
import { makeAttack, headAt, claspHit, claspMode } from "./danger.js";
export const U0 = 6.2, U1 = 3, SEG = 8;   // 区間の始めから何マスの所で、棒が動き出す・止まるか
export const FIRST = [["low", "low", "low"], ["low", "high", "high"], ["high", "high", "high"], ["high", "low", "low"]];   // 1 周目の避け方。列 0 が輪の外側、2 が内側（穴に近い方）
const mod = (a, n) => ((a % n) + n) % n;
export const pinAt = (n, sent) => mod(SEG + n * 16 - sent, LOOP);   // 金具 n が、道の何マス目に居るか
export const chainNew = () => ({ k: 0, s: 0, w: 0, sent: 0, v: 0, ph: "ready", t0: 0, S0: 0, a: null, ct: -9, wait: 0, pins: [0, 1, 2, 3].map(() => ({ low: 0, high: 0 })) });
// 区間 k の棒の通り道：人と逆の向き。始めの列が、区間の終わりの 3 マス
export function chainTrack(sf, k) {
  const q = routeAt(k * SEG + 4), x = sf.W / 2 + q.x + 4 * q.vx, y = sf.H / 2 + q.y + 4 * q.vy, d = q.vx < 0 ? 0 : q.vx > 0 ? 1 : q.vy < 0 ? 2 : 3, r = [3, 2, 0, 1][d], dx = [1, -1, 0, 0][r], dy = [0, 0, 1, -1][r];
  return sf.track([-1, 0, 1].map((l) => sf.cellOf({ f: 0, x: x + dx * l, y: y + dy * l })), d, 9);
}
export const cellAt = (sf, s, lat = 0) => { const q = routeAt(s); return sf.cellOf({ f: 0, x: sf.W / 2 + q.x + q.vy * lat, y: sf.H / 2 + q.y - q.vx * lat }); };   // 道の s マス目。lat＝進む向きの右へ
export const modesOf = (L, k) => { const n = k % 4, p = L.pins[n]; return k < 4 ? FIRST[n] : Array(3).fill(p.low ? "high" : "low"); };   // 2 周目は、まだ閉じていない方が全部の列に広がる
export function chainStep(g) {
  const L = g.loop, t = g.t, sf = g.sf, x = g.p.x - sf.W / 2, y = g.p.y - sf.H / 2, k = L.k; [L.s, L.w] = routeS(x, y, Math.max(0, (k - 1) * SEG), Math.min(LOOP, (k + 1) * SEG)); const was = L.sent;
  if (k > 7) { const v = 7 * Math.min(1, (t - L.ct) / 0.7); L.sent += v * DT; }   // 全部閉じた鎖は、自分で回り続ける
  else if (L.ph === "ready") {
    if (!k || t > L.ct + 0.42) L.sent += (k * SEG - L.sent) * (1 - Math.exp(-DT * 4));   // 閉じた直後の 0.42 秒は鎖が止まる：棒が折れて爪がはまるのを、走り抜けながら見られる
    if (DRILL.includes(k) && L.dk !== k && g.t > L.ct + 0.18 && g.t < L.ct + 0.6 && g.n % 3 === 0) drill(g, k); L.wait = L.s >= k * SEG - (k ? 1.2 : 9) && L.w < 2.7 ? L.wait + DT : 0;
    if (L.wait && !g.fall && t >= Math.max(g.next, L.ct + 0.3) && g.n % 3 === 0) {
      const P = g.pace, a = makeAttack(sf, "clasp", t, { warn: k ? Math.max(1.4, 1.5 * P.warn) : 1.7, v: P.speed / 1.1, tr: chainTrack(sf, k), modes: modesOf(L, k), k, n: k % 4 });
      if (g.accept(g.fl, [a])) { a.id = ++g.id; a.grp = ++g.id; a.role = "gate"; a.from = 1; g.attacks.push(a); g.stat.by.clasp = (g.stat.by.clasp || 0) + 1; g.out.push({ e: "warn", a, first: true }); if (k === 4) g.out.push({ e: "again", a }); Object.assign(L, { ph: "warn", a, S0: L.sent, t0: t }); } else g.stat.skipped++;
    }
  } else {
    const a = L.a; if (t < a.go) { const u = Math.min(1, (t - L.t0) / (a.warn * 0.62)); L.sent = L.S0 + (k * SEG + SEG - U0 - L.S0) * u * u * (3 - 2 * u); } else { L.ph = "run"; L.sent = k * SEG + headAt(a, t) - 0.5; cross(g, a); }
  }
  L.v = (L.sent - was) / DT;
}
// 角を曲がる所を横切る 1 列のドリル（1 周目と 2 周目に 1 回ずつ。設計の上限の 2 か所）。人がそこを通る時刻に合わせ、棒とは重ねない
const DRILL = [2, 5];
function drill(g, k) {
  const L = g.loop, P = g.pace; if (P.p < 0.2) { L.dk = k; return; } const F = g.foresee(), v = T.drill.speed * P.speed, m = F.still ? null : g.cross(F.at, 1.25, v, MUZZLE); if (!m || m.s > 1.9) return;
  const a = makeAttack(g.sf, "drill", g.t, { warn: m.warn, v: P.speed, tr: m.tr, lane: m.lane }); if (!g.accept(g.fl, [a])) return; L.dk = k; a.id = ++g.id; a.grp = ++g.id; a.role = "path"; g.attacks.push(a); g.stat.by.drill = (g.stat.by.drill || 0) + 1; g.out.push({ e: "warn", a, first: true });
}
// 棒とすれ違ったか。幅の中で、始めから終わりまで正しい姿勢なら閉じる。当たった・無敵で抜けた時は開いたまま。戻る向きから避け直してもよい
function cross(g, a) {
  const o = g.fall ? null : g.sf.on(a.tr, g.p); if (!o) { a.pass = null; a.from = 0; a.hurt = false; return; } const r = o[0] - headAt(a, g.t);
  if (Math.abs(r) > a.half) { const q = a.pass; a.pass = null; a.hurt = false; a.from = Math.sign(r); if (q && q.ok && q.from && q.from !== a.from) close(g, a, q.m); return; }
  const q = (a.pass ??= { from: a.from, ok: true, m: null, b: 9 }), bad = claspHit(a, g, true); if (bad) { q.ok = false; if (g.inv > 0) a.hurt = true; } if (Math.abs(r) < q.b) { q.b = Math.abs(r); q.m = claspMode(a, o[1], g); }
}
function close(g, a, m) {
  const L = g.loop, q = g.goals[L.k]; L.pins[a.n][m] = 1; q.done = true; a.closed = m; a.end = g.t; a.cells = []; L.ph = "ready"; L.a = null; L.ct = g.t; L.wait = 0; L.k++; g.out.push({ e: "goal", q, a, m }); if (L.k === 8) g.out.push({ e: "linked" });
}
// 目標の場所。人には金具そのもの、自動の手には棒の向こう側（通り過ぎてしまったら手前側）
export function chainAims(g, bot) {
  const L = g.loop, sf = g.sf, k = L.k; if (k > 7) return [{ q: g, c: g.hub[4], cells: g.hub, kind: "hub" }]; const u = Math.max(U1, Math.min(SEG, SEG - (L.sent - k * SEG))), q = g.goals[k], c0 = cellAt(sf, k * SEG + Math.min(7.9, u)); if (!bot) return [{ q, c: c0, cells: [c0], kind: "clasp" }];
  if (L.ph === "run" && L.a.from < 0) { const c = cellAt(sf, k * SEG + 1.6); return [{ q, c, cells: [c], kind: "clasp" }]; }
  if (g.prefer !== undefined && L.a && (k === 1 || k === 3)) { const o = g.prefer ? 1 : -1, c = cellAt(sf, k * SEG + 4.6, o); return [{ q, c, cells: [c], kind: "clasp" }]; }   // 確かめ用：外側（1）か内側（0）の列を選ばせる
  const cells = [-1, 0, 1].map((l) => cellAt(sf, k * SEG + 7.9, l)).filter((c) => c >= 0); return [{ q, c: cells[1], cells, kind: "clasp" }];
}
