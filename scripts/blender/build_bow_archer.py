"""Volt Bow in co-op: the hooded robot that is the other player, and the second brazier (archer_parts.py).

    python scripts/blender/build_bow_archer.py [archer] [brazier]
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402, F401 - before bmesh: the pip version of Blender needs it
import archer_parts  # noqa: E402
from hard_surface_kit import MODELS, finish, reset  # noqa: E402

SIZES = {"archer": 1024, "brazier": 512}

for name in sys.argv[1:] or SIZES:
    reset()
    getattr(archer_parts, name)()
    finish(MODELS / "volt-bow" / f"{name}.glb", SIZES[name])
