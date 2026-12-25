# Blender で部品を組み、実物の写真の表面を 1 枚の絵に焼き付けるための道具（grid-dodge 3D 試作 v4）
# 長さ：1 マス＝2.4。Blender の -Y が、ゲームで進む向き（glTF の +Z）
import bpy, bmesh, math, os
from mathutils import Matrix, Vector
TEX = os.environ["GD_TEX"]; OUT = os.environ["GD_OUT"]; pi = math.pi
AX = {"z": Matrix(), "y": Matrix.Rotation(-pi / 2, 4, "X"), "x": Matrix.Rotation(pi / 2, 4, "Y"), "-y": Matrix.Rotation(pi / 2, 4, "X"), "-z": Matrix.Rotation(pi, 4, "X")}   # 部品の +Z をどこへ向けるか
def at(x=0, y=0, z=0, ax="z", rx=0, ry=0, rz=0): return Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, "Z") @ Matrix.Rotation(ry, 4, "Y") @ Matrix.Rotation(rx, 4, "X") @ AX[ax]
class Part:
    def __init__(s, name, pos=(0, 0, 0)): s.name, s.pos, s.bm, s.mats = name, Vector(pos), bmesh.new(), []
    def mi(s, m):
        if m not in s.mats: s.mats.append(m)
        return s.mats.index(m)
    def add(s, verts, faces, mat, M=Matrix()):
        k = s.mi(mat); V = [s.bm.verts.new(M @ Vector(v) - s.pos) for v in verts]
        for f in faces:
            try: s.bm.faces.new([V[i] for i in f]).material_index = k
            except ValueError: pass
        return s
    def loft(s, rings, mat, M=Matrix(), cap=True):   # 同じ数の点の輪をつなぐ
        n = len(rings[0]); V = [p for r in rings for p in r]; F = [(a * n + i, a * n + (i + 1) % n, (a + 1) * n + (i + 1) % n, (a + 1) * n + i) for a in range(len(rings) - 1) for i in range(n)]
        if cap: F += [tuple(range(n))[::-1], tuple(range((len(rings) - 1) * n, len(rings) * n))]
        return s.add(V, F, mat, M)
    def lathe(s, prof, mat, M=Matrix(), n=24, cap=True): return s.loft([[(r * math.cos(2 * pi * (i + .5) / n), r * math.sin(2 * pi * (i + .5) / n), z) for i in range(n)] for r, z in prof], mat, M, cap)
    def cyl(s, r, h, mat, M=Matrix(), n=20, ch=0.0, r2=None):
        r2 = r if r2 is None else r2; return s.lathe([(r - ch, 0), (r, ch), (r2, h - ch), (r2 - ch, h)] if ch else [(r, 0), (r2, h)], mat, M, n)
    def box(s, sx, sy, sz, mat, M=Matrix(), ch=0.0, top=1.0):   # 真ん中が原点。ch＝角の面取り、top＝上の面の縮み
        def ring(k, z, c): a, b = sx / 2 * k, sy / 2 * k; return [(a - c, -b, z), (a, -b + c, z), (a, b - c, z), (a - c, b, z), (-a + c, b, z), (-a, b - c, z), (-a, -b + c, z), (-a + c, -b, z)] if c else [(a, -b, z), (a, b, z), (-a, b, z), (-a, -b, z)]
        h = sz / 2
        if not ch: return s.loft([ring(1, -h, 0), ring(top, h, 0)], mat, M)
        q = lambda k: k * (1 - 2 * ch / min(sx, sy)); return s.loft([ring(q(1), -h, ch * .7), ring(1, -h + ch, ch), ring(top, h - ch, ch), ring(q(top), h, ch * .7)], mat, M)
    def prism(s, poly, h, mat, M=Matrix()): return s.loft([[(x, y, -h / 2) for x, y in poly], [(x, y, h / 2) for x, y in poly]], mat, M)
    def bolts(s, n, r, mat, M=Matrix(), br=.045, bh=.04, off=0):
        for i in range(n): a = 2 * pi * i / n + off; s.cyl(br, bh, mat, M @ Matrix.Translation((r * math.cos(a), r * math.sin(a), 0)), 6)
        return s
    def obj(s):
        bmesh.ops.recalc_face_normals(s.bm, faces=s.bm.faces); me = bpy.data.meshes.new(s.name); s.bm.to_mesh(me); s.bm.free(); o = bpy.data.objects.new(s.name, me); o.location = s.pos; bpy.context.collection.objects.link(o)
        for m in s.mats: me.materials.append(material(m))
        for p in me.polygons: p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(38 if s.name.split("_")[0] in ("head", "torso", "arm", "fore", "thigh", "shin") else 28)); return o   # 段の浅い板は、大きい角度だと全体が盛り上がって見える
# ---- 表面：写真の色・ざらつき・凹凸に、角のこすれと、すき間の汚れを足す
PAINT = {"white": (.6, .65, .7), "red": (.62, .035, .05), "yellow": (.86, .5, .02), "orange": (.8, .2, .02), "violet": (.24, .1, .62), "navy": (.03, .07, .14), "green": (.05, .5, .25)}
MOON = {"powder": ("PaintedMetal004", (.15, .156, .17), 0, .58, .72), "grip": ("Metal046B", (.125, .131, .143), 0, .62, .76), "edge": ("Metal062C", (.62, .635, .66), 1, .3, .44), "rubber": ("Metal046B", (.018, .018, .02), 0, .76, .9), "shell": ("PaintedMetal004", (.66, .655, .63), 0, .42, .58), "cast": ("Metal046B", (.07, .073, .08), .4, .55, .75)}   # 粉の塗装・滑り止めの面・磨いた縁・ゴム・白い装甲・鋳物
IMG = {}
def img(a, k, data=True):
    f = f"{TEX}/{a}/{a}_1K-JPG_{k}.jpg"
    if f not in IMG: IMG[f] = bpy.data.images.load(f); IMG[f].colorspace_settings.name = "Non-Color" if data else "sRGB"
    return IMG[f]
def material(name):
    if name in bpy.data.materials: return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    if name.startswith("glow"): return m   # 光る所は焼かず、ゲームの側で光らせる
    m.use_nodes = True; T = m.node_tree; N, L = T.nodes, T.links; N.clear()
    def nd(t, **k):
        q = N.new(t)
        for a, v in k.items(): setattr(q, a, v)
        return q
    def math_(op, a, b=0.0, c=0.0, clamp=True):
        q = nd("ShaderNodeMath", operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)):
            if hasattr(v, "node"): L.new(v, q.inputs[i])
            else: q.inputs[i].default_value = v
        return q.outputs[0]
    def mix(f, a, b):
        q = nd("ShaderNodeMix", data_type="RGBA"); S = [s for s in q.inputs if s.type == "RGBA"]
        for s, v in ((q.inputs[0], f), (S[0], a), (S[1], b)):
            if hasattr(v, "node"): L.new(v, s)
            else: s.default_value = (*v, 1) if isinstance(v, tuple) else v
        return next(o for o in q.outputs if o.type == "RGBA")
    out = nd("ShaderNodeOutputMaterial"); co = nd("ShaderNodeTexCoord").outputs["Object"]; geo = nd("ShaderNodeNewGeometry")
    def ph(a, k, sc=.55, data=True):
        p = nd("ShaderNodeMapping"); p.inputs["Scale"].default_value = (sc,) * 3; L.new(co, p.inputs[0]); q = nd("ShaderNodeTexImage", image=img(a, k, data), projection="BOX", projection_blend=.25); L.new(p.outputs[0], q.inputs[0]); return q.outputs[0]
    paint = name in PAINT or name == "hazard"; base = "PaintedMetal004" if paint else "Metal062C" if name == "steel" else "Metal046B"
    bev = nd("ShaderNodeBevel", samples=8); bev.inputs["Radius"].default_value = .035; dot = nd("ShaderNodeVectorMath", operation="DOT_PRODUCT"); L.new(bev.outputs[0], dot.inputs[0]); L.new(geo.outputs["Normal"], dot.inputs[1])
    ns = nd("ShaderNodeTexNoise"); ns.inputs["Scale"].default_value = 9; ns.inputs["Detail"].default_value = 6; L.new(co, ns.inputs["Vector"])
    edge = math_("MULTIPLY", math_("SUBTRACT", 1.0, dot.outputs["Value"]), 9.0); wear = math_("MULTIPLY", math_("SUBTRACT", math_("ADD", edge, math_("MULTIPLY", ns.outputs[0], .9)), .95), 5.0)   # 角ほど、まだらに地の金属が出る
    ao = nd("ShaderNodeAmbientOcclusion", samples=16); ao.inputs["Distance"].default_value = .45; dirt = math_("POWER", ao.outputs["AO"], 1.5)
    rough = ph(base, "Roughness"); steel = ph("Metal062C", "Color", data=False)
    if name in MOON:   # 傷は角とくぼみだけ。広い面は静かに
        b2, c, mt, lo, hi = MOON[name]; r3 = ph(b2, "Roughness"); w2 = math_("MULTIPLY", wear, 0.0 if name == "rubber" else .55); col = mix(w2, mix(.12, tuple(c), ph(b2, "Color", data=False)) if mt < 1 else mix(.3, tuple(c), steel), (.5, .51, .53)); metal = math_("MAXIMUM", float(mt), w2); ro = math_("ADD", math_("MULTIPLY", r3, hi - lo), lo); base = b2
    elif paint:
        chip = math_("MULTIPLY", ph(base, "Metalness"), .8); bare = math_("MAXIMUM", chip, wear); c = PAINT.get(name)
        if name == "hazard":
            w = nd("ShaderNodeSeparateXYZ"); L.new(co, w.inputs[0]); s = math_("ADD", w.outputs[0], math_("ADD", w.outputs[2], w.outputs[1], clamp=False), clamp=False); c = mix(math_("GREATER_THAN", math_("FRACT", math_("MULTIPLY", s, 2.4, clamp=False)), .5), PAINT["yellow"], (.012, .013, .016))
        col = mix(bare, c, mix(.35, steel, (.05, .05, .055))); metal = bare; ro = math_("ADD", math_("MULTIPLY", rough, .6), .2)
    elif name == "steel": col = mix(math_("MULTIPLY", wear, .6), mix(.15, steel, (.3, .32, .36)), (.75, .78, .82)); metal = math_("ADD", 1.0); ro = math_("SUBTRACT", math_("ADD", math_("MULTIPLY", rough, .8), .06), math_("MULTIPLY", wear, .12))
    else: col = mix(math_("MULTIPLY", wear, .8), mix(.45, ph(base, "Color", data=False), (.1, .125, .16)), (.55, .58, .63)); metal = math_("ADD", .92); ro = math_("SUBTRACT", math_("ADD", math_("MULTIPLY", rough, .75), .14), math_("MULTIPLY", wear, .15))
    col = mix(dirt, mix(.75, col, (.012, .012, .014)), col); orm = nd("ShaderNodeCombineColor"); L.new(ao.outputs["AO"], orm.inputs[0]); L.new(ro, orm.inputs[1]); L.new(metal, orm.inputs[2])
    bp = nd("ShaderNodeBump"); bp.inputs["Strength"].default_value = .35; bp.inputs["Distance"].default_value = .012; L.new(ph(base, "Displacement"), bp.inputs["Height"]); L.new(bev.outputs[0], bp.inputs["Normal"]); bs = nd("ShaderNodeBsdfPrincipled"); L.new(bp.outputs[0], bs.inputs["Normal"])
    for k, s in (("c", col), ("o", orm.outputs[0])): e = nd("ShaderNodeEmission", name="P_" + k); L.new(s, e.inputs[0])
    bs.name = "P_n"; out.name = "OUT"; nd("ShaderNodeTexImage", name="BAKE"); return m
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); IMG.clear(); sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.samples = int(os.environ.get("GD_SPP", 24)); sc.cycles.use_denoising = False
    try:
        P = bpy.context.preferences.addons["cycles"].preferences; P.compute_device_type = "OPTIX"; P.get_devices()
        for d in P.devices: d.use = d.type == "OPTIX"
        sc.cycles.device = "GPU"
    except Exception as e: print("GPU なし", e)
def finish(name, parts, glows=(), size=1024):
    O = [p.obj() for p in parts]; vl = bpy.context.view_layer
    for o in O: o.select_set(True)
    vl.objects.active = O[0]
    for o in O: o.data.uv_layers.new(name="UVMap")
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0, area_weight=.3); bpy.ops.uv.select_all(action="SELECT"); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(rotate=True, margin_method="FRACTION", margin=3 / size); bpy.ops.object.mode_set(mode="OBJECT")
    for k in "con":
        I = bpy.data.images.new(f"{name}_{k}", size, size); I.colorspace_settings.name = "sRGB" if k == "c" else "Non-Color"
        for m in {s for o in O for s in o.data.materials}: T = m.node_tree; T.links.new(T.nodes["P_" + k].outputs[0], T.nodes["OUT"].inputs[0]); T.nodes["BAKE"].image = I; T.nodes.active = T.nodes["BAKE"]
        for i, o in enumerate(O):
            for q in O: q.select_set(q is o); q.hide_render = q is not o   # 動く部品どうしの影は焼かない
            vl.objects.active = o; bpy.ops.object.bake(type="NORMAL" if k == "n" else "EMIT", margin=6, use_clear=i == 0)
        I.filepath_raw = f"{OUT}/{name}_{k}.png"; I.file_format = "PNG"; I.save()
    for o in O: o.data.materials.clear(); o.data.materials.append(bpy.data.materials.get("baked") or bpy.data.materials.new("baked")); o.hide_render = False
    for g in glows: o = g.obj(); [p for p in O if p.name == g.name.split("__")[0]] and setattr(o, "parent", next(p for p in O if p.name == g.name.split("__")[0]))
    for o in bpy.context.collection.objects:
        if o.parent: o.location = o.location - o.parent.location
    bpy.ops.object.select_all(action="SELECT"); bpy.ops.export_scene.gltf(filepath=f"{OUT}/{name}.glb", export_format="GLB", export_materials="EXPORT", export_image_format="NONE", export_yup=True, export_apply=True)
    print("済", name, sum(len(o.data.loop_triangles) or len(o.data.polygons) for o in bpy.context.collection.objects), flush=True)
