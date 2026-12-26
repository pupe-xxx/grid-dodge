// 形（glb）は全部 ./assets の軽くした物（scripts/models/slim.py）、焼いた絵は前の版の置き場からも読む
// Blender で作った形と、焼いた表面（色・凹凸・ざらつき）を読む。光る所は glow の材質で、使う側が色を決める
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
const URLS = import.meta.glob(["./assets/*.{webp,glb}", "!./assets/chain*", "../v10/assets/*.webp", "!../v10/assets/claw*", "../v9/assets/*.webp", "../v7/assets/{yard,power}*.webp", "../v6/assets/*.webp", "../v5/assets/*.webp", "!../v5/assets/chain*", "../v4/assets/*.webp", "!../v4/assets/saw*"], { eager: true, query: "?url", import: "default" }), url = (f) => URLS["./assets/" + f] || URLS["../v10/assets/" + f] || URLS["../v9/assets/" + f] || URLS["../v7/assets/" + f] || URLS["../v6/assets/" + f] || URLS["../v5/assets/" + f] || URLS["../v4/assets/" + f];   // 前の版と同じ物は、前の置き場から読む
export const SETS = ["drill", "hatch", "roller", "sled", "wall", "hammer", "spears", "props", "robot", "sweeper", "slab", "ball", "crest", "core", "yard", "power", "works", "rails", "haul", "gates", "horn", "wire", "plate", "train12"];
const tl = new THREE.TextureLoader(), gl = new GLTFLoader(), WEAK = matchMedia("(pointer: coarse)").matches, SHARP = /^(robot|plate|props|train12|moon_)/, half = (t) => { const i = t.image, c = document.createElement("canvas"); c.width = i.width >> 1; c.height = i.height >> 1; c.getContext("2d").drawImage(i, 0, 0, c.width, c.height); t.image = c; t.needsUpdate = true; },   // GPU の画像を軽くする：ざらつきの絵はどこでも半分の大きさ、スマホは近くで見る物のほかも半分
  tex = async (f, srgb) => { const t = await tl.loadAsync(url(f)); if (t.image.width > 512 && (/_o\.webp$/.test(f) || (WEAK && !SHARP.test(f)))) half(t); if (WEAK && t.image.width > 256 && /_o\.webp$/.test(f)) half(t); if (WEAK && t.image.width > 1024) half(t); t.flipY = false; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
export async function loadKit(onStep = () => {}) {
  const K = { parts: {}, mats: {} }; let n = 0; K.rubber = await tex("rubber.webp", true);   // 工場のベルトのゴム（ambientCG Rubber004、CC0）
  await Promise.all(SETS.map(async (s) => {
    const [g, c, m, o] = await Promise.all([gl.loadAsync(url(s + ".glb")), tex(s + "_c.webp", true), tex(s + "_n.webp"), tex(s + "_o.webp")]);
    const mat = (K.mats[s] = new THREE.MeshStandardMaterial({ map: c, normalMap: m, roughnessMap: o, metalnessMap: o, aoMap: o, metalness: 1, roughness: 1, envMapIntensity: 1.15 }));
    g.scene.updateMatrixWorld(true); g.scene.traverse((q) => { if (q.isMesh) K.parts[q.name] = { geo: q.geometry, pos: q.getWorldPosition(new THREE.Vector3()), set: s, glow: q.name.endsWith("__glow"), mat }; }); onStep(++n / SETS.length);
  }));
  // 月（moon.py が作った形と表面）
  const T = ["moon_c", "moon_n", "moonrock_c", "moonrock_n", "moonwall_c", "moonwall_e", "hull_c", "hull_n"], [g, ...L] = await Promise.all([gl.loadAsync(url("moon.glb")), ...T.map((f) => tex(f + ".webp", /_[ce]$/.test(f)))]); K.moon = { geo: {}, tex: Object.fromEntries(T.map((f, k) => [f, L[k]])) }; g.scene.traverse((q) => { if (q.isMesh) K.moon.geo[q.name] = q.geometry; });
  return K;
}
export const glowMat = (color, k = 2.2) => { const m = new THREE.MeshBasicMaterial({ color, fog: false }); m.color.multiplyScalar(k); return m; };   // 1 を超える明るさは、にじむ光（bloom）になる
// 部品を 1 つの物に組む。names の部品は原点のまま重なる。返り値の n[名前] で動かす
export function build(K, names, glow, { shadow = true } = {}) {
  const root = new THREE.Group(), n = {};
  for (const k of names) { const p = K.parts[k], o = new THREE.Mesh(p.geo, p.mat); o.position.copy(p.pos); o.castShadow = shadow; o.receiveShadow = true; root.add(o); n[k] = o; const e = K.parts[k + "__glow"]; if (e) { const q = new THREE.Mesh(e.geo, glow); o.add(q); q.position.copy(e.pos).sub(p.pos); n[k + "_glow"] = q; } }
  root.userData = n; return root;
}
