"""Validate public/models/room_night.glb and room_day.glb: required node names, pop_ props, triangle budget, file size,
and that both files share the same nodes (names + order) and geometry (accessor counts) — only baked images may differ.

Run: blender --background --python blender/check_glb.py
Exits with code 1 on failure.
"""
import json
import os
import struct
import sys

import bpy

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GLBS = {m: os.path.join(ROOT, "public", "models", f"room_{m}.glb") for m in ("night", "day")}
REQUIRED = ["laptop_screen", "book_career", "book_company", "book_personal", "book_about"]
MIN_POPS, MAX_POPS = 5, 9
MAX_TRIS = 150_000
MAX_BYTES = 15 * 1024 * 1024


def fail(msg):
    print(f"CHECK FAIL: {msg}")
    sys.exit(1)


def gltf_json(path):
    with open(path, "rb") as f:
        f.seek(12)  # glb header
        length, kind = struct.unpack("<II", f.read(8))
        if kind != 0x4E4F534A:
            fail(f"{path}: first chunk is not JSON")
        return json.loads(f.read(length))


docs = {}
for mode, glb in GLBS.items():
    if not os.path.exists(glb):
        fail(f"missing {glb}")
    size = os.path.getsize(glb)
    if size > MAX_BYTES:
        fail(f"{mode}: glb is {size / 1e6:.1f}MB > {MAX_BYTES / 1e6:.0f}MB")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb)
    names = {o.name for o in bpy.data.objects}
    missing = [n for n in REQUIRED if n not in names]
    if missing:
        fail(f"{mode}: missing nodes {missing}; have {sorted(names)}")
    tris = 0
    for o in bpy.data.objects:
        if o.type == "MESH":
            o.data.calc_loop_triangles()
            tris += len(o.data.loop_triangles)
    if tris > MAX_TRIS:
        fail(f"{mode}: {tris} triangles > {MAX_TRIS}")

    doc = gltf_json(glb)
    pops = [n["name"] for n in doc["nodes"] if n.get("name", "").startswith("pop_")]
    if not MIN_POPS <= len(pops) <= MAX_POPS:
        fail(f"{mode}: {len(pops)} pop_ nodes, expected {MIN_POPS}-{MAX_POPS}: {pops}")
    for n in doc["nodes"]:
        if n.get("name", "").startswith("pop_") and ("mesh" not in n or n.get("children")):
            fail(f"{mode}: {n['name']} must be a single top-level mesh node")
    docs[mode] = doc
    print(f"CHECK PASS {mode}: {len(names)} nodes, {len(pops)} pop_, {tris} triangles, {size / 1e6:.2f}MB")

night, day = docs["night"], docs["day"]
if [n.get("name") for n in night["nodes"]] != [n.get("name") for n in day["nodes"]]:
    fail("night/day node names or order differ")
if [(a["count"], a["type"], a.get("min"), a.get("max")) for a in night["accessors"]] != \
        [(a["count"], a["type"], a.get("min"), a.get("max")) for a in day["accessors"]]:
    fail("night/day geometry (accessors) differ")
print("CHECK PASS: night/day share identical nodes and geometry")
