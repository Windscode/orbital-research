"""Shared Cycles and studio-light settings for the original GLB illustrations."""

import bpy


def add_light(scene, center, radius, vector, color, angular_size, power):
    light = bpy.data.lights.new("softbox", "AREA")
    light.shape = "DISK"
    light.color = color
    light.size = angular_size * radius
    light.energy = power * radius**2
    box = bpy.data.objects.new("light", light)
    scene.collection.objects.link(box)
    box.location = center + vector * radius
    box.rotation_euler = (-vector).to_track_quat('-Z', 'Y').to_euler()


def new_scene(args):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    if args.gpu != "CPU":
        devices = bpy.context.preferences.addons["cycles"].preferences
        devices.compute_device_type = args.gpu
        devices.refresh_devices()
        for device in devices.devices:
            device.use = device.type == args.gpu
        if not any(d.use for d in devices.devices):
            raise RuntimeError("GPU device unavailable. Use --gpu CPU")
        scene.cycles.device = "GPU"
    scene.cycles.samples = args.samples
    scene.cycles.seed = 26
    scene.cycles.max_bounces = 7
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.render.resolution_percentage = 100
    scene.render.resolution_x = args.width
    scene.render.resolution_y = round(args.width / 1.5)
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.quality = 94
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.world = bpy.data.worlds.new("Studio")
    scene.world.color = (.14, .18, .23)
    return scene
