"""Calibrated orthographic views of the site's reconstructed spacecraft.

Python 3.13 + bpy 5.3.1. Run after export-models.mjs, from the project root:
  python scripts/render-fleet.py --series scale --gpu OPTIX
  python scripts/render-fleet.py --series rpwi --gpu OPTIX
  python scripts/render-fleet.py --series docking --gpu OPTIX
  python scripts/render-fleet.py --series portraits --gpu OPTIX
  python scripts/render-fleet.py --series launchers --gpu OPTIX
  python scripts/render-fleet.py --series engines --gpu OPTIX
A CPU works without the --gpu option. Sources stay in each vehicle dossier.
"""
from argparse import ArgumentParser
from math import ceil, radians, sin, cos
from pathlib import Path
import json

import bpy
from mathutils import Matrix, Vector
from plate_studio import add_light, new_scene

ROOT = Path(__file__).resolve().parents[1]
RESEARCH = ROOT / 'research'
BASE = ROOT / 'public'
SPANS = {
    obj['id']: obj for name in ['fleet-scale-v24', 'fleet-scale-v26', 'fleet-scale-v29']
    for obj in json.loads((RESEARCH / f'{name}.json').read_text(encoding='utf-8'))
}
STATIONS = {'tiangong-2': 10.41, 'tianzhou': 10.6}
PLAN_VIEWS = {
    'tiangong-2': (0, 0, 1), 'tianzhou': (0, 0, 1),
    'tianwen-2': (0, sin(.28), cos(.28)),
    'mars-express': (0, -1, 0), 'maven': (0, 0, 1),
    'bepicolombo': (0, -.980717398645351, -.195431276909037)
}
REFERENCES = {'mro': 'array-substrate', 'bepicolombo': 'mtm-solar-panel'}
FOLDERS = {'rpwi': 'rpwi-v29', 'scale': 'scale-v26', 'docking': 'docking', 'portraits': 'fleet-v26',
           'launchers': 'height-v26', 'engines': 'base-v26'}


def xyz(direction):
    x, y, z = direction
    return Vector((x, -z, y)).normalized()


def place_camera(eye, screen_x):
    # No arbitrary pole roll. Local camera X is the metrology axis.
    z = xyz(eye)
    x = xyz(screen_x)
    if abs(x.dot(z)) > 1e-6:
        raise ValueError('Axis pointing out of the plane of the detector')
    return Matrix((x, z.cross(x).normalized(), z)).transposed()


def material_for(o, cache, rocket=False):
    mat = o.active_material
    rgba = tuple(mat.diffuse_color)
    original = mat.get('original', 0)
    part = o.get('partId', '')
    r, g, b, _ = rgba
    kind = 'alloy'
    if (b > 1.8*r and b > 1.4*g and ('solar' in part or 'array' in part or 'cell' in o.name)):
        kind = 'silicon'
    elif original in (0xe7e9e8, 0xd6dee4, 0xf7f0e3) or min(r, g, b) > .69:
        kind = 'fabric'
    elif r > .33 and g > .12 and g > 1.66*b and r > 1.35*g:
        kind = 'foil'
    elif max(r, g, b) < .1:
        kind = 'graphite'
    elif 'antenna' in part or part in ('hga','dish'):
        kind = 'dish'
    elif o.name.startswith(('mio-octagon','mosif-lining','mio-foil')):
        kind = 'foil'
    if rocket and kind == 'foil':
        kind = 'insulation' if part in ('stage-1','stage-2') else 'alloy'
    key = rgba, kind
    if key not in cache:
        result = bpy.data.materials.new(kind)
        if not result.node_tree:
            result.use_nodes = True
        nodes, link = result.node_tree.nodes, result.node_tree.links.new
        bsdf = nodes.get('Principled BSDF')
        metal, rough = {
            'insulation': (.01, .74), 'silicon': (.18, .37), 'fabric': (.19, .53), 'foil': (.92, .30),
            'alloy': (.64, .34), 'dish': (.38, .39), 'graphite': (.44, .46)
        }[kind]
        bsdf.inputs['Base Color'].default_value = rgba
        bsdf.inputs['Metallic'].default_value = metal
        bsdf.inputs['Roughness'].default_value = rough
        if kind == 'silicon':
            bsdf.inputs['Coat Weight'].default_value = .27
            bsdf.inputs['Coat Roughness'].default_value = .15
        if kind in ('foil','fabric'):
            tex = nodes.new('ShaderNodeTexNoise')
            tex.inputs['Scale'].default_value = 16 if kind == 'foil' else 35
            tex.inputs['Roughness'].default_value = .64
            tex.inputs['Detail'].default_value = 5
            tex.inputs['Distortion'].default_value = .86
            bump = nodes.new('ShaderNodeBump')
            bump.inputs['Distance'].default_value = .028 if kind == 'foil' else .007
            bump.inputs['Strength'].default_value = .78 if kind == 'foil' else .59
            link(nodes.new('ShaderNodeTexCoord').outputs['Object'], tex.inputs['Vector'])
            link(tex.outputs['Fac'], bump.inputs['Height'])
            link(bump.outputs['Normal'], bsdf.inputs['Normal'])
        cache[key] = result
    return cache[key]


def bounds(items, rotation):
    inv = rotation.transposed()
    lo, hi = [float('inf')]*3, [-float('inf')]*3
    for obj in items:
        view = inv.to_4x4() @ obj.matrix_world
        for v in obj.data.vertices:
            world = view @ v.co
            for k in range(3):
                lo[k] = min(lo[k], world[k])
                hi[k] = max(hi[k], world[k])
    return Vector(lo), Vector(hi)


def metrology(identifier, objects, width):
    rotation = place_camera(PLAN_VIEWS.get(identifier, (0,1,0)), (1,0,0))
    lo, hi = bounds(objects, rotation)
    ref = REFERENCES.get(identifier)
    if identifier == 'maven':
        panels = [o for o in objects if o.name.split('.')[0] in ('mag-py-cover', 'mag-my-cover')]
    elif ref:
        panels = [o for o in objects if o.name.split('.')[0] == ref]
    else:
        panels = [o for o in objects if o['partId'].startswith(('solar','array-'))]
    if not panels:
        raise ValueError('Missing structural reference for ' + identifier)
    left, right = bounds(panels, rotation)
    length = right.x-left.x
    if 'corners' in SPANS[identifier]:
        factor = {'rosetta': .55, 'mars-express': .24}.get(identifier, 1.)
        assert abs(length-SPANS[identifier]['corners']['span']*factor) < .00001
    scale = length * 1.04
    center = (lo + hi) * .5
    center.x = (left.x+right.x)/2
    assert max(hi.x-center.x, center.x-lo.x) < scale/2
    height = 2 * ceil(((hi.y-lo.y)/scale*width + 20)/2)
    return rotation, rotation @ center, scale, height


def docking(identifier, objects, width):
    # Both mating interfaces point inwards. 12 × 6 drawing units per
    # frame. Image center is the middle of the longitudinal extent.
    direction = 1 if identifier == 'tianzhou' else -1
    rotation = place_camera((direction*cos(.206),0,sin(.206)), (0,direction,0))
    lo, hi = bounds(objects, rotation)
    assert abs((hi.x-lo.x)-STATIONS[identifier]) < .00002
    origin = objects[0]
    while origin.parent:
        origin = origin.parent
    center = rotation.transposed() @ origin.matrix_world.translation
    center.x = (lo.x+hi.x)*.5
    assert max(hi.y-center.y, center.y-lo.y) < 2.896
    return rotation, rotation @ center, 12, width//2


def station(objects, rotation):
    root = objects[0]
    while root.parent:
        root = root.parent
    center = rotation.transposed() @ root.matrix_world.translation
    lo, hi = bounds(objects, rotation)
    return center, lo-center, hi-center


def elevation(identifier, objects, width):
    # All ten GLBs were normalized to the same display height. Keep every
    # nozzle lip and fairing tip on the two common planes in the raster.
    rotation = place_camera((0,0,1), (1,0,0))
    center, lo, hi = station(objects, rotation)
    length = hi.y-lo.y
    assert abs(lo.y+4) < .00001 and abs(length-8) < .00001, identifier
    height = round(width*2080/512)
    scale = length*1.04*width/height
    assert max(hi.x,-lo.x)+.02 < .5*scale
    return rotation, rotation @ center, scale, height


def engines(identifier, objects, width):
    # Axial view from below. Crop separately for inspection, no common
    # distance scale across the square panels.
    rotation = place_camera((0,-1,0), (1,0,0))
    center, lo, hi = station(objects, rotation)
    assert abs(hi.z-4) < .00001 and abs(lo.z+4) < .00001, identifier
    scale = 2.09*max(hi.x, -lo.x, hi.y, -lo.y)
    return rotation, rotation @ (center+Vector((0,0,4))), scale, width


def portrait(identifier, objects, width):
    frames = json.loads((RESEARCH/'fleet-portraits-v26.json').read_text(encoding='utf-8'))
    x, y, z, roll = frames[identifier]
    rotation = xyz((x,y,z)).to_track_quat('Z', 'Y').to_matrix() @ Matrix.Rotation(radians(roll), 3, 'Z')
    lo, hi = bounds(objects, rotation)
    center = rotation @ ((lo+hi)*.5)
    height = round(width*.75)
    return rotation, center, 1.1 * max(hi.x-lo.x,(hi.y-lo.y)*width/height), height


def rpwi(identifier, objects, width):
    # The exported root translates for display. Recover the spacecraft origin
    # from the four measured LP centres before placing the common camera.
    data = json.loads((RESEARCH/'rpwi-view-v29.json').read_text(encoding='utf-8'))
    assert identifier == 'juice'
    spheres = {o.name.split('.')[0]: o for o in objects if o.name.startswith('langmuir-LP')}
    assert len(spheres) == 4
    points = {'LP1': (2484, 2895, 4377), 'LP2': (1455, -3238, 5303),
              'LP3': (1455, -3238, -1849), 'LP4': (-2768, 2686, 4432)}
    origins = []
    for label, (x, y, z) in points.items():
        o = spheres['langmuir-'+label]
        p = o.matrix_world @ (sum((Vector(v) for v in o.bound_box), Vector())*.125)
        origins.append(p-Vector((y,-z,-x))*.001)
    origin = sum(origins, Vector())*.25
    assert all((offset-origin).length < .00001 for offset in origins), origins
    x, y, z = data['center']
    camera = place_camera(data['eye'], data['right'])
    w, h = data['frame']
    return camera, origin + Vector((x, -z, y)), data['width'], round(width*h/w)


def render(args, identifier):
    scene = new_scene(args)
    bpy.ops.import_scene.gltf(filepath=str(BASE/'models'/(identifier+'.glb')),
                              merge_vertices=False, import_pack_images=False)
    objects = [o for o in scene.objects if o.type == 'MESH']
    # Omit the long MARSIS / LPW antennas only in the solar span plates.
    # Their extended tips do not define either deployed width.
    omit = {'mars-express': ('marsis-dipole', 'marsis-monopole'),
            'maven': ('lpw', 'lpw-tip')}
    if args.series == 'scale' and identifier in omit:
        for obj in objects:
            if obj.get('partId') in omit[identifier]:
                obj.hide_render = True
        objects = [o for o in objects if not o.hide_render]
    cache = {}
    for obj in objects:
        if 'partId' not in obj:
            raise ValueError('Missing part code on ' + obj.name)
        obj.active_material = material_for(obj, cache, identifier in rockets)
    bpy.context.view_layer.update()
    rotation, center, scale, height = {
        'rpwi': rpwi, 'scale': metrology, 'docking': docking, 'portraits': portrait,
        'launchers': elevation, 'engines': engines
    }[args.series](identifier, objects, args.width)
    scene.render.resolution_y = height
    scene.render.image_settings.quality = 89 if args.series == 'portraits' else 93
    camera = bpy.data.cameras.new("Orthographic")
    camera.type = 'ORTHO'
    camera.sensor_fit = 'HORIZONTAL'
    camera.ortho_scale = scale
    camera.clip_end = max(500, scale*10)
    eye = bpy.data.objects.new("Camera", camera)
    scene.collection.objects.link(eye)
    scene.camera = eye
    eye.rotation_euler = rotation.to_euler()
    span = 8 if args.series == 'launchers' else scale
    eye.location = center + rotation @ Vector((0,0,span*2.5))
    for vector, color, size, intensity in [
        ((-1.16, 1.28, 1.62), (1,.932,.841), 1.36, 205),
        ((1.53,-.1,.80), (.52,.68,1), 1.31, 49),
        ((.74, 1.38, -1.85), (.86,.93,1), 1.05, 360),
        ((-.74,-1.3,-.75), (1,.64,.39), .67, 38)
    ]:
        add_light(scene, center, span, rotation @ Vector(vector), color, size, intensity)
    scene.render.filepath = str(args.output.resolve() / (identifier + '.webp'))
    bpy.ops.render.render(write_still=True)
    return_height = args.series == 'scale' and args.width == 1600
    if return_height and args.output.resolve() == (BASE/'images'/FOLDERS['scale']).resolve():
        file = RESEARCH / 'fleet-views-v26.json'
        heights = json.loads(file.read_text(encoding='utf-8')) if file.exists() else {}
        heights[identifier] = height
        file.write_text(json.dumps(heights, indent=2, sort_keys=True)+'\n', encoding='utf-8', newline='\n')
    print('Wrote', identifier, f'{args.width}x{height}', scale, flush=True)


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--series', choices=list(FOLDERS), required=True)
    parser.add_argument('--shot', action='append')
    parser.add_argument('--width', type=int)
    parser.add_argument('--samples', type=int, default=32)
    parser.add_argument('--gpu', choices=['CPU','CUDA','OPTIX','HIP','METAL'], default='CPU')
    parser.add_argument('--output', type=Path)
    options = parser.parse_args()
    if not options.width:
        options.width = {'rpwi':1520, 'scale':1600, 'docking':1600, 'portraits':900,
                         'launchers':512, 'engines':640}[options.series]
    options.output = options.output or BASE/'images'/FOLDERS[options.series]
    options.output.mkdir(parents=True,exist_ok=True)
    fleet = json.loads((BASE/'models/index.json').read_text(encoding='utf-8'))['models']
    rockets = [v['id'] for v in fleet if v['kind']=='rocket']
    identifiers = {'rpwi':['juice'], 'launchers':rockets, 'engines':rockets, 'scale':list(SPANS), 'docking':list(STATIONS),
                   'portraits':[v['id'] for v in fleet]}[options.series]
    for identifier in options.shot or identifiers:
        if identifier not in identifiers:
            raise ValueError('Unsupported view ' + identifier)
        render(options, identifier)
