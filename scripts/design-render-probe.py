"""Toolchain-only calibration render. This is not a production design asset."""
import bpy
import sys
from mathutils import Vector
scene = bpy.context.scene
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 4
scene.render.resolution_x = 64
scene.render.resolution_y = 64
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=0.7, location=(0,0,0))
material = bpy.data.materials.new('calibration-matte')
material.diffuse_color = (0.6,0.4,0.2,1)
bpy.context.object.data.materials.append(material)
bpy.ops.object.camera_add(location=(6,-6,6))
camera = bpy.context.object
camera.rotation_euler = (Vector((0,0,0)) - camera.location).to_track_quat('-Z','Y').to_euler()
camera.data.type = 'ORTHO'
camera.data.ortho_scale = 3
scene.camera = camera
bpy.ops.object.light_add(type='AREA', location=(-3,-4,6))
bpy.context.object.data.energy = 600
bpy.context.object.data.shape = 'DISK'
bpy.context.object.data.size = 4
scene.render.filepath = sys.argv[sys.argv.index('--') + 1]
bpy.ops.render.render(write_still=True)

