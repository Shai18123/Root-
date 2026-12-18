# Builds Thicket's faction figures and camp tower in Blender and exports them as .glb.
# Run:  blender -b --python tools/models.py -- assets/models [preview.png]
# Every model is about 1 unit tall, stands on z=0 and faces -Y (the camera side in the game).
# Parts using the material "Team" are recoloured in the game with the owner's faction colour.
import bpy, math, sys, os
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
OUT, PREVIEW = args[0], (args[1] if len(args) > 1 else None)
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
PI = math.pi

def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]

MATS = {}
def M(name, color, rough=.6, metal=0., emit=0.):
    key = name + color
    if key in MATS: return MATS[key]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*lin(color), 1)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = (*lin(color), 1); b.inputs['Emission Strength'].default_value = emit
    m.diffuse_color = (*lin(color), 1)
    MATS[key] = m; return m

TEAM = M('Team', '#c0392b', .5)
BLACK, WHITE, SHINE = M('Eye', '#111111', .15), M('White', '#f2eee4', .7), M('Shine', '#ffffff', .1)
WOOD, DARKWOOD, METAL = M('Wood', '#8a5a33', .7), M('DarkWood', '#3b2a1c', .8), M('Metal', '#b9c0c7', .25, .8)
BASE = M('Base', '#2a2119', .55)

PARTS = []
def add(kind, mat, loc, scale=(1, 1, 1), rot=(0, 0, 0), **kw):
    if kind == 'ball': bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14, radius=1)
    elif kind == 'cyl': bpy.ops.mesh.primitive_cylinder_add(vertices=kw.get('v', 28), radius=1, depth=1)
    elif kind == 'cone': bpy.ops.mesh.primitive_cone_add(vertices=kw.get('v', 20), radius1=1, radius2=kw.get('r2', 0), depth=1)
    elif kind == 'box': bpy.ops.mesh.primitive_cube_add(size=1)
    elif kind == 'ring': bpy.ops.mesh.primitive_torus_add(major_radius=1, minor_radius=kw.get('minor', .15), major_segments=36, minor_segments=10)
    o = bpy.context.active_object
    o.location, o.scale, o.rotation_euler = loc, scale, rot
    if 'aim' in kw:  # point the part's +Z along a direction
        o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector(kw['aim']).normalized().to_track_quat('Z', 'Y')
    o.data.materials.append(mat)
    for p in o.data.polygons:  # round things smooth; flat caps of cylinders and boxes stay crisp
        p.use_smooth = kind in ('ball', 'ring') or (kind in ('cyl', 'cone') and abs(p.normal.z) < .99)
    PARTS.append(o); return o

def pair(kind, mat, x, y, z, scale, rot=(0, 0, 0), **kw):
    add(kind, mat, (-x, y, z), scale, (rot[0], -rot[1], -rot[2]), **kw)
    add(kind, mat, (x, y, z), scale, rot, **kw)

def finish(name, slot):
    bpy.ops.object.select_all(action='DESELECT')
    for o in PARTS: o.select_set(True)
    bpy.context.view_layer.objects.active = PARTS[0]
    bpy.ops.object.join()
    o = bpy.context.active_object; o.name = name
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + '.glb'), export_format='GLB', use_selection=True, export_apply=True, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=10)
    o.location.x = slot * 1.1  # line up for the preview render
    PARTS.clear()

# ---------- Shared body: chibi proportions (big head, short body), on a round base ----------
def body(fur, face=None, tunic=True, legs=True, legcol=None):
    add('cyl', BASE, (0, 0, .035), (.36, .36, .07), v=40)
    add('ring', TEAM, (0, 0, .07), (.345, .345, .35), minor=.09)
    if legs:
        pair('ball', legcol or fur, .085, 0, .15, (.065, .07, .1))
        pair('ball', legcol or fur, .09, -.04, .085, (.07, .1, .04))
    add('ball', fur, (0, 0, .37), (.145, .13, .19))
    if tunic:
        add('cone', TEAM, (0, 0, .33), (.2, .18, .3), r2=.72)
        add('ring', DARKWOOD, (0, 0, .29), (.165, .15, .22), minor=.12)
        add('ring', TEAM, (0, 0, .53), (.125, .12, .14), minor=.32)
    if face: add('ball', face, (0, -.07, .4), (.11, .09, .13))

def eyes(z=.76, x=.075, y=-.165, r=.034):
    pair('ball', BLACK, x, y, z, (r, r * .8, r * 1.1))
    pair('ball', SHINE, x - .012, y - .028, z + .014, (r * .35,) * 3)

def arms(fur, item_side=1):
    pair('ball', fur, .19, -.03, .41, (.05, .05, .11), (0, .45, 0))
    pair('ball', fur, .23, -.07, .32, (.048, .048, .048))

def spear(x=.24, tip=METAL):
    add('cyl', WOOD, (x, -.07, .48), (.016, .016, .78))
    add('cone', tip, (x, -.07, .91), (.04, .04, .12), v=8)

# ---------- The eight factions (details checked against real photos, kept chibi) ----------
def badger():  # white face, black stripe through each eye to the ear, grey coat, black legs
    fur, pale = M('Fur', '#8e8b86', .95), M('Pale', '#f1ede4', .85)
    body(fur, legcol=BLACK); arms(BLACK)
    add('ball', pale, (0, 0, .73), (.21, .19, .18))
    for s in (-1, 1):
        add('ball', BLACK, (s * .068, -.08, .8), (.036, .17, .075), (-.75, 0, s * .1))  # stripe: snout, over the eye, to the ear
        add('ball', BLACK, (s * .1, .02, .86), (.034, .1, .05), (-.2, 0, s * .25))
        add('ball', pale, (s * .15, .03, .88), (.045, .03, .04))  # white-rimmed ear
        add('ball', BLACK, (s * .15, .035, .875), (.03, .02, .028))
    add('ball', pale, (0, -.19, .69), (.08, .11, .065))
    add('ball', BLACK, (0, -.295, .695), (.032, .026, .026))
    pair('ball', SHINE, .078, -.2, .775, (.012,) * 3)
    add('cyl', WOOD, (.24, -.07, .45), (.016, .016, .6))  # shovel
    add('box', METAL, (.24, -.07, .14), (.09, .02, .11))
    finish('fig_badger', 0)

def heron():  # white head and neck, black stripe to a trailing plume, grey wings, long orange bill and legs
    head, grey, bill = M('Pale', '#eef0f0', .85), M('Fur', '#9aa6b0', .85), M('Beak', '#e89a2a', .45)
    add('cyl', BASE, (0, 0, .035), (.36, .36, .07), v=40)
    add('ring', TEAM, (0, 0, .07), (.345, .345, .35), minor=.09)
    pair('cyl', bill, .06, 0, .2, (.016, .016, .26))
    pair('ball', bill, .06, -.04, .08, (.04, .07, .015))
    add('ball', grey, (0, .03, .43), (.15, .18, .17), (.3, 0, 0))
    add('cone', TEAM, (0, .02, .42), (.17, .18, .2), r2=.6)
    for s in (-1, 1):
        add('ball', grey, (s * .15, .06, .44), (.05, .13, .17), (.2, s * .2, 0))
        add('ball', BLACK, (s * .16, .16, .34), (.035, .07, .07), (.5, s * .2, 0))  # dark wingtips
    add('cyl', head, (0, -.02, .62), (.055, .055, .18), (-.15, 0, 0))
    add('ring', TEAM, (0, -.01, .58), (.085, .085, .15), minor=.3)
    add('ball', head, (0, -.04, .76), (.13, .14, .12))
    pair('ball', BLACK, .07, .0, .8, (.03, .1, .035), (-.2, 0, 0))  # eye stripe
    add('cone', BLACK, (0, .13, .78), (.018, .018, .22), (-1.9, 0, 0), v=8)  # plume
    add('cone', bill, (0, -.27, .74), (.035, .028, .3), (PI / 2 + .08, 0, 0), v=12)
    eyes(.78, .062, -.13, .025)
    finish('fig_heron', 1)

def hedgehog():  # brown-grey face mask, pointed snout, dense spines with pale tips
    fur, face, spike, tipc = M('Fur', '#7a6450', .9), M('Face', '#a08a72', .85), M('Spike', '#4a3a2c', .7), M('Tip', '#e5dccb', .7)
    body(fur); arms(face)
    add('ball', fur, (0, .02, .71), (.21, .2, .19))
    add('ball', face, (0, -.08, .69), (.15, .13, .14))
    add('cone', face, (0, -.23, .66), (.055, .045, .13), (PI / 2, 0, 0))
    add('ball', BLACK, (0, -.3, .66), (.03,) * 3)
    eyes(.74, .065, -.175, .03)
    for row, (z, n, r) in enumerate([(.9, 7, .12), (.82, 9, .19), (.7, 10, .22), (.56, 10, .2), (.42, 8, .18)]):
        for i in range(n):
            a = PI * (.12 + .76 * i / (n - 1)) + (row % 2) * .08
            x, y = math.cos(a) * r, math.sin(a) * r * .9 + .04
            d = Vector((x, y + .12, (z - .62) * .9)).normalized()
            add('cone', spike, (x, y, z), (.04, .04, .14), aim=d, v=6)
            if row: add('cone', tipc, (x + d.x * .09, y + d.y * .09, z + d.z * .09), (.014, .014, .04), aim=d, v=6)
    add('cyl', TEAM, (-.24, -.12, .38), (.13, .13, .03), (PI / 2, 0, 0), v=32)  # shield
    add('ring', METAL, (-.24, -.14, .38), (.13, .13, 1), (PI / 2, 0, 0), minor=.1)
    add('ball', METAL, (-.24, -.145, .38), (.035,) * 3)
    finish('fig_hedgehog', 2)

def moth():  # rosy maple moth: fuzzy yellow body, pink wings with a yellow band, pink feathery antennae
    fuzz, pink, band = M('Fur', '#f0cf5a', .95), M('Wing', '#e27fb8', .7), M('Band', '#f3dc85', .7)
    body(fuzz, tunic=False); arms(pink)
    add('ring', TEAM, (0, 0, .55), (.15, .14, .16), minor=.4)
    add('ball', fuzz, (0, 0, .72), (.2, .18, .18))
    pair('ball', BLACK, .09, -.12, .74, (.065, .06, .075))
    pair('ball', SHINE, .075, -.17, .77, (.015,) * 3)
    for s in (-1, 1):
        add('cyl', pink, (s * .07, -.02, .95), (.012, .012, .22), (0, s * .45, 0))
        add('ball', pink, (s * .14, -.02, 1.02), (.06, .015, .1), (0, s * .6, 0))
        add('ball', pink, (s * .23, .12, .5), (.2, .02, .17), (0, s * .35, -s * .5))
        add('ball', band, (s * .24, .11, .5), (.1, .022, .085), (0, s * .35, -s * .5))
        add('ball', TEAM, (s * .19, .14, .3), (.14, .02, .1), (0, -s * .4, -s * .4))  # hind wings in faction colour
    finish('fig_moth', 3)

def otter():  # sleek brown, pale cream throat and chin, flat broad head, tiny ears, thick tapering tail
    fur, face = M('Fur', '#6b4a2e', .7), M('Face', '#d9c6a5', .85)
    body(fur); arms(fur)
    add('cone', fur, (0, .28, .18), (.08, .08, .3), (-1.15, 0, 0))  # tail
    add('ball', fur, (0, 0, .72), (.2, .19, .155))
    add('ball', face, (0, -.12, .66), (.13, .09, .075))
    add('ball', face, (0, -.06, .56), (.1, .06, .06))  # throat
    add('ball', BLACK, (0, -.205, .69), (.038, .026, .026))
    pair('ball', fur, .16, .03, .8, (.035, .025, .03))
    eyes(.75, .075, -.15, .03)
    for s in (-1, 1):
        for dz in (-.01, .015):
            add('cyl', WHITE, (s * .13, -.18, .67 + dz), (.004, .004, .14), (0, PI / 2, s * .2))
    add('cyl', WOOD, (.24, -.07, .48), (.016, .016, .72))  # paddle
    add('ball', WOOD, (.24, -.07, .13), (.06, .015, .13))
    finish('fig_otter', 4)

def fox():  # orange coat, white cheeks and chest ruff, black ear backs and socks, bushy white-tipped tail
    fur, pale, dark, amber = M('Fur', '#d9642a', .8), M('Pale', '#f3ece0', .85), M('Tip', '#24180f', .8), M('Iris', '#e0962c', .3)
    body(fur, legcol=dark); arms(fur)
    pair('ball', dark, .23, -.07, .32, (.05,) * 3)  # black paws
    add('ball', pale, (0, -.1, .5), (.11, .06, .08))  # chest ruff
    add('ball', fur, (0, .26, .28), (.11, .22, .11), (-.7, 0, 0))  # tail
    add('ball', pale, (0, .42, .43), (.07, .08, .07))
    add('ball', fur, (0, 0, .73), (.2, .18, .17))
    add('cone', pale, (0, -.2, .67), (.085, .07, .17), (PI / 2, 0, 0))
    add('ball', BLACK, (0, -.285, .675), (.026,) * 3)
    pair('ball', pale, .11, -.1, .67, (.09, .07, .065))  # cheek fluff
    for s in (-1, 1):
        add('cone', dark, (s * .11, .015, .93), (.077, .046, .2), (0, s * .25, 0))
        add('cone', pale, (s * .11, -.005, .92), (.05, .02, .15), (0, s * .25, 0))  # pale inner ear
    pair('ball', amber, .07, -.155, .77, (.033, .025, .036))
    pair('ball', BLACK, .07, -.172, .77, (.012, .012, .03))  # slit pupils
    pair('ball', SHINE, .062, -.178, .783, (.009,) * 3)
    add('box', METAL, (.24, -.08, .56), (.025, .01, .3))  # sword
    add('box', M('Gold', '#d4a640', .3, .7), (.24, -.08, .4), (.1, .025, .025))
    add('cyl', DARKWOOD, (.24, -.08, .35), (.015, .015, .08))
    finish('fig_fox', 5)

def owl():  # long-eared owl: tall dark ear tufts, orange eyes in a buff facial disc, white brows, streaked chest
    fur, disk, iris, streak = M('Fur', '#8a6e4e', .9), M('Disk', '#d6a96a', .85), M('Iris', '#f0811e', .3), M('Streak', '#4a3826', .9)
    body(fur, tunic=False, legs=False)
    pair('ball', M('Beak', '#e8c08a', .5), .06, -.06, .09, (.05, .06, .025))
    add('ball', fur, (0, 0, .42), (.22, .2, .28))
    add('cone', TEAM, (0, .03, .42), (.24, .22, .32), r2=.55)
    for i in range(5): add('box', streak, ((i - 2) * .045, -.19, .44 + (i % 2) * .03), (.012, .01, .12))
    pair('ball', fur, .22, .02, .42, (.06, .13, .2), (0, .15, 0))
    add('ball', fur, (0, 0, .74), (.22, .2, .19))
    add('ring', TEAM, (0, -.01, .57), (.17, .16, .14), minor=.3)
    pair('ball', disk, .085, -.12, .75, (.1, .06, .1))
    pair('ball', WHITE, .05, -.17, .82, (.06, .02, .018), (0, .5, 0))  # pale brows forming a V
    pair('ball', iris, .085, -.165, .755, (.055, .03, .055))
    pair('ball', BLACK, .085, -.188, .755, (.03, .015, .03))
    pair('ball', SHINE, .075, -.2, .77, (.01,) * 3)
    add('cone', M('Beak', '#3a2c20', .5), (0, -.2, .69), (.028, .028, .07), (PI * .9, 0, 0), v=10)
    for s in (-1, 1):
        add('cone', streak, (s * .11, -.02, .97), (.045, .03, .2), (0, s * .2, 0))
        add('cone', disk, (s * .118, -.035, .955), (.025, .012, .15), (0, s * .2, 0))
    add('cyl', DARKWOOD, (.24, -.1, .3), (.012, .012, .12))  # lantern
    add('box', DARKWOOD, (.24, -.1, .19), (.09, .09, .11))
    add('ball', M('Glow', '#ffd36b', .2, 0, 3.0), (.24, -.1, .19), (.05,) * 3)
    finish('fig_owl', 6)

def frog():  # common frog: olive-tan skin, dark mask behind the eye, golden eyes, pale belly
    fur, belly, mask, gold = M('Fur', '#8f9a45', .55), M('Belly', '#e6dfb0', .7), M('Mask', '#4a3520', .7), M('Iris', '#d9a83a', .3)
    body(fur, face=belly, tunic=False); arms(fur)
    add('ring', TEAM, (0, 0, .53), (.14, .13, .14), minor=.32)
    add('ball', TEAM, (0, .14, .35), (.16, .06, .18))  # cape
    add('ball', fur, (0, 0, .69), (.24, .21, .15))
    add('ball', belly, (0, -.08, .64), (.17, .14, .08))
    pair('ball', mask, .16, -.03, .73, (.07, .09, .05), (0, 0, .3))
    pair('ball', fur, .11, -.06, .82, (.075,) * 3)
    pair('ball', gold, .11, -.11, .83, (.045, .03, .045))
    pair('ball', BLACK, .11, -.137, .83, (.03, .012, .014))  # horizontal pupils
    pair('ball', SHINE, .1, -.14, .845, (.01,) * 3)
    add('ring', M('Mouth', '#3a2e1a', .7), (0, -.08, .66), (.17, .15, .2), minor=.06)
    spear(tip=M('Reed', '#c9b06a', .7))
    finish('fig_frog', 7)

# ---------- Camp: a round stone dovecote-style tower ----------
def tower():  # stone walls, arched wooden door and windows, shingled cone roof in the owner's colour, small cupola
    stone, stone2, mortar = M('Stone', '#b9ab8f', .9), M('Stone2', '#9f927a', .9), M('Mortar', '#7d735f', .95)
    add('cyl', stone, (0, 0, .42), (.29, .29, .84), v=28)
    for row in range(7):  # staggered blocks give the wall its masonry look
        z = .08 + row * .11
        for i in range(9):
            a = (i + (row % 2) * .5) / 9 * 2 * PI
            add('box', stone2 if (i + row) % 3 else stone, (math.cos(a) * .292, math.sin(a) * .292, z), (.13, .03, .085), (0, 0, a + PI / 2))
    add('ring', mortar, (0, 0, .84), (.3, .3, .5), minor=.07)
    add('box', DARKWOOD, (0, -.305, .16), (.13, .05, .24))  # arched door, in front of the masonry
    add('cyl', DARKWOOD, (0, -.305, .28), (.065, .065, .05), (PI / 2, 0, 0), v=16)
    add('ring', stone2, (0, -.31, .28), (.08, .08, .3), (PI / 2, 0, 0), minor=.18)
    add('box', M('Iron', '#2a2a2a', .5), (.04, -.335, .16), (.015, .01, .015))
    glow = M('Glow', '#ffd36b', .2, 0, 2.0)
    for a in (-.55, .55):  # arched lit windows
        x, y = math.sin(a) * .315, -math.cos(a) * .315
        add('box', glow, (x, y, .6), (.06, .03, .1), (0, 0, a))
        add('cyl', glow, (x, y, .65), (.03, .03, .03), (PI / 2, 0, a), v=12)
    for k in range(4):  # roof: stacked shingle courses
        r, z = .4 - k * .085, .9 + k * .085
        add('cone', TEAM, (0, 0, z), (r, r, .13), r2=.72, v=28)
    add('cyl', stone, (0, 0, 1.27), (.07, .07, .1), v=12)  # cupola
    add('cone', TEAM, (0, 0, 1.36), (.1, .1, .1), v=12)
    add('cyl', DARKWOOD, (0, 0, 1.48), (.01, .01, .16))
    add('box', TEAM, (.07, 0, 1.52), (.13, .01, .08))
    finish('camp_tower', 8.3)

for build in (badger, heron, hedgehog, moth, otter, fox, owl, frog, tower): build()

if PREVIEW:  # quick render to check shapes and proportions
    sc = bpy.context.scene
    bpy.ops.object.camera_add(location=(4.4, -9, 3.2), rotation=(1.3, 0, 0))
    cam = bpy.context.active_object; cam.data.type = 'ORTHO'; cam.data.ortho_scale = 10.5; sc.camera = cam
    bpy.ops.object.light_add(type='SUN', rotation=(.9, .3, .6)); bpy.context.active_object.data.energy = 4
    sc.world = bpy.data.worlds.new('w'); sc.world.color = (.25, .25, .25)
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'MATERIAL'
    sc.display.shading.show_shadows = True; sc.display.shading.show_cavity = True
    sc.render.resolution_x, sc.render.resolution_y = 2000, 560
    sc.render.filepath = PREVIEW
    bpy.ops.render.render(write_still=True)
