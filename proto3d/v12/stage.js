// 光・映り込み・影・にじむ光。どの場面でも同じ
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
// 映り込みは、暗い部屋に細長い灯りを並べた小さな場面から作る（鋼は、映る物が無いと黒くつぶれる）
function envScene() {
  const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.BoxGeometry(40, 26, 40), new THREE.MeshBasicMaterial({ color: "#0b1422", side: THREE.BackSide }))); const bar = (x, y, z, w, h, d, c, k) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); s.add(m); };
  bar(-6, 12, 0, 5, .2, 26, "#dff0ff", 9); bar(8, 12, 2, 2, .2, 22, "#bfe0ff", 6); for (const [x, z] of [[-19, 0], [19, 0]]) { bar(x, 3, z, .3, .6, 30, "#4fd8ff", 6); bar(x, -5, z, .3, .4, 30, "#2a7dff", 5); } for (const z of [-19, 19]) { bar(0, 4, z, 26, .6, .3, "#9fdcff", 5); bar(0, -4, z, 26, .4, .3, "#ffa05a", 3); } return s;
}
export function light(r, s, size = 2048) {
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  const p = new THREE.PMREMGenerator(r), e = envScene(); s.environment = p.fromScene(e, 0.03).texture; s.environmentIntensity = 0.75; p.dispose();
  const sun = new THREE.DirectionalLight("#e6f3ff", 2.4); sun.position.set(-5, 22, 7); sun.castShadow = true; sun.shadow.mapSize.set(size, size); const c = sun.shadow.camera; c.left = c.bottom = -15; c.right = c.top = 15; c.near = 1; c.far = 50; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; s.add(sun, sun.target);   // ほぼ真上から：影で、物の高さと居るマスが分かる
  s.add(new THREE.HemisphereLight("#6aa8ff", "#0a1020", 0.5)); return sun;
}
export class Post {
  constructor(r, s, cam) { this.r = r; this.s = s; this.cam = cam; this.on = true; const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.c = new EffectComposer(r, t); this.c.addPass(new RenderPass(s, cam)); this.b = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.26, 0.4, 1.2); this.c.addPass(this.b); this.c.addPass(new OutputPass()); }
  resize(w, h, dpr) { this.c.setPixelRatio(dpr); this.c.setSize(w, h); this.b.setSize(w * dpr * 0.5, h * dpr * 0.5); }
  glow(moon) { this.b.strength = moon ? 0.14 : 0.26; this.b.radius = moon ? 0.22 : 0.4; this.b.threshold = moon ? 1.35 : 1.2; }
  render() { if (this.on) this.c.render(); else { this.r.setRenderTarget(null); this.r.render(this.s, this.cam); } }
}
