// 床の印。何が来るか＝形、どこに来るか＝床、いつ来るか＝縮む外周の線。
// 縦の矢印はマスの上下、横の矢印は左右、上からは外周の二重輪、下からは四隅の三角に描き、同じマスに 2 つ重なっても両方読めるようにする。
import * as THREE from "three";
export const COL = { front: "#ff8a2a", back: "#ff8a2a", left: "#ff8a2a", right: "#ff8a2a", up: "#ff4f8f", down: "#ff3b3b", low: "#ffd21f", surge: "#ffd21f", high: "#a06bff", mega: "#ff5a1a", slide: "#7ff0ff", sink: "#ffffff", item: "#3ef08a", guide: "#3ef08a", drill: "#ff8a2a", ball: "#ff8a2a", door: "#ff6a2a", bomb: "#ff3b3b", cutter: "#ff5a1a", wave: "#ffd21f", roll: "#a06bff", belt: "#a06bff", lap: "#a06bff", push: "#ff8a2a", spring: "#ffd21f" };
const tex = (draw) => draw;   // 描き方だけを持ち、下で 1 枚の絵（4×3）に並べる
const chev = (g, x, y, w, h) => { g.beginPath(); g.moveTo(x - w, y + h); g.lineTo(x, y - h); g.lineTo(x + w, y + h); g.stroke(); };
// 前：1 本の太い矢印（塗り）。後ろ：二重の山形（線）。どちらも上向きに描き、前は半回転して使う
const arrow = (g) => { for (const y of [48, 208]) { g.beginPath(); g.moveTo(128, y - 26); g.lineTo(168, y + 22); g.lineTo(88, y + 22); g.closePath(); g.fill(); } };
const T = {
  front: tex(arrow), side: tex(arrow), mega: tex(arrow),
  back: tex((g) => { g.lineWidth = 15; for (const y of [36, 68, 190, 222]) chev(g, 128, y, 44, 14); }),
  up: tex((g) => { g.lineWidth = 8; g.beginPath(); g.arc(128, 128, 58, 0, 7); g.stroke(); for (const [x, y] of [[32, 32], [224, 32], [32, 224], [224, 224]]) { g.beginPath(); g.arc(x, y, 17, 0, 7); g.fill(); } }),
  down: tex((g) => { for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.moveTo(128 + x * 46, 128 + y * 46); g.lineTo(128 + x * 106, 128 + y * 66); g.lineTo(128 + x * 66, 128 + y * 106); g.closePath(); g.fill(); } g.lineWidth = 15; g.beginPath(); g.moveTo(92, 118); g.lineTo(116, 140); g.lineTo(138, 112); g.lineTo(164, 136); g.stroke(); }),
  sink: tex((g) => { g.lineWidth = 26; g.beginPath(); g.moveTo(84, 84); g.lineTo(172, 172); g.moveTo(172, 84); g.lineTo(84, 172); g.stroke(); }),
  slide: tex((g) => { g.lineWidth = 22; for (const y of [70, 128, 186]) chev(g, 128, y, 52, 20); }),
  bomb: tex((g) => { g.beginPath(); for (let k = 0; k < 16; k++) { const a = (k * Math.PI) / 8, r = k % 2 ? 34 : 72; g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } g.closePath(); g.fill(); }),
  item: tex((g) => { g.lineWidth = 16; g.beginPath(); g.moveTo(128, 44); g.lineTo(212, 128); g.lineTo(128, 212); g.lineTo(44, 128); g.closePath(); g.stroke(); g.globalAlpha = 0.35; g.fill(); }),
};
// 残り時間の線の置き場所：0＝外周、1＝左右の辺（縦の攻撃）、2＝上下の辺（横の攻撃）、3＝輪（上から）、4＝四隅のかぎ（下から）。重なっても別の所に出る
const MODE = { front: 1, back: 1, left: 2, right: 2, mega: 0, up: 3, down: 4, item: 0, slide: 1, sink: 0, guide: 0, drill: 1, ball: 1, door: 1, bomb: 0, cutter: 0, wave: 1, roll: 1, push: 1 }, AS = { guide: "slide", drill: "front", ball: "front", door: "front", cutter: "front", wave: "slide", push: "front", roll: "slide" }, qy = new THREE.Vector3(), sc = new THREE.Vector3();
const TURN = { front: Math.PI, back: 0, left: -Math.PI / 2, right: Math.PI / 2, up: 0, down: 0, item: 0 };
const KEYS = Object.keys(T), CELL = 256, atlas = (() => { const c = document.createElement("canvas"); c.width = CELL * 4; c.height = CELL * 3; const g = c.getContext("2d"); g.strokeStyle = g.fillStyle = "#fff"; g.lineCap = g.lineJoin = "round"; KEYS.forEach((k, n) => { g.save(); g.translate((n % 4) * CELL, Math.floor(n / 4) * CELL); T[k](g, CELL); g.restore(); }); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; })();
const V = `attribute vec4 iCol, iA, iB; attribute vec2 iTurn; varying vec2 u; varying vec4 vCol, vA, vB; varying vec2 vT; void main(){ u = uv; vCol = iCol; vA = iA; vB = iB; vT = iTurn; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`;
// iA＝残り・線の太さ・塗り・記号の濃さ、iB＝縦横の比・線の置き場所・絵の列・絵の行
const F = `varying vec2 u; varying vec4 vCol, vA, vB; varying vec2 vT; uniform sampler2D map;
void main(){ float left = vA.x, thick = vA.y, fill = vA.z, asp = vB.x, mode = vB.y; vec2 p = u - .5; vec2 q = clamp(vec2(p.x*vT.x - p.y*vT.y, p.x*vT.y + p.y*vT.x) + .5, .01, .99); float g = texture2D(map, vec2((vB.z + q.x) / 4., 1. - (vB.w + 1. - q.y) / 3.)).a * vA.w;
 float e = min(.5 - abs(p.x), (.5 - abs(p.y)) * asp); float per = p.y > abs(p.x) ? .125 + p.x*.25 : p.x > abs(p.y) ? .375 - p.y*.25 : -p.y > abs(p.x) ? .625 - p.x*.25 : .875 + p.y*.25;
 float edge = (1. - smoothstep(thick, thick + .008, e)) * step(.003, e); float on = step(per, left); vec2 h = abs(p);
 if (mode > .5 && mode < 1.5) { edge *= step(.5 - thick - .01, h.x); on = step(h.y, .5 * left); }
 else if (mode > 1.5 && mode < 2.5) { edge *= step(.5 - thick - .01, h.y); on = step(h.x, .5 * left); }
 else if (mode > 2.5 && mode < 3.5) { float r = length(p); edge = 1. - smoothstep(thick * .55, thick * .55 + .01, abs(r - .335)); on = step(fract(atan(p.x, p.y) / 6.28318 + 1.), left); }
 else if (mode > 3.5) { float m = min(h.x, h.y); edge *= step(.5 - .26, m); on = step(.5 - .26 * left, m); }
 float o = max(max(g, edge * mix(.22, 1., on)), fill);
 gl_FragColor = vec4(mix(vCol.rgb, vec3(1.), max(edge*on, g)*.18), o * vCol.a); }`;
const MAX = 420, m4 = new THREE.Matrix4(), RGB = Object.fromEntries(Object.entries(COL).map(([k, c]) => [k, new THREE.Color(c)]));
export class Marks {
  constructor(scene, S) {
    this.S = S; this.used = 0; const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), at = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; }; this.at = { iCol: at(4), iA: at(4), iB: at(4), iTurn: at(2) }; for (const k in this.at) g.setAttribute(k, this.at[k]);
    this.im = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: F, transparent: true, depthWrite: false, uniforms: { map: { value: atlas } } }), MAX); this.im.frustumCulled = false; this.im.renderOrder = 3; scene.add(this.im);
  }
  begin() { this.used = 0; }
  // left＝残り時間の割合（1→0）
  // pos・quat＝マスの真ん中と向き、rx＝横の縮み（ドーナツの内側のマスは細い）
  put(kind, pos, quat, { left = 1, fill = 0, glyph = 1, a = 1, size = 0.9, rx = 1, late = false, turn = TURN[kind] ?? 0, y = 0 } = {}) {
    if (this.used >= MAX) return; const n = this.used++, w = this.S * size * rx, d = this.S * size, k = Math.max(0, KEYS.indexOf(AS[kind] || (T[kind] ? kind : "item"))), c = RGB[kind], A = this.at; m4.compose(qy.set(0, 0.1 + y + n * 0.0006, 0).applyQuaternion(quat).add(pos), quat, sc.set(w, 1, d)); this.im.setMatrixAt(n, m4);
    A.iCol.setXYZW(n, c.r, c.g, c.b, a); A.iA.setXYZW(n, left, late ? 0.075 : 0.035, fill, glyph); A.iB.setXYZW(n, d / w, MODE[kind] ?? 0, k % 4, Math.floor(k / 4)); A.iTurn.setXY(n, Math.cos(-turn), Math.sin(-turn));
  }
  end() { this.im.count = this.used; this.im.instanceMatrix.needsUpdate = true; for (const k in this.at) this.at[k].needsUpdate = true; }
}
