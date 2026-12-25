// 種から決まる乱数。盤・攻撃・盾・狙いは別々の流れにする（片方が変わっても、ほかは変わらない）
export function rng(seed, stream = 0) {
  let a = (Math.imul(seed ^ 0x9e3779b9, 2654435761) ^ Math.imul(stream + 1, 1597334677)) >>> 0;
  const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f(); f();
  f.int = (n) => Math.floor(f() * n); f.pick = (l) => l[f.int(l.length)];
  f.shuffle = (l) => { const o = l.slice(); for (let k = o.length - 1; k > 0; k--) { const m = f.int(k + 1); [o[k], o[m]] = [o[m], o[k]]; } return o; };
  return f;
}
