"""Render the site's own GLB geometry for the mission journal. No photos.

Run with Python 3.13 and bpy 5.3.1 from the repository root:
  python scripts/render-flight-plates.py --gpu OPTIX --output public/images/plates
CPU is supported. Camera, foil material and lighting are editorial choices.
Solar wings, hinge spacing and all other geometry come from export-models.mjs.
All output is written under --output. No temporary scene files are necessary.
"""
from argparse import ArgumentParser
from math import radians
from pathlib import Path

import bpy
from mathutils import Matrix, Vector
from plate_studio import add_light, new_scene

BASE = Path(__file__).resolve().parents[1] / "public"
MTM = {"service", "solar", "propulsion", "mcam"}
MIO = {"mio-antenna", "payload"}
MPO = {"body", "mpo-solar", "radiator", "antenna", "mpo-mag", "science"}
MCS = MIO | MPO | {"heatshield"}
# Camera vectors in GLB axes (+Y up). A matched pair holds a common
# frame so that the empty shield and the departing satellite can be compared.
CAPTURE = (-1.55, 2.46, 1.83)
SHOTS = {
    "cruise": ("bepicolombo", MCS | MTM, (-1.95, -2.86, 3.74), 4),
    "capture": ("bepicolombo", MCS, CAPTURE, -9),
    "separated": ("bepicolombo", MCS - MIO, CAPTURE, -9),
    "mio": ("bepicolombo", MIO, (1.34, 1.05, 3), -9),
}
ALL = list(SHOTS)


def material_for(cache, item):
    source = item.active_material
    color = tuple(source.diffuse_color)
    original = source.get("original", 0)
    group = item.get("partId")
    kind = "base"
    if item.name.startswith(("mio-octagon", "mio-foil", "mosif-lining")):
        kind = "silver"
    elif original in (0xe3e2d9, 0xf5f1e5) and group in ("body", "heatshield", "service"):
        kind = "mli"
    elif original == 0xc29851:
        kind = "gold"
    elif original in (0x24334d, 0x1a202b, 0x242534):
        kind = "pv"
    elif original in (0x7590a5, 0xccd2d3):
        kind = "mirror"
    elif group in ("radiator", "mio-antenna", "antenna"):
        kind = "porcelain"
    signature = (kind, color)
    if signature not in cache:
        mat = bpy.data.materials.new(kind)
        if not mat.node_tree:
            mat.use_nodes = True
        nodes = mat.node_tree.nodes
        connect = mat.node_tree.links.new
        shader = nodes.get("Principled BSDF")
        metal, rough = {"silver": (.955, .231), "mli": (.74, .385), "gold": (.90, .29),
                        "mirror": (.69, .25), "pv": (.10, .34),
                        "porcelain": (.42, .40)}.get(kind, (.64, .35))
        shader.inputs["Base Color"].default_value = color
        shader.inputs["Metallic"].default_value = metal
        shader.inputs["Roughness"].default_value = rough
        if kind == "pv":
            shader.inputs["Coat Weight"].default_value = .21
            shader.inputs["Coat Roughness"].default_value = .11
        if kind in ("mli", "silver"):
            coord = nodes.new("ShaderNodeTexCoord")
            noise = nodes.new("ShaderNodeTexNoise")
            noise.inputs["Scale"].default_value = 13
            noise.inputs["Roughness"].default_value = .67
            noise.inputs["Detail"].default_value = 5
            noise.inputs["Distortion"].default_value = .8
            bump = nodes.new("ShaderNodeBump")
            bump.inputs["Distance"].default_value = .038 if kind == "silver" else .025
            bump.inputs["Strength"].default_value = .83
            connect(coord.outputs["Object"], noise.inputs["Vector"])
            connect(noise.outputs["Fac"], bump.inputs["Height"])
            connect(bump.outputs["Normal"], shader.inputs["Normal"])
        cache[signature] = mat
    return cache[signature]


def render(args, names):
    scene = new_scene(args)
    subject = SHOTS[names[0]][0]
    bpy.ops.import_scene.gltf(filepath=str(BASE / "models" / (subject + ".glb")),
                             merge_vertices=False, import_pack_images=False)
    objects = [o for o in scene.objects if o.type == "MESH"]
    materials = {}
    for o in objects:
        if "partId" not in o:
            raise ValueError("Missing part identifier: " + o.name)
        o.active_material = material_for(materials, o)
        if len(o.data.vertices) == 24:
            bevel = o.modifiers.new("Soft edges", "BEVEL")
            bevel.width = .003
            bevel.segments = 2
            bevel.harden_normals = True
    bpy.context.view_layer.update()
    camera = bpy.data.cameras.new("Orthographic")
    camera.type = "ORTHO"
    eye = bpy.data.objects.new("Camera", camera)
    scene.collection.objects.link(eye)
    scene.camera = eye
    for shot in names:
        _, groups, (x, y, z), roll = SHOTS[shot]
        if groups - {o["partId"] for o in objects}:
            raise ValueError("Missing part in scene")
        for o in objects:
            o.hide_render = o["partId"] not in groups
        d = Vector((x, -z, y)).normalized()
        rotation = d.to_track_quat('Z', 'Y').to_matrix() @ Matrix.Rotation(radians(roll), 3, 'Z')
        inv = rotation.transposed()
        bounds = MCS if shot == "separated" else groups
        vertices = [inv @ (o.matrix_world @ v.co) for o in objects if o["partId"] in bounds
                    for v in o.data.vertices]
        lo = Vector([min(v[i] for v in vertices) for i in range(3)])
        hi = Vector([max(v[i] for v in vertices) for i in range(3)])
        center = rotation @ ((lo + hi) * .5)
        scale = max((hi - lo).x, (hi - lo).y * 1.5) * 1.095
        camera.ortho_scale = scale
        eye.rotation_euler = rotation.to_euler()
        eye.location = center + d * scale * 2.2
        for lamp in list(bpy.data.lights):
            bpy.data.lights.remove(lamp, do_unlink=True)
        for vector, color, size, intensity in [
            ((-.8, 1.5, 1.5), (1, .93, .86), 1.31, 202),
            ((1.7, .1, .80), (.52, .68, 1), 1.4, 47),
            ((.65, 1.25, -1.85), (.86, .93, 1), 1.04, 344),
            ((-.6, -1.4, -.6), (1, .65, .40), .7, 42),
        ]:
            if shot == "cruise" and vector[1] == 1.5:
                vector = (-1.7, .85, 1.2)
            add_light(scene, center, scale, rotation @ Vector(vector), color, size, intensity)
        scene.render.filepath = str(args.output.resolve() / (shot + ".webp"))
        bpy.ops.render.render(write_still=True)
        print("Wrote", shot, len(vertices), "vertices", flush=True)


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=BASE / "images" / "plates")
    parser.add_argument("--width", type=int, default=1440)
    parser.add_argument("--samples", type=int, default=40)
    parser.add_argument("--gpu", choices=["CPU", "CUDA", "OPTIX", "HIP", "METAL"], default="CPU")
    parser.add_argument("--shot", choices=ALL, action="append")
    options = parser.parse_args()
    options.output.mkdir(parents=True, exist_ok=True)
    shots = options.shot or ALL
    for vehicle in sorted({SHOTS[name][0] for name in shots}):
        render(options, [name for name in shots if SHOTS[name][0] == vehicle])
