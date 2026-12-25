# 月（並走列車の足元を回る、切り口のある大きな月）の形と表面を作る：python scripts/models/moon.py <出力先>
# 写真は Poly Haven（CC0）の moon_01・rock_boulder_dry を .codex_tmp/tex/ph に置く。72 度分を 1 つ作り、ゲームの側で 5 つ並べて回す
import sys, json, struct, os
import numpy as np
from PIL import Image
D = sys.argv[1]; T = ".codex_tmp/tex/ph/"; R = 130.0; A = np.radians(72); P0, P1 = np.radians(-68), np.arcsin(-14 / 130); FX = 14; F0, F1 = np.arcsin(FX / 130), np.radians(54); FS = P0 + .22 - F0   # F＝切れ目の向こう側。表面は手前側の途中（FS だけずらす）を使う
W, H = 2048, 1024; rng = np.random.default_rng(5)
ph = lambda n, k, m="RGB", s=1024: np.asarray(Image.open(f"{T}{n}_{k}_1k.jpg").convert(m).resize((s, s), Image.LANCZOS), np.float32) / 255
def tile(a, u, v):   # 繰り返す写真から、なめらかに拾う
    h, w = a.shape[:2]; x, y = (u % 1) * w, (v % 1) * h; i, j = np.floor(x).astype(int), np.floor(y).astype(int); f, g = x - i, y - j; i, j, I, J = i % w, j % h, (i + 1) % w, (j + 1) % h
    if a.ndim == 3: f, g = f[..., None], g[..., None]
    return (a[j, i] * (1 - f) + a[j, I] * f) * (1 - g) + (a[J, i] * (1 - f) + a[J, I] * f) * g
def noise(u, v, n, seed):   # u は一周でつながる
    r = np.random.default_rng(seed).random((n * 2, n)); x, y = (u % 1) * n, v * n; i, j = np.floor(x).astype(int), np.floor(y).astype(int); s = lambda t: t * t * (3 - 2 * t); f, g = s(x - i), s(y - j)
    q = lambda a, b: r[a % (n * 2), b % n]; return (q(j, i) * (1 - f) + q(j, i + 1) * f) * (1 - g) + (q(j + 1, i) * (1 - f) + q(j + 1, i + 1) * f) * g
N = 620; cr = [(rng.random(), P0 + (P1 + .04 - P0) * rng.random(), min(11, .7 * (1 - rng.random()) ** -.5)) for _ in range(N)] + [(.22, -.42, 17), (.68, -.7, 14), (.86, -.22, 10), (.47, -.12, 8), (.05, -.16, 6)]
cr.sort(key=lambda c: -c[2])
def height(u, p, fine=True):   # u＝0〜1（72 度）、p＝軸からの傾き。返り値＝高さと明るさ
    m = np.zeros_like(u); tone = np.ones_like(u); m += (noise(u, p, 5, 1) - .5) * 2.2 + (noise(u, p * 1.3, 11, 2) - .5) * 1.0
    mare = np.clip((noise(u, p * .8 + .3, 4, 9) - .46) * 5, 0, 1); tone *= 1 - .34 * mare
    for cu, cp, r in cr:
        du = ((u - cu + .5) % 1 - .5) * A * R * np.cos(p); dp = (p - cp) * R; d = np.hypot(du, dp) / r; k = d < 2.6
        if not k.any(): continue
        q = d[k]; b = np.where(q < 1, (q * q - 1) * .24 + .07, .07 * np.exp(-(q - 1) * 3.2)); fl = -.15 if r > 5 else -.3; b = np.maximum(b, fl); m[k] = m[k] * np.where(q < 1, .35 + .65 * q, 1) + b * r; tone[k] *= 1 - .1 * np.clip((1 - q) * 3, 0, 1) + (.16 if r < 5 else .07) * np.exp(-(q - 1.05) ** 2 * 9)
    if fine: s = 1 / 13.0; m += (tile(DISP, u * 12, p * R * s) - .5) * .9 + (tile(DISP, u * 31 + .3, p * R * s * 2.6) - .5) * .28
    return m, tone
DISP, DIFF = ph("moon_01", "disp", "L"), ph("moon_01", "diff"); uu, vv = np.meshgrid((np.arange(W) + .5) / W, (np.arange(H) + .5) / H); pp = P0 + (P1 - P0) * vv; h, tone = height(uu, pp)
lu = A * R * np.cos(pp) / W; lv = (P1 - P0) * R / H; gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * lu); gy = np.gradient(h, axis=0) / lv; n = np.stack([-gx, -gy, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
g = tile(DIFF, uu * 12, pp * R / 13).mean(-1); g = g / g.mean(); low = np.asarray(Image.fromarray(h).resize((W // 16, H // 16), Image.BOX).resize((W, H), Image.BICUBIC)); cav = np.clip(1 + (h - low) * .22, .62, 1.18); L = np.clip(.5 * tone * (.25 + .75 * g) * cav, 0, 1); col = np.stack([L * 1.0, L * .985, L * .955], -1)
srgb = lambda a: (np.clip(a, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8); os.makedirs(D, exist_ok=True); Image.fromarray(srgb(col)).save(f"{D}/moon_c.webp", quality=82, method=6); Image.fromarray(((n * .5 + .5) * 255).astype(np.uint8)).save(f"{D}/moon_n.webp", quality=68, method=6)
# 切り口の岩（繰り返し）
rk = ph("rock_boulder_dry", "diff", s=512).mean(-1); rk = np.clip(rk / rk.mean() * .5, 0, 1); Image.fromarray(srgb(np.stack([rk, rk * .98, rk * .95], -1))).save(f"{D}/moonrock_c.webp", quality=80, method=6); d = ph("rock_boulder_dry", "disp", "L", 512) * 34; q = np.stack([-(np.roll(d, -1, 1) - np.roll(d, 1, 1)) / 2, -(np.roll(d, -1, 0) - np.roll(d, 1, 0)) / 2, np.ones_like(d)], -1); q /= np.linalg.norm(q, axis=-1, keepdims=True); Image.fromarray(((q * .5 + .5) * 255).astype(np.uint8)).save(f"{D}/moonrock_n.webp", quality=86, method=6)
# 骨組みの奥の壁：板と、米粒ほどの整備窓
w = np.full((512, 1024, 3), .012, np.float32); e = np.zeros_like(w); r2 = np.random.default_rng(3)
for y in range(0, 512, 32):
    for x in range(0, 1024, 64): w[y + 1:y + 31, x + 1:x + 63] = .02 + r2.random() * .022
    for x in range(0, 1024, 8):
        if noise(np.array([x / 1024.]), np.array([y / 512.]), 9, 21)[0] > .52 and r2.random() < .42: k = .25 + .75 * r2.random(); e[y + 12:y + 16, x + 2:x + 5] = np.array([1, .86, .66]) * k
Image.fromarray(srgb(w)).save(f"{D}/moonwall_c.webp", quality=80, method=6); Image.fromarray(srgb(e)).save(f"{D}/moonwall_e.webp", quality=88, method=6)
# ---- 形。x＝月の軸（列車の並ぶ向き）、角度 0＝真上、増える向き＝+z
M = []
def mesh(name, P, NN, U, I, C=None): M.append((name, P.reshape(-1, 3).astype(np.float32), NN.reshape(-1, 3).astype(np.float32), U.reshape(-1, 2).astype(np.float32), np.asarray(I, np.uint32), None if C is None else C.reshape(-1, 3).astype(np.float32)))
def grid(a, b, flip=False): i = np.arange(a - 1)[:, None] * b + np.arange(b - 1)[None]; q = np.stack([i, i + 1, i + b, i + 1, i + b + 1, i + b], -1) if not flip else np.stack([i, i + b, i + 1, i + 1, i + b, i + b + 1], -1); return q.reshape(-1)
def ring(rad, ang, x): return np.stack([np.broadcast_to(x, rad.shape), rad * np.cos(ang), rad * np.sin(ang)], -1)
nu, nv = 61, 40; u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv)); p = P0 + (P1 - P0) * v; q, _ = height(u, p, False); a = u * A; base = np.stack([np.sin(p), np.cos(p) * np.cos(a), np.cos(p) * np.sin(a)], -1); mesh("crust", base * (R + q)[..., None], base, np.stack([u, v], -1), grid(nv, nu))
nv = 16; u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv)); p = F0 + (F1 - F0) * v; q, _ = height(u, p + FS, False); a = u * A; base = np.stack([np.sin(p), np.cos(p) * np.cos(a), np.cos(p) * np.sin(a)], -1); mesh("crust2", base * (R + q)[..., None], base, np.stack([u, (p + FS - P0) / (P1 - P0)], -1), grid(nv, nu))
# 切り口：上から順に、白い殻（厚さ 2.8。縁に外装の板を貼りかけ）→ 岩の層（棚になって 4 ほど張り出す。厚さ 9）→ 骨組み（さらに張り出す。moonview.js）。段違いなので、上から見ても層が分かれて見える
def strip(P, C, V, out):   # 横（u）に長い帯。面の向きは形から出し、外（out）を向かせる
    P = np.stack(P); du = np.gradient(P, axis=1); dv = np.gradient(P, axis=0); n = np.cross(du, dv); n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9; s = np.sign((n * out).sum(-1).mean()) or 1; return P, n * s, np.stack(C), np.stack(V), s
def join(L):   # 帯と箱を 1 つの形に
    P, N, C, U, I, k = [], [], [], [], [], 0
    for p, n, c, u, s in L:
        i = grid(p.shape[0], p.shape[1]); q = p.reshape(-1, 3)[i[:3]]; g = np.cross(q[1] - q[0], q[2] - q[0]); i = i if (g * n.reshape(-1, 3)[i[0]]).sum() > 0 else i.reshape(-1, 3)[:, ::-1].reshape(-1)
        P.append(p.reshape(-1, 3)); N.append(n.reshape(-1, 3)); C.append(np.broadcast_to(c, p.shape).reshape(-1, 3)); U.append(u.reshape(-1, 2)); I.append(i + k); k += p.shape[0] * p.shape[1]
    return np.concatenate(P), np.concatenate(N), np.concatenate(U), np.concatenate(I), np.concatenate(C)
for name, pe, face in (("far", F0, -1), ("near", P1, 1)):
    nu = 73; u = np.linspace(0, 1, nu); a = u * A; top, _ = height(u, np.full(nu, pe + (FS if face < 0 else 0)), False); r0 = R * np.cos(pe); x0 = R * np.sin(pe); L = []; er = np.stack([np.zeros(nu), np.cos(a), np.sin(a)], -1); ex = np.array([face, 0, 0.]); nz = lambda k, m=24: noise(u, np.full(nu, k * .37), m, 40 + k) - .5; big = nz(9, 9) * 3.4   # big＝岩の棚の、大きな出入り
    row = lambda dp, jut, br, k, amp=.8: (ring(r0 + top * max(0, 1 - dp / 3) - dp + nz(k) * amp, a, x0 + face * jut + face * nz(k + 30) * amp * .8), np.full((nu, 3), br), np.stack([a * r0 / 11, np.full(nu, (dp + abs(jut)) / 11)], -1))
    def band(rows, out): p, c, v = zip(*rows); L.append(strip(list(p), list(c), list(v), out))
    band([row(0, 0, 1.15, 0, 0), row(1.4, .15, 1.0, 1, .15), row(2.8, 0, .8, 2, .25)], ex); band([row(2.75, -.2, .3, 3, .1), row(2.9, 2.2, .62, 4, .5), row(3.2, 4.2 + big, .7, 5, .6)], er)
    band([row(3.2, 4.2 + big, .74, 5, .6), row(4.6, 4.7 + big, .6, 6, 1.5), row(6.6, 4.0 + big, .46, 7, 1.7), row(8.8, 4.4 + big * .8, .4, 8, 1.6), row(11.6, 3.2 + big * .5, .2, 10, .9)], ex); band([row(11.6, 3.2 + big * .5, .2, 10, .9), row(11.9, -7, .04, 11, .2)], -er)
    r3 = np.random.default_rng(8 + face); NP = 30; dw = A / NP   # 外装の板：1 枚 5.4×4.6。縁から奥へ 4 列、奥ほどまばら（貼りかけ）
    for i in range(NP):
        for j in range(4):
            if r3.random() < (.12, .3, .62, .85)[j]: continue
            am = (i + .5) * dw; w, d, h = dw * r0 * .47, 2.2, .42; xm = x0 - face * (j * 4.65 + 2.3 - (.5 if j == 0 else 0)); rm = R * np.cos(np.arcsin(np.clip(xm / R, -1, 1))); hh = height(np.linspace((i + .1) / NP, (i + .9) / NP, 3), np.full(3, np.arcsin(xm / R) + (FS if face < 0 else 0)), False)[0].max(); E = np.array([1., 0, 0]); T3 = np.array([0, -np.sin(am), np.cos(am)]); tilt = np.arcsin(xm / R); G = np.array([np.sin(tilt), np.cos(tilt) * np.cos(am), np.cos(tilt) * np.sin(am)]); E = np.cross(T3, G); o = G * (R + hh + .25); br = 1.25 + r3.random() * .3
            for n3, s1, s2, k in ((G, E * d, T3 * w, h), (E, G * h, T3 * w, d), (-E, G * h, T3 * w, d), (T3, G * h, E * d, w), (-T3, G * h, E * d, w)):
                c4 = np.stack([[o + n3 * k + s1 * p + s2 * q for q in (-1, 1)] for p in (-1, 1)]); L.append((c4, np.broadcast_to(n3, (2, 2, 3)), np.full((2, 2, 3), br if n3 is G else br * .7), np.array([[[0, 0], [.5, 0]], [[0, .4], [.5, .4]]]) + r3.random(2), 1))
    P, N3, U, I, C = join(L); mesh(name, P, N3, U, I, C)
    rad = np.array([r0 - 10.5, r0 - 29])[:, None] * np.ones(25); a2 = np.linspace(0, A, 25); W2 = [(ring(rad, a2[None], x0 - face * 7.0), np.broadcast_to(np.array([face, 0, 0.]), (2, 25, 3)), np.ones((2, 25, 3)), np.stack([np.broadcast_to(np.linspace(0, 3, 25), (2, 25)), np.array([[0], [.8]]) * np.ones(25)], -1), 1)]
    if face < 0: x2 = np.array([P1 * R - 7, FX + 7])[:, None] * np.ones(25); W2.append((np.stack([x2, (r0 - 28) * np.cos(a2) * np.ones((2, 1)), (r0 - 28) * np.sin(a2) * np.ones((2, 1))], -1), np.stack([np.zeros((2, 25)), np.cos(a2) * np.ones((2, 1)), np.sin(a2) * np.ones((2, 1))], -1), np.ones((2, 25, 3)), np.stack([np.broadcast_to(np.linspace(0, 3, 25), (2, 25)), np.array([[0], [1.]]) * np.ones(25)], -1), 1))   # 奥の床：内側の球の表面
    P, N3, U, I, C = join(W2); mesh(name + "_wall", P, N3, U, I)
buf, views, acc, ms, nd = bytearray(), [], [], [], []
def put(x, typ, ct, tgt):
    while len(buf) % 4: buf.append(0)
    views.append({"buffer": 0, "byteOffset": len(buf), "byteLength": x.nbytes, "target": tgt}); buf.extend(x.tobytes()); o = {"bufferView": len(views) - 1, "componentType": ct, "count": len(x), "type": typ}
    if typ == "VEC3": o.update(min=x.min(0).tolist(), max=x.max(0).tolist())
    acc.append(o); return len(acc) - 1
for name, P, NN, U, I, C in M:
    at = {"POSITION": put(P, "VEC3", 5126, 34962), "NORMAL": put(NN, "VEC3", 5126, 34962), "TEXCOORD_0": put(U, "VEC2", 5126, 34962)}
    if C is not None: at["COLOR_0"] = put(C, "VEC3", 5126, 34962)
    ms.append({"name": name, "primitives": [{"attributes": at, "indices": put(I.astype(np.uint16), "SCALAR", 5123, 34963)}]}); nd.append({"name": name, "mesh": len(ms) - 1}); print(name, len(I) // 3)
while len(buf) % 4: buf.append(0)
j = json.dumps({"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": list(range(len(nd)))}], "nodes": nd, "meshes": ms, "accessors": acc, "bufferViews": views, "buffers": [{"byteLength": len(buf)}]}, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4)
open(f"{D}/moon.glb", "wb").write(struct.pack("<4sII", b"glTF", 2, 28 + len(j) + len(buf)) + struct.pack("<I4s", len(j), b"JSON") + j + struct.pack("<I4s", len(buf), b"BIN\0") + buf); print("KB", {f: os.path.getsize(f"{D}/{f}") // 1024 for f in os.listdir(D) if f.startswith("moon")})
