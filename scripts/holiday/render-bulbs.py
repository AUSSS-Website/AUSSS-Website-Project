# Renders the header's Christmas bulbs (NavLights.jsx) in Blender: one glass
# bulb in a green socket, lit and unlit, in red, green, blue and yellow, each
# on a transparent ground. Run headless, then pack with pack-bulbs.mjs:
#
#   blender -b --factory-startup -P scripts/holiday/render-bulbs.py -- <out dir>
import math
import sys

import bmesh
import bpy

out = sys.argv[sys.argv.index("--") + 1]

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def lathe(name, profile, segs=48):
    """A surface of revolution about Z from (radius, z) points."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r == 0:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([
                bm.verts.new((r * math.cos(2 * math.pi * i / segs), r * math.sin(2 * math.pi * i / segs), z))
                for i in range(segs)
            ])
    for a, b in zip(rings, rings[1:]):
        for i in range(segs):
            j = (i + 1) % segs
            if len(a) == 1 and len(b) == 1:
                continue
            if len(a) == 1:
                bm.faces.new((a[0], b[i], b[j]))
            elif len(b) == 1:
                bm.faces.new((a[i], b[0], a[j]))
            else:
                bm.faces.new((a[i], b[i], b[j], a[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(ob)
    ob.modifiers.new("smooth", "SUBSURF").levels = 2
    ob.modifiers["smooth"].render_levels = 2
    return ob


def material(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    return m, bsdf


# The glass: a C9 bulb, widest a third of the way down, drawn to a soft point.
glass = lathe("Glass", [
    (0.34, 0.02), (0.44, -0.16), (0.57, -0.5), (0.63, -0.92), (0.59, -1.38),
    (0.46, -1.86), (0.27, -2.24), (0.1, -2.44), (0.0, -2.5),
])
# What glows inside it.
core = lathe("Core", [(0.0, -0.25), (0.22, -0.5), (0.3, -0.95), (0.24, -1.5), (0.1, -1.95), (0.0, -2.1)])
# The socket, with the ridges of its screw thread.
socket = lathe("Socket", [
    (0.0, 0.98), (0.3, 0.98), (0.39, 0.9), (0.41, 0.74), (0.37, 0.68), (0.41, 0.6), (0.37, 0.52),
    (0.41, 0.44), (0.37, 0.36), (0.42, 0.26), (0.43, 0.06), (0.36, 0.0), (0.0, 0.0),
])

glass_mat, glass_bsdf = material("GlassMat")
core_mat, core_bsdf = material("CoreMat")
socket_mat, socket_bsdf = material("SocketMat")
glass.data.materials.append(glass_mat)
core.data.materials.append(core_mat)
socket.data.materials.append(socket_mat)
# A lit bulb glows most where the glass faces the eye and falls away to its
# edge, so it stays round and keeps its colour: strength = glow * facing^1.6 + 0.5.
nodes, links = glass_mat.node_tree.nodes, glass_mat.node_tree.links
facing = nodes.new("ShaderNodeLayerWeight")
facing.inputs["Blend"].default_value = 0.5
toward = nodes.new("ShaderNodeMath")
toward.operation = "SUBTRACT"
toward.inputs[0].default_value = 1.0
links.new(facing.outputs["Facing"], toward.inputs[1])
curve = nodes.new("ShaderNodeMath")
curve.operation = "POWER"
curve.inputs[1].default_value = 1.6
links.new(toward.outputs[0], curve.inputs[0])
glow = nodes.new("ShaderNodeMath")
glow.operation = "MULTIPLY"
links.new(curve.outputs[0], glow.inputs[0])
lift = nodes.new("ShaderNodeMath")
lift.operation = "ADD"
links.new(glow.outputs[0], lift.inputs[0])
links.new(lift.outputs[0], glass_bsdf.inputs["Emission Strength"])

socket_bsdf.inputs["Base Color"].default_value = (0.012, 0.09, 0.045, 1)
socket_bsdf.inputs["Roughness"].default_value = 0.38

# Camera: straight on, no perspective, the bulb filling the frame.
cam_data = bpy.data.cameras.new("Cam")
cam_data.type = "ORTHO"
cam_data.ortho_scale = 3.7
cam = bpy.data.objects.new("Cam", cam_data)
cam.location = (0, -10, -0.76)
cam.rotation_euler = (math.radians(90), 0, 0)
scene.collection.objects.link(cam)
scene.camera = cam


def area(name, loc, power, size, colour=(1, 1, 1)):
    d = bpy.data.lights.new(name, "AREA")
    d.energy = power
    d.size = size
    d.color = colour
    ob = bpy.data.objects.new(name, d)
    ob.location = loc
    scene.collection.objects.link(ob)
    # Aim at the middle of the bulb.
    direction = ob.location.copy()
    direction.z += 0.76
    ob.rotation_euler = (-direction).to_track_quat("-Z", "Y").to_euler()
    return ob


area("Key", (-3.2, -5, 2.4), 900, 3)
area("Fill", (4, -4, -1), 220, 5)
area("Rim", (2.5, 4, 1.5), 700, 2)

world = bpy.data.worlds.new("World")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.5, 0.52, 0.55, 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.5
scene.world = world

scene.render.engine = "CYCLES"
scene.cycles.samples = 160
scene.cycles.use_denoising = True
scene.render.film_transparent = True
scene.render.resolution_x = 208
scene.render.resolution_y = 512
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.view_settings.view_transform = "Standard"

COLOURS = {
    "r": (1.0, 0.045, 0.03),
    "g": (0.03, 0.75, 0.09),
    "b": (0.03, 0.22, 1.0),
    "y": (1.0, 0.62, 0.03),
}

for key, rgb in COLOURS.items():
    for lit in (True, False):
        glass_bsdf.inputs["Base Color"].default_value = (*rgb, 1)
        glass_bsdf.inputs["Roughness"].default_value = 0.08
        glass_bsdf.inputs["Transmission Weight"].default_value = 0.55
        glass_bsdf.inputs["IOR"].default_value = 1.45
        # The glow is the bulb's colour pulled a little towards white.
        glass_bsdf.inputs["Emission Color"].default_value = (*(c * 0.93 + 0.07 for c in rgb), 1)
        glow.inputs[1].default_value = 1.0 if lit else 0.0
        lift.inputs[1].default_value = 0.25 if lit else 0.0
        core_bsdf.inputs["Base Color"].default_value = (0.05, 0.05, 0.05, 1)
        core.hide_render = lit
        scene.render.filepath = f"{out}/{key}-{'on' if lit else 'off'}.png"
        bpy.ops.render.render(write_still=True)
        print("rendered", scene.render.filepath)
