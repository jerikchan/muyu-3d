"""Run from project root: blender -b --factory-startup -P scripts/temple-cushion.py"""
import math
from pathlib import Path
import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)
TAU = 2 * math.pi
segments = 128
# The model is seated 0.64 units below its centre. Inner rings are depressed by its weight.
profile = [(.001,-.90),(.86,-.90),(1.02,-.887),(1.105,-.854),
           (1.145,-.81),(1.15,-.76),(1.135,-.705),(1.09,-.655),
           (1.01,-.615),(.92,-.585),(.84,-.572),(.73,-.57),
           (.58,-.59),(.49,-.622),(.32,-.65),(.001,-.667)]

def build(name, rings, cord=False):
    verts, faces = [], []
    for j,(radius,z) in enumerate(rings):
        for i in range(segments+1):
            a = i * TAU / segments
            groove = ((1+math.cos(16*a + z*1.4))*.5)**5
            weight = max(0,1-abs(radius-.91)*2.8)
            r = radius*(1+.004*math.sin(a*7)+.003*math.sin(3*a) - .014*groove)
            h = z + .005*math.cos(5*a)*radius
            if not cord:
                h -= weight * groove * .024
            verts.append((r*math.cos(a), r*math.sin(a), h))
            if j and i:
                k = len(verts)-1
                faces.append((k-segments-2,k-segments-1,k,k-1))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    uv = mesh.uv_layers.new(name="Weave")
    for p in mesh.polygons:
        p.use_smooth=True
        for loop in p.loop_indices:
            row,col=divmod(mesh.loops[loop].vertex_index,segments+1)
            uv.data[loop].uv = (col/segments,row/(len(rings)-1))
    obj = bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)

build('Silk',profile)
for i,(radius,z,size) in enumerate([(1.145,-.779,.012),(1.141,-.714,.009),(1.028,-.62,.008)]):
    build('Cord'+str(i), [(radius+size*math.cos(j*TAU/6),z+size*math.sin(j*TAU/6)) for j in range(7)], True)
bpy.ops.export_scene.gltf(filepath=str(Path.cwd()/'public/temple/cushion-v1.glb'),export_format='GLB',export_materials='NONE',export_yup=True)
