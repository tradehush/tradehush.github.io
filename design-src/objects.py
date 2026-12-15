"""Render TradeHush's planner and trade review objects in Blender."""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

out = Path(sys.argv[-1]).resolve()

def material(name, color, metallic=.35, roughness=.33):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Roughness"].default_value = roughness
    return mat

def finish(obj, name, mat, bevel=0):
    obj.name = name
    obj.data.materials.append(mat)
    if bevel:
        rounding = obj.modifiers.new("Rounded edges", "BEVEL")
        rounding.width = bevel
        rounding.segments = 4
        obj.modifiers.new("Weighted normals", "WEIGHTED_NORMAL")
    return obj

def block(name, loc, size, mat, bevel=.05):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    obj = bpy.context.object
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(obj, name, mat, bevel)

def torus(name, loc, radius, thickness, mat, rotation=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(location=loc, rotation=rotation, major_radius=radius, minor_radius=thickness)
    obj = finish(bpy.context.object, name, mat)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    return obj

def aim(obj, point):
    obj.rotation_euler = (Vector(point) - obj.location).to_track_quat("-Z", "Y").to_euler()

def render(kind):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    metal = material("Satin titanium", (.19, .23, .28), .77, .31)
    light = material("Brushed silver", (.54, .58, .63), .48, .25)
    dark = material("Basalt", (.026, .035, .051), .4, .45)
    glass = material("Smoky quartz", (.20, .34, .42), .60, .2)
    if kind == "plan":
        block("Calendar shell", (0, 0, 0), (2.65, 1.99, .28), metal, .16)
        block("Calendar face", (0, -.015, .16), (2.49, 1.82, .17), dark, .12)
        block("Binding rail", (0, .63, .254), (2.26, .30, .085), metal, .09)
        for x in (-.68, .68):
            torus("Binding ring", (x, .71, .35), .24, .061, light, (0, math.pi / 2, 0))
        for row in range(3):
            for col in range(5):
                mat = light if (row, col) == (1, 2) else glass if row == 1 else metal
                height = .13 if mat == light else .07
                block("Calendar day", ((col-2)*.38, .25-row*.34, .235+height/2), (.28, .23, height), mat, .055)
    else:
        block("Chart backing", (0, 0, 0), (2.8, 1.95, .19), metal, .14)
        block("Chart surface", (0, 0, .12), (2.67, 1.81, .10), dark, .12)
        for i in range(5):
            block("Chart guide", (0, -.70+i*.34, .177), (2.38, .012, .012), metal, .003)
        for i, (y, height) in enumerate([(-.38,.26),(-.19,.34),(-.26,.23),(.10,.31),(.26,.26),(.4,.36)]):
            x = -.96+i*.37
            block("Wick", (x, y, .21), (.035, height+.23, .04), light, .012)
            block("Candle", (x, y, .25), (.18, height, .14), glass if i==2 else light, .04)
        torus("Loupe rim", (.57, .13, .57), .65, .075, light)
        torus("Loupe inner rim", (.57, .13, .53), .57, .032, glass)
        handle = block("Loupe handle", (1.24, -.49, .56), (.82, .19, .18), metal, .075)
        handle.rotation_euler.z = -.63
    scene = bpy.context.scene
    bpy.ops.object.camera_add(location=(3.7, -4.85, 6.35))
    cam = bpy.context.object
    aim(cam, (0, 0, .16))
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 4.3
    scene.camera = cam
    for where, power, size, rgb in [
        ((-3,-4,6),620,4,(.86,.94,1)), ((4,1,5),760,3,(1,.91,.80)), ((-3,3,2),570,2,(.66,.77,1)),
    ]:
        bpy.ops.object.light_add(type="AREA", location=where)
        lamp = bpy.context.object
        lamp.data.energy = power
        lamp.data.size = size
        lamp.data.color = rgb
        aim(lamp, (0,0,0))
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 128
    scene.cycles.use_denoising = False
    scene.render.film_transparent = True
    scene.render.resolution_x = 560
    scene.render.resolution_y = 420
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.filepath = str(out / (kind+".png"))
    bpy.ops.render.render(write_still=True)

for name in ("plan", "review"):
    render(name)
