#!/bin/sh
# 障害物などの形を作り直す：sh scripts/models/build.sh [drill saw …]。写真は ambientCG（CC0）の Metal046B・Metal062C・PaintedMetal004 を .codex_tmp/tex に置く
cd "$(dirname "$0")/../.." && export GD_TEX="$PWD/.codex_tmp/tex" GD_OUT="$PWD/.codex_tmp/bake" && command -v cygpath >/dev/null && export GD_TEX="$(cygpath -m "$GD_TEX")" GD_OUT="$(cygpath -m "$GD_OUT")"
"${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.2/blender.exe}" -b --factory-startup -P scripts/models/models.py -- "$@" 2>&1 | grep -E "済|Error|Traceback|File|GPU" ; python scripts/models/pack.py "$@"
