"""Cycles illustrations of the exported LAGEOS study model. No source photographs.

Python 3.13, bpy 5.3.1. From the project root run
  python scripts/render-lageos.py --gpu OPTIX
Only geometry from lageos-1.glb is shown. Surfaces and lighting illustrate
the assembly. They are not a simulation of the laser response.
"""
from argparse import ArgumentParser
import json
from math import radians
from pathlib import Path

import bpy
from mathutils import Vector, Matrix

from plate_studio import add_light, new_scene

BASE = Path(__file__).resolve().parents[1] / 'public'
SPHERE = {
    'sphere': ((.69,-1.25,.87), -19, 1.14),
    'north': ((0,0,1), 0, 1.14), 'south': ((0,0,-1), 0, 1.14),
    'zero': ((1,0,0), 0, 1.14), 'east': ((0,1,0), 0, 1.14),
    'opposite': ((-1,0,0), 0, 1.14), 'west': ((0,-1,0), 0, 1.14),
}
ALL = (*SPHERE,'assembly','glass','inside')


def studio_material(item, cache, shot):
    name = item.name
    k = name.split('-')[0]
    if k == 'silica' and 'plane' in name:
        k = 'facet' + name[-1]
    if k == 'silica' and 'edge' in name:
        k = 'glass-edge'
    if k in cache:
        return cache[k]
    mat = bpy.data.materials.new(k)
    if not mat.node_tree:
        mat.use_nodes = True
    nodes = mat.node_tree.nodes
    connect = mat.node_tree.links.new
    bsdf = nodes.get('Principled BSDF')
    color, metal, rough = {
        'aluminium': ((.65,.66,.68), .92,.315),
        'core': ((.48,.51,.54),.84,.37),
        'brass': ((.82,.47,.14),.9,.34),
        'end': ((.66,.32,.084),.88,.34),
        'axis': ((.85,.5,.17),.86,.315),
        'bore': ((.25,.26,.28),.72,.37),
        'retainer': ((.64,.65,.62),.95,.26),
        'socket': ((.18,.19,.175),.69,.36),
        'seat': ((.15,.15,.13),.76,.315),
        'ge': ((.029,.021,.016),.71,.167),
        'silica': ((.91,.982,1),.035,.053),
        'glass-edge': ((.53,.70,.78),.06,.14),
        'facet0': ((.095,.171,.19),.60,.172),
        'facet1': ((.47,.51,.55),.62,.149),
        'facet2': ((.051,.072,.096),.58,.161)
    }[k]
    bsdf.inputs['Base Color'].default_value = (*color,1)
    bsdf.inputs['Metallic'].default_value = metal
    bsdf.inputs['Roughness'].default_value = rough
    if k in ('silica','glass-edge') or k.startswith('facet'):
        bsdf.inputs['IOR'].default_value = 1.461
        bsdf.inputs['Transmission Weight'].default_value = (
            .99 if k == 'silica' else .63 if k == 'glass-edge' else .24)
    if k in ('aluminium','brass','core','retainer','axis'):
        tex = nodes.new('ShaderNodeTexCoord')
        noise = nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = 766 if shot == 'glass' else 225
        noise.inputs['Roughness'].default_value = .75
        noise.inputs['Detail'].default_value = 4
        normal = nodes.new('ShaderNodeBump')
        normal.inputs['Strength'].default_value = .23
        normal.inputs['Distance'].default_value = .00031
        connect(tex.outputs['Object'],noise.inputs['Vector'])
        connect(noise.outputs['Fac'],normal.inputs['Height'])
        connect(normal.outputs['Normal'],bsdf.inputs['Normal'])
    cache[k] = mat
    return mat


def render(args, shot):
    scene = new_scene(args)
    scene.world.color = (.081,.096,.132)
    scene.cycles.max_bounces = 12
    scene.cycles.transmission_bounces = 9
    bpy.ops.import_scene.gltf(filepath=str(BASE / 'models/lageos-1.glb'),
                             merge_vertices=False, import_pack_images=False)
    meshes = [o for o in scene.objects if o.type == 'MESH']
    cache = {}
    lifted = 0
    for item in meshes:
        item.active_material = studio_material(item, cache, shot)
        if shot in ('assembly','inside'):
            side = 1 if 'north' in item.name else -1 if 'south' in item.name else 0
            if shot == 'inside':
                item.hide_render = side > 0
            else:
                item.location.z += side * 1.49
        if shot == 'glass' and item.name.startswith(('silica-south','retainer-south')):
            # South-polar cube (Table 2, hemisphere 2, ring 10) and retaining ring.
            for v in item.data.vertices:
                if v.co.z < -.89 and v.co.x**2+v.co.y**2 < .081**2:
                    v.co.z -= .203 if item.name.startswith('silica') else .353
                    lifted += 1
            item.data.update()
    if shot == 'glass' and lifted != 252:
        raise ValueError(f'Unexpected vertex count {lifted} at south pole')
    bpy.context.view_layer.update()
    d, roll, ratio = {
        **SPHERE,
        'assembly': ((.82,-1.31,.572), 74, 1.985),
        'inside': ((.75,-1.3,1.68), 28, 1.26),
        'glass': ((.31,-.865,-.369), 27, 1.26)
    }[shot]
    d = Vector(d).normalized()
    rot = d.to_track_quat('Z','Y').to_matrix() @ Matrix.Rotation(radians(roll),3,'Z')
    inv = rot.transposed()
    scene.render.resolution_y = round(args.width / ratio)
    if shot != 'glass':
        vertices = [inv @ (o.matrix_world @ v.co) for o in meshes if not o.hide_render
                    for v in o.data.vertices]
        lo = Vector([min(v[i] for v in vertices) for i in range(3)])
        hi = Vector([max(v[i] for v in vertices) for i in range(3)])
        center = rot @ ((lo + hi) * .5)
        scale = max((hi-lo).x,(hi-lo).y*ratio) * 1.055
    else:
        center = Vector((0,0,-1.173))
        scale = .611
    camera = bpy.data.cameras.new('Orthographic')
    camera.type = 'ORTHO'
    camera.ortho_scale = scale
    eye = bpy.data.objects.new('Eye', camera)
    scene.collection.objects.link(eye)
    scene.camera = eye
    eye.rotation_euler = rot.to_euler()
    eye.location = center + d * scale * 3.54
    for vector, color, width, intensity, height in [
        ((-.87,1.27,1.21), (1,.935,.816),1.18,130,1.34),
        ((1.24,.15,1.16), (.62,.76,1),.22,26,1.78),
        ((.64,1.18,-1.5), (.86,.94,1),1.24,263,1.17),
        ((-.52,-1.53,-.88), (.98,.68,.45),.72,19,.32),
        ((-.31,.18,2), (.97,.952,.99),.134,5,.56),
    ]:
        if shot == 'glass':
            vector = (-vector[0],vector[1],vector[2])
            if vector[1] == .15:
                vector=(-.69,.54,1.35)
                width=.49
                intensity=29
        add_light(scene,center,scale,rot @ Vector(vector),color,width,intensity)
        lamp = list(scene.objects)[-1]
        if lamp.type == 'LIGHT':
            lamp.data.shape = 'RECTANGLE'
            lamp.data.size_y = height*scale
    scene.render.filepath = str(args.output.resolve() / ('lageos-' + shot + '.webp'))
    bpy.ops.render.render(write_still=True)
    print('Wrote', shot, flush=True)
    if shot in SPHERE:
        # Three's (x,z,-y) axis choice is inverted on GLB import into
        # Blender. Coordinates below therefore use Arnold's published axes.
        origin = next(o for o in meshes if o.name == 'silica-north-face-0').matrix_world.translation
        return dict(width=args.width, height=scene.render.resolution_y, scale=scale,
                    origin=list(inv @ (origin-center)), axes=[list(row) for row in inv])


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,default=BASE / 'images' / 'plates')
    parser.add_argument('--width',type=int,default=1680)
    parser.add_argument('--samples',type=int,default=96)
    parser.add_argument('--gpu',choices=['CPU','CUDA','OPTIX','HIP','METAL'],default='CPU')
    parser.add_argument('--shot',choices=ALL,action='append')
    options=parser.parse_args()
    options.output.mkdir(parents=True,exist_ok=True)
    views = {}
    for name in options.shot or ALL:
        projection = render(options,name)
        if projection:
            views[name] = projection
    if views.keys() == SPHERE.keys():
        output = (BASE.parent / 'research' / 'lageos-views-v26.json'
                  if options.output.resolve() == BASE / 'images/plates'
                  else options.output / 'lageos-views.json')
        output.write_text(json.dumps(views, indent=2)+'\n',encoding='utf-8')
