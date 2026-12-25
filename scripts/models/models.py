# 障害物・ロボット・床の形。流し方：GD_TEX=<写真の置き場> GD_OUT=<書き出し先> blender -b --factory-startup -P scripts/models/models.py -- drill saw …
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
C, SN, S = math.cos, math.sin, 2.4
def helix(p, turns, r0, r1, y0, y1, phase, mat, th=.05, dep=.2, n=44):   # 円すいに巻き付く刃。高さ 1.15 の軸のまわり、先（-Y）へ細る
    R = []
    for k in range(n + 1):
        u = k / n; a = phase + turns * 2 * pi * u; y = y0 + (y1 - y0) * u; r = r0 + (r1 - r0) * u; d = dep * min(1, (1 - u) * 5 + .25) * min(1, u * 8 + .3); q = lambda rr, dy: (rr * C(a), y + dy, 1.15 + rr * SN(a)); R.append([q(r - .06, -th), q(r + d, -th * .25), q(r + d, th * .25), q(r - .06, th)])
    p.loft(R, mat)
def drill():   # 向かってくる掘削機：回る先（drill_head）と、押す胴（drill_body）
    A = (0, 0, 1.15); h = Part("drill_head", A); M = at(*A, ax="-y"); h.lathe([(.8, -.25), (.86, -.15), (.86, 0), (.74, .06), (.6, .42), (.42, .8), (.2, 1.16), (.05, 1.36), (.012, 1.42)], "dark", M, 32)
    for q in range(3): helix(h, 1.15, .74, .05, -.02, -1.36, q * 2 * pi / 3, "steel")
    for q in range(3):
        for k in range(9): u = .04 + k * .095; a = q * 2 * pi / 3 + 1.15 * 2 * pi * u; r = .74 + (.05 - .74) * u + .17; h.box(.13, .1, .2, "steel", Matrix.Translation(A) @ Matrix.Rotation(-a, 4, "Y") @ at(r, -.02 - 1.34 * u, 0, ax="x", rz=-.5), .02, .35)   # 刃の上の歯
    for k in range(18): h.box(.17, .2, .24, "steel", Matrix.Translation(A) @ Matrix.Rotation(2 * pi * k / 18, 4, "Y") @ at(.9, .08, 0, ax="x", rz=-.45), .025, .4)   # 根元の輪の歯
    b = Part("drill_body"); B = at(0, .3, 1.15, ax="y"); b.lathe([(.7, -.02), (.78, .04), (.78, .16), (.66, .2), (.66, .82), (.8, .88), (.8, 1.02), (.6, 1.1), (.5, 1.3), (.3, 1.32)], "dark", B, 32); b.bolts(14, .72, "steel", at(0, 1.18, 1.15, ax="-y") @ Matrix.Translation((0, 0, .31 - .0)))
    b.lathe([(.7, .3), (.74, .33), (.74, .44), (.7, .47)], "hazard", B, 32); b.lathe([(.7, .6), (.74, .63), (.74, .72), (.7, .75)], "orange", B, 32)
    for k in range(4):   # 4 枚の橇（外側に色）と油圧の筒
        R = Matrix.Translation(A) @ Matrix.Rotation(pi / 4 + k * pi / 2, 4, "Y"); b.prism([(-.02, .32), (.12, .32), (.34, .62), (.34, 1.3), (.2, 1.42), (-.02, 1.3)], .12, "orange", R @ Matrix.Translation((.66, 0, 0))); b.box(.07, .62, .2, "dark", R @ at(1.02, .98, 0), .02)
        Q = Matrix.Translation(A) @ Matrix.Rotation(k * pi / 2, 4, "Y"); b.cyl(.075, .5, "dark", Q @ at(.8, .5, 0, ax="y"), 12, .015); b.cyl(.04, .4, "steel", Q @ at(.8, .16, 0, ax="y"), 10)
    g = Part("drill_body__glow"); g.lathe([(.44, 1.31), (.4, 1.34), (.22, 1.34)], "glow", B, 24); g.lathe([(.672, .52), (.7, .53), (.7, .56), (.672, .57)], "glow", B, 32, False)
    finish("drill", [h, b], [g])
def hatch():   # 発射口：枠と、左右に開く扉。奥は光る
    f = Part("hatch"); F = [(-1.2, -1.2), (1.2, -1.2), (1.2, .75), (.8, 1.2), (-.8, 1.2), (-1.2, .75)]; I = [(-.98, -1.0), (.98, -1.0), (.98, .66), (.68, .98), (-.68, .98), (-.98, .66)]; Z = lambda L, y: [(x, y, z + 1.15) for x, z in L]
    f.loft([Z(F, .9), Z(F, .0), Z([(x * .96, z * .96) for x, z in F], -.08), Z(I, -.08), Z(I, .7)], "dark", cap=False); f.loft([Z(F, .9), Z([(x * .8, z * .8) for x, z in F], 1.05)], "dark")
    for x in (-1, 1):
        f.box(.13, .14, 1.5, "hazard", at(x * 1.09, -.1, .95), .02); f.box(.3, .7, .24, "dark", at(x * 1.24, .4, 1.0), .04); f.cyl(.08, .9, "steel", at(x * 1.27, .42, 1.1), 12, .01); f.box(.34, .4, .16, "steel", at(x * .9, -.02, 2.2, ry=x * .8), .03)
        for z in (.3, 1.7): f.cyl(.05, .05, "steel", at(x * 1.09, -.17, z, ax="-y"), 6)
    f.box(1.0, .22, .2, "orange", at(0, -.1, 2.27), .03); f.box(2.2, .5, .14, "dark", at(0, .2, -.1), .03)
    D = []
    for x, n in ((-1, "hatch_l"), (1, "hatch_r")):
        d = Part(n); d.prism([(0, -1.0), (x * .98, -1.0), (x * .98, .66), (x * .68, .98), (0, .98)][::x], .1, "dark", at(0, .1, 1.15, ax="-y") @ Matrix.Rotation(0, 4, "Z")); 
        for z in (.45, 1.05, 1.65): d.box(.78, .06, .2, "steel", at(x * .46, .03, z), .02)
        d.box(.1, .09, 1.9, "hazard", at(x * .06, .03, 1.12), .015); D.append(d)
    g = Part("hatch__glow"); g.box(.5, .06, .09, "glow", at(0, -.23, 2.27)); g.prism([(x * .97, z * .97) for x, z in I], .04, "glow", at(0, .66, 1.15, ax="-y"))
    finish("hatch", [f, *D], [g], 512)
def roller():   # 低い棒の 1 マス分：とげの付いた丸太。軸の高さ .36
    p = Part("roller", (0, 0, .36)); X = at(-S / 2, 0, .36, ax="x"); p.lathe([(.2, 0), (.25, .03), (.25, .16), (.2, .2), (.2, 1.06), (.25, 1.1), (.25, 1.3), (.2, 1.34), (.2, 2.2), (.25, 2.24), (.25, 2.37), (.2, 2.4)], "dark", X, 24); p.lathe([(.252, 1.13), (.268, 1.15), (.268, 1.25), (.252, 1.27)], "yellow", X, 24)
    for r in range(8):
        for k in range(7): p.lathe([(.075, 0), (.05, .04), (.004, .17)], "steel", at(0, 0, .36) @ Matrix.Rotation(2 * pi * (k + (r % 2) * .5) / 7, 4, "X") @ Matrix.Translation(((-1.0, -.72, -.44, -.26, .26, .44, .72, 1.0)[r], 0, .18)), 6)
    g = Part("roller__glow", (0, 0, .36)); [g.lathe([(.252, z), (.262, z + .015), (.262, z + .035), (.252, z + .05)], "glow", X, 24, False) for z in (.075, 2.275)]
    finish("roller", [p], [g])
def sled():   # 棒の両端で浮いて進む台。right を鏡で使う。低い棒用（sled）と、高い棒用の柱（mast）
    s = Part("sled"); s.box(.62, 1.5, .34, "yellow", at(.36, 0, .4), .07); s.box(.5, 1.2, .16, "dark", at(.38, 0, .16), .05); s.box(.44, .5, .3, "dark", at(.36, .3, .68), .05); s.cyl(.3, .14, "steel", at(0, 0, .36, ax="x"), 20, .03); s.bolts(6, .22, "dark", at(0, 0, .36, ax="-z") @ Matrix.Rotation(pi / 2, 4, "Y"), .035, .03)
    s.prism([(-.75, .24), (-1.0, .34), (-.75, .56)], .56, "hazard", at(.36, 0, 0) @ Matrix.Rotation(pi / 2, 4, "Z") @ AX["-y"] if False else Matrix.Translation((.36, 0, 0)) @ Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
    for y in (-.45, .45): s.cyl(.13, .12, "dark", at(.38, y, .02), 16, .02)
    m = Part("mast"); m.box(.62, 1.4, .3, "violet", at(.36, 0, .4), .07); m.box(.5, 1.2, .16, "dark", at(.38, 0, .18), .05); m.box(.34, .44, 2.0, "dark", at(.34, 0, 1.5), .05); m.box(.42, .56, .22, "violet", at(.34, 0, 2.42), .05); m.box(.12, .5, 1.5, "hazard", at(.54, 0, 1.35), .02)
    for y in (-.3, .3): m.cyl(.06, 1.5, "steel", at(.34, y, .55), 12)
    for y in (-.45, .45): m.cyl(.13, .12, "dark", at(.38, y, .04), 16, .02)
    g = Part("sled__glow"); [g.cyl(.1, .02, "glow", at(.38, y, .0), 16) for y in (-.45, .45)]; g.box(.3, .03, .07, "glow", at(.36, -.77, .5)); g.box(.03, 1.0, .06, "glow", at(.68, 0, .42))
    h = Part("mast__glow"); [h.cyl(.1, .02, "glow", at(.38, y, .02), 16) for y in (-.45, .45)]; h.box(.05, .06, 1.4, "glow", at(.34, -.24, 1.5)); h.box(.05, .06, 1.4, "glow", at(.34, .24, 1.5))
    finish("sled", [s, m], [g, h], 512)
def saw():   # 高い棒の 1 マス分：上の梁と、寝かせて回るのこぎり 2 枚（高さ 1.6）
    b = Part("saw_beam")
    for y in (-.2, .2):
        for z in (2.02, 2.38): b.box(S, .09, .09, "dark", at(0, y, z), .015)
        for k in range(4):
            for q in (-1, 1): b.box(.05, .045, .46, "steel", at(-.9 + k * .6, y, 2.2, ry=q * .69), 0)
    b.box(S - .1, .3, .04, "dark", at(0, 0, 2.41)); b.box(.1, .52, .5, "violet", at(0, 0, 2.2), .02); [b.box(.07, .5, .48, "violet", at(x, 0, 2.2), .02) for x in (-1.165, 1.165)]
    for x in (-.6, .6): b.cyl(.2, .22, "dark", at(x, 0, 1.96), 16, .03); b.cyl(.1, .3, "steel", at(x, 0, 1.68), 14); b.box(.44, .44, .06, "hazard", at(x, 0, 2.2), .02)
    d = Part("saw_disc", (0, 0, 1.6)); n = 22; O, P = [], []
    for k in range(n):   # のこぎりの歯（片側へ傾く）
        for u, r in ((0, .5), (.12, .6), (.3, .59), (.72, .49)): a = 2 * pi * (k + u) / n; O.append((r * C(a), r * SN(a)))
    m = len(O); th = .022; V = [(x * k, y * k, 1.6 + z) for k, z in ((1, 0), (.8, th), (.3, th)) for x, y in O] + [(x * k, y * k, 1.6 - z) for k, z in ((.8, th), (.3, th)) for x, y in O]; R = lambda a, b, f=0: [(a * m + i, a * m + (i + 1) % m, b * m + (i + 1) % m, b * m + i)[:: -1 if f else 1] for i in range(m)]; d.add(V, R(0, 1) + R(1, 2) + R(0, 3, 1) + R(3, 4, 1), "steel")
    d.lathe([(.2, -.12), (.24, -.08), (.24, .06), (.16, .1)], "dark", at(0, 0, 1.6), 20); d.bolts(6, .33, "dark", at(0, 0, 1.6 + .02), .04, .03); d.bolts(6, .33, "dark", at(0, 0, 1.58, ax="-z"), .04, .03); d.lathe([(.06, -.16), (.1, -.12)], "steel", at(0, 0, 1.6), 12)
    g = Part("saw_beam__glow"); [g.box(S, .035, .05, "glow", at(0, y, 2.2)) for y in (-.1, .1)]
    finish("saw", [b, d], [g])
def wall():   # しゃがんでくぐる壁の 1 マス分：下の端（高さ 1.45）で大きな削り筒が回り、上は 4.7 まで鉄板でふさぐ（跳び越せない事が一目で分かる）。下向きの山形が光る
    b = Part("wall"); V = lambda w, t, y: [(-w, y), (0, y - w * .62), (w, y), (w, y - t), (0, y - t - w * .62), (-w, y - t)]
    b.box(S, .3, .34, "dark", at(0, 0, 2.36), .05); b.box(S - .03, .16, 2.0, "dark", at(0, 0, 3.4), .03); b.box(S, .44, .3, "dark", at(0, 0, 4.52), .06); b.box(S - .1, .5, .1, "violet", at(0, 0, 4.72), .02)
    for f in (-1, 1):
        b.box(S - .02, .06, .2, "hazard", at(0, f * .18, 2.36), .01)
        for x in (-1.08, 1.08): b.box(.2, .16, 1.9, "violet", at(x, f * .12, 3.42), .03); [b.cyl(.045, .05, "steel", at(x, f * .2, z, ax="-y" if f < 0 else "y"), 6) for z in (2.7, 3.2, 3.7, 4.2)]
        for z in (3.95, 3.2): b.prism(V(.8, .42, z + .1), .07, "steel", at(0, f * .1, 0, ax="-y"))
        for x in (-.55, .55): b.cyl(.06, .5, "steel", at(x, f * .16, 1.98), 10); b.cyl(.09, .2, "dark", at(x, f * .16, 2.12), 12, .02)
    d = Part("wall_drum", (0, 0, 1.79)); X = at(-S / 2, 0, 1.79, ax="x"); d.lathe([(.2, 0), (.24, .02), (.24, .14), (.21, .17), (.21, 1.12), (.24, 1.15), (.24, 1.25), (.21, 1.28), (.21, 2.23), (.24, 2.26), (.24, 2.38), (.2, 2.4)], "dark", X, 24)
    for r in range(10):
        for k in range(6): M = at(0, 0, 1.79) @ Matrix.Rotation(2 * pi * (k + r * .29) / 6, 4, "X") @ Matrix.Translation((-1.08 + r * .24, 0, .19)); d.loft([[(-.08, -.1, 0), (.08, -.1, 0), (.08, .09, 0), (-.08, .09, 0)], [(-.05, -.08, .09), (.05, -.08, .09), (.05, .03, .09), (-.05, .03, .09)], [(-.012, -.1, .155), (.012, -.1, .155), (.012, -.07, .155), (-.012, -.07, .155)]], "steel", M)
    e = Part("wall_end"); e.box(.7, 1.7, .4, "violet", at(.4, 0, .4), .08); e.box(.56, 1.4, .18, "dark", at(.42, 0, .16), .05); e.box(.5, .7, 4.4, "dark", at(.38, 0, 2.7), .07); e.box(.6, .84, .3, "violet", at(.38, 0, 4.86), .07); e.box(.14, .76, 3.2, "hazard", at(.62, 0, 2.6), .02); e.cyl(.36, .2, "steel", at(.02, 0, 1.79, ax="x"), 20, .04)
    for y in (-.5, .5): e.cyl(.09, 2.6, "steel", at(.38, y, .55), 14); e.cyl(.13, .9, "dark", at(.38, y, .55), 14, .02); e.cyl(.15, .12, "dark", at(.42, y, .02), 16, .02)
    g = Part("wall__glow"); [g.prism(V(.72, .2, z), .03, "glow", at(0, f * .15, 0, ax="-y")) for f in (-1, 1) for z in (3.93, 3.18)]; [g.box(S, .03, .06, "glow", at(0, f * .2, 2.2)) for f in (-1, 1)]
    h = Part("wall_end__glow"); [h.box(.06, .04, 3.4, "glow", at(.38, y, 2.7)) for y in (-.37, .37)]; [h.cyl(.12, .02, "glow", at(.42, y, .0), 16) for y in (-.5, .5)]
    finish("wall", [b, d, e], [g, h])
def hammer():   # 上から：杭打ちの鉄塊。下の面が高さ 0
    p = Part("hammer"); O = lambda r, z: [(r * C(pi / 8 + k * pi / 4), r * SN(pi / 8 + k * pi / 4), z) for k in range(8)]; p.loft([O(.86, .2), O(1.0, .3), O(1.0, .62), O(.86, .72), O(.8, 1.25), O(.92, 1.35), O(.92, 1.6), O(.66, 1.78)], "dark"); p.loft([O(1.012, .36), O(1.03, .38), O(1.03, .54), O(1.012, .56)], "red")
    for k in range(8): R = Matrix.Rotation(k * pi / 4, 4, "Z"); p.box(.1, .28, .5, "red", R @ at(.8, 0, .98), .025); p.cyl(.05, .05, "steel", R @ at(.84, 0, 1.47, ax="x"), 6)
    for x in range(-3, 4):
        for y in range(-3, 4):
            if math.hypot(x, y) < 3.3: p.lathe([(.13, .22), (.1, .1), (.01, 0)], "steel", at(x * .25, y * .25, 0), 4)
    p.cyl(.34, .3, "steel", at(0, 0, 1.72), 20, .04); p.cyl(.2, 14, "steel", at(0, 0, 1.9), 16); p.bolts(8, .5, "steel", at(0, 0, 1.76), .05, .07)
    g = Part("hammer__glow"); g.loft([O(.815, 1.27), O(.87, 1.28), O(.87, 1.33), O(.815, 1.34)], "glow", cap=False)
    finish("hammer", [p], [g])
def spears():   # 下から：5 本の槍と、床の開く口
    p = Part("spears")
    for x, y, h, t in ((0, 0, 1.8, 0), (-.62, -.6, 1.35, .12), (.62, -.6, 1.45, .1), (-.6, .62, 1.3, .1), (.62, .6, 1.5, .12)):
        M = at(x, y, 0, rx=-t * (1 if y > 0 else -1 if y < 0 else 0), ry=t * (1 if x > 0 else -1 if x < 0 else 0)); q = lambda r, z: [(r, 0, z), (r * .32, r * .32, z), (0, r, z), (-r * .32, r * .32, z), (-r, 0, z), (-r * .32, -r * .32, z), (0, -r, z), (r * .32, -r * .32, z)]
        p.loft([q(.1, h * .45), q(.24, h * .52), q(.17, h * .75), q(.012, h)], "steel", M); p.cyl(.085, h * .5 + .6, "dark", M @ Matrix.Translation((0, 0, -.6)), 10); p.lathe([(.09, h * .3), (.13, h * .32), (.13, h * .4), (.09, h * .42)], "red", M, 12)
    m = Part("mouth"); O = lambda r, z, x, y: [(x + r * C(pi / 6 + k * pi / 3), y + r * SN(pi / 6 + k * pi / 3), z) for k in range(6)]
    for x, y in ((0, 0), (-.62, -.6), (.62, -.6), (-.6, .62), (.62, .6)): m.loft([O(.36, .0, x, y), O(.34, .05, x, y), O(.26, .05, x, y), O(.25, 0, x, y)], "red", cap=False)
    g = Part("mouth__glow"); [g.loft([O(.25, .012, x, y), O(.02, .012, x, y)], "glow") for x, y in ((0, 0), (-.62, -.6), (.62, -.6), (-.6, .62), (.62, .6))]
    finish("spears", [p, m], [g], 512)
def tile():   # 床：面取りした鋼の板。縁の溝が光る。上の面が高さ .06
    p = Part("tile"); Q = lambda a, c, z: [(a - c, -a, z), (a, -a + c, z), (a, a - c, z), (a - c, a, z), (-a + c, a, z), (-a, a - c, z), (-a, -a + c, z), (-a + c, -a, z)]
    p.loft([Q(1.17, .12, -.5), Q(1.17, .12, .0), Q(1.12, .12, .05), Q(1.03, .1, .05), Q(1.02, .1, .02), Q(.97, .09, .02), Q(.95, .09, .055), Q(.6, .06, .055), Q(.585, .06, .04), Q(.01, .001, .04)], "dark")
    for x in (-1, 1):
        for y in (-1, 1): p.cyl(.055, .02, "steel", at(x * .82, y * .82, .05), 6); p.box(.34, .05, .012, "steel", at(x * .72, y * .66, .058)) 
    g = Part("tile__glow"); g.loft([Q(1.02, .1, .024), Q(.975, .09, .024)], "glow", cap=False); finish("tile", [p], [g], 512)
def props():   # 装置・台・電池・出口
    d = Part("pad"); d.lathe([(1.0, .05), (1.0, .12), (.92, .18), (.8, .18), (.78, .14), (.55, .14), (.53, .18), (.01, .18)], "dark", n=40); [d.box(.3, .22, .1, "green", Matrix.Rotation(k * pi / 3, 4, "Z") @ at(.92, 0, .15), .03) for k in range(6)]; d.bolts(12, .3, "steel", at(0, 0, .17), .035, .03)
    g = Part("pad__glow"); g.lathe([(.785, .15), (.545, .15)], "glow", n=40, cap=False)
    k = Part("dock"); k.lathe([(.95, .05), (.95, .14), (.8, .2), (.62, .2), (.56, .14), (.01, .14)], "dark", n=8)
    for i in range(4): k.prism([(.5, .1), (.86, .1), (.8, .7), (.62, .8), (.6, .5)], .2, "green", Matrix.Rotation(pi / 4 + i * pi / 2, 4, "Z") @ AX["-y"])
    h = Part("dock__glow"); h.lathe([(.55, .15), (.3, .15)], "glow", n=24, cap=False)
    c = Part("cell", (0, 0, .5)); c.lathe([(.2, 0), (.27, .04), (.27, .2), (.22, .24)], "dark", n=20); c.lathe([(.22, .76), (.27, .8), (.27, .95), (.2, 1.0)], "dark", n=20); c.cyl(.1, .08, "steel", at(0, 0, 1.0), 12, .02)
    for i in range(3): c.box(.06, .07, .6, "green", Matrix.Rotation(i * 2 * pi / 3, 4, "Z") @ at(.24, 0, .5), .015)
    e = Part("cell__glow", (0, 0, .5)); e.cyl(.19, .54, "glow", at(0, 0, .23), 20)
    a = Part("gate")
    for x in (-1, 1): a.box(.3, .5, 2.9, "dark", at(x * 1.03, 0, 1.45), .05); a.box(.4, .62, .4, "navy", at(x * 1.03, 0, .22), .06); a.box(.36, .56, .3, "green", at(x * 1.03, 0, 2.0), .05); a.box(.3, .5, 1.0, "dark", at(x * .78, 0, 3.05, ry=-x * .9), .05); a.cyl(.05, 1.4, "steel", at(x * 1.22, .1, .5), 10)
    a.box(1.1, .54, .3, "navy", at(0, 0, 3.32), .06); j = Part("gate__glow"); [j.box(.05, .08, 2.6, "glow", at(x * .87, -.2, 1.5)) for x in (-1, 1)]; j.box(.8, .08, .06, "glow", at(0, -.27, 3.3)); finish("props", [d, k, c, a], [g, h, e, j])
def robot():   # 操作するロボット（正面＝-Y）。関節で分け、体は伸び縮みさせない
    pel = Part("pelvis", (0, 0, .92)); pel.box(.46, .32, .22, "dark", at(0, 0, .9), .06); pel.box(.3, .36, .13, "white", at(0, 0, .97), .04)
    t = Part("torso", (0, 0, 1.0)); E = lambda a, b, y, z, n=40: [(a * abs(C(w)) ** .7 * (1 if C(w) > 0 else -1), y + b * abs(SN(w)) ** .7 * (1 if SN(w) > 0 else -1), z) for w in (2 * pi * i / n for i in range(n))]
    t.loft([E(.2, .15, 0, 1.0), E(.22, .17, 0, 1.08)], "dark"); t.loft([E(.27, .2, 0, 1.08), E(.34, .25, 0, 1.2), E(.37, .27, -.01, 1.38), E(.32, .23, 0, 1.5), E(.18, .14, 0, 1.55)], "white"); t.box(.4, .2, .4, "dark", at(0, .29, 1.32), .05); t.box(.3, .06, .1, "orange", at(0, .39, 1.42), .02); [t.cyl(.06, .14, "steel", at(x, .32, 1.08, ax="-z"), 12, .01) for x in (-.1, .1)]; t.lathe([(.13, 1.52), (.13, 1.62)], "dark", n=16)
    h = Part("head", (0, 0, 1.6)); h.loft([*[E(.38 * (1 - abs(q) ** 2.8) ** .42 + .01, .34 * (1 - abs(q) ** 2.8) ** .42 + .01, 0, 1.85 + .25 * q) for q in (-.98, -.9, -.76, -.55, -.28, 0, .28, .55, .76, .9, .98)]], "white"); h.loft([[(x, y * 1.0 - .03, z) for x, y, z in L] for L in (E(.29, .3, -.02, 1.72), E(.33, .335, -.02, 1.8), E(.32, .33, -.02, 1.94), E(.27, .29, -.02, 1.99))], "navy")
    for x in (-1, 1): h.cyl(.12, .07, "orange", at(x * .35, 0, 1.84, ax="x" if x > 0 else "x", rz=0 if x > 0 else pi), 16, .02); h.cyl(.018, .3, "steel", at(x * .39, .05, 1.88), 6)
    P = [pel, t, h]
    for x, q in ((-1, "r"), (1, "l")):   # 正面が -Y なので、+X が左
        u = Part("arm_" + q, (x * .44, 0, 1.44)); u.lathe([(.05, -.12), (.12, -.08), (.13, 0), (.1, .1), (.03, .13)], "white", at(x * .45, 0, 1.44), 14); u.cyl(.07, .32, "dark", at(x * .45, 0, 1.42, ax="-z"), 12, .015)
        f = Part("fore_" + q, (x * .45, 0, 1.1)); f.lathe([(.07, 0), (.11, .08), (.12, .24), (.09, .3)], "white", at(x * .45, 0, 1.12, ax="-z"), 14); f.box(.13, .16, .16, "dark", at(x * .45, 0, .75), .04); f.box(.05, .06, .12, "dark", at(x * .45 - x * .07, -.08, .76), .015)
        k = Part("thigh_" + q, (x * .17, 0, .88)); k.lathe([(.08, -.04), (.12, .04), (.12, .2), (.09, .32), (.07, .36)], "dark", at(x * .17, 0, .88, ax="-z"), 14); k.box(.2, .1, .22, "white", at(x * .18, -.08, .74), .03)
        s = Part("shin_" + q, (x * .17, 0, .5)); s.cyl(.1, .22, "steel", at(x * .17 - .11, 0, .5, ax="x"), 14, .02); s.lathe([(.08, 0), (.12, .08), (.13, .24), (.09, .36)], "white", at(x * .17, 0, .48, ax="-z"), 14); s.box(.12, .05, .2, "orange", at(x * .17, -.115, .3), .015)
        o = Part("foot_" + q, (x * .17, 0, .12)); o.box(.24, .42, .12, "dark", at(x * .17, -.06, .06), .03, .85); o.box(.2, .2, .08, "white", at(x * .17, -.14, .12), .03, .8); P += [u, f, k, s, o]
    v = Part("head__glow", (0, 0, 1.6)); [v.box(.085, .03, .13, "glow", at(x * .13, -.375, 1.87), .012) for x in (-1, 1)]; w = Part("torso__glow", (0, 0, 1.0)); w.cyl(.07, .03, "glow", at(0, -.265, 1.38, ax="-y"), 16); finish("robot", P, [v, w])
def spikes(p, r, n, h, mat, M, br=.07):   # 輪に並ぶとげ（M の z 軸のまわり）
    for k in range(n): p.lathe([(br, 0), (br * .65, h * .3), (.004, h)], mat, M @ Matrix.Rotation(2 * pi * k / n, 4, "Z") @ Matrix.Translation((r, 0, 0)) @ AX["x"], 6)
def sweeper():   # 床から生える柱と、回る 2 本の腕：黄＝低い（跳ぶ。上の端 .95）、紫＝高い（しゃがむ。下の端 1.42、上は 3.3 まで鉄板）。腕の長さ 3.35 マス、+X へ伸びる
    L = 3.35 * S; b = Part("sw_post"); b.lathe([(1.0, .02), (1.0, .16), (.8, .3), (.62, .32), (.55, .5), (.46, .56), (.46, 3.3), (.56, 3.4), (.56, 3.62), (.3, 3.8), (.01, 3.82)], "dark", n=28); b.lathe([(.47, 1.05), (.52, 1.08), (.52, 1.3), (.47, 1.33)], "hazard", n=28); b.bolts(12, .88, "steel", at(0, 0, .22), .05, .06)
    for k in range(6): b.box(.16, .3, .5, "orange", Matrix.Rotation(k * pi / 3, 4, "Z") @ at(.62, 0, .5), .03, .6)
    lo = Part("sw_low"); X = at(.45, 0, .5, ax="x"); lo.lathe([(.3, -.2), (.34, -.1), (.34, .3), (.24, .4), (.24, L - .9), (.3, L - .82), (.3, L - .5), (.1, L - .42)], "dark", X, 22); lo.lathe([(.7, -.16), (.72, -.1), (.72, .1), (.7, .16)], "yellow", at(0, 0, .5), 28)
    for k in range(9): z = .75 + k * .78; lo.lathe([(.245, z - .1), (.285, z - .07), (.285, z + .07), (.245, z + .1)], "yellow", X, 22); spikes(lo, .24, 7, .2, "steel", X @ Matrix.Translation((0, 0, z + .3)) @ Matrix.Rotation(k * .4, 4, "Z"))
    hi = Part("sw_high"); hi.lathe([(.56, 1.75), (.74, 1.8), (.74, 3.1), (.56, 3.15)], "violet", n=28); hi.box(L - .3, .3, .34, "dark", at(-(L / 2 + .25), 0, 1.78), .06); hi.box(L - .5, .14, 1.2, "dark", at(-(L / 2 + .25), 0, 2.5), .03); hi.box(L - .3, .34, .16, "violet", at(-(L / 2 + .25), 0, 3.18), .04); V = lambda w, t, y: [(-w, y), (0, y - w * .55), (w, y), (w, y - t), (0, y - t - w * .55), (-w, y - t)]
    for f in (-1, 1):
        for k in range(4): hi.box(.16, .16, 1.24, "violet", at(-(1.2 + k * 2.1), f * .1, 2.5), .02)
    for k in range(20): hi.lathe([(.11, 0), (.07, .1), (.006, .2)], "steel", at(-(.95 + k * .37), 0, 1.62, ax="-z"), 6)
    g = Part("sw_low__glow"); [g.lathe([(.25, .75 + k * .78 + .13), (.275, .75 + k * .78 + .15), (.275, .75 + k * .78 + .2), (.25, .75 + k * .78 + .22)], "glow", X, 22, False) for k in range(9)]; g.lathe([(.05, L - .42), (.2, L - .44), (.28, L - .5)], "glow", X, 22)
    h = Part("sw_high__glow"); [h.prism(V(.6, .2, 2.86), .02, "glow", at(-(2.25 + k * 2.1), f * .09, 0, ax="-y")) for f in (-1, 1) for k in range(3)]; [h.box(L - .4, .02, .06, "glow", at(-(L / 2 + .25), f * .16, 1.74)) for f in (-1, 1)]
    q = Part("sw_post__glow"); q.lathe([(.47, .75), (.49, .77), (.49, .86), (.47, .88)], "glow", n=28, cap=False); q.lathe([(.4, 3.74), (.2, 3.86), (.01, 3.87)], "glow", n=24); finish("sweeper", [b, lo, hi], [g, h, q])
def slab():   # 穴あき壁の 1 マス分：床から 4.2 まで橙の鉄板。開いた所は両わきの柱（slab_post）と上の梁（slab_top、下の端 2.7）だけ
    b = Part("slab"); b.box(S - .04, .34, 3.8, "dark", at(0, 0, 2.15), .06); b.box(S, .5, .3, "orange", at(0, 0, .32), .06); b.box(S, .5, .26, "orange", at(0, 0, 4.1), .05)
    for f in (-1, 1):
        for x in (-1.06, 1.06): b.box(.22, .16, 3.5, "orange", at(x, f * .19, 2.2), .03); [b.cyl(.05, .05, "steel", at(x, f * .27, z, ax="-y" if f < 0 else "y"), 6) for z in (.8, 1.7, 2.6, 3.5)]
        for a in (-1, 1): b.box(2.75, .1, .24, "hazard", at(0, f * .2, 2.2, ry=a * .92), .02)
        b.cyl(.34, .14, "steel", at(0, f * .17, 2.2, ax="-y" if f < 0 else "y"), 18, .03)
        for x in (-.8, -.4, 0, .4, .8): b.lathe([(.1, 0), (.06, .12), (.006, .3)], "steel", at(x, f * .24, .34, ax="-y" if f < 0 else "y"), 6)
    p = Part("slab_post"); p.box(.24, .7, 4.0, "steel", at(0, 0, 2.05), .05); p.box(.3, .8, .4, "white", at(0, 0, .3), .06); p.box(.3, .8, .3, "white", at(0, 0, 4.05), .06)
    t = Part("slab_top"); t.box(S, .5, .3, "white", at(0, 0, 4.1), .05); t.box(S, .34, .9, "dark", at(0, 0, 3.5), .05); t.box(S, .44, .16, "white", at(0, 0, 3.0), .04); [t.box(.12, .4, .8, "steel", at(x, 0, 3.5), .02) for x in (-.8, 0, .8)]
    g = Part("slab__glow"); [g.cyl(.2, .03, "glow", at(0, f * .3, 2.2, ax="-y" if f < 0 else "y"), 18) for f in (-1, 1)]; [g.box(S, .02, .07, "glow", at(0, f * .26, .52)) for f in (-1, 1)]; h = Part("slab_post__glow"); [h.box(.1, .03, 3.3, "glow", at(0, f * .355, 2.2)) for f in (-1, 1)]; k = Part("slab_top__glow"); [k.box(S - .3, .02, .1, "glow", at(0, f * .24, 3.0)) for f in (-1, 1)]
    finish("slab", [b, p, t], [g, h, k])
def ball():   # 転がる鉄球（半径 1.08）と、床に落ちる爆弾（半径 .72）、床を走る丸のこ
    b = Part("ball", (0, 0, 1.08)); R = .96; b.lathe([(R * C(a), R * SN(a)) for a in [(-90 + 7.5 * k) * pi / 180 + (1e-3 if k == 0 else 0) for k in range(25)]], "dark", at(0, 0, 1.08), 36)
    for r, ax in ((0, "z"), (0, "x"), (0, "y")): b.lathe([(R - .02, -.13), (R + .05, -.1), (R + .05, .1), (R - .02, .13)], "orange", at(0, 0, 1.08, ax=ax), 36, False); b.bolts(12, .0, "steel", at(0, 0, 0), .001, .001)
    n = 34
    for k in range(n):   # 全体に散らしたとげ
        z = 1 - 2 * (k + .5) / n; a = k * 2.39996; q = math.sqrt(1 - z * z); d = Vector((q * C(a), q * SN(a), z)); b.lathe([(.13, -.03), (.1, .03), (.05, .09), (.008, .17)], "steel", Matrix.Translation(Vector((0, 0, 1.08)) + d * R) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4(), 6)
    g = Part("ball__glow", (0, 0, 1.08)); [g.lathe([(R + .052, -.03), (R + .062, 0), (R + .052, .03)], "glow", at(0, 0, 1.08, ax=ax), 36, False) for ax in ("z", "x", "y")]
    m = Part("bomb"); Z = .8; r = .66; m.lathe([(r * C(a), r * SN(a)) for a in [(-90 + 10 * k) * pi / 180 + (1e-3 if k == 0 else 0) for k in range(19)]], "dark", at(0, 0, Z), 28); m.lathe([(r - .02, -.16), (r + .06, -.12), (r + .06, .12), (r - .02, .16)], "red", at(0, 0, Z), 28, False); m.cyl(.24, .16, "steel", at(0, 0, Z + r - .06), 16, .03); m.cyl(.1, .2, "hazard", at(0, 0, Z + r + .06), 12, .02)
    for k in range(4): R4 = Matrix.Rotation(pi / 4 + k * pi / 2, 4, "Z"); m.box(.6, .16, .12, "steel", R4 @ at(.62, 0, .1), .02); m.box(.12, .16, .5, "red", R4 @ at(.7, 0, .36), .03); [m.lathe([(.09, 0), (.06, .06), (.006, .16)], "steel", R4 @ at(0, 0, Z) @ Matrix.Rotation(-q, 4, "Y") @ Matrix.Translation((r, 0, 0)) @ AX["x"], 6) for q in (.55, -.5)]
    h = Part("bomb__glow"); h.lathe([(r + .062, -.05), (r + .075, 0), (r + .062, .05)], "glow", at(0, 0, Z), 28, False); h.cyl(.08, .05, "glow", at(0, 0, Z + r + .26), 12)
    c = Part("cutter_body"); c.box(.3, 1.5, .34, "orange", at(-.42, 0, .32), .07); c.box(.3, 1.5, .34, "orange", at(.42, 0, .32), .07); c.box(1.1, .34, .24, "dark", at(0, .78, .34), .05); c.box(.6, .8, .3, "dark", at(0, .7, .66), .08); c.cyl(.16, 1.1, "steel", at(-.55, 0, .46, ax="x"), 16, .02); [c.box(.32, .1, .3, "hazard", at(x, -.78, .3), .02) for x in (-.42, .42)]; [c.cyl(.07, .5, "steel", at(x, .95, .5, rx=-.5), 10) for x in (-.18, .18)]
    d = Part("cutter_disc", (0, 0, .46)); T = 20; O = []
    for k in range(T):
        for u, rr in ((0, .92), (.12, 1.12), (.3, 1.1), (.72, .9)): a = 2 * pi * (k + u) / T; O.append((rr * C(a), rr * SN(a)))
    d.loft([[(x * .97, y * .97, -.05) for x, y in O], [(x, y, 0) for x, y in O], [(x * .97, y * .97, .05) for x, y in O]], "steel", at(0, 0, .46, ax="x")); d.lathe([(.34, -.12), (.4, -.08), (.4, .08), (.34, .12)], "orange", at(0, 0, .46, ax="x"), 20); d.bolts(6, .55, "dark", at(.05, 0, .46, ax="x"), .06, .03)
    e = Part("cutter_body__glow"); [e.box(.02, 1.2, .08, "glow", at(x * .575, 0, .36)) for x in (-1, 1)]; e.box(.4, .03, .1, "glow", at(0, 1.105, .68)); finish("ball", [b, m, c, d], [g, h, e])
def crest():   # 衝撃波の 1 マス分：床から起き上がる、くの字の鋼の板。上の端（.92）に黄色い太い管が光り、裏は油圧の筒で支える
    p = Part("crest"); W2 = S / 2 - .03; p.loft([[(-W2, .55, -.1), (W2, .55, -.1), (W2, .42, -.1), (-W2, .42, -.1)], [(-W2, .1, .42), (W2, .1, .42), (W2, -.02, .38), (-W2, -.02, .38)], [(-W2, -.2, .84), (W2, -.2, .84), (W2, -.32, .8), (-W2, -.32, .8)]], "hazard")
    for x in (-.9, 0, .9): p.box(.2, .14, 1.05, "dark", at(x, .22, .38, rx=.62), .03); p.cyl(.07, .7, "steel", at(x + .3, .7, .0, rx=.75), 10); p.cyl(.1, .3, "dark", at(x + .3, .78, -.08, rx=.75), 12, .02)
    p.box(S - .02, .3, .12, "dark", at(0, .5, .02), .03); p.cyl(.13, S - .06, "yellow", at(-S / 2 + .03, -.27, .86, ax="x"), 14, .02)
    for k in range(6): p.lathe([(.1, 0), (.06, .1), (.006, .26)], "steel", at(-1 + k * .4, -.3, .8, ax="-y"), 6)
    g = Part("crest__glow"); g.cyl(.085, S - .1, "glow", at(-S / 2 + .05, -.27, .955, ax="x"), 12); finish("crest", [p], [g], 512)
def core():   # ドーナツの真ん中の機械（半径 4.4、高さ 10）と、それを撃つ砲台
    b = Part("core"); b.lathe([(3.2, -7), (4.4, -3), (4.4, -.4), (3.9, 0), (3.9, .5), (3.0, .9), (2.4, 1.6), (2.2, 3.0), (2.5, 3.6), (2.5, 4.2), (1.9, 4.6)], "dark", n=48); b.lathe([(1.9, 7.4), (2.6, 7.7), (2.6, 8.3), (1.8, 9.0), (.8, 9.3), (.6, 11), (.01, 11.05)], "dark", n=48); b.lathe([(4.42, -1.6), (4.52, -1.5), (4.52, -.9), (4.42, -.8)], "hazard", n=48, cap=False)
    for k in range(12): R = Matrix.Rotation(k * pi / 6, 4, "Z"); b.box(.5, .4, 2.4, "orange" if k % 2 else "dark", R @ at(3.5, 0, 1.0, ry=-.5), .08, .7); b.cyl(.12, 3.2, "steel", R @ at(2.05, 0, 4.4), 10); b.box(.6, .3, .5, "steel", R @ at(4.3, 0, .2), .05)
    s = Part("core_shield"); A = [(-.95 + k * .19) for k in range(11)]; s.loft([[(r * C(a), r * SN(a), z) for z, r in ((3.9, 2.95), (4.3, 3.25), (7.6, 3.25), (8.0, 2.95), (7.6, 3.0), (4.3, 3.0))] for a in A], "red")
    for a in (-.7, 0, .7): R = Matrix.Rotation(a, 4, "Z"); s.box(.22, .5, 3.0, "dark", R @ at(3.3, 0, 5.95), .05); [s.cyl(.09, .08, "steel", R @ at(3.4, 0, z, ax="x"), 6) for z in (4.8, 5.95, 7.1)]
    g = Part("core__glow"); g.lathe([(.01, 4.55), (1.2, 4.7), (1.55, 5.3), (1.65, 6.0), (1.55, 6.7), (1.2, 7.3), (.01, 7.45)], "glow", n=32); g.lathe([(2.21, 2.2), (2.3, 2.25), (2.3, 2.5), (2.21, 2.55)], "glow", n=48, cap=False); g.lathe([(4.41, -.7), (4.47, -.68), (4.47, -.56), (4.41, -.54)], "glow", n=48, cap=False)
    c = Part("cannon"); c.lathe([(1.08, .04), (1.08, .14), (.95, .2), (.4, .2), (.36, .14), (.01, .14)], "dark", n=8); [c.box(.24, .6, 1.0, "green", at(x * .56, .1, .6), .06, .7) for x in (-1, 1)]
    B = at(0, .25, .95, ax="-y", rx=-.7); c.lathe([(.3, -.7), (.44, -.6), (.44, .1), (.34, .2), (.32, 1.1), (.42, 1.15), (.42, 1.4), (.3, 1.42)], "steel", B, 24); c.lathe([(.35, .45), (.39, .48), (.39, .7), (.35, .73)], "green", B, 24, False); c.cyl(.14, 1.3, "dark", at(-.65, .1, .95, ax="x"), 14, .02)
    h = Part("cannon__glow"); h.lathe([(.01, 1.43), (.29, 1.43)], "glow", B, 20, False); h.lathe([(.94, .21), (.7, .21)], "glow", n=24, cap=False); finish("core", [b, s, c], [g, h])
def yard():   # 8 の字の交差点：斜めに横切る貨車（幅 3.6・長さ 7.2・高さ 3.9、前は -Y）・レールの橋げた（長さ 2.4）・踏切の柱
    t = Part("train"); t.box(3.0, 7.0, .5, "dark", at(0, 0, .72), .08); t.box(3.5, 6.3, 2.0, "orange", at(0, .15, 1.98), .12); t.box(3.3, 6.0, .3, "dark", at(0, .15, 3.1), .08); t.box(3.6, .5, .9, "hazard", at(0, -3.35, .85), .08); t.box(3.6, .4, .7, "hazard", at(0, 3.4, .85), .08)
    for y in (-2.6, -1.3, 0, 1.3, 2.6): [t.box(.16, .3, 2.1, "steel", at(x * 1.76, y + .15, 1.98), .03) for x in (-1, 1)]
    for y in (-1.95, -.65, .65, 1.95): [t.box(.08, .9, 1.3, "dark", at(x * 1.76, y + .15, 1.95), .02) for x in (-1, 1)]
    for y in (-2.3, -1.2, 1.2, 2.3): [t.lathe([(.2, -.12), (.52, -.12), (.56, -.06), (.48, .0), (.48, .1), (.2, .12)], "steel", at(x * 1.3, y, .52, ax="x"), 22) for x in (-1, 1)]
    for y in (-1.75, 0, 1.75): t.lathe([(.5, -1.3), (.72, -1.26), (.72, -.9), (.66, -.85), (.66, .85), (.72, .9), (.72, 1.26), (.5, 1.3)], "steel", at(0, y + .15, 3.45, ax="x"), 24); [t.box(.14, .5, .5, "dark", at(x * .9, y + .15, 3.4), .03) for x in (-1, 1)]
    t.box(2.6, .3, 1.2, "dark", at(0, -3.08, 2.0), .06); [t.box(.12, .16, 1.3, "steel", at(x, -3.24, 2.0), .02) for x in (-1.1, -.55, 0, .55, 1.1)]; [t.lathe([(.36, 0), (.36, .16), (.26, .2)], "dark", at(x, -3.2, 1.55, ax="-y"), 18) for x in (-1.35, 1.35)]
    for x in (-1, 1): t.lathe([(.24, 0), (.3, .06), (.3, .16), (.12, .22)], "steel", at(x * .95, -3.6, .85, ax="-y"), 16)
    g = Part("train__glow"); [g.cyl(.25, .03, "glow", at(x, -3.41, 1.55, ax="-y"), 18) for x in (-1.35, 1.35)]; [g.box(.03, 5.9, .1, "glow", at(x * 1.81, .15, 1.0)) for x in (-1, 1)]; g.box(2.4, .03, .1, "glow", at(0, -3.26, 2.75))
    r = Part("rail"); [r.box(.16, S, .16, "steel", at(x * 1.3, 0, -.08), .03) for x in (-1, 1)]; [r.box(.34, S, .14, "dark", at(x * 1.3, 0, -.24), .02) for x in (-1, 1)]; [r.box(3.4, .3, .2, "dark", at(0, y, -.34), .03) for y in (-.8, 0, .8)]
    for x in (-1, 1): r.box(.22, S, .8, "dark", at(x * 1.3, 0, -.9), .04); [r.box(.12, 1.3, .12, "steel", at(x * 1.3, y, -1.7, rx=q), .02) for y, q in ((-.55, .7), (.55, -.7))]; r.box(.2, S, .2, "dark", at(x * 1.3, 0, -2.2), .03)
    r.box(2.6, .14, .14, "steel", at(0, 0, -2.2), .02); h = Part("rail__glow"); [h.box(.05, S * .7, .03, "glow", at(x * 1.44, 0, -.55)) for x in (-1, 1)]
    p = Part("post"); p.box(.8, .8, .3, "dark", at(0, 0, .0), .06); p.box(.5, .5, 2.4, "dark", at(0, 0, -1.2), .05); p.cyl(.13, 3.6, "steel", at(0, 0, .1), 14); [p.box(.36, .36, .26, "hazard", at(0, 0, z), .03) for z in (.5, 1.1)]; p.box(.56, .3, 1.7, "dark", at(0, 0, 2.75), .06); p.box(.7, .42, .12, "orange", at(0, 0, 3.66), .03)
    for a in (-.75, .75): p.box(1.7, .07, .24, "hazard", at(0, .02, 4.2, ry=a), .02)
    for z in (2.2, 2.75, 3.3): p.lathe([(.24, 0), (.24, .1), (.19, .12)], "steel", at(0, -.14, z, ax="-y"), 16); p.box(.5, .24, .04, "dark", at(0, -.26, z + .24), .01)
    finish("yard", [t, r, p], [g, h])
def power():   # 通る門（内のり 3 マス）・岸の送電の装置・交差点の受け口・渡り橋の骨組み（5×3 マス）・低い天井をつる柱
    a = Part("arch"); W = 3.86
    for x in (-1, 1):
        a.box(.42, .8, 4.0, "dark", at(x * W, 0, 1.9), .06); a.box(.6, 1.1, .5, "navy", at(x * W, 0, .1), .08); a.box(.52, .95, .36, "green", at(x * W, 0, 2.3), .05); a.box(.34, .7, 1.5, "dark", at(x * (W - .42), 0, 4.1, ry=-x * .8), .05); a.cyl(.07, 3.0, "steel", at(x * (W + .24), .22, .5), 10); [a.box(.5, .9, .1, "steel", at(x * W, 0, z), .02) for z in (1.0, 1.4, 3.1)]
    a.box(6.6, .7, .5, "navy", at(0, 0, 4.56), .08); a.box(2.2, .86, .66, "green", at(0, 0, 4.6), .08); [a.cyl(.16, .5, "steel", at(x, 0, 4.8), 14, .03) for x in (-2.4, -1.7, 1.7, 2.4)]
    g = Part("arch__glow"); [g.box(.06, .5, 3.4, "glow", at(x * (W - .23), 0, 1.9)) for x in (-1, 1)]; g.box(5.0, .5, .06, "glow", at(0, 0, 4.29)); [g.box(1.5, .03, .14, "glow", at(0, f * .44, 4.6)) for f in (-1, 1)]
    c = Part("coil"); c.lathe([(1.0, -.6), (1.0, .1), (.86, .2), (.5, .26), (.01, .26)], "dark", n=10); [c.box(.3, .3, .5, "green", Matrix.Rotation(k * pi / 2 + pi / 4, 4, "Z") @ at(.8, 0, .2), .05) for k in range(4)]; c.cyl(.24, 3.4, "dark", at(0, 0, .2), 16)
    for k in range(7): c.lathe([(.26, 0), (.52 - .03 * k, .06), (.52 - .03 * k, .14), (.26, .2)], "steel", at(0, 0, .7 + k * .38), 24)
    c.lathe([(.3 + .28 * C(q), 3.75 + .28 * SN(q)) for q in [k * pi / 6 - pi for k in range(13)]], "steel", n=28); c.box(.3, 5.0, .2, "dark", at(0, 0, -.3), .04)
    h = Part("coil__glow"); [h.lathe([(.31, 0), (.33, .05), (.31, .1)], "glow", at(0, 0, .92 + k * .38), 20, False) for k in range(6)]; h.lathe([(.01, 4.02), (.2, 3.98), (.26, 3.8)], "glow", n=18)
    k2 = Part("socket"); k2.lathe([(3.1, .02), (3.1, .1), (2.96, .16), (2.7, .16), (2.62, .1), (2.62, .02)], "dark", n=48, cap=False); [k2.box(.7, .5, .16, "green", Matrix.Rotation(i * pi / 4, 4, "Z") @ at(2.86, 0, .1), .04) for i in range(8)]; k2.lathe([(1.2, .02), (1.2, .08), (1.1, .12), (.9, .12), (.84, .08), (.84, .02)], "steel", n=32, cap=False)
    i2 = Part("socket__glow"); i2.lathe([(2.58, .06), (2.4, .06)], "glow", n=48, cap=False); i2.lathe([(.8, .06), (.01, .06)], "glow", n=32, cap=False); [i2.box(1.0, .1, .02, "glow", Matrix.Rotation(i * pi / 2 + pi / 4, 4, "Z") @ at(1.8, 0, .06)) for i in range(4)]
    d = Part("deck"); L, D = S * 5, S * 3
    for y in (-1, 1): d.box(L, .3, .5, "hazard", at(0, y * (D / 2 + .08), -.28), .04); d.box(L - .4, .3, .5, "dark", at(0, y * 2.0, -.7), .05); [d.cyl(.05, 1.0, "steel", at(x, y * (D / 2 + .1), -.1), 8) for x in (-5.8, 5.8)]
    for x in (-4.8, -2.4, 0, 2.4, 4.8): d.box(.34, D, .4, "dark", at(x, 0, -.6), .05)
    for x in (-4, 4): [d.lathe([(.7, 0), (.8, -.1), (.8, -.7), (.55, -1.0), (.5, -.9), (.5, -.2)], "steel", at(x, y * 2.0, -.85), 22, False) for y in (-1, 1)]
    e = Part("deck__glow"); [e.lathe([(.48, -1.6), (.01, -1.6)], "glow", at(x, y * 2.0, 0), 20, False) for x in (-4, 4) for y in (-1, 1)]; [e.box(L - .6, .03, .08, "glow", at(0, y * (D / 2 + .25), -.42)) for y in (-1, 1)]
    q = Part("hanger"); [q.box(.14, .14, 15, "dark", at(x * .3, y * .3, 12.0), .02) for x in (-1, 1) for y in (-1, 1)]; [q.box(.72, .72, .12, "violet", at(0, 0, 4.7 + z * 2.0), .02) for z in range(8)]; [q.box(.08, .9, .08, "steel", at(x * .3, 0, 5.7 + z * 2.0, rx=.95 * (1 if z % 2 else -1)), .01) for z in range(7) for x in (-1, 1)]; q.box(1.0, 1.0, .5, "dark", at(0, 0, 4.6), .08); q.box(.5, .6, 2.6, "violet", at(0, 0, 3.3), .06)
    u = Part("hanger__glow"); [u.box(.3, .03, 2.2, "glow", at(0, y * .32, 3.3)) for y in (-1, 1)]
    finish("power", [a, c, k2, d, q], [g, h, i2, e, u])
def works():   # v9：一方通行の門（3×3 マス。入口が +Y、出口が -Y）・立体の矢印（先が -Y）・緑の荷物・ベルトの台（9×3 マス）・検品ローラー（1 マス分）・荷押し板（3 マス分。押す向きが -Y）
    a = Part("tunnel"); W = 3.9
    for x in (-1, 1):
        for y, c in ((3.3, "green"), (0, "dark"), (-3.3, "dark")):
            a.box(.4, .6, 4.1, "dark", at(x * W, y, 1.95), .06); a.box(.6, .9, .5, "navy", at(x * W, y, .1), .08); a.box(.5, .74, .5, c, at(x * W, y, 2.5), .05); a.box(.32, .5, 1.3, "dark", at(x * (W - .4), y, 4.15, ry=-x * .8), .05)
        for z in (1.1, 4.0): a.box(.22, 6.4, .22, "steel", at(x * W, 0, z), .03)
        for y in (1.65, -1.65): a.box(.1, 4.2, .16, "steel", at(x * W, y, 2.55, rx=.72 * (1 if y > 0 else -1)), .02)
    for y, c in ((3.3, "green"), (0, "navy"), (-3.3, "navy")): a.box(6.7, .46, .36, c, at(0, y, 4.6), .07)
    g = Part("tunnel__glow"); [g.box(.06, .4, 3.4, "glow", at(x * (W - .22), 3.3, 1.9)) for x in (-1, 1)]; g.box(5.2, .06, .14, "glow", at(0, 3.55, 4.6)); [g.box(.05, 6.0, .06, "glow", at(x * (W - .12), 0, 1.1)) for x in (-1, 1)]
    P = [(0, -1.6), (1.44, -.1), (.6, -.1), (.6, 1.4), (-.6, 1.4), (-.6, -.1), (-1.44, -.1)]; r = Part("arrow"); r.prism(P, .1, "dark"); q = [(x * .86, y * .88 - .02) for x, y in P]; h = Part("arrow__glow"); h.prism(q, .02, "glow", at(0, 0, .055))   # 門の上枠に載せる看板。表（+Z）だけ緑、裏は灰色で、入れない印の × を付ける
    [r.box(1.7, .3, .05, "steel", at(0, -.1, -.07) @ Matrix.Rotation(z, 4, "Z")) for z in (pi / 4, -pi / 4)]; [r.box(.14, .14, 1.2, "dark", at(x * .42, .75, -.5), .02) for x in (-1, 1)]
    c = Part("cargo", (0, 0, .5)); c.box(.92, .92, .92, "green", at(0, 0, .5), .07); [c.box(1.0, .16, 1.0, "dark", at(0, y, .5), .04) for y in (-.3, .3)]; c.box(.5, .3, .08, "steel", at(0, 0, 1.0), .02); i = Part("cargo__glow", (0, 0, .5)); [i.box(.03, .3, .4, "glow", at(x * .475, 0, .5)) for x in (-1, 1)]; [i.box(.5, .03, .4, "glow", at(0, y * .475, .5)) for y in (-1, 1)]; i.box(.8, .2, .03, "glow", at(0, 0, .97))
    b = Part("conv"); L, D = S * 9, S * 3
    for y in (-1, 1): b.box(L + .5, .2, .6, "dark", at(0, y * (D / 2 - .02), -.24), .04); b.box(L + .5, .1, .1, "steel", at(0, y * (D / 2 - .02), .1), .02); [b.box(.3, .3, 3.4, "dark", at(x * S, y * 2.9, -2.2), .04) for x in (-4, -1.4, 1.4, 4)]; b.box(L - 2, .16, .16, "steel", at(0, y * 2.9, -2.8), .02)
    for x in (-1, 1): X = at(x * L / 2, D / 2 - .1, -.24, ax="-y"); b.lathe([(.12, -.02), (.3, 0), (.3, D - .24), (.12, D - .22)], "steel", X, 20); [b.lathe([(.3, z), (.33, z + .03), (.33, z + .13), (.3, z + .16)], "dark", X, 20) for z in (.6, 2.2, 3.7, 5.2, 6.2)]
    for x in (-3, -1, 1, 3): b.cyl(.16, D - .3, "steel", at(x * S, D / 2 - .15, -.3, ax="-y"), 12)
    n = Part("scan"); n.box(S, .5, .42, "violet", at(0, 0, 3.0), .07); n.box(S - .04, .3, .5, "dark", at(0, 0, 2.6), .05); [n.box(.12, .34, 1.2, "steel", at(x, 0, 2.3), .03) for x in (-1.12, 1.12)]; n.box(.7, .5, .3, "dark", at(0, 0, 3.32), .05); [n.lathe([(.2, 0), (.2, .12), (.14, .14)], "steel", at(0, f * .26, 3.0, ax="-y" if f < 0 else "y"), 16) for f in (-1, 1)]
    d = Part("scan_drum", (0, 0, 1.82)); X = at(-S / 2, 0, 1.82, ax="x"); d.lathe([(.3, .04), (.36, .08), (.36, 2.32), (.3, 2.36)], "dark", X, 26); [d.lathe([(.36, z), (.39, z + .03), (.39, z + .2), (.36, z + .23)], "violet", X, 26) for z in (.16, .78, 1.4, 2.02)]
    for k in range(8): d.box(2.2, .06, .05, "steel", at(0, 0, 1.82) @ Matrix.Rotation(k * pi / 4, 4, "X") @ Matrix.Translation((0, 0, .37)), .01)
    j = Part("scan__glow"); [j.box(S - .1, .03, .08, "glow", at(0, f * .17, 2.42)) for f in (-1, 1)]; [j.cyl(.12, .02, "glow", at(0, f * .41, 3.0, ax="-y" if f < 0 else "y"), 14) for f in (-1, 1)]
    u = Part("push"); W = S * 3; u.box(W - .1, .3, 1.7, "orange", at(0, 0, .98), .06); u.box(W, .42, .26, "hazard", at(0, -.03, .24), .04); u.box(W, .42, .2, "hazard", at(0, -.03, 1.84), .04); [u.box(.2, .3, 1.5, "dark", at(x * S, -.12, 1.0), .03) for x in (-1.36, -.5, .5, 1.36)]
    for x in (-1, 1): u.cyl(.17, 6.4, "steel", at(x * 2.2, .1, .9, ax="y"), 18); u.box(.7, .3, .7, "dark", at(x * 2.2, .25, .9), .06)
    for x in (-3, -2, -1, 0, 1, 2, 3): u.lathe([(.1, 0), (.06, .1), (.006, .26)], "steel", at(x * .98, -.17, 1.1, ax="-y"), 6)
    k = Part("push__glow"); [k.box(1.5, .03, .14, "glow", at(x * S, -.17, .62)) for x in (-1, 0, 1)]; finish("works", [a, r, c, b, n, d, u], [g, h, i, j, k])
def rails():   # v9：並走列車の車両（3×7 マス。前後が Y）・六面ばねの 1 マス分（上の格子と、下のばね）
    c = Part("car"); W, L = S * 3, S * 7
    for x in (-1, 1):
        c.box(.34, L - .1, .7, "dark", at(x * (W / 2 + .1), 0, -.4), .06); c.box(.1, L - .6, .16, "white", at(x * (W / 2 + .3), 0, -.3), .02); c.box(.3, L - .4, .5, "steel", at(x * 1.6, 0, -.85), .04)
        for y in (-6.2, -4.4, 4.4, 6.2): c.lathe([(.2, -.16), (.8, -.16), (.86, -.08), (.74, 0), (.74, .14), (.2, .16)], "steel", at(x * 1.7, y, -1.5, ax="x"), 26)
        for y in (-5.3, 5.3): c.box(.3, 3.4, .5, "dark", at(x * 2.05, y, -1.4), .08); [c.lathe([(.18, 0), (.2, .06), (.2, .3), (.18, .36)], "steel", at(x * 2.1, y + q, -1.15), 12) for q in (-.4, 0, .4)]
    for y in (-1, 1):
        c.box(W + .3, .4, .8, "navy", at(0, y * (L / 2 + .12), -.42), .08); c.box(W - 1, .1, .2, "white", at(0, y * (L / 2 + .34), -.3), .02); [c.lathe([(.16, 0), (.16, .3), (.4, .34), (.42, .46), (.3, .5)], "steel", at(x * 2.2, y * (L / 2 + .3), -.6, ax="y" if y > 0 else "-y"), 18) for x in (-1, 1)]
    for y in range(-3, 4): c.box(W, .24, .3, "dark", at(0, y * S, -.72), .04)
    c.box(2.2, 5.6, .9, "dark", at(0, 0, -1.3), .12); [c.box(2.3, .16, .96, "steel", at(0, y, -1.3), .03) for y in (-2, 0, 2)]
    g = Part("car__glow"); [g.box(.04, L - 1.0, .06, "glow", at(x * (W / 2 + .29), 0, -.56)) for x in (-1, 1)]; [g.cyl(.16, .03, "glow", at(x * 3.2, y * (L / 2 + .34), -.42, ax="y" if y > 0 else "-y"), 14) for x in (-1, 1) for y in (-1, 1)]
    p = Part("spring"); A = S / 2 - .05
    for q in (-1, 1): p.box(2 * A, .2, .16, "dark", at(0, q * (A - .1), 0), .03); p.box(.2, 2 * A, .16, "dark", at(q * (A - .1), 0, 0), .03)
    for q in (-.5, 0, .5): p.box(2 * A, .09, .1, "dark", at(0, q, 0)); p.box(.09, 2 * A, .1, "dark", at(q, 0, 0))
    h = Part("spring__glow"); [h.box(2 * A - .1, .07, .02, "glow", at(0, q * (A - .1), .09)) for q in (-1, 1)]; [h.box(.07, 2 * A - .1, .02, "glow", at(q * (A - .1), 0, .09)) for q in (-1, 1)]
    k = Part("spring_coil"); n = 44; T = 4; R = []   # 高さ 1 に作り、縦に伸び縮みさせて使う
    for i in range(n + 1): w = T * 2 * pi * i / n; z = i / n; R.append([((.42 + .07 * C(v)) * C(w), (.42 + .07 * C(v)) * SN(w), z + .05 * SN(v)) for v in (0, pi / 2, pi, 3 * pi / 2)])
    k.loft(R, "steel"); finish("rails", [c, p, k], [g, h])
def haul():   # v10：列車らしい車両（3×7 マス。側面の扉・台車・連結器）・荷押し板（3 マス分。押す向きが -Y）・ベルトの台と、両端で回る太いローラー
    c = Part("car2"); W, L = S * 3, S * 7   # 隣の車両とのすき間から、扉・車輪・線路が続けて見える高さに詰める（車輪は直径 1.16。線路の上の面が -2.1）
    for x in (-1, 1):
        X = x * (W / 2 + .02); c.box(.26, L, 1.1, "navy", at(X, 0, -.72), .06); c.box(.36, L + .1, .2, "steel", at(X, 0, -.2), .04); c.box(.34, L + .1, .2, "dark", at(X, 0, -1.3), .05)
        for y in (-5.4, 0, 5.4):   # 横に開く点検扉：枠・板・取っ手・上下のレール
            c.box(.32, 3.3, .8, "dark", at(X, y, -.76), .05); [c.box(.38, 1.5, .64, "white", at(X, y + q * .79, -.76), .05) for q in (-1, 1)]; [c.box(.44, .1, .4, "steel", at(X, y + q, -.76), .02) for q in (-.2, .2)]; c.box(.4, 3.3, .07, "steel", at(X, y, -.36), .01)
        for y in (-2.7, 2.7): [c.box(.36, .14, .95, "steel", at(X, y + q, -.75), .03) for q in (-.72, .72)]
        # 台車：車輪 2 つ（直径 1.08）・軸受け・2 つをつなぐ太い側枠・ばね。車体の重さは、左右を貫く太い梁からばねへ、ばねから側枠へ、側枠から車輪へ伝わる
        for y in (-5.45, 5.45):
            for q in (-1.05, 1.05): c.lathe([(.11, -.24), (.43, -.24), (.54, -.18), (.54, -.1), (.47, -.04), (.47, .1), (.37, .12), (.32, .04), (.19, .04), (.16, .16), (.08, .18)], "edge", at(x * 3.78, y + q, -1.78, ax="x") @ Matrix.Rotation(0 if x > 0 else pi, 4, "X"), 24); c.box(.3, .46, .46, "cast", at(x * 4.1, y + q, -1.74), .08); c.cyl(.13, .09, "edge", at(x * 4.25 - (.09 if x < 0 else 0), y + q, -1.76, ax="x"), 12)
            c.prism([(-1.42, -.14), (-1.42, .16), (-.8, .16), (-.55, -.02), (.55, -.02), (.8, .16), (1.42, .16), (1.42, -.14), (.75, -.3), (-.75, -.3)], .26, "cast", at(x * 4.08, y, -1.62) @ Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
            c.box(.5, 1.0, .42, "cast", at(x * 3.95, y, -1.18), .08); c.box(.12, .8, .24, "edge", at(x * 4.2, y, -1.18), .04); [c.lathe([(.12, 0), (.16, .03), (.16, .08), (.12, .11)], "edge", at(x * 4.08, y + q, -1.62 + k * .11), 12, False) for q in (-.3, .3) for k in range(3)]
    for y in (-1, 1):
        Y = y * (L / 2 + .04); c.box(W + .3, .3, 1.3, "navy", at(0, Y, -.8), .07); c.box(W - .4, .4, .3, "hazard", at(0, Y, -.4), .04); c.box(1.5, .5, .6, "dark", at(0, y * (L / 2 + .16), -1.2), .08); c.box(.5, .9, .42, "steel", at(0, y * (L / 2 + .6), -1.32), .08); c.box(.95, .3, .6, "steel", at(.12, y * (L / 2 + 1.0), -1.32), .09); [c.lathe([(.18, 0), (.18, .4), (.42, .44), (.44, .56), (.26, .62)], "steel", at(x * 2.5, y * (L / 2 + .16), -1.0, ax="y" if y > 0 else "-y"), 20) for x in (-1, 1)]
    for y in range(-3, 4): c.box(W, .24, .3, "dark", at(0, y * S, -.5), .04)
    g = Part("car2__glow"); [g.box(.04, L - .6, .05, "glow", at(x * (W / 2 + .2), 0, -.36)) for x in (-1, 1)]; [g.cyl(.2, .03, "glow", at(x * 1.5, y * (L / 2 + .2), -.78, ax="y" if y > 0 else "-y"), 16) for x in (-1, 1) for y in (-1, 1)]
    u = Part("push2"); W = S * 3; u.box(W - .1, .26, 1.5, "orange", at(0, 0, .96), .05); [u.box(W, .5, .2, "dark", at(0, .05, z), .05) for z in (.18, 1.76)]; [u.box(.24, .46, 1.7, "dark", at(x, .04, .97), .05) for x in (-3.48, 0, 3.48)]
    for x in (-1, 1): [u.box(.2, .16, 3.35, "dark", at(x * 1.74, -.13, .97, ry=q * 1.18), .03) for q in (-1, 1)]; u.lathe([(.3, 0), (.34, .05), (.34, .12), (.26, .18)], "steel", at(x * 1.74, -.2, .97, ax="-y"), 20)
    for x in (-1, 1): u.cyl(.3, 2.2, "dark", at(x * 2.2, .1, .97, ax="y"), 20, .04); u.cyl(.19, 6.4, "steel", at(x * 2.2, .1, .97, ax="y"), 18); u.box(.9, .3, .9, "dark", at(x * 2.2, .2, .97), .08)
    k = Part("push2__glow"); k.box(W - .1, .1, .12, "glow", at(0, -.22, .2)); k.box(W - .1, .1, .12, "glow", at(0, -.22, 1.76))
    b = Part("conv2"); L, D = S * 9, S * 3
    for y in (-1, 1): b.box(L - .3, .22, .8, "dark", at(0, y * (D / 2 - .02), -.44), .05); b.box(L - .3, .1, .1, "steel", at(0, y * (D / 2 - .02), .06), .02); [b.box(.34, .34, 3.4, "dark", at(x * S, y * 2.9, -2.4), .05) for x in (-4, -1.4, 1.4, 4)]; b.box(L - 2, .16, .16, "steel", at(0, y * 2.9, -3.0), .02)
    for x in (-1, 1):
        for y in (-1, 1): b.lathe([(.4, 0), (.44, .05), (.44, .16), (.2, .2)], "steel", at(x * (L / 2 - .3), y * (D / 2 - .1), -.5, ax="y" if y > 0 else "-y"), 22); b.box(1.2, .12, .5, "navy", at(x * (L / 2 - .5), y * (D / 2 + .06), -.5), .04)
    for x in (-3, -1, 1, 3): b.cyl(.16, D - .3, "steel", at(x * S, D / 2 - .15, -.3, ax="-y"), 12)
    b.box(L - 1.6, D - .5, .08, "dark", at(0, 0, -.98), .02)
    o = Part("conv_roll"); X = at(0, D / 2 - .16, 0, ax="-y"); o.lathe([(.2, 0), (.5, 0), (.54, .04), (.54, D - .36), (.5, D - .32), (.2, D - .32)], "dark", X, 32)   # ゴムのベルトが巻き込む所。横の筋で、回っているのが分かる
    for i in range(14): o.box(.09, D - .42, .06, "steel", Matrix.Rotation(i * 2 * pi / 14, 4, "Y") @ at(0, 0, .55), .012)
    finish("haul", [c, u, b, o], [g, k])
def gates():   # v10：8 の字の 4 つの門（3×3 マス。入口が +Y、出口が -Y。入る人の左が +X）。共通の枠と、門ごとの動く機械。動く物は人が通る所の外か、上の枠より上
    W = 3.95; a = Part("g_frame"); g = Part("g_frame__glow")
    for x in (-1, 1):
        for y, c in ((3.3, "green"), (-3.3, "steel")):
            a.box(.4, .6, 5.0, "dark", at(x * W, y, 2.4), .06); a.box(.72, 1.0, .5, "navy", at(x * W, y, .1), .08); a.box(.52, .76, .5, c, at(x * W, y, 4.3), .06); [a.box(.48, .68, .1, "steel", at(x * W, y, z), .02) for z in (.9, 1.3, 3.5)]; a.box(.3, .44, 1.2, "dark", at(x * (W - .4), y, 4.55, ry=-x * .8), .05)
        a.box(.24, 6.4, .3, "dark", at(x * W, 0, 3.9), .05); a.box(.16, 6.4, .16, "steel", at(x * W, 0, .7), .03); g.box(.06, .4, 3.0, "glow", at(x * (W - .22), 3.3, 2.0))
    for y, c in ((3.3, "green"), (-3.3, "navy")): a.box(7.9, .5, .42, c, at(0, y, 5.05), .08); [a.cyl(.12, .56, "steel", at(x, y + .28, 5.05, ax="-y"), 12) for x in (-3.4, 3.4)]
    g.box(5.6, .06, .12, "glow", at(0, 3.57, 5.05))
    f = Part("g_flap"); f.box(.1, 1.5, .95, "steel", at(0, 0, -.5), .03); f.cyl(.09, 1.7, "dark", at(0, .85, 0, ax="-y"), 12); f.box(.16, 1.5, .1, "dark", at(0, 0, -.94), .02); fg = Part("g_flap__glow"); [fg.box(.02, 1.1, .5, "glow", at(x * .062, 0, -.5)) for x in (-1, 1)]
    e = Part("g_gear"); X = at(0, .2, 0, ax="-y"); e.lathe([(.2, 0), (.76, 0), (.8, .05), (.8, .35), (.76, .4), (.2, .4)], "steel", X, 36); e.lathe([(.2, -.1), (.34, -.1), (.34, .5), (.2, .5)], "dark", X, 20); [e.box(.27, .36, .26, "steel", Matrix.Rotation(i * pi / 5, 4, "Y") @ at(0, 0, .88), .04) for i in range(10)]; [e.cyl(.14, .44, "dark", Matrix.Rotation(i * pi / 2.5, 4, "Y") @ at(0, .22, .55, ax="-y"), 14) for i in range(5)]   # 歯が正面を向く。直径 1.8（＋歯）
    eg = Part("g_gear__glow"); [eg.lathe([(.38, 0), (.43, .02), (.48, 0)], "glow", at(0, y * .21, 0, ax="-y" if y < 0 else "y"), 28, False) for y in (-1, 1)]
    ax = Part("g_axle"); [ax.box(.3, 6.0, .3, "dark", at(x * 3.0, 0, 5.95), .05) for x in (-1, 1)]; [ax.box(.34, .4, .9, "dark", at(x * 3.0, y, 5.55), .05) for x in (-1, 1) for y in (-2.6, 2.6)]
    m = Part("g_arm"); m.box(.4, .3, 2.5, "yellow", at(0, 0, 1.35), .06); m.box(.62, .42, .4, "dark", at(0, 0, 2.6), .07); [m.box(.46, .34, .12, "dark", at(0, 0, z), .02) for z in (1.05, 1.55, 2.05)]; mg = Part("g_arm__glow"); [mg.box(.14, .02, 1.5, "glow", at(0, y * .16, 1.55)) for y in (-1, 1)]   # 根もと（0,0,0）で回る腕。上（+Z）へ伸びる
    def head(name, w, up=0):   # 上枠に載る機械。幅 w。up＝台で持ち上げる高さ
        q, u = Part(name, (0, 0, up)), Part(name + "__glow", (0, 0, up)); H = at(0, 0, up); up and (q.box(w - .5, 5.0, up + .1, "navy", at(0, 0, up / 2), .06), [q.box(w - .3, 5.3, .12, "steel", at(0, 0, z), .02) for z in (.25, up - .15)]); q.box(w, 5.4, .8, "dark", H @ at(0, 0, .45), .12); q.box(w - .3, 5.7, .3, "steel", H @ at(0, 0, .2), .05); [q.box(w - .1, .16, .92, "steel", H @ at(0, y, .46), .03) for y in (-1.6, 0, 1.6)]; [q.lathe([(.3, 0), (.34, .06), (.34, .22), (.24, .3)], "steel", H @ at(x, y, .82), 18) for x in ([0] if w < 3 else [-1.1, 1.1]) for y in (-.8, .8)]
        [u.box(w - .5, .04, .34, "glow", H @ at(0, y * 2.74, .55)) for y in (-1, 1)]; [u.box(w - .7, .3, .03, "glow", H @ at(0, y, .87)) for y in (-2.2, 2.2)]; return q, u
    A, Ag = head("g_one", 2.2, .84); B, Bg = head("g_two", 4.7)
    c = Part("g_plate"); c.box(7.0, 2.1, .2, "steel", at(0, 1.05, .1), .04); [c.box(.3, 2.1, .3, "dark", at(x, 1.05, .16), .05) for x in (-3.3, -1.1, 1.1, 3.3)]; c.box(7.0, .12, .34, "yellow", at(0, -.02, .1), .03); c.cyl(.16, 8.0, "dark", at(-4.0, 0, .1, ax="x"), 14); [c.lathe([(.12, 0), (.34, 0), (.38, .05), (.38, .2), (.3, .26), (.12, .26)], "steel", at(x * 3.75, 0, .1, ax="x" if x > 0 else "x") @ at(0, 0, 0 if x > 0 else -.26), 18) for x in (-1, 1)]; cg = Part("g_plate__glow"); cg.box(6.2, .3, .03, "glow", at(0, 1.75, .22)); cg.box(6.4, .03, .16, "glow", at(0, -.09, .1))   # 手前の縁が光り、横に折り畳む軸が見える
    pp = Part("g_steps"); [pp.box(.34, .5, z, "dark", at(x * 3.75, y, 5.2 + z / 2), .04) for x in (-1, 1) for y, z in ((1.1, .3), (-1.08, .7), (-3.26, 1.08))]
    def drum(name, w):
        q, u = Part(name), Part(name + "__glow"); X = at(-w / 2, 0, 0, ax="x"); q.lathe([(.2, 0), (.78, 0), (.78, .14), (.5, .16), (.5, w - .16), (.78, w - .14), (.78, w), (.2, w)], "steel", X, 30); n = int(w / .36); [q.lathe([(.5, .25 + k * .36), (.57, .29 + k * .36), (.57, .47 + k * .36), (.5, .51 + k * .36)], "dark", X, 26, False) for k in range(n - 1)]; [q.box(.12, .22, .2, "dark", Matrix.Rotation(i * pi / 2, 4, "X") @ at(x * (w / 2 + .03), 0, .5), .03) for i in range(4) for x in (-1, 1)]
        [u.box(w - .5, .12, .05, "glow", Matrix.Rotation(i * pi / 2 + .4, 4, "X") @ at(0, 0, .6)) for i in range(4)]; return q, u
    D, Dg = drum("g_long", 4.5); E, Eg = drum("g_short", 2.1)
    h = Part("g_stand"); [h.box(.24, .8, 1.3, "dark", at(x, 0, .55), .05) for x in (-3.55, -1.18, 3.55)]; [h.box(7.6, .3, .3, "dark", at(0, y, .05), .04) for y in (-.5, .5)]
    rb = Part("g_ribbon")   # 巻いた金属の帯が、筒から柱まで垂れてつながる
    for x in (-1, 1):
        for y in (-1, 1): rb.box(.62, .1, 2.6, "steel", at(x * 3.95, y * 3.72, 3.6), .02); [rb.box(.68, .16, .1, "dark", at(x * 3.95, y * 3.72, z), .02) for z in (2.5, 3.0, 3.5, 4.0, 4.5)]; rb.box(.62, 3.6, .1, "steel", at(x * 3.95, y * 2.1, 5.85, rx=y * -.47 if 1 else 0), .02)
    b = Part("g_band"); b.box(.1, .9, 2.9, "steel", at(0, 0, 0), .02); [b.box(.16, .9, .12, "dark", at(0, 0, z), .02) for z in (-1.2, -.6, 0, .6, 1.2)]
    finish("gates", [a, f, e, ax, m, A, B, c, pp, D, E, h, rb, b], [g, fg, eg, mg, Ag, Bg, cg, Dg, Eg])
def claw():   # v10：六面ばねの 1 マス分。床の丸い継ぎ目・3 巻きのばね（高さ 1 に作り、縦に伸び縮みさせる）・手前（-Y）の 1/3 を切った細い輪と、爪 3 本。左右で違う壁の印：棒の端の上向きの爪（s_claw）・壁の下の端の、下向きの歯（s_tooth、1 マス分）
    b = Part("claw_base"); b.lathe([(.98, 0), (.98, .035), (.9, .05), (.9, 0)], "steel", n=26, cap=False); b.lathe([(.9, .012), (.45, .012)], "dark", n=26, cap=False)
    k = Part("claw_coil"); n = 48; T = 3; R = []
    for i in range(n + 1): w = T * 2 * pi * i / n; z = i / n; R.append([((.68 + .075 * C(v)) * C(w), (.68 + .075 * C(v)) * SN(w), z + .075 * SN(v)) for v in (0, pi / 2, pi, 3 * pi / 2)])
    k.loft(R, "steel")
    r = Part("claw_ring"); m = 18; a0, a1 = -pi / 2 + pi / 3, -pi / 2 + 2 * pi - pi / 3; A = [a0 + (a1 - a0) * i / m for i in range(m + 1)]; r.loft([[(q * C(a), q * SN(a), z) for q, z in ((.74, 0), (.74, .1), (.88, .1), (.88, 0))] for a in A], "dark")
    g = Part("claw_ring__glow")
    for i in range(3): M = Matrix.Rotation(i * 1.75 - 1.75, 4, "Z"); r.box(.36, .22, .08, "steel", M @ at(0, .81, .12), .02); g.loft([[(-.13, .72, .15), (.13, .72, .15), (.13, .9, .15), (-.13, .9, .15)], [(-.08, .7, .34), (.08, .7, .34), (.08, .83, .34), (-.08, .83, .34)], [(-.01, .62, .58), (.01, .62, .58), (.01, .64, .58), (-.01, .64, .58)]], "glow", M)
    c, cg, t, tg = horn_parts(); finish("claw", [b, k, r, c, t], [g, cg, tg])
def horn_parts():   # 左右で違う壁の印：棒の端の上向きの爪と、壁の下の下向きの歯
    c = Part("s_claw"); c.box(.5, .6, .24, "dark", at(0, 0, .12), .04); cg = Part("s_claw__glow")
    for x in (-.15, .15): c.loft([[(x - .12, -.2, .2), (x + .12, -.2, .2), (x + .12, .2, .2), (x - .12, .2, .2)], [(x - .11, -.16, .5), (x + .11, -.16, .5), (x + .11, .12, .5), (x - .11, .12, .5)]], "yellow"); cg.loft([[(x - .11, -.16, .5), (x + .11, -.16, .5), (x + .11, .12, .5), (x - .11, .12, .5)], [(x - .015, -.05, .95), (x + .015, -.05, .95), (x + .015, .0, .95), (x - .015, .0, .95)]], "glow")
    t = Part("s_tooth"); tg = Part("s_tooth__glow")
    for f in (-1, 1):
        t.box(S, .06, .14, "dark", at(0, f * .3, 2.2), .02)
        for i in range(5): x = (i - 2) * S / 5; t.prism([(x - .2, 2.16), (x + .2, 2.16), (x + .08, 1.84), (x - .08, 1.84)], .05, "violet", at(0, f * .3, 0, ax="-y")); tg.prism([(x - .08, 1.84), (x + .08, 1.84), (x, 1.6)], .05, "glow", at(0, f * .3, 0, ax="-y"))
    return c, cg, t, tg
def horn():   # v11：六面ばねをやめたので、印の 2 つだけを小さなファイルにする
    c, cg, t, tg = horn_parts(); finish("horn", [c, t], [cg, tg], 512)
def wire():   # v11：8 の字をつなぐワイヤの部品。継ぎ目（ワイヤの向き＝Y）・角の滑車（寝かせた輪、直径 1.1 マス）・滑車を通路の外から支える腕と柱（+X が外）・門がワイヤを受ける輪。hoop＝サイコロを取り巻く低い輪の 1 マス分（跳ぶ。上の端 .95）
    j = Part("w_joint"); X = at(0, .42, 0, ax="-y"); j.lathe([(.15, 0), (.24, .04), (.24, .22), (.2, .26), (.2, .58), (.24, .62), (.24, .8), (.15, .84)], "dark", X, 18); [j.box(.12, .3, .1, "steel", Matrix.Rotation(i * pi / 2, 4, "Y") @ at(0, 0, .21), .02) for i in range(4)]
    jg = Part("w_joint__glow"); jg.lathe([(.21, .29), (.235, .32), (.235, .52), (.21, .55)], "glow", X, 18, False)
    w = Part("w_sheave"); w.lathe([(.3, -.2), (1.42, -.2), (1.46, -.16), (1.46, -.12), (1.2, -.03), (1.2, .03), (1.46, .12), (1.46, .16), (1.42, .2), (.3, .2)], "steel", n=40); w.lathe([(.2, -.3), (.42, -.3), (.42, .3), (.2, .3)], "dark", n=20); [w.box(.72, .2, .46, "dark", Matrix.Rotation(i * pi / 3, 4, "Z") @ at(.78, 0, 0), .05) for i in range(6)]; [w.bolts(6, .32, "steel", at(0, 0, z), .05, .06) for z in (.29,)]
    c = Part("w_crane"); c.cyl(.17, 1.5, "steel", at(0, 0, -.45), 16); c.cyl(.36, .16, "dark", at(0, 0, -.5), 18, .03); c.cyl(.34, .3, "navy", at(0, 0, .72), 18, .04)
    [c.box(8.2, .16, .2, "navy", at(4.1, y, z), .03) for y in (-.24, .24) for z in (.82, 1.42)]; [c.box(.8, .08, .1, "steel", at(.8 + k * .74, y, 1.12, ry=(.68 if k % 2 else -.68)), .01) for k in range(10) for y in (-.24, .24)]; [c.box(.12, .6, .72, "dark", at(x, 0, 1.12), .03) for x in (.3, 4.1, 7.9)]
    c.box(.62, .72, 13, "navy", at(8.2, 0, -4.6), .08); [c.box(.76, .86, .16, "steel", at(8.2, 0, z), .03) for z in (1.75, -.4, -4.0, -4.3)]; c.box(.7, .8, .5, "yellow", at(8.2, 0, -2.0), .05); c.box(.22, .2, 3.6, "dark", at(7.0, 0, -.35, ry=.72), .03)
    h = Part("w_hang"); h.lathe([(.36, 0), (.54, 0), (.54, .22), (.36, .22)], "steel", at(0, .11, 0, ax="-y"), 24); h.box(.3, .3, .34, "dark", at(0, 0, .62), .04); [h.cyl(.06, .3, "steel", Matrix.Rotation(a, 4, "Y") @ at(0, 0, .14), 8) for a in (.5, pi / 2 + .5, pi + .5, 1.5 * pi + .5)]
    o = Part("hoop"); o.box(S, .62, .22, "dark", at(0, 0, .13), .05); o.box(S, .34, .3, "yellow", at(0, 0, .38), .06); o.box(S, .44, .08, "steel", at(0, 0, .55), .02); [o.loft([[(x - .17, -.16, .56), (x + .17, -.16, .56), (x + .17, .16, .56), (x - .17, .16, .56)], [(x - .03, -.03, .95), (x + .03, -.03, .95), (x + .03, .03, .95), (x - .03, .03, .95)]], "steel") for x in (-.96, -.48, 0, .48, .96)]; [o.lathe([(.12, -.3), (.2, -.3), (.2, .3), (.12, .3)], "steel", at(x, 0, .16, ax="y"), 14) for x in (-.8, .8)]
    og = Part("hoop__glow"); [og.box(S, .03, .12, "glow", at(0, f * .18, .4)) for f in (-1, 1)]; [og.box(.12, .12, .1, "glow", at(x, 0, .62)) for x in (-.72, -.24, .24, .72)]
    finish("wire", [j, w, c, h, o], [jg, og], 1024)
def chain():   # v12：8 の字の鎖と金具。長さの向き（鎖が進む向き）＝Y、外側＝+X。鎖の輪の真ん中が高さ 0
    l = Part("c_link"); R, th, st = .3, .115, .46; n = 5; P = [(st * 0 + R * C(a), st + R * SN(a)) for a in [pi * i / n for i in range(n + 1)]] + [(R * C(a), -st + R * SN(a)) for a in [pi + pi * i / n for i in range(n + 1)]]; m = len(P); rings = []   # 金属の丸棒を曲げた、長円の輪。輪の長さ 1.75、内のり 1.29
    for i in range(m): a, b = P[i - 1], P[(i + 1) % m]; tx, ty = b[0] - a[0], b[1] - a[1]; q = math.hypot(tx, ty); nx, ny = ty / q, -tx / q; rings.append([(P[i][0] + nx * th * C(v), P[i][1] + ny * th * C(v), th * SN(v)) for v in [2 * pi * (k + .5) / 6 for k in range(6)]])
    l.loft(rings + [rings[0]], "steel", cap=False); l.box(.1, .5, .13, "dark", at(0, 0, 0), .02)   # 真ん中の支え（錨の鎖と同じ）
    g = Part("c_gear"); g.lathe([(.35, -.17), (2.1, -.17), (2.2, -.1), (2.2, .1), (2.1, .17), (.35, .17)], "dark", n=40); g.lathe([(.2, -.42), (.62, -.42), (.7, -.34), (.7, .34), (.62, .42), (.2, .42)], "steel", n=28)
    for i in range(14): M = Matrix.Rotation(i * 2 * pi / 14, 4, "Z"); g.box(.78, .5, .3, "steel", M @ at(2.42, 0, 0), .07); i % 2 or g.box(1.1, .3, .52, "navy", M @ at(1.35, 0, 0), .06)
    g.bolts(7, .48, "dark", at(0, 0, .42), .06, .06)
    t = Part("c_rail"); t.box(.16, S, .5, "dark", at(-.52, 0, -.2), .04); t.box(.12, S, .34, "navy", at(.52, 0, -.34), .04); t.box(1.1, S, .1, "dark", at(0, 0, -.62), .02); t.box(.09, S, .06, "steel", at(-.52, 0, .08), .015)   # 鎖が通る溝。内側（-X）が床に付く
    for y in (-.9, .9): t.box(.3, .22, .12, "steel", at(0, y, -.53), .03); t.box(1.25, .2, .22, "navy", at(0, y, -.72), .04)
    b = Part("c_base"); b.box(1.0, 1.5, .34, "navy", at(0, 0, .16), .08); b.box(.84, 1.3, .16, "steel", at(0, 0, .38), .05); [b.box(.24, .34, .9, "dark", at(x, y, .62), .06) for x in (-.02,) for y in (-.62, .62)]; [b.box(1.12, .2, .22, "dark", at(0, y, -.04), .04) for y in (-.55, .55)]; b.bolts(4, .52, "steel", at(0, 0, .46), .05, .05, pi / 4)
    bg = Part("c_base__glow"); [bg.box(.07, .5, .05, "glow", at(x * .5, 0, .3)) for x in (-1, 1)]
    p = Part("c_mast"); p.box(.42, .42, 1.7, "dark", at(0, 0, .85), .08); [p.box(.5, .5, .12, "steel", at(0, 0, z), .03) for z in (.25, .8, 1.35)]; p.box(.22, .5, 1.3, "violet", at(-.16, 0, .9), .04)   # 高い棒を支える柱（伸びて出る）
    # 半マス分の腕。根もと（0,0,0）から -X（通路の内側）へ伸びる。低い方：軸の高さ .5、上の端 .95。高い方：下の端 1.42
    h = S / 2; k = Part("c_low"); X = at(0, 0, 0, ax="x") @ at(0, 0, -h); k.lathe([(.12, 0), (.24, 0), (.27, .04), (.27, h - .04), (.24, h), (.12, h)], "yellow", X, 16); k.lathe([(.27, h * .42), (.32, h * .44), (.32, h * .56), (.27, h * .58)], "dark", X, 16, False)
    for x in (-h * .25, -h * .75):
        for a in (0, pi / 2, pi, -pi / 2): k.loft([[(q * .13, r * .13, .24) for q, r in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(q * .015, r * .015, .47) for q, r in ((-1, -1), (1, -1), (1, 1), (-1, 1))]], "steel", at(x, 0, 0, rx=a))
    kg = Part("c_low__glow"); [kg.box(h * .3, .05, .08, "glow", at(x, y * .27, 0)) for x in (-h * .2, -h * .8) for y in (-1, 1)]
    u = Part("c_high"); u.box(h, .34, .5, "violet", at(-h / 2, 0, .62), .06); u.box(h, .5, .14, "dark", at(-h / 2, 0, .92), .04); u.box(h, .42, .12, "dark", at(-h / 2, 0, .34), .03); u.box(h, .16, .12, "steel", at(-h / 2, 0, 1.03), .02)
    for x in (-h * .17, -h * .5, -h * .83): u.prism([(x - .15, .3), (x + .15, .3), (x + .05, .02), (x - .05, .02)], .12, "steel", at(0, 0, 0, ax="-y"))
    ug = Part("c_high__glow"); [ug.box(h * .86, .04, .1, "glow", at(-h / 2, y * .19, .62)) for y in (-1, 1)]; [ug.prism([(x - .05, .1), (x + .05, .1), (x, -.02)], .14, "glow", at(0, 0, 0, ax="-y")) for x in (-h * .17, -h * .5, -h * .83)]
    # 見分ける板：大きな穴の形が 4 つ（丸・三角・四角・菱形）。立てた板（XZ の面）、真ん中が原点
    def plate(name, hole):
        q = Part(name); N = 48; O = []; I = []
        for i in range(N):
            a = 2 * pi * (i + .5) / N; o = 1.12 / max(abs(C(a)), abs(SN(a))); O.append((min(o, 1.36) * C(a), min(o, 1.36) * SN(a))); r = hole(a); I.append((r * C(a), r * SN(a)))
        for z, f in ((-.09, 1), (.09, -1)): q.add([(x, z, y) for x, y in O + I], [(i, (i + 1) % N, N + (i + 1) % N, N + i)[::f] for i in range(N)], "white")
        q.add([(x, z, y) for z in (-.09, .09) for x, y in O], [(i, (i + 1) % N, N + (i + 1) % N, N + i) for i in range(N)], "dark"); q.add([(x, z, y) for z in (-.09, .09) for x, y in I], [(i, (i + 1) % N, N + (i + 1) % N, N + i)[::-1] for i in range(N)], "dark"); return q
    def poly(L):   # 多角形の、向き a での縁までの長さ
        def f(a):
            dx, dy = C(a), SN(a); b = 9
            for (x, y), (z, w) in zip(L, L[1:] + L[:1]): ex, ey = z - x, w - y; d = dx * ey - dy * ex; t = (x * ey - y * ex) / d if abs(d) > 1e-6 else 9; s = (x * dy - y * dx) / d if abs(d) > 1e-6 else 9; b = t if t > 0 and -1e-6 <= s <= 1 + 1e-6 and t < b else b
            return b
        return f
    pl = [plate("c_p0", lambda a: .84), plate("c_p1", poly([(0, .98), (-.94, -.68), (.94, -.68)])), plate("c_p2", poly([(-.74, -.74), (.74, -.74), (.74, .74), (-.74, .74)])), plate("c_p3", poly([(0, 1.02), (-.8, 0), (0, -1.02), (.8, 0)]))]   # 穴の幅は 0.7 マス（遠くから形で見分ける）
    lg = Part("c_lug"); lg.box(.3, .5, 1.3, "dark", at(0, 0, 0), .07); [lg.box(.34, .52, .16, "steel", at(-.06, 0, z), .04) for z in (-.6, .6)]; [lg.box(.24, .14, .9, "steel", at(-.2, y, 0), .04) for y in (-.2, .2)]   # 閉じた印の留め具：板の縁を、外（+X）から挟む
    lgg = Part("c_lug__glow"); [lgg.box(.2, .03, .86, "glow", at(.02, y, 0)) for y in (-.26, .26)]
    w = Part("c_yoke"); w.box(S * 3 + .7, .3, .26, "navy", at(0, 0, -.35), .05); [w.box(.2, .5, .5, "dark", at(x, 0, -.35), .04) for x in (-2.6, 2.6)]; [w.box(.16, .24, .5, "dark", at(x, 0, -.1), .03) for x in (-.7, .7)]   # 左右の金具をつなぐ、床の下の梁
    r = Part("c_grate"); [r.box(S - .1, .12, .2, "dark", at(0, y * (S / 2 - .1), -.04), .025) for y in (-1, 1)]; [r.box(.12, S - .1, .2, "dark", at(x * (S / 2 - .1), 0, -.04), .025) for x in (-1, 1)]; [r.box(.05, S - .26, .15, "steel", at(x, 0, -.02), .012) for x in [(i - 2) * .44 for i in range(5)]]; r.box(S - .26, .045, .07, "dark", at(0, 0, -.07), .01)   # 真ん中の床：下を通る金具が見える格子
    o = Part("hoop"); o.box(S, .62, .22, "dark", at(0, 0, .13), .05); o.box(S, .34, .3, "yellow", at(0, 0, .38), .06); o.box(S, .44, .08, "steel", at(0, 0, .55), .02); [o.loft([[(x - .17, -.16, .56), (x + .17, -.16, .56), (x + .17, .16, .56), (x - .17, .16, .56)], [(x - .03, -.03, .95), (x + .03, -.03, .95), (x + .03, .03, .95), (x - .03, .03, .95)]], "steel") for x in (-.96, -.48, 0, .48, .96)]; [o.lathe([(.12, -.3), (.2, -.3), (.2, .3), (.12, .3)], "steel", at(x, 0, .16, ax="y"), 14) for x in (-.8, .8)]
    og = Part("hoop__glow"); [og.box(S, .03, .12, "glow", at(0, f * .18, .4)) for f in (-1, 1)]; [og.box(.12, .12, .1, "glow", at(x, 0, .62)) for x in (-.72, -.24, .24, .72)]
    finish("chain", [l, g, t, b, p, k, u, *pl, lg, w, r, o], [bg, kg, ug, lgg, og], 1024)
def plate():   # v12 月の工場：床板。上＝粉の塗装と磨いた縁、間＝黒いゴム、下＝受け金具。対角の 2 か所だけ留め具。踏む高さは tile と同じ
    p = Part("m_tile"); Q = lambda a, c, z: [(a - c, -a, z), (a, -a + c, z), (a, a - c, z), (a - c, a, z), (-a + c, a, z), (-a, a - c, z), (-a, -a + c, z), (-a + c, -a, z)]
    p.loft([Q(1.13, .108, -.5), Q(1.152, .108, -.46), Q(1.152, .108, -.24), Q(1.12, .1, -.22)], "cast"); p.loft([Q(1.08, .1, -.24), Q(1.08, .1, -.06)], "rubber", cap=False); p.loft([Q(1.12, .1, -.08), Q(1.152, .108, -.06), Q(1.152, .108, .015), Q(1.138, .104, .042), Q(1.105, .098, .056), Q(1.075, .094, .056)], "edge", cap=False)
    p.loft([Q(1.075, .094, .056), Q(1.068, .092, .046), Q(.945, .08, .046), Q(.935, .078, .036), Q(.92, .076, .036)], "powder", cap=False); p.loft([Q(.92, .076, .036), Q(.905, .074, .05), Q(.01, .001, .05)], "grip")
    for q in (-1, 1): M = at(q * .77, q * .77, .05, rz=pi / 4); p.box(.44, .25, .02, "rubber", M, .05); p.box(.34, .15, .03, "edge", M, .04); p.cyl(.05, .012, "edge", at(q * .8, -q * .8, .048), 10)
    g = Part("m_tile__glow"); [g.box(.34, .03, .012, "glow", at(0, q * 1.006, .052)) for q in (-1, 1)]; [g.box(.03, .34, .012, "glow", at(q * 1.006, 0, .052)) for q in (-1, 1)]; finish("plate", [p], [g], 1024)
def rail():   # v12 月の工場：車両（3×7 マス）・橋脚・月の骨組みの梁
    c = Part("m_car"); W, L = S * 3, S * 7
    for x in (-1, 1):
        X = x * (W / 2 + .02); c.box(.3, L + .06, .22, "edge", at(X, 0, -.17), .06); c.box(.24, L, 1.3, "cast", at(X - x * .06, 0, -.86), .05)
        for y in (-5.62, 0, 5.62):   # 厚い白い装甲。間に奥まった黒いすき間。前後の 2 枚は下を短くして、台車を見せる
            lo = -1.36 if y == 0 else -1.02; c.prism([(-2.42, -.34), (2.42, -.34), (2.5, -.42), (2.5, lo + .3), (2.2, lo), (-2.2, lo), (-2.5, lo + .3), (-2.5, -.42)], .3, "shell", at(X + x * .1, y, 0, ax="z") @ Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))); c.box(.34, .05, .8, "rubber", at(X + x * .1, y + 1.15, -.8)); c.box(.36, .5, .1, "edge", at(X + x * .1, y - 1.5, lo + .2), .02); [c.cyl(.05, .03, "edge", at(X + x * .25, y + q, -.52, ax="x" if x > 0 else "x"), 8) for q in (-2.2, 2.2)]
        for y in (-2.81, 2.81): c.box(.3, .5, .95, "cast", at(X, y, -.8), .05); [c.lathe([(.07, -.42), (.07, .42)], "edge", at(X + x * .16, y + q, -.8), 10) for q in (-.12, .12)]
        for y in (-6.3, -4.6, 4.6, 6.3): c.lathe([(.12, -.24), (.46, -.24), (.58, -.18), (.58, -.1), (.5, -.04), (.5, .1), (.4, .12), (.34, .04), (.2, .04), (.17, .16), (.08, .18)], "edge", at(x * 3.52, y, -1.52, ax="x") @ Matrix.Rotation(0 if x > 0 else pi, 4, "X"), 24)
        for y in (-5.45, 5.45): c.box(.24, 2.5, .3, "cast", at(x * 3.6, y, -1.56), .07); [c.lathe([(.13, 0), (.15, .04), (.15, .1), (.13, .14)], "edge", at(x * 3.68, y + q, -1.46 + k * .13), 12, False) for q in (-.52, .52) for k in range(3)]
    for y in (-1, 1):
        Y = y * (L / 2 + .03); c.box(W + .2, .3, 1.35, "cast", at(0, Y, -.83), .06); [c.box(2.1, .22, .8, "shell", at(x * 2.35, Y + y * .12, -.72), .1) for x in (-1, 1)]; c.box(W + .3, .34, .2, "edge", at(0, Y, -.17), .05); c.box(1.5, .5, .6, "cast", at(0, y * (L / 2 + .16), -1.2), .08); c.box(.5, .9, .42, "edge", at(0, y * (L / 2 + .6), -1.32), .08); c.box(.95, .3, .6, "cast", at(.12, y * (L / 2 + 1.0), -1.32), .09); [c.box(.2, .3, .9, "rubber", at(x * 1.05, Y + y * .1, -.75), .04) for x in (-1, 1)]
    for y in (-5.45, 5.45): c.box(W + .7, 1.0, .46, "cast", at(0, y, -1.3), .1); [c.box(.7, 1.1, .5, "shell", at(x * 1.8, y, -1.3), .08) for x in (-1, 1)]   # 左右の台車をつなぐ、太い梁
    for y in range(-3, 4): c.box(W, .3, .3, "cast", at(0, y * S + S / 2, -.62), .04)
    c.box(W - .2, L - .2, .12, "rubber", at(0, 0, -1.4))
    p = Part("m_pier"); p.box(58, 2.0, 1.1, "cast", at(0, 0, -.55), .25); p.box(56, 1.5, .5, "cast", at(0, 0, -1.3), .1)   # 線路を受ける横の梁と、外へ張り出す 2 本の脚
    for x in (-1, 1): p.loft([[(x * 30 + a * 1.4, b * 1.5, .4) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(x * 31 + a * 1.7, b * 1.8, -14) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(x * 33 + a * 2.6, b * 2.6, -60) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]], "cast"); p.box(3.6, 3.8, 1.2, "shell", at(x * 30, 0, .7), .3); p.box(.5, 1.7, 9, "cast", at(x * 25.6, 0, -4.4, ry=x * .75), .1); [p.box(3.9, 4.1, .5, "edge", at(x * (31 + k * .5), 0, -9 - k * 9), .1) for k in range(4)]
    [p.box(1.1, 2.1, 1.3, "edge", at((k - 2) * S * 4 + q * 3.78, 0, -.3), .1) for k in range(5) for q in (-1, 1)]
    b = Part("m_truss"); b.box(1, .5, .12, "cast", at(0, 0, .5)); b.box(1, .5, .12, "cast", at(0, 0, -.5)); b.box(1, .14, 1, "cast")   # 長さ 1 の梁（伸ばして使う）
    finish("train12", [c, p, b], [], 1024)
names = sys.argv[sys.argv.index("--") + 1:] or ["drill", "hatch", "roller", "sled", "saw", "hammer", "spears", "tile", "props", "robot", "wall", "sweeper", "slab", "ball", "crest", "core", "yard", "power", "works", "rails", "haul", "gates", "claw", "horn", "wire", "chain", "plate", "rail"]
for n in names: reset(); globals()[n]()
