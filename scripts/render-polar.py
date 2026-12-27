"""Create the two POLAR cutaways directly from the Tiangong-2 teaching GLB.
Run: python scripts/render-polar.py --gpu OPTIX
See also public/repro/polar_burst.py for the independent data path.
"""
from argparse import ArgumentParser
from math import radians, ceil
from pathlib import Path

import bpy
from mathutils import Vector, Matrix
from plate_studio import add_light, new_scene

ROOT = Path(__file__).resolve().parents[1]
CAMERAS = {
    'array': ((1.06, -1.49, .978), 35, 1.54),
    'module': ((1.23, -1.46, .65), -86, 2.66)
}
LAYER = {
    'polar-64-bars': ('Plastic', 0),
    'front-baffle': ('Brass', 37),
    'back-baffle': ('Brass', -26),
    'polar-pad': ('Glass', -53),
    'mapmt-symbol': ('Carbon', -92),
    'polar-boards': ('Board', -131),
    'polar-parts': ('Silicon', -131),
    'polar-supports': ('Gold', -131),
    'polar-rear': ('Metal', -161),
}
COLOR = {
    'Metal': ((.52, .58, .72), .84, .29),
    'Carbon': ((.05, .064, .105), .48, .33),
    'Plastic': ((.11,.33,.56), .37, .13),
    'End': ((.029, .069, .137), .33, .19),
    'Bright': ((.23, .52, .61), .32, .23),
    'Gold': ((.92, .49, .18), .91, .23),
    'Brass': ((.96, .57, .26), .87, .24),
    'Glass': ((.55, .94, .98), .26, .11),
    'Board': ((.109, .33, .25), .4, .36),
    'Silicon': ((.05, .032, .042), .32, .31)
}


def make_mat(name):
    mat = bpy.data.materials.new(name)
    if not mat.node_tree:
        mat.use_nodes = True
    color, metal, rough = COLOR[name]
    node = mat.node_tree.nodes.get('Principled BSDF')
    node.inputs['Base Color'].default_value = (*color, 1)
    node.inputs['Metallic'].default_value = metal
    node.inputs['Roughness'].default_value = rough
    if name in ('Plastic', 'Glass'):
        node.inputs['IOR'].default_value = 1.57
        node.inputs['Transmission Weight'].default_value = .24 if name == 'Plastic' else .66
        node.inputs['Coat Weight'].default_value = .35
        node.inputs['Coat Roughness'].default_value = .13
    return mat


def cutaway(args, series):
    scene = new_scene(args)
    bpy.ops.import_scene.gltf(filepath=str(ROOT/'public/models/tiangong-2.glb'),
                             merge_vertices=False, import_pack_images=False)
    mats = {name:make_mat(name) for name in COLOR}
    view, roll, ratio = CAMERAS[series]
    basis = Vector(view).to_track_quat('Z', 'Y').to_matrix() @ Matrix.Rotation(radians(roll), 3, 'Z')
    up = Matrix.Rotation(radians(-90), 4, 'X')
    bpy.context.view_layer.update()
    keep = []
    lo = [1e8]*3
    hi = [-1e8]*3
    for item in list(scene.objects):
        name = item.name.split('.')[0]
        if item.type != 'MESH':
            continue
        idx = item.get('module')
        if item.get('partId') != 'scintillator' or (series == 'module' and idx != 4):
            item.hide_render = True
            continue
        mat, delta_mm = LAYER[name]
        pose = up @ item.matrix_world
        if series == 'module':
            pose.translation.z += delta_mm * .001
        else:
            pose.translation += Vector(((idx % 5 - 2) *.012, (idx // 5 -2)*.012,0))
            if idx == 4:
                pose.translation += Vector((.264, .009, .369))
        item.parent = None
        item.matrix_world = pose
        if name == 'polar-64-bars':
            if len(item.data.materials) == 1:
                item.data.materials.append(mats['End'])
                for face in item.data.polygons:
                    if abs((pose.to_3x3() @ face.normal).z)>.995:
                        face.material_index = 1
            if series == 'array' and idx == 4:
                mat = 'Bright'
        item.material_slots[0].link = 'OBJECT'
        item.material_slots[0].material = mats[mat]
        bevel = item.modifiers.new("Studio edge break", 'BEVEL')
        bevel.width = .00007 if name in ('front-baffle','back-baffle') else .000145
        bevel.segments = 2
        bevel.limit_method = 'ANGLE'
        bevel.harden_normals = True
        # Orthographic bounds use the original mesh coordinates.
        local = basis.transposed().to_4x4() @ pose
        for point in item.data.vertices:
            p = local @ point.co
            for i in range(3):
                lo[i] = min(lo[i], p[i])
                hi[i] = max(hi[i], p[i])
        keep.append(item)
    assert len(keep) == (225 if series == 'array' else 9)
    center = basis @ ((Vector(lo)+Vector(hi))/2)
    width = 1.085 * max(hi[0]-lo[0], (hi[1]-lo[1])*ratio)
    scene.render.resolution_y = 2*ceil(args.width/ratio/2)
    scene.cycles.max_bounces = 9
    scene.cycles.transmission_bounces = 6
    camera = bpy.data.cameras.new("POLAR")
    camera.type = 'ORTHO'
    camera.sensor_fit = 'HORIZONTAL'
    camera.ortho_scale = width
    eye = bpy.data.objects.new("Camera",camera)
    scene.collection.objects.link(eye)
    scene.camera = eye
    eye.rotation_euler = basis.to_euler()
    eye.location = center + basis @ Vector((0,0,width*3))
    for vector, color, size, intensity in [
        ((-1.1,1.43,1.13),(1,.86,.72),.72,125),
        ((.91,-.5,1.33),(.58,.68,1),1.24,65),
        ((1.26,1.18,-1.72),(.57,.83,1),1.04,240),
        ((-.75,-.95,-1.2),(1,.42,.29),.52,44),
        ((.32,.18,-.96),(.42,.45,1),.38,13)
    ]:
        add_light(scene, center, width, basis @ Vector(vector), color, size, intensity)
    scene.render.filepath = str(args.output.resolve()/(series+'.webp'))
    bpy.ops.render.render(write_still=True)
    print(series, 'image',args.width, scene.render.resolution_y, 'orthographic width', width)


if __name__=='__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--gpu',default='CPU')
    parser.add_argument('--samples',default=48,type=int)
    parser.add_argument('--width',default=1600,type=int)
    parser.add_argument('--output',type=Path,default=ROOT/'public/images/polar')
    parser.add_argument('--shot',choices=list(CAMERAS))
    args = parser.parse_args()
    args.output.mkdir(parents=True,exist_ok=True)
    for series in ([args.shot] if args.shot else CAMERAS):
        cutaway(args,series)
