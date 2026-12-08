"""Build the cosy diorama developer room, bake night + day lighting, export public/models/room_{night,day}.glb.

Run: blender --background --python blender/build_room.py -- [--preview] [--size 2048] [--samples 64]
  --preview  render blender/preview_night.png and preview_day.png with live Cycles lighting and stop (no bake/export).

Both GLBs share the exact same objects, node order, geometry and UVs; only the baked images differ.
Blender is Z-up; glTF export converts to Y-up: Blender (x, y, z) -> glTF (x, z, -y).
CAMERA_POS / LOOK_AT below are in glTF/three.js coordinates and must match lib/sceneConstants.ts.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_GLB = os.path.join(ROOT, "public", "models", "room_{}.glb")
OUT_PREVIEW = os.path.join(ROOT, "blender", "preview_{}.png")
FONT_PATH = r"C:\Windows\Fonts\malgun.ttf"  # Hangul-capable; Blender's default font has no Korean glyphs

CAMERA_POS = (3.4, 4.6, 5.2)  # three.js coords: outside the open front-right corner, looking down at the room
LOOK_AT = (-0.65, 1.0, 0.1)

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
PREVIEW = "--preview" in argv
BAKE_SIZE = int(argv[argv.index("--size") + 1]) if "--size" in argv else 2048
SAMPLES = int(argv[argv.index("--samples") + 1]) if "--samples" in argv else 64
MODES = ("night", "day")


def to_blender(p):
    x, y, z = p
    return Vector((x, -z, y))


# ---------- helpers ----------

def mat(name, color, rough=0.7, emit=None, emit_strength=0.0, metallic=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metallic
    if emit:
        bsdf.inputs["Emission Color"].default_value = (*emit, 1)
        bsdf.inputs["Emission Strength"].default_value = emit_strength
    return m


def box(name, size, loc, material, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        mod = o.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2
        bpy.ops.object.modifier_apply(modifier=mod.name)
    o.data.materials.append(material)
    return o


def cyl(name, r, depth, loc, material, verts=24, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.data.materials.append(material)
    return o


def cone(name, r1, r2, depth, loc, material, verts=32, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.data.materials.append(material)
    return o


def blob(name, r, loc, scale, material, seg=12, rings=8):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=r, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    o.data.materials.append(material)
    bpy.ops.object.shade_smooth()
    return o


def text(name, body, size, loc, rot, material, align="CENTER"):
    curve = bpy.data.curves.new(name, "FONT")
    curve.body = body
    curve.size = size
    curve.align_x = align
    curve.align_y = "CENTER"
    curve.extrude = 0.0006
    if os.path.exists(FONT_PATH):
        curve.font = bpy.data.fonts.load(FONT_PATH, check_existing=True)
    o = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = rot
    o.data.materials.append(material)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.convert(target="MESH")
    o.select_set(False)
    return o


def join(name, objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.active_object
    o.name = name
    bpy.ops.object.select_all(action="DESELECT")
    return o


def pop(name, objs):
    """Join into one top-level `pop_<name>` mesh with its origin at the bottom-centre, so the web can bounce it from its base."""
    o = join(f"pop_{name}", objs)
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    pts = [o.matrix_world @ Vector(c) for c in o.bound_box]
    scene.cursor.location = ((min(p.x for p in pts) + max(p.x for p in pts)) / 2,
                             (min(p.y for p in pts) + max(p.y for p in pts)) / 2, min(p.z for p in pts))
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    o.select_set(False)
    props.append(o)
    return o


# ---------- scene ----------

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# Warm pastel palette (linear values; Standard view transform encodes to sRGB).
M = {
    "floor": mat("floor", (0.62, 0.40, 0.24), 0.6),
    "slab": mat("slab", (0.86, 0.48, 0.36), 0.8),  # peach slab edge
    "wall": mat("wall", (0.88, 0.78, 0.62), 0.9),  # cream
    "wall2": mat("wall2", (0.90, 0.68, 0.56), 0.9),  # soft peach
    "trim": mat("trim", (0.42, 0.56, 0.40), 0.6),  # sage
    "wood": mat("wood", (0.66, 0.42, 0.24), 0.5),
    "wood_dark": mat("wood_dark", (0.42, 0.26, 0.15), 0.5),
    "metal": mat("metal", (0.78, 0.79, 0.81), 0.3, metallic=0.8),
    "metal_dark": mat("metal_dark", (0.20, 0.22, 0.26), 0.4, metallic=0.4),
    "screen": mat("screen", (0.02, 0.03, 0.06), 0.2, emit=(0.25, 0.4, 0.9), emit_strength=0.5),
    "keys": mat("keys", (0.05, 0.05, 0.06), 0.6),
    "shade": mat("shade", (0.95, 0.85, 0.65), 0.8),
    "bulb": mat("bulb", (1, 1, 1), 0.5),
    "mug": mat("mug", (0.92, 0.88, 0.80), 0.4),
    "mug_band": mat("mug_band", (0.40, 0.55, 0.78), 0.5),
    "coffee": mat("coffee", (0.12, 0.06, 0.03), 0.2),
    "pot": mat("pot", (0.86, 0.46, 0.32), 0.8),
    "leaf": mat("leaf", (0.24, 0.50, 0.26), 0.7),
    "postit": mat("postit", (0.98, 0.80, 0.55), 0.9),
    "ink": mat("ink", (0.08, 0.08, 0.10), 0.9),
    "gold": mat("gold", (0.85, 0.70, 0.35), 0.4, metallic=0.6),
    "label_light": mat("label_light", (0.98, 0.95, 0.86), 0.6),
    "label_dark": mat("label_dark", (0.10, 0.07, 0.05), 0.6),
    "sky": mat("sky", (0, 0, 0), 1.0),
    "star": mat("star", (1, 1, 1), 1.0),
    "moon": mat("moon", (1, 1, 1), 1.0),
    "cloud": mat("cloud", (1, 1, 1), 1.0),
    "rug": mat("rug", (0.45, 0.58, 0.78), 1.0),  # dusty blue
    "rug_ring": mat("rug_ring", (0.92, 0.86, 0.74), 1.0),
    "frame": mat("frame", (0.92, 0.88, 0.80), 0.6),
    "poster": mat("poster", (0.42, 0.56, 0.74), 0.9),
    "poster_sun": mat("poster_sun", (0.95, 0.62, 0.45), 0.9),
    "poster_hill": mat("poster_hill", (0.50, 0.66, 0.48), 0.9),
    "clock": mat("clock", (0.50, 0.64, 0.48), 0.5),
    "clock_face": mat("clock_face", (0.96, 0.93, 0.85), 0.6),
    "cat": mat("cat", (0.95, 0.58, 0.30), 0.9),
    "cat_light": mat("cat_light", (0.98, 0.92, 0.82), 0.9),
    "nose": mat("nose", (0.95, 0.50, 0.55), 0.7),
    "wire": mat("wire", (0.15, 0.15, 0.15), 0.6),
}
FAIRY = [mat(f"fairy_{i}", c, 0.4) for i, c in enumerate([(1.0, 0.75, 0.45), (1.0, 0.60, 0.65), (0.75, 0.90, 0.65), (0.65, 0.80, 1.0)])]

static = []  # objects baked into the room atlas (shell)
props = []   # objects baked into the props atlas

# Diorama shell: a cut-away box seen from outside. Floor slab + two walls (window wall at y=+1.2 behind the desk,
# bookcase wall at x=-W); the right side, the front (-y) and the ceiling are open. Interior faces stay where the
# props expect them; thickness grows outward. RIGHT / BACK trim the footprint to the furniture plus a margin.
W, FRONT, BACK, H = 2.6, 1.2, -1.5, 2.8
RIGHT = 1.3
WT, SLAB = 0.14, 0.16  # wall thickness, floor slab thickness
cx, depth = (RIGHT - W) / 2, FRONT - BACK
static.append(box("floor", (RIGHT + W, depth, 0.04), (cx, (FRONT + BACK) / 2, -0.02), M["floor"], bevel=0.008))
static.append(box("slab", (RIGHT + W + WT, depth + WT, SLAB - 0.04), ((RIGHT - W - WT) / 2, (FRONT + WT + BACK) / 2, -0.04 - (SLAB - 0.04) / 2), M["slab"], bevel=0.03))
front = box("wall_front", (RIGHT + W + WT, WT, H + 0.04), ((RIGHT - W - WT) / 2, FRONT + WT / 2, H / 2 - 0.02), M["wall"], bevel=0.025)
win_x, win_z, win_w, win_h = -1.45, 1.55, 1.1, 1.0
cutter = box("cutter", (win_w, 1.0, win_h), (win_x, FRONT, win_z), M["wall"])
mod = front.modifiers.new("hole", "BOOLEAN")
mod.object = cutter
mod.operation = "DIFFERENCE"
bpy.context.view_layer.objects.active = front
bpy.ops.object.modifier_apply(modifier=mod.name)
bpy.data.objects.remove(cutter)
static.append(front)
static.append(box("wall_left", (WT, depth, H + 0.04), (-W - WT / 2, (FRONT + BACK) / 2, H / 2 - 0.02), M["wall2"], bevel=0.025))
static.append(box("skirting_left", (0.03, depth, 0.08), (-W + 0.015, (FRONT + BACK) / 2, 0.04), M["trim"], bevel=0.008))
static.append(box("skirting_front", (RIGHT + W, 0.03, 0.08), (cx, FRONT - 0.015, 0.04), M["trim"], bevel=0.008))
rug = cyl("rug", 0.85, 0.012, (-0.1, -0.45, 0.006), M["rug"], verts=48)
ring = cyl("rug_ring", 0.72, 0.014, (-0.1, -0.45, 0.007), M["rug_ring"], verts=48)
inner = cyl("rug_inner", 0.66, 0.016, (-0.1, -0.45, 0.008), M["rug"], verts=48)
static.append(join("rug", [rug, ring, inner]))

# Window frame + sky panel just outside the window (emissive; switches between night and day in set_mode).
fw = 0.05
wy = FRONT + WT / 2
for name, size, loc in [
    ("win_top", (win_w + 0.02, WT + 0.04, fw), (win_x, wy, win_z + win_h / 2 - fw / 2)),
    ("win_bottom", (win_w + 0.08, WT + 0.12, fw), (win_x, wy - 0.04, win_z - win_h / 2 + fw / 2)),
    ("win_left", (fw, WT + 0.04, win_h), (win_x - win_w / 2 + fw / 2, wy, win_z)),
    ("win_right", (fw, WT + 0.04, win_h), (win_x + win_w / 2 - fw / 2, wy, win_z)),
    ("win_mid", (0.03, 0.06, win_h), (win_x, wy, win_z)),
]:
    static.append(box(name, size, loc, M["frame"], bevel=0.006))
sky_y = FRONT + WT + 0.04  # hugs the wall's outer face so it stays hidden behind the wall from outside
sky = box("sky", (win_w + 0.3, 0.02, win_h + 0.3), (win_x, sky_y + 0.01, win_z), M["sky"])
moon = cyl("moon_disc", 0.09, 0.01, (win_x + 0.3, sky_y - 0.005, win_z + 0.25), M["moon"], rot=(math.pi / 2, 0, 0))
stars = []
for i, (sx, sz) in enumerate([(-0.4, 0.3), (-0.2, 0.15), (0.05, 0.35), (-0.35, -0.1), (0.15, 0.05), (0.4, -0.2), (-0.1, -0.3), (0.35, 0.4)]):
    stars.append(cyl(f"star_{i}", 0.008, 0.005, (win_x + sx, sky_y - 0.005, win_z + sz), M["star"], verts=8, rot=(math.pi / 2, 0, 0)))
clouds = []
for (cx0, cz0, s) in [(-0.22, -0.02, 1.0), (0.18, -0.3, 0.75)]:
    for dx, dz, r in [(-0.07, 0, 0.055), (0, 0.025, 0.07), (0.075, 0, 0.05)]:
        clouds.append(blob("cloud", r * s, (win_x + cx0 + dx * s, sky_y - 0.012, win_z + cz0 + dz * s), (1.3, 0.12, 0.8), M["cloud"], seg=10, rings=6))
window_sky = join("window_sky", [sky, moon, *stars, *clouds])
window_sky.visible_shadow = False  # daylight from the sun lamp passes through the window
props.append(window_sky)

# Desk against the back wall.
DESK_Y, DESK_TOP = 0.75, 0.75
desk_parts = [box("desk_top", (1.7, 0.8, 0.04), (0, DESK_Y, DESK_TOP - 0.02), M["wood"], bevel=0.012)]
for lx in (-0.8, 0.8):
    for ly in (DESK_Y - 0.35, DESK_Y + 0.35):
        desk_parts.append(box("desk_leg", (0.05, 0.05, DESK_TOP - 0.04), (lx, ly, (DESK_TOP - 0.04) / 2), M["wood_dark"], bevel=0.008))
desk_parts.append(box("desk_drawer", (0.45, 0.7, 0.14), (0.55, DESK_Y, DESK_TOP - 0.11), M["wood_dark"], bevel=0.01))
props.append(join("desk", desk_parts))

# Wall shelf above the desk: the four interactive books live on the lower board.
SHELF_Y, SHELF_Z = FRONT - 0.12, 1.32
shelf_parts = [
    box("shelf_low", (1.3, 0.22, 0.03), (0.15, SHELF_Y, SHELF_Z), M["wood"], bevel=0.006),
    box("shelf_high", (1.3, 0.22, 0.03), (0.15, SHELF_Y, SHELF_Z + 0.38), M["wood"], bevel=0.006),
]
for sx in (-0.48, 0.78):
    shelf_parts.append(box("shelf_bracket", (0.02, 0.2, 0.06), (sx, SHELF_Y, SHELF_Z - 0.045), M["metal_dark"]))
    shelf_parts.append(box("shelf_bracket", (0.02, 0.2, 0.06), (sx, SHELF_Y, SHELF_Z + 0.335), M["metal_dark"]))
props.append(join("wall_shelf", shelf_parts))

BOOK_H, BOOK_T, BOOK_D = 0.24, 0.045, 0.17
BOOKS = [  # name, spine label, cover colour, label material (picked for contrast with the cover)
    ("book_career", "경력", (0.55, 0.16, 0.20), "label_light"),
    ("book_company", "회사 프로젝트", (0.12, 0.22, 0.45), "label_light"),
    ("book_personal", "개인 프로젝트", (0.16, 0.36, 0.22), "label_light"),
    ("book_about", "About", (0.90, 0.66, 0.24), "label_dark"),
]
book_x0 = -0.38
for i, (name, label, color, label_mat) in enumerate(BOOKS):
    x = book_x0 + i * (BOOK_T + 0.012)
    cover = mat(f"{name}_cover", color, 0.55)
    body = box(name, (BOOK_T, BOOK_D, BOOK_H), (x, SHELF_Y, SHELF_Z + 0.015 + BOOK_H / 2), cover, bevel=0.003)
    pages = box(f"{name}_pages", (BOOK_T - 0.008, BOOK_D - 0.01, BOOK_H - 0.012), (x, SHELF_Y + 0.008, SHELF_Z + 0.015 + BOOK_H / 2), mat("pages", (0.92, 0.89, 0.80), 0.9))
    band = box(f"{name}_band", (BOOK_T + 0.001, 0.004, 0.012), (x, SHELF_Y - BOOK_D / 2 - 0.001, SHELF_Z + 0.015 + BOOK_H - 0.025), M["gold"])
    # Spine label reads top-to-bottom, facing the camera (-Y); as large as the spine allows.
    lbl = text(f"{name}_label", label, 0.027 if len(label) > 3 else 0.034,
               (x, SHELF_Y - BOOK_D / 2 - 0.0015, SHELF_Z + 0.015 + BOOK_H / 2 - 0.012),
               (math.pi / 2, -math.pi / 2, 0), M[label_mat])
    book = join(name, [body, pages, band, lbl])
    # Pivot at the book's bottom-center so the web app can lift/rotate it naturally.
    bpy.context.scene.cursor.location = (x, SHELF_Y, SHELF_Z + 0.015)
    book.select_set(True)
    bpy.context.view_layer.objects.active = book
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    book.select_set(False)
    props.append(book)

# Decorative books (right of the main four, and on the upper board).
deco = []
palette = [(0.55, 0.45, 0.70), (0.85, 0.62, 0.40), (0.40, 0.62, 0.62), (0.90, 0.82, 0.66), (0.80, 0.42, 0.45), (0.45, 0.58, 0.78)]
x = -0.18 + 4 * (BOOK_T + 0.012)
for i in range(6):
    t, h = 0.025 + (i % 3) * 0.008, 0.19 + (i % 4) * 0.018
    deco.append(box("deco", (t, 0.15, h), (x + 0.03, SHELF_Y, SHELF_Z + 0.015 + h / 2), mat(f"deco_{i}", palette[i], 0.7), bevel=0.003))
    x += t + 0.004
x = -0.4
for i in range(9):
    t, h = 0.028 + (i % 2) * 0.01, 0.18 + (i % 3) * 0.025
    deco.append(box("deco", (t, 0.15, h), (x, SHELF_Y, SHELF_Z + 0.395 + h / 2), mat(f"deco_{i % 6}", palette[i % 6], 0.7), bevel=0.003))
    x += t + 0.003
deco.append(box("deco_flat", (0.2, 0.15, 0.03), (0.55, SHELF_Y, SHELF_Z + 0.395 + 0.015), mat("deco_1", palette[1], 0.7), bevel=0.003))
deco.append(box("deco_flat", (0.18, 0.14, 0.025), (0.55, SHELF_Y, SHELF_Z + 0.395 + 0.0425), mat("deco_3", palette[3], 0.7), bevel=0.003))
props.append(join("deco_books", deco))

# Laptop (generic, no logo) at desk center.
LAP_Y = DESK_Y - 0.12
LW, LD = 0.34, 0.235
lap = [box("lap_base", (LW, LD, 0.014), (0, LAP_Y, DESK_TOP + 0.007), M["metal"], bevel=0.004),
       box("lap_keys", (LW - 0.04, LD * 0.45, 0.002), (0, LAP_Y + 0.03, DESK_TOP + 0.0145), M["keys"]),
       box("lap_pad", (0.11, 0.065, 0.001), (0, LAP_Y - 0.075, DESK_TOP + 0.0145), mat("pad", (0.6, 0.61, 0.63), 0.4))]
tilt = math.radians(18)  # screen leans back from vertical
hinge = Vector((0, LAP_Y + LD / 2, DESK_TOP + 0.014))
lid_h = 0.225
lid_center = hinge + Vector((0, math.sin(tilt) * lid_h / 2, math.cos(tilt) * lid_h / 2))
lap.append(box("lap_lid", (LW, 0.008, lid_h), lid_center, M["metal"], rot=(-tilt, 0, 0), bevel=0.003))
props.append(join("laptop", lap))
# Screen panel: separate object so the web app can anchor HTML to it.
normal = Vector((0, -math.cos(tilt), math.sin(tilt)))
screen_center = lid_center + normal * 0.0045
bpy.ops.mesh.primitive_plane_add(size=1, location=screen_center, rotation=(math.pi / 2 - tilt, 0, 0))
screen = bpy.context.active_object
screen.name = "laptop_screen"
screen.scale = (LW - 0.02, lid_h - 0.025, 1)
bpy.ops.object.transform_apply(scale=True)
screen.data.materials.append(M["screen"])
props.append(screen)

# ---------- pop-up props: each its own pop_<name> object, origin at bottom-centre ----------

LAMP = Vector((-0.6, DESK_Y + 0.12, DESK_TOP))
lamp = [cyl("lamp_base", 0.08, 0.025, LAMP + Vector((0, 0, 0.0125)), M["metal_dark"]),
        cyl("lamp_pole", 0.01, 0.38, LAMP + Vector((0, 0, 0.2)), M["metal_dark"], verts=12),
        cyl("lamp_arm", 0.009, 0.2, LAMP + Vector((0.09, 0, 0.39)), M["metal_dark"], verts=12, rot=(0, math.radians(80), 0))]
bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=0.11, radius2=0.05, depth=0.12,
                                location=LAMP + Vector((0.19, 0, 0.34)), end_fill_type="NOTHING")  # open cone: light spills out
shade = bpy.context.active_object
shade.data.materials.append(M["shade"])
mod = shade.modifiers.new("solid", "SOLIDIFY")
mod.thickness = 0.004
bpy.context.view_layer.objects.active = shade
bpy.ops.object.modifier_apply(modifier=mod.name)
lamp += [shade, cyl("lamp_bulb", 0.025, 0.04, LAMP + Vector((0.19, 0, 0.30)), M["bulb"], verts=16)]
pop("lamp", lamp)

MUG = Vector((0.45, DESK_Y - 0.15, DESK_TOP))
mug = [cyl("mug", 0.045, 0.1, MUG + Vector((0, 0, 0.05)), M["mug"]),
       cyl("mug_band", 0.0455, 0.025, MUG + Vector((0, 0, 0.055)), M["mug_band"]),
       cyl("coffee", 0.04, 0.002, MUG + Vector((0, 0, 0.09)), M["coffee"])]
bpy.ops.mesh.primitive_torus_add(major_radius=0.03, minor_radius=0.009, location=MUG + Vector((0.055, 0, 0.05)), rotation=(math.pi / 2, 0, 0))
handle = bpy.context.active_object
handle.data.materials.append(M["mug"])
pop("mug", mug + [handle])

PLANT = Vector((0.72, DESK_Y + 0.22, DESK_TOP))
plant = [cone("pot", 0.07, 0.09, 0.12, PLANT + Vector((0, 0, 0.06)), M["pot"]),
         cyl("pot_rim", 0.095, 0.025, PLANT + Vector((0, 0, 0.115)), M["pot"])]
for i in range(7):
    a = i / 7 * math.tau
    leaf = blob("leaf", 0.05, PLANT + Vector((math.cos(a) * 0.045, math.sin(a) * 0.045, 0.17 + (i % 3) * 0.03)), (0.6, 1.0, 1.4), M["leaf"], seg=10, rings=6)
    leaf.rotation_euler = (math.radians(25) * math.sin(a), math.radians(25) * math.cos(a), a)
    plant.append(leaf)
pop("plant", plant)

postit = box("postit", (0.08, 0.002, 0.08), (0.62, FRONT - 0.002, 1.05), M["postit"], rot=(0, math.radians(-6), 0))
hello = text("postit_text", "Hello!", 0.018, (0.62, FRONT - 0.0045, 1.05), (math.pi / 2, math.radians(-6), 0), M["ink"])
pop("postit", [postit, hello])

# Poster moved from the (removed) right wall to the left wall, between the bookcase and the back wall.
PY = 0.5
pop("poster", [box("poster_frame", (0.03, 0.62, 0.82), (-W + 0.015, PY, 1.55), M["frame"], bevel=0.008),
               box("poster_art", (0.005, 0.54, 0.74), (-W + 0.033, PY, 1.55), M["poster"]),
               cyl("poster_sun", 0.09, 0.004, (-W + 0.037, PY + 0.1, 1.7), M["poster_sun"], rot=(0, math.pi / 2, 0)),
               blob("poster_hill", 0.25, (-W + 0.036, PY - 0.02, 1.255), (0.02, 1.0, 0.3), M["poster_hill"], seg=16, rings=8)])

case = [box("case_side", (0.32, 0.03, 1.9), (-W + 0.17, -0.2, 0.95), M["wood_dark"], bevel=0.008),
        box("case_side", (0.32, 0.03, 1.9), (-W + 0.17, -1.2, 0.95), M["wood_dark"], bevel=0.008),
        box("case_back", (0.02, 1.0, 1.9), (-W + 0.02, -0.7, 0.95), M["wood_dark"])]
for z in (0.05, 0.5, 0.95, 1.4, 1.88):
    case.append(box("case_board", (0.32, 1.0, 0.03), (-W + 0.17, -0.7, z), M["wood"], bevel=0.006))
for row, z in enumerate((0.065, 0.515, 0.965, 1.415)):
    y = -0.25
    for i in range(14 - row * 2):
        t, h = 0.03 + ((i + row) % 3) * 0.01, 0.2 + ((i * 7 + row) % 5) * 0.03
        if y - t < -1.15:
            break
        case.append(box("case_book", (0.2, t, h), (-W + 0.18, y - t / 2, z + h / 2), mat(f"deco_{(i + row) % 6}", palette[(i + row) % 6], 0.7), bevel=0.003))
        y -= t + 0.004
pop("bookcase", case)

# Round wall clock above the shelf.
CLK = Vector((0.15, FRONT, 2.3))
clock = [cyl("clock_body", 0.16, 0.05, CLK + Vector((0, -0.025, 0)), M["clock"], verts=32, rot=(math.pi / 2, 0, 0)),
         cyl("clock_face", 0.135, 0.004, CLK + Vector((0, -0.051, 0)), M["clock_face"], verts=32, rot=(math.pi / 2, 0, 0)),
         box("hand_h", (0.012, 0.003, 0.07), CLK + Vector((0.012, -0.055, 0.025)), M["ink"], rot=(0, math.radians(-30), 0)),
         box("hand_m", (0.008, 0.003, 0.105), CLK + Vector((-0.03, -0.056, -0.03)), M["ink"], rot=(0, math.radians(-135), 0)),
         cyl("hub", 0.01, 0.006, CLK + Vector((0, -0.057, 0)), M["clock"], verts=12, rot=(math.pi / 2, 0, 0))]
for k in range(4):
    a = k * math.pi / 2
    clock.append(cyl("tick", 0.008, 0.004, CLK + Vector((math.sin(a) * 0.11, -0.054, math.cos(a) * 0.11)), M["clock"], verts=8, rot=(math.pi / 2, 0, 0)))
pop("clock", clock)

# A chunky low-poly cat curled up on the rug.
CAT = Vector((0.0, 0.0, 0.0))
cat = [blob("cat_body", 0.12, CAT + Vector((0, 0, 0.09)), (1.35, 0.95, 0.75), M["cat"]),
       blob("cat_belly", 0.09, CAT + Vector((0, -0.06, 0.07)), (1.2, 0.5, 0.6), M["cat_light"]),
       blob("cat_head", 0.085, CAT + Vector((0.14, -0.05, 0.17)), (1.0, 0.95, 0.9), M["cat"]),
       blob("cat_muzzle", 0.035, CAT + Vector((0.15, -0.125, 0.15)), (1.3, 0.7, 0.8), M["cat_light"], seg=10, rings=6),
       blob("cat_nose", 0.01, CAT + Vector((0.15, -0.15, 0.165)), (1.2, 0.8, 0.8), M["nose"], seg=8, rings=4),
       cone("ear_l", 0.032, 0.004, 0.06, CAT + Vector((0.105, -0.04, 0.245)), M["cat"], verts=4, rot=(0, math.radians(-15), 0)),
       cone("ear_r", 0.032, 0.004, 0.06, CAT + Vector((0.185, -0.04, 0.245)), M["cat"], verts=4, rot=(0, math.radians(15), 0)),
       blob("eye_l", 0.011, CAT + Vector((0.12, -0.125, 0.185)), (1, 0.5, 1), M["ink"], seg=8, rings=4),
       blob("eye_r", 0.011, CAT + Vector((0.18, -0.125, 0.185)), (1, 0.5, 1), M["ink"], seg=8, rings=4)]
bpy.ops.mesh.primitive_torus_add(major_radius=0.13, minor_radius=0.022, major_segments=16, minor_segments=6,
                                 location=CAT + Vector((-0.02, 0.0, 0.03)))
tail = bpy.context.active_object
tail.scale = (1.15, 0.85, 1)
tail.data.materials.append(M["cat"])
cat_obj = join("cat", cat + [tail])
cat_obj.select_set(True)
bpy.context.view_layer.objects.active = cat_obj
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)  # origin to world 0 so the move below is exact
cat_obj.select_set(False)
cat_obj.location = (-0.55, -0.7, 0.012)
cat_obj.scale = (1.4, 1.4, 1.4)  # chunky
cat_obj.rotation_euler = (0, 0, math.radians(-30))  # face the open front-right corner
pop("cat", [cat_obj])

# String lights draped along the top of the back wall (glow at night, off by day).
lights_parts, pts = [], []
for k in range(15):
    t = k / 14
    pts.append(Vector((-W + 0.1 + t * (RIGHT + W - 0.2), FRONT - 0.03, 2.62 - 0.14 * math.sin(t * math.pi * 3) ** 2)))
for k, p in enumerate(pts):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.022, location=p - Vector((0, 0, 0.03)))
    b = bpy.context.active_object
    b.data.materials.append(FAIRY[k % len(FAIRY)])
    lights_parts.append(b)
    if k:
        d = p - pts[k - 1]
        w = cyl("wire", 0.003, d.length, (p + pts[k - 1]) / 2, M["wire"], verts=6)
        w.rotation_euler = Vector((0, 0, 1)).rotation_difference(d).to_euler()
        lights_parts.append(w)
props.append(join("string_lights", lights_parts))

# ---------- lighting & render settings ----------

scene.render.engine = "CYCLES"
scene.cycles.samples = SAMPLES
cprefs = bpy.context.preferences.addons["cycles"].preferences
for backend in ("OPTIX", "CUDA", "HIP", "ONEAPI", "METAL"):
    try:
        cprefs.compute_device_type = backend
    except TypeError:
        continue
    cprefs.get_devices()
    gpus = [d for d in cprefs.devices if d.type != "CPU"]
    if gpus:
        for d in gpus:
            d.use = True
        scene.cycles.device = "GPU"
        print(f"Cycles GPU: {backend} {[d.name for d in gpus]}")
        break
scene.cycles.use_denoising = True
scene.view_settings.view_transform = "Standard"  # baked bytes must match three.js NoToneMapping output
scene.view_settings.exposure = 0.0
world = bpy.data.worlds.new("sky")
world.use_nodes = True
scene.world = world


def light(name, kind, loc, color, aim=None, **kw):
    data = bpy.data.lights.new(name, kind)
    data.color = color
    for k, v in kw.items():
        setattr(data, k, v)
    o = bpy.data.objects.new(name, data)
    o.location = loc
    if aim is not None:
        o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(o)
    return o


ROOM_C = (cx, (FRONT + BACK) / 2, 0.8)
win_c = (win_x, FRONT + WT * 0.4, win_z)
# (light, night energy, day energy)
LIGHTS = [
    (light("lamp_light", "POINT", LAMP + Vector((0.19, 0, 0.28)), (1.0, 0.62, 0.32), shadow_soft_size=0.03), 18, 0),
    (light("lamp_fill", "SPOT", LAMP + Vector((0.19, 0, 0.27)), (1.0, 0.65, 0.35), spot_size=math.radians(110), shadow_soft_size=0.05), 25, 0),
    (light("screen_light", "AREA", screen_center + normal * 0.02, (0.45, 0.6, 1.0), aim=screen_center + normal, size=0.3), 1.5, 1.5),
    (light("window_light", "AREA", win_c, (0.55, 0.65, 1.0), aim=(win_x, 0.0, 0.3), size=1.0), 6, 0),
    (light("window_day", "AREA", win_c, (1.0, 0.97, 0.9), aim=(win_x, 0.0, 0.3), size=1.0), 0, 30),
    (light("sun", "SUN", (win_x, 3.0, 4.0), (1.0, 0.93, 0.80), aim=(win_x + 0.6, 0.2, 0.0), angle=math.radians(3)), 0, 4.0),
    (light("ambient", "AREA", (cx, 0.0, H - 0.05), (0.5, 0.55, 0.8), aim=(cx, 0.0, 0.0), size=3.0), 3, 0),
    # Soft fill from outside the open front-right corner, so the cut-away sides don't fall to black.
    (light("fill_night", "AREA", (3.5, -4.5, 4.5), (0.62, 0.62, 0.95), aim=ROOM_C, size=5.0), 180, 0),
    (light("fill_day", "AREA", (3.5, -4.5, 4.5), (1.0, 0.97, 0.92), aim=ROOM_C, size=6.0), 0, 420),
]

# Emissive / colour switches per mode: material -> (night, day) as (base colour, emission colour, strength).
SKY_DAY = (0.35, 0.62, 0.98)
SWITCH = {
    "bulb": (((1, 1, 1), (1.0, 0.7, 0.4), 20.0), ((0.95, 0.92, 0.85), (0, 0, 0), 0.0)),
    "shade": (((0.95, 0.85, 0.65), (1.0, 0.62, 0.28), 2.0), ((0.95, 0.85, 0.65), (0, 0, 0), 0.0)),
    "sky": (((0, 0, 0), (0.06, 0.10, 0.25), 1.0), ((0, 0, 0), SKY_DAY, 1.0)),
    "star": (((1, 1, 1), (1.0, 0.95, 0.8), 6.0), ((0, 0, 0), SKY_DAY, 1.0)),  # stars vanish into the day sky
    "moon": (((1, 1, 1), (0.9, 0.92, 1.0), 5.0), ((1, 1, 1), (1.0, 0.82, 0.35), 8.0)),  # moon by night, sun by day
    "cloud": (((0, 0, 0), (0.10, 0.12, 0.22), 1.0), ((1, 1, 1), (1.0, 1.0, 1.0), 1.6)),
    **{f.name: ((f.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value[:3],
                 f.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value[:3], 4.0),
                (f.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value[:3], (0, 0, 0), 0.0)) for f in FAIRY},
}
WORLD = {"night": ((0.010, 0.012, 0.030), 1.0), "day": ((0.55, 0.72, 0.95), 0.4)}


def set_mode(mode):
    d = mode == "day"
    for name, states in SWITCH.items():
        base, emit, strength = states[d]
        bsdf = bpy.data.materials[name].node_tree.nodes["Principled BSDF"]
        bsdf.inputs["Base Color"].default_value = (*base, 1)
        bsdf.inputs["Emission Color"].default_value = (*emit, 1)
        bsdf.inputs["Emission Strength"].default_value = strength
    for o, night_e, day_e in LIGHTS:
        o.data.energy = day_e if d else night_e
    color, strength = WORLD[mode]
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (*color, 1)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = strength


cam_data = bpy.data.cameras.new("cam")
cam_data.lens_unit = "FOV"
cam_data.angle = math.radians(55)
cam = bpy.data.objects.new("camera", cam_data)
scene.collection.objects.link(cam)
cam.location = to_blender(CAMERA_POS)
cam.rotation_euler = (to_blender(LOOK_AT) - cam.location).to_track_quat("-Z", "Y").to_euler()
scene.camera = cam
scene.render.resolution_x, scene.render.resolution_y = 1280, 800
scene.render.image_settings.file_format = "PNG"

if PREVIEW:
    for mode in MODES:
        set_mode(mode)
        scene.render.filepath = OUT_PREVIEW.format(mode)
        bpy.ops.render.render(write_still=True)
        print(f"PREVIEW written {scene.render.filepath}")
    sys.exit(0)

# ---------- bake (same objects + UVs for both modes; only the images differ) ----------

def unwrap(objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.data.uv_layers.new(name="bake")
        o.data.uv_layers.active = o.data.uv_layers["bake"]
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.003)
    bpy.ops.object.mode_set(mode="OBJECT")


def bake_group(objs, image_name, size):
    img = bpy.data.images.new(image_name, size, size, alpha=False)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    used = {m for o in objs for m in o.data.materials}
    for m in used:
        n = m.node_tree.nodes.new("ShaderNodeTexImage")
        n.name = "bake_target"
        n.image = img
        m.node_tree.nodes.active = n
    bake = scene.render.bake
    bake.use_pass_direct = bake.use_pass_indirect = True
    bake.use_pass_diffuse = bake.use_pass_emit = True
    bake.use_pass_glossy = bake.use_pass_transmission = False  # view-dependent terms don't belong in a static texture
    bake.margin = 6
    bpy.ops.object.bake(type="COMBINED")
    for m in used:
        m.node_tree.nodes.remove(m.node_tree.nodes["bake_target"])
    img.file_format = "JPEG"
    return img


def apply_baked(objs, name):
    baked = bpy.data.materials.new(name)
    baked.use_nodes = True
    nt = baked.node_tree
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.name = "baked"
    nt.links.new(tex.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Base Color"])
    for o in objs:
        for uv in [u for u in o.data.uv_layers if u.name != "bake"]:
            o.data.uv_layers.remove(uv)
        o.data.materials.clear()
        o.data.materials.append(baked)
    return tex


# Shared materials across both groups would receive two bake targets; give the shell its own copies first.
for o in static:
    o.data.materials[0] = o.data.materials[0].copy()

unwrap(static)
unwrap(props)
baked = {}
for mode in MODES:
    set_mode(mode)
    baked[mode] = (bake_group(static, f"room_shell_{mode}", BAKE_SIZE), bake_group(props, f"room_props_{mode}", BAKE_SIZE * 2))
    print(f"BAKED {mode}")

shell_tex = apply_baked(static, "baked_shell")
props_tex = apply_baked(props, "baked_props")
for o in [o for o in scene.objects if o.type in {"LIGHT", "CAMERA"}]:
    bpy.data.objects.remove(o)

os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
for mode in MODES:
    shell_tex.image, props_tex.image = baked[mode]
    out = OUT_GLB.format(mode)
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_image_format="JPEG", export_jpeg_quality=88,
                              export_apply=True, export_texcoords=True, export_normals=False, export_cameras=False, export_lights=False)
    print(f"EXPORTED {out}")
