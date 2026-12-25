# 月の工場の、大きな機械の外板（貨物船・絞り羽根・放熱管・球形の書庫で共用する、繰り返しの表面）：python scripts/models/hull.py <出力先>
# 塗装の傷とむらは ambientCG の PaintedMetal004（CC0）。継ぎ目・鋲・点検のふたは、寸法を決めて描く。1 枚＝12（5 マス）四方
import sys, glob, numpy as np
from PIL import Image, ImageFilter
D = sys.argv[1]; N = 1024; T = ".codex_tmp/tex/PaintedMetal004/"; ph = lambda k: Image.open(glob.glob(T + f"*_{k}.*")[0]).convert("RGB").resize((N, N), Image.LANCZOS)
c = np.asarray(ph("Color"), np.float32).mean(-1) / 255; c = c / c.mean(); low = np.asarray(Image.fromarray((np.clip(c / 2, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(40)), np.float32) / 127.5; c = np.clip(1 + (c / np.maximum(low, .2) - 1) * .35, .6, 1.25)
h = np.zeros((N, N), np.float32); tone = np.ones((N, N), np.float32); r = np.random.default_rng(11); Y = [0, 230, 330, 610, 850, N]
for k in range(5):
    y0, y1 = Y[k], Y[k + 1]; X = sorted(r.choice(np.arange(1, 8), 2 + k % 2, replace=False) * 128 + (k % 2) * 40); X = [x % N for x in X]
    for a, b in zip(X, X[1:] + [X[0] + N]):
        t = .93 + r.random() * .13; xs = np.arange(a + 3, b - 3) % N; tone[y0 + 3:y1 - 3, xs] = t; h[y0 + 3:y1 - 3, xs] = 2 + r.random() * 1.2
        if b - a > 200 and y1 - y0 > 150 and r.random() < .7: cx, cy = a + 60 + r.integers(0, b - a - 170), y0 + 45; s = np.arange(cx, cx + 90) % N; h[cy:cy + 74, s] -= 2.2; h[cy + 4:cy + 70, s[4:-4]] += 2.6; tone[cy + 4:cy + 70, s[4:-4]] *= .84
        for x in range(a + 16, b - 10, 26):
            for y in (y0 + 13, y1 - 14): yy, xx = np.mgrid[-4:5, -4:5]; m = yy ** 2 + xx ** 2 < 12; h[y + yy[m], (x + xx[m]) % N] += 1.5
tone[h < .5] = .3; hb = np.asarray(Image.fromarray(h).filter(ImageFilter.GaussianBlur(1.1)) if False else Image.fromarray((h * 30).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)), np.float32) / 30
L = np.clip(.62 * tone * c, 0, 1); im = np.stack([L, L * .99, L * .97], -1) ** (1 / 2.2); Image.fromarray((im * 255).astype(np.uint8)).save(f"{D}/hull_c.webp", quality=84, method=6)
gx = (np.roll(hb, -1, 1) - np.roll(hb, 1, 1)) * .55; gy = (np.roll(hb, -1, 0) - np.roll(hb, 1, 0)) * .55; pn = np.asarray(ph("NormalGL"), np.float32) / 127.5 - 1; n = np.stack([-gx + pn[..., 0] * .5, gy + pn[..., 1] * .5, np.ones_like(gx)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); Image.fromarray(((n * .5 + .5) * 255).astype(np.uint8)).save(f"{D}/hull_n.webp", quality=82, method=6)
