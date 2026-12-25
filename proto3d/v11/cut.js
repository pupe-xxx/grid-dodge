// カメラと自分の間に来た大きな物を、自分の周りと進む先 1.5 マスだけ透かす。カメラのすぐ前に来た物は、画面のどこでも透かす。
// 物ごとに決めず、描く点の奥行きで決めるので、どの機械でも・どの床でも効く。カメラは動かさない。影は残る（近くに物がある事が分かる）。
import * as THREE from "three";
import { S } from "./rules.js";
export const CUT = { cutA: { value: new THREE.Vector4(0, 0, 0, 0) }, cutB: { value: new THREE.Vector4(1, 1, 0, 0) } };   // A＝自分と進む先の画面の場所、B＝半径・自分までの奥行き・入り切り
export const HEAD = "uniform vec4 cutA, cutB;\n", BODY = `#include <clipping_planes_fragment>
 if (cutB.z > .5) { float d = 1. / gl_FragCoord.w; vec2 p = gl_FragCoord.xy - cutA.xy, q = cutA.zw - cutA.xy; float r = length(p - q * clamp(dot(p, q) / max(dot(q, q), 1.), 0., 1.));
  float k = max((1. - smoothstep(cutB.x * .72, cutB.x, r)) * smoothstep(.55, 1.1, cutB.y - d), 1. - smoothstep(.46, .6, d / cutB.y));
  if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) > 1. - .87 * k) discard; }`;
export function cuttable(root) {
  root.traverse((o) => { const m = o.material; if (!m || m.userData.cut || !(m.isMeshStandardMaterial || m.isMeshBasicMaterial)) return; m.userData.cut = true; m.onBeforeCompile = (s) => { Object.assign(s.uniforms, CUT); s.fragmentShader = HEAD + s.fragmentShader.replace("#include <clipping_planes_fragment>", BODY); }; m.customProgramCacheKey = () => "cut"; m.needsUpdate = true; });
}
const a = new THREE.Vector3(), b = new THREE.Vector3();
// body＝自分の体の真ん中、ahead＝進む先（世界の長さ）、px＝描く画の大きさ
export function cutAim(cam, body, ahead, w, h, on) {
  a.copy(body).applyMatrix4(cam.matrixWorldInverse); const D = -a.z; a.copy(body).project(cam); b.copy(body).add(ahead).project(cam); const X = (v) => (v.x * 0.5 + 0.5) * w, Y = (v) => (v.y * 0.5 + 0.5) * h;
  CUT.cutA.value.set(X(a), Y(a), X(b), Y(b)); CUT.cutB.value.set((1.05 * S * h) / (2 * Math.tan((cam.fov * Math.PI) / 360) * D), D, on ? 1 : 0, 0);
}
