// 床の印。何が来るか＝形、どこに来るか＝床、いつ来るか＝縮む外周の線。
// 縦の矢印はマスの上下、横の矢印は左右、上からは外周の二重輪、下からは四隅の三角に描き、同じマスに 2 つ重なっても両方読めるようにする。
import * as THREE from "three";
export const COL = { front: "#ff9a3d", back: "#3fc8ff", left: "#ff9a3d", right: "#ff9a3d", up: "#ff5f9a", down: "#ffd23f", sweep: "#b07bff", item: "#3ef08a" };
const tex = (draw, s = 256) => { const c = document.createElement("canvas"); c.width = c.height = s; const g = c.getContext("2d"); g.strokeStyle = g.fillStyle = "#fff"; g.lineCap = g.lineJoin = "round"; draw(g, s); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const chev = (g, x, y, w, h) => { g.beginPath(); g.moveTo(x - w, y + h); g.lineTo(x, y - h); g.lineTo(x + w, y + h); g.stroke(); };
// 前：1 本の太い矢印（塗り）。後ろ：二重の山形（線）。どちらも上向きに描き、前は半回転して使う
const arrow = (g) => { for (const y of [48, 208]) { g.beginPath(); g.moveTo(128, y - 26); g.lineTo(168, y + 22); g.lineTo(88, y + 22); g.closePath(); g.fill(); } };
const T = {
  front: tex(arrow), side: tex(arrow),
  back: tex((g) => { g.lineWidth = 15; for (const y of [36, 68, 190, 222]) chev(g, 128, y, 44, 14); }),
  up: tex((g) => { g.lineWidth = 8; g.beginPath(); g.arc(128, 128, 58, 0, 7); g.stroke(); for (const [x, y] of [[32, 32], [224, 32], [32, 224], [224, 224]]) { g.beginPath(); g.arc(x, y, 17, 0, 7); g.fill(); } }),
  down: tex((g) => { for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.moveTo(128 + x * 46, 128 + y * 46); g.lineTo(128 + x * 106, 128 + y * 66); g.lineTo(128 + x * 66, 128 + y * 106); g.closePath(); g.fill(); } g.lineWidth = 15; g.beginPath(); g.moveTo(92, 118); g.lineTo(116, 140); g.lineTo(138, 112); g.lineTo(164, 136); g.stroke(); }),
  item: tex((g) => { g.lineWidth = 16; g.beginPath(); g.moveTo(128, 44); g.lineTo(212, 128); g.lineTo(128, 212); g.lineTo(44, 128); g.closePath(); g.stroke(); g.globalAlpha = 0.35; g.fill(); }),
};
// 残り時間の線の置き場所：0＝外周、1＝左右の辺（縦の攻撃）、2＝上下の辺（横の攻撃）、3＝輪（上から）、4＝四隅のかぎ（下から）。重なっても別の所に出る
const MODE = { front: 1, back: 1, left: 2, right: 2, up: 3, down: 4, item: 0, sweep: 0 };
const TURN = { front: Math.PI, back: 0, left: -Math.PI / 2, right: Math.PI / 2, up: 0, down: 0, item: 0, sweep: 0 };
const V = "varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";
const F = `varying vec2 u; uniform sampler2D map; uniform vec3 col; uniform float left, thick, fill, glyph, a, asp, mode; uniform vec2 turn;
void main(){ vec2 p = u - .5; vec2 q = vec2(p.x*turn.x - p.y*turn.y, p.x*turn.y + p.y*turn.x) + .5; float g = texture2D(map, q).a * glyph;
 float e = min(.5 - abs(p.x), (.5 - abs(p.y)) * asp); float per = p.y > abs(p.x) ? .125 + p.x*.25 : p.x > abs(p.y) ? .375 - p.y*.25 : -p.y > abs(p.x) ? .625 - p.x*.25 : .875 + p.y*.25;
 float edge = (1. - smoothstep(thick, thick + .008, e)) * step(.003, e); float on = step(per, left); vec2 h = abs(p);
 if (mode > .5 && mode < 1.5) { edge *= step(.5 - thick - .01, h.x); on = step(h.y, .5 * left); }
 else if (mode > 1.5 && mode < 2.5) { edge *= step(.5 - thick - .01, h.y); on = step(h.x, .5 * left); }
 else if (mode > 2.5 && mode < 3.5) { float r = length(p); edge = 1. - smoothstep(thick * .55, thick * .55 + .01, abs(r - .335)); on = step(fract(atan(p.x, p.y) / 6.28318 + 1.), left); }
 else if (mode > 3.5) { float m = min(h.x, h.y); edge *= step(.5 - .26, m); on = step(.5 - .26 * left, m); }
 float o = max(max(g, edge * mix(.22, 1., on)), fill);
 gl_FragColor = vec4(mix(col, vec3(1.), max(edge*on, g)*.18), o * a); }`;
export class Marks {
  constructor(scene, S) { this.scene = scene; this.S = S; this.pool = []; this.used = 0; this.geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); }
  begin() { this.used = 0; }
  // left＝残り時間の割合（1→0）
  put(kind, x, z, { left = 1, fill = 0, glyph = 1, a = 1, size = 0.9, sx = 0, sz = 0, late = false, turn = TURN[kind] } = {}) {
    let m = this.pool[this.used]; if (!m) { m = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: F, transparent: true, depthWrite: false, depthTest: true, uniforms: { map: { value: null }, col: { value: new THREE.Color() }, left: { value: 1 }, thick: { value: 0.03 }, fill: { value: 0 }, glyph: { value: 1 }, a: { value: 1 }, asp: { value: 1 }, mode: { value: 0 }, turn: { value: new THREE.Vector2(1, 0) } } })); this.scene.add(m); this.pool.push(m); }
    const n = this.used++, q = m.material.uniforms, r = turn; m.visible = true; m.position.set(x, 0.1 + n * 0.0012, z); m.scale.set(sx || this.S * size, 1, sz || this.S * size); m.renderOrder = 3 + n;
    q.map.value = T[kind === "left" || kind === "right" ? "side" : kind] || T.item; q.col.value.set(COL[kind]); q.left.value = left; q.thick.value = late ? 0.075 : 0.035; q.fill.value = fill; q.glyph.value = kind === "sweep" ? 0 : glyph; q.a.value = a; q.mode.value = MODE[kind]; q.asp.value = m.scale.z / m.scale.x; q.turn.value.set(Math.cos(-r), Math.sin(-r));
  }
  end() { for (let k = this.used; k < this.pool.length; k++) this.pool[k].visible = false; }
}
export function label(text, color, w = 256, h = 128, px = 84) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = color; g.font = `800 ${px}px system-ui, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, w / 2, h / 2 + 4); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(1, h / w).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
}
