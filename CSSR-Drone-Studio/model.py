import bpy as b, math as m, sys,os
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
sc=b.context.scene
sc.render.engine='CYCLES'
sc.cycles.samples=10
sc.cycles.max_bounces=2
sc.cycles.use_denoising=False
sc.render.film_transparent=True
sc.render.image_settings.file_format='PNG'
sc.render.image_settings.color_mode='RGBA'
sc.render.resolution_percentage=100
sc.view_settings.view_transform='AgX'
sc.world=b.data.worlds.new('Studio')
sc.world.color=(.18,.24,.34)
def mat(name,rgb,metal=.3,rough=.3,em=0):
 a=b.data.materials.new(name);a.use_nodes=True
 p=a.node_tree.nodes.get('Principled BSDF').inputs
 p['Base Color'].default_value=(*rgb,1);p['Roughness'].default_value=rough;p['Metallic'].default_value=metal
 if em:p['Emission Color'].default_value=(*rgb,1);p['Emission Strength'].default_value=em
 return a
white=mat('Pearl',(.67,.8,.89),.52,.205)
alloy=mat('Aluminium',(.37,.48,.58),.73,.24)
dark=mat('Carbon',(.014,.022,.036),.38)
black=mat('Graphite',(.005,.008,.012),.18)
glass=mat('Lens',(.006,.028,.065),.82,.10)
led=mat('Beacon',(1,.88,.18),0,.3,2)
ice=mat('Ice',(.26,.84,1),0,.3,2)
b.ops.object.empty_add();root=b.context.object
def finish(pos,material,bevel=0):
 o=b.context.object;o.parent=root;o.location=pos;o.data.materials.append(material)
 if bevel:
  mod=o.modifiers.new('Fillet','BEVEL');mod.width=bevel;mod.segments=6
  o.modifiers.new('Normals','WEIGHTED_NORMAL')
 return o
def box(pos,size,r,material):
 b.ops.mesh.primitive_cube_add(size=1);o=b.context.object;o.dimensions=size;b.ops.object.transform_apply(location=False,rotation=False,scale=True)
 return finish(pos,material,r)
def cyl(pos,r,h,material,front=False):
 b.ops.mesh.primitive_cylinder_add(vertices=48,radius=r,depth=h)
 o=finish(pos,material,min(.012,h*.18))
 if front:o.rotation_euler.x=m.pi/2
 return o
def shell(z,w,l,h,material):
 b.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=32)
 o=finish((0,0,z),material)
 for v in o.data.vertices:
  x,y,t=v.co
  f=lambda a,e:m.copysign(abs(a)**e,a)
  v.co=(w*f(x,.96)*(1-.08*y),l*f(y,.96),h*f(t,.92))
 for p in o.data.polygons:p.use_smooth=True
shell(.005,.44,.88,.184,white)
shell(-.075,.417,.83,.139,alloy)
shell(-.127,.377,.719,.116,dark)
box((0,.11,.171),(.405,.69,.044),.021,dark)
box((0,.15,.194),(.34,.55,.012),.005,black)
box((0,-.16,.2),(.23,.023,.009),.004,led)
for i in range(4):box((-.06+i*.04,-.044,.203),(.02,.05,.007),.003,ice if i<3 else alloy)
for i in range(7):box((0,.16+i*.035,.203),(.255,.015,.008),.003,dark)
for side in [-1,1]:
 for fore in [-1,1]:
  x=side*1.12;y=fore*1.27
  a=Vector((side*.19,fore*.32,-.058));v=Vector((x,y,-.045))-a
  arm=box(a+v/2,(v.length,.168,.146),.069,white)
  arm.rotation_euler=v.to_track_quat('X','Z').to_euler()
  if side==fore: cyl((x*.66,y*.66,-.197),.017,.315,dark)
  if fore<0: box((x+.075,y-.072,-.102),(.071,.049,.038),.01,led)
  cyl((x,y,-.043),.119,.201,dark)
  cyl((x,y,.049),.12,.027,alloy)
  cyl((x,y,.083),.102,.047,white)
  cyl((x,y,-.15),.096,.04,led if fore<0 else ice)
  cyl((x,y,-.184),.066,.047,black)
  cyl((x,y,.121),.042,.05,alloy)
  cyl((x,y,.15),.036,.013,black)
 for j in range(5):box((side*.423,.035*j-.05,-.06),(.012,.019,.042),.005,dark)
 cyl((side*.148,-.732,-.015),.046,.039,dark,True)
 cyl((side*.148,-.755,-.015),.033,.012,glass,True)
box((0,-.585,-.194),(.29,.22,.22),.065,dark)
box((0,-.681,-.326),(.31,.29,.277),.124,black)
for y,r,h,ma in [(-.827,.146,.108,dark),(-.89,.142,.03,alloy),(-.909,.128,.016,led),(-.92,.113,.019,black),(-.934,.088,.016,glass),(-.944,.058,.009,black),(-.95,.044,.006,glass)]:cyl((0,y,-.326),r,h,ma,True)
def aim(o):o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
for pos,power,size,col in [((-3,-4,6),600,4,(1,.98,.91)),((1,4,4),820,3,(.49,.79,1)),((5,-2,1),300,4,(.6,.78,1)),((-3,-4,-1),90,2,(.73,.87,1))]:
 b.ops.object.light_add(type='AREA',location=pos);o=b.context.object;o.data.energy=power;o.data.size=size;o.data.color=col;aim(o)
b.ops.object.camera_add(location=(7,-7,4.65));cam=b.context.object;aim(cam);sc.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=5.22
start,end=map(int,sys.argv[-2:])
import json
from bpy_extras.object_utils import world_to_camera_view
poses={}
def project(p):
 q=world_to_camera_view(sc,cam,root.matrix_world @ Vector(p));return [round(990*q.x,3),round(640*(1-q.y),3)]
for i in range(start,end):
 a=i/30
 root.rotation_euler=(m.radians(4*a),m.radians(14*a),m.radians(-11*a))
 sc.render.resolution_x=990 if i==0 else 693;sc.render.resolution_y=640 if i==0 else 448
 sc.cycles.samples=36 if i==0 else 12
 b.context.view_layer.update()
 poses[i]=[[project((x+u,y+v,.148)) for u,v in [(0,0),(.675,0),(0,.675)]] for x in [-1.12,1.12] for y in [-1.27,1.27]]
 sc.render.filepath=os.path.abspath('assets/flight/f%d.png'%i)
 b.ops.render.render(write_still=True)
open('rotors.js','w').write('const rotors='+json.dumps(poses)+';')
