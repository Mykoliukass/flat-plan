"""Green velvet sofa for the web 3D view, modelled + baked in Blender (2026-11-28, owner photo ref).

Run:  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P bake/make_sofa.py -- bake [tex_size=2048] [samples=256]
Out:  <out_dir>/sofa.glb  — 220 × 92 cm sofa, back against plan x = 0, length along plan +y, origin = back-left floor corner.
      One baked texture (fabric colour × soft shadows, incl. the tufting dimples) shared by materials
      fabric_green / fabric_burgundy / wood, so the web can add a velvet sheen per material.
Parts: tapered walnut legs, base, track arms, tufted back (diamond buttons), 2 seat cushions,
       2 green velvet cushions + 1 burgundy velvet cushion.
Coordinates: Blender (x, y, z) = plan (x, -y, height).
"""
import sys, math, bpy, bmesh
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
import os
OUT = os.path.abspath(argv[0]).replace("\\", "/")
SIZE = int(argv[1]) if len(argv) > 1 else 2048
SAMPLES = int(argv[2]) if len(argv) > 2 else 256
bpy.ops.wm.read_factory_settings(use_empty=True)
col = bpy.context.scene.collection
D, L, A = 0.92, 2.20, 0.17                       # depth, length, arm width


def P(px, py, z): return Vector((px, -py, z))


def velvet(name, rgb, var=0.12):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]; bsdf.inputs["Roughness"].default_value = 0.9
    noise = nt.nodes.new("ShaderNodeTexNoise"); noise.inputs["Scale"].default_value = 18; noise.inputs["Detail"].default_value = 6
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (*[c * (1 - var) for c in rgb], 1)
    ramp.color_ramp.elements[1].color = (*[c * (1 + var) for c in rgb], 1)
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"]); nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    return m


def plain(name, rgb, rough=0.5):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Roughness"].default_value = rough
    return m


# 2026-12-08: fabrics baked as neutral grey (0.5) — the web view multiplies in the colours ("Sofa colours" menu),
# so the body and the two kinds of cushion each get their own material
GREEN = velvet("fabric_body", (0.5, 0.5, 0.5))
CUSH = velvet("fabric_cushion_a", (0.5, 0.5, 0.5))
BURG = velvet("fabric_cushion_b", (0.5, 0.5, 0.5))
WOOD = plain("wood", (0.055, 0.032, 0.018), 0.45)
parts = []


def box(name, px0, px1, py0, py1, z0, z1, mat, bevel=0.03, seg=4, sub=0):
    lo, hi = P(px0, py1, z0), P(px1, py0, z1)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(lo + hi) / 2)
    o = bpy.context.active_object; o.name = name; o.scale = hi - lo
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        m = o.modifiers.new("bevel", "BEVEL"); m.width = bevel; m.segments = seg; m.limit_method = "NONE"
    if sub:
        m = o.modifiers.new("sub", "SUBSURF"); m.levels = m.render_levels = sub
    o.data.materials.append(mat); parts.append(o); return o


# legs (tapered)
for (px, py) in [(0.07, 0.07), (D - 0.07, 0.07), (0.07, L - 0.07), (D - 0.07, L - 0.07)]:
    bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=0.016, radius2=0.025, depth=0.12, location=P(px, py, 0.06))
    o = bpy.context.active_object; o.data.materials.append(WOOD); parts.append(o)
box("base", 0, D, 0, L, 0.12, 0.40, GREEN, 0.03)
box("arm_l", 0, D, 0, A, 0.12, 0.66, GREEN, 0.045, 5)
box("arm_r", 0, D, L - A, L, 0.12, 0.66, GREEN, 0.045, 5)
box("back", 0, 0.22, A, L - A, 0.40, 0.86, GREEN, 0.04, 5)
cw = (L - 2 * A) / 2
for i in range(2):
    box(f"seat{i}", 0.22, D - 0.01, A + i * cw + 0.004, A + (i + 1) * cw - 0.004, 0.40, 0.535, GREEN, 0.05, 6)

# tufted padding on the front of the back: puffy grid with diamond-pattern button dimples + buttons
bz0, bz1, by0, by1 = 0.43, 0.85, A + 0.02, L - A - 0.02
nx, nz = 160, 40
bpy.ops.mesh.primitive_grid_add(x_subdivisions=nx, y_subdivisions=nz, size=1)
pad = bpy.context.active_object; pad.name = "tufting"
buttons = []
for r, z in enumerate([0.52, 0.63, 0.74]):
    off = 0.0 if r % 2 == 0 else 0.085
    y = by0 + 0.09 + off
    while y < by1 - 0.06:
        buttons.append((y, z)); y += 0.17
me = pad.data
for v in me.vertices:                               # grid (-0.5..0.5)² → front face of the back
    u, w = v.co.x + 0.5, v.co.y + 0.5
    py, z = by0 + u * (by1 - by0), bz0 + w * (bz1 - bz0)
    edge = min(u, 1 - u, w, 1 - w) * 2                 # 0 at the border, 1 inside
    puff = 0.022 * min(1.0, edge * 6)
    dim = sum(0.03 * math.exp(-((py - by) ** 2 + (z - bz) ** 2) / (2 * 0.028 ** 2)) for by, bz in buttons)
    x = 0.22 + max(0.002, puff - dim)
    v.co = P(x, py, z)
bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.reverse_faces(bm, faces=bm.faces); bm.to_mesh(me); bm.free()   # face the room
for p in me.polygons: p.use_smooth = True
pad.data.materials.append(GREEN); parts.append(pad)
for by, bz in buttons:
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.011, location=P(0.222 + 0.004, by, bz))
    o = bpy.context.active_object; o.scale = (0.6, 1, 1); o.data.materials.append(GREEN); parts.append(o)


# cushions: soft subdivided cubes, leaning back against the tufting
def cushion(name, py, mat, size=0.42, lean=10, px=0.36):       # 2026-12-08: a bit further forward — the side cushions cut into the tufting
    bpy.ops.mesh.primitive_cube_add(size=1, location=P(px, py, 0.535 + size / 2 - 0.06))
    o = bpy.context.active_object; o.name = name; o.scale = (0.15, size, size)
    bpy.ops.object.transform_apply(scale=True)
    m = o.modifiers.new("bevel", "BEVEL"); m.width = 0.05; m.segments = 3; m.limit_method = "NONE"   # square cushion,
    m = o.modifiers.new("sub", "SUBSURF"); m.levels = m.render_levels = 2                              # soft edges
    o.rotation_euler = (0, -math.radians(lean), 0)
    o.data.materials.append(mat); parts.append(o)


cushion("cushion_green_l", A + 0.30, CUSH)
cushion("cushion_burgundy", A + 0.68, BURG, 0.38, 10, 0.34)
cushion("cushion_green_r", L - A - 0.30, CUSH)
for o in parts: o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))

# floor + wall only for shadows (not exported)
bpy.ops.mesh.primitive_plane_add(size=6, location=(1.0, -1.1, 0)); floor = bpy.context.active_object
floor.data.materials.append(plain("floor", (0.5, 0.5, 0.5), 0.8))
bpy.ops.mesh.primitive_plane_add(size=6, location=(-0.005, -1.1, 1.5), rotation=(0, math.pi / 2, 0)); wall = bpy.context.active_object
wall.data.materials.append(plain("wall", (0.7, 0.7, 0.7), 0.8))

# apply modifiers, join, one UV set for the bake
bpy.ops.object.select_all(action="DESELECT")
for o in parts:
    o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.convert(target="MESH")
bpy.ops.object.join()
sofa = bpy.context.active_object; sofa.name = "sofa"
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
me = sofa.data
while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
uv = me.uv_layers.new(name="bake")
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.01)
bpy.ops.object.mode_set(mode="OBJECT")

img = bpy.data.images.new("sofa_bake", SIZE, SIZE)
for m in me.materials:
    nt = m.node_tree; t = nt.nodes.new("ShaderNodeTexImage"); t.image = img; nt.nodes.active = t

world = bpy.data.worlds.new("w"); world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (1, 1, 1, 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.0
bpy.context.scene.world = world
sc = bpy.context.scene; sc.render.engine = "CYCLES"
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for dt in ("METAL", "OPTIX", "CUDA"):
        try: prefs.compute_device_type = dt; break
        except Exception: pass
    prefs.get_devices()
    for d in prefs.devices: d.use = True
    sc.cycles.device = "GPU"
except Exception as e:
    print("GPU setup failed:", e)
sc.cycles.samples = SAMPLES
sc.render.bake.use_pass_direct = True; sc.render.bake.use_pass_indirect = True; sc.render.bake.use_pass_color = True
sc.render.bake.margin = 16
bpy.ops.object.select_all(action="DESELECT"); sofa.select_set(True); bpy.context.view_layer.objects.active = sofa
bpy.ops.object.bake(type="DIFFUSE")
print("[sofa] baked")

# export: every material = the baked texture only
for m in me.materials:
    nt = m.node_tree; bsdf = nt.nodes["Principled BSDF"]
    for n in [n for n in nt.nodes if n.type in ("TEX_NOISE", "VALTORGB")]: nt.nodes.remove(n)
    tex = [n for n in nt.nodes if n.type == "TEX_IMAGE"][0]
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
bpy.ops.object.select_all(action="DESELECT"); sofa.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT + "/sofa.glb", export_format="GLB", use_selection=True,
                          export_image_format="JPEG", export_texcoords=True, export_normals=True, export_materials="EXPORT")
print("[sofa] exported", OUT + "/sofa.glb")
