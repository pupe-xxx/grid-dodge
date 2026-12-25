// 8 の字を 1 本につなぐワイヤ：4 つの門の上を通り、角は滑車に巻き付き、真ん中だけ上下に交差する
// 行きは、たどった所まで継ぎ目が白く点く。真ん中で折り返すと、同じワイヤが反対の端から青くつながっていく
import * as THREE from "three";
import { S, EIGHT } from "./rules.js";
import { ROUTE, LOOP, routeAt, GATE_S } from "./stages.js";
import { build, glowMat } from "./kit.js";
import { CUT, HEAD, BODY, cuttable } from "./cut.js";
const Y0 = 4.35, Y1 = 5.2, R = 0.55, smooth = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }, HC = EIGHT / 2;
// 道の s マス目の、ワイヤの場所（角は丸める。縦に真ん中を通る時だけ、上へ持ち上げる）
const ARC = (Math.PI / 2) * R, SEG = []; { let a = 0; for (let k = 1; k < ROUTE.length; k++) { a += Math.abs(ROUTE[k][0] - ROUTE[k - 1][0]) + Math.abs(ROUTE[k][1] - ROUTE[k - 1][1]); if (k < ROUTE.length - 1) SEG.push(a); } }
export function wireAt(s, out = new THREE.Vector3()) {
  let q = routeAt(s), x = q.x, y = q.y; const c = SEG.findIndex((a) => Math.abs(s - a) < R); if (c >= 0) { const k = c + 1, [cx, cy] = ROUTE[k], a = routeAt(SEG[c] - 0.01), b = routeAt(SEG[c] + 0.01), w = ((s - SEG[c] + R) / (2 * R)) * (Math.PI / 2); x = cx - a.vx * R + b.vx * R + (-b.vx * Math.cos(w) + a.vx * Math.sin(w)) * R; y = cy - a.vy * R + b.vy * R + (-b.vy * Math.cos(w) + a.vy * Math.sin(w)) * R; }
  return out.set(x * S, Y0 + (Y1 - Y0) * (1 - smooth((Math.min(s, LOOP - s) - 0.5) / 1.6)), -y * S);
}
class Path extends THREE.Curve { getPoint(u, o) { return wireAt(u * LOOP, o); } getPointAt(u, o) { return this.getPoint(u, o); } getTangentAt(u, o = new THREE.Vector3()) { const e = 1e-3; return o.copy(wireAt(Math.min(LOOP, u * LOOP + e * 20))).sub(wireAt(Math.max(0, u * LOOP - e * 20))).normalize(); } }
export class Wire {
  constructor(view, K, root) {
    this.v = view; const n = 384, tube = new THREE.TubeGeometry(new Path(), n, 0.145, 10, false), uv = tube.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * LOOP);
    // より線のねじれは、斜めの細い溝を凹凸で付ける
    const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), im = g.createImageData(128, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const v = 255 * Math.sqrt(Math.abs(Math.sin(((x + y) / 128) * Math.PI * 2))), k = (y * 128 + x) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = v; im.data[k + 3] = 255; } g.putImageData(im, 0, 0); const bump = new THREE.CanvasTexture(c); bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.repeat.set(4, 2); bump.anisotropy = 8;
    this.u = { wA: { value: 0 }, wB: { value: LOOP }, wK: { value: 0 } }; const m = new THREE.MeshStandardMaterial({ color: "#a9b5c0", roughness: 0.42, metalness: 0.85, bumpMap: bump, bumpScale: 2.2, emissive: "#ffffff", emissiveIntensity: 1 }); m.userData.cut = true;
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, CUT, this.u); s.vertexShader = "varying vec2 vS;\n" + s.vertexShader.replace("#include <uv_vertex>", "#include <uv_vertex>\n vS = uv;"); s.fragmentShader = "varying vec2 vS; uniform float wA, wB, wK;\n" + HEAD + s.fragmentShader.replace("#include <clipping_planes_fragment>", BODY.replace(".87 * k", "k * 1.02")).replace("#include <emissivemap_fragment>", `
 float st = 1. - smoothstep(0., .06, abs(fract(vS.y * 2. + .25) - .5)); float a = step(vS.x, wA), b = step(wB, vS.x);
 vec3 lit = vec3(.95, .93, .86) * (.1 + a * mix(.95, .3, wK)) * (1. - b) + vec3(.16, .34, 1.) * 2.4 * b; float head = 1. - smoothstep(0., 1.2, abs(vS.x - (wK > .5 ? wB : wA)));
 totalEmissiveRadiance = lit * mix(.12 + .88 * st, .4 + .6 * st, b) + (wK > .5 ? vec3(.25, .45, 1.) : vec3(1., .97, .9)) * head * .9 * step(.02, wA);`); }; m.customProgramCacheKey = () => "wire";
    const w = (this.tube = new THREE.Mesh(tube, m)); w.castShadow = true; w.frustumCulled = false; root.add(w);
    // 継ぎ目：2 マスごと。光る所の色を 1 つずつ変える
    this.js = [...Array(LOOP / 2).keys()].map((k) => k * 2 + 1).filter((s) => !SEG.some((a) => Math.abs(s - a) < 1) && !GATE_S.some((a) => Math.abs(s - a) < 0.8)); this.jm = glowMat("#ffffff", 1); this.joints = view.many("w_joint", this.js.length, this.jm); const X = new THREE.Vector3(0, 0, 1), M = this.js.map((s) => { const a = wireAt(s - 0.05), b = wireAt(s + 0.05); return new THREE.Matrix4().compose(wireAt(s), new THREE.Quaternion().setFromUnitVectors(X, b.sub(a).normalize()), new THREE.Vector3(1, 1, 1)); }); view.lay(this.joints, M); root.add(...this.joints); cuttable(this.joints[1]); this.col = new THREE.Color(); for (let k = 0; k < this.js.length; k++) this.joints[1].setColorAt(k, this.col.set("#222"));
    // 角の滑車と、通路の外から支える柱
    this.wheels = SEG.map((s, k) => { const [x, y] = ROUTE[k + 1], a = routeAt(s - 0.01), b = routeAt(s + 0.01), ix = (b.vx - a.vx) * R, iy = (b.vy - a.vy) * R, p = new THREE.Vector3((x + ix) * S, Y0, -(y + iy) * S), o = build(K, ["w_sheave"]), q = build(K, ["w_crane"]); o.position.copy(p); q.position.copy(p); q.rotation.y = Math.atan2(-iy, -ix); root.add(o, q); cuttable(o); cuttable(q); return { o, d: a.vx * b.vy - a.vy * b.vx }; });
    this.a = 0; this.b = LOOP; this.k = 0; this.x0 = 0; this.g = null;
  }
  draw(g, dt) {
    const L = g.loop; if (!L) return; if (this.g !== L) { this.g = L; this.a = 0; this.b = LOOP; this.k = 0; } const back = L.leg && L.flip, e = 1 - Math.exp(-dt * 12), a = L.leg ? LOOP : L.s, b = back ? L.s : LOOP; this.a += (a - this.a) * e; this.b += (b - this.b) * e; this.k += ((back ? 1 : 0) - this.k) * e; this.u.wA.value = this.a; this.u.wB.value = back ? this.b : LOOP + 1; this.u.wK.value = this.k;
    const x = back ? this.b : this.a, dx = x - this.x0; this.x0 = x; if (Math.abs(dx) < 4) for (const q of this.wheels) q.o.rotation.y += (dx * q.d) / 0.55;   // 進んだ長さだけ滑車が回り、帰りは逆に回る
    this.js.forEach((s, k) => { const blue = back && s > this.b, on = s < this.a; this.joints[1].setColorAt(k, blue ? this.col.set("#3a68ff").multiplyScalar(2.6) : on ? this.col.set("#fff4da").multiplyScalar(1.7 - 1.25 * this.k) : this.col.set("#2a3138")); }); this.joints[1].instanceColor.needsUpdate = true;
  }
}
