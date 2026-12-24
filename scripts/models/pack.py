# 焼いた絵を webp に縮めて、ゲームの置き場へ写す（v4 で作った物は proto3d/v4/assets にあり、v5 からも読む）
import sys, glob, os, shutil
from PIL import Image
S, D = ".codex_tmp/bake", os.environ.get("GD_DST", "proto3d/v5/assets"); os.makedirs(D, exist_ok=True)
for f in glob.glob(S + "/*.png"):
    n = os.path.basename(f)[:-4]
    if len(sys.argv) < 2 or n.rsplit("_", 1)[0] in sys.argv[1:]: Image.open(f).convert("RGB").save(f"{D}/{n}.webp", quality=88 if n.endswith("_n") else 80, method=6)
for f in glob.glob(S + "/*.glb"):
    if len(sys.argv) < 2 or os.path.basename(f)[:-4] in sys.argv[1:]: shutil.copy(f, D)
print("合計 KB", sum(os.path.getsize(f"{D}/{f}") for f in os.listdir(D)) // 1024)
