// 音はすべてコードで作る。前＝短い 1 音、後ろ＝低い 2 音、左右＝高い 1 音（来る側から）、上＝下がる音、下＝上がる音、掃引＝列ごとに刻む音
let ac = null; export const sound = { muted: false };
export function wake() { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { ac = null; } } if (ac?.state === "suspended") ac.resume(); }
export function blip(f, dur, type, vol, { to = 0, delay = 0, pan = 0 } = {}) {
  if (!ac || sound.muted) return; const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain(), p = ac.createStereoPanner(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  p.pan.value = pan; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(p).connect(ac.destination); o.start(t); o.stop(t + dur + 0.05);
}
export const SND = {
  warn: { front: () => blip(660, 0.1, "square", 0.04), back: () => { blip(440, 0.1, "square", 0.055); blip(440, 0.1, "square", 0.055, { delay: 0.12 }); }, left: () => blip(880, 0.1, "square", 0.045, { pan: -0.8 }), right: () => blip(880, 0.1, "square", 0.045, { pan: 0.8 }), up: () => blip(1320, 0.22, "sine", 0.05, { to: 800 }), down: () => blip(140, 0.25, "triangle", 0.12, { to: 240 }), sweep: (a) => { for (let k = 0; k < 3; k++) blip(300, 0.12, "sawtooth", 0.035, { delay: k * 0.4, pan: a.dir > 0 ? -0.7 : 0.7 }); } },
  go: { front: () => blip(1200, 0.3, "sawtooth", 0.05, { to: 200 }), back: () => blip(900, 0.3, "sawtooth", 0.05, { to: 160 }), left: () => blip(1400, 0.3, "sawtooth", 0.05, { to: 220, pan: -0.6 }), right: () => blip(1400, 0.3, "sawtooth", 0.05, { to: 220, pan: 0.6 }), up: () => { blip(900, 0.2, "triangle", 0.08, { to: 120 }); blip(80, 0.3, "sine", 0.28, { to: 30 }); }, down: () => blip(200, 0.15, "square", 0.08, { to: 900 }), sweep: () => {} },
  column: (n) => blip(420 + n * 60, 0.14, "sawtooth", 0.07, { to: 120, pan: (n - 2) * 0.35 }),
  hit: () => blip(220, 0.3, "square", 0.12, { to: 70 }), block: () => { blip(880, 0.12, "triangle", 0.12); blip(1320, 0.25, "triangle", 0.1, { delay: 0.05 }); },
  itemon: () => blip(990, 0.12, "sine", 0.07), item: () => [784, 1175].forEach((f, k) => blip(f, 0.16, "triangle", 0.1, { delay: k * 0.07 })),
  clear: () => [523, 659, 784, 1047].forEach((f, k) => blip(f, 0.35, "triangle", 0.1, { delay: k * 0.1 })), over: () => [330, 262, 196].forEach((f, k) => blip(f, 0.3, "triangle", 0.1, { delay: k * 0.14 })),
};
