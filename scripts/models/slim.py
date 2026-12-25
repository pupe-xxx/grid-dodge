# glb を軽くする：法線を 8 ビット、写真を貼る場所（UV）を 16 ビットに。面の並びは 16 ビットで足りる時だけ。位置は変えない（ゲームの側が拡大縮小を読まないため）
# 使い方：python scripts/models/slim.py <出力の置き場> <glb…>
import sys, json, struct, os
import numpy as np
T = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; N = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}
def slim(src, dst):
    b = open(src, "rb").read(); n = struct.unpack_from("<I", b, 12)[0]; g = json.loads(b[20:20 + n]); B = b[28 + n:]; use = {}
    for m in g["meshes"]:
        for p in m["primitives"]:
            use[p["indices"]] = "i"
            for k, a in p["attributes"].items(): use[a] = k
    out, views = bytearray(), []
    for i, a in enumerate(g["accessors"]):
        v = g["bufferViews"][a["bufferView"]]; c = N[a["type"]]; t = T[a["componentType"]]; assert not v.get("byteStride") or v["byteStride"] == c * t().itemsize
        x = np.frombuffer(B, t, a["count"] * c, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, c); k = use.get(i); q = {"buffer": 0}
        if k == "NORMAL" and t is np.float32: x = np.pad(np.round(np.clip(x, -1, 1) * 127).astype(np.int8), ((0, 0), (0, 1))); a.update(componentType=5120, normalized=True); q["byteStride"] = 4; a.pop("min", 0); a.pop("max", 0)
        elif k and k.startswith("TEXCOORD") and t is np.float32 and x.min() >= 0 and x.max() <= 1: x = np.round(x * 65535).astype(np.uint16); a.update(componentType=5123, normalized=True); q["byteStride"] = 4; a.pop("min", 0); a.pop("max", 0)
        elif k == "i" and t is np.uint32 and x.max() < 65535: x = x.astype(np.uint16); a["componentType"] = 5123
        while len(out) % 4: out.append(0)
        d = x.tobytes(); q.update(byteOffset=len(out), byteLength=len(d)); "target" in v and q.update(target=v["target"]); a["bufferView"] = len(views); a.pop("byteOffset", 0); views.append(q); out += d
    while len(out) % 4: out.append(0)
    g["bufferViews"] = views; g["buffers"] = [{"byteLength": len(out)}]; e = "KHR_mesh_quantization"
    for k in ("extensionsUsed", "extensionsRequired"): g[k] = sorted({*g.get(k, []), e})
    j = json.dumps(g, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4); open(dst, "wb").write(struct.pack("<4sII", b"glTF", 2, 28 + len(j) + len(out)) + struct.pack("<I4s", len(j), b"JSON") + j + struct.pack("<I4s", len(out), b"BIN\0") + out); return len(b), os.path.getsize(dst)
D = sys.argv[1]; os.makedirs(D, exist_ok=True); a = b = 0
for f in sys.argv[2:]: x, y = slim(f, os.path.join(D, os.path.basename(f))); a += x; b += y; print(os.path.basename(f), x // 1024, "→", y // 1024)
print("合計 KB", a // 1024, "→", b // 1024)
