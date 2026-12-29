"""进站选择页的两张产品图：黑胶唱机（Rega Planar 3）和 CD 机（Sony CDP-101），白底，Cycles 直接渲染。
用法：python cover.py 唱机.glb CD机.glb 字体.ttf 输出目录 [lp|cd…]；环境变量 W（宽，默认 1400）、SPP（默认 96）。glb 是 turntables.py、players.py 直接导出的那份（没压缩过的）。"""
import bpy, sys, os, math
from mathutils import Vector, Matrix
DECK, PLAYER, FONT, OUT = sys.argv[1:5]; WHICH = sys.argv[5:] or ['lp', 'cd']; W = int(os.environ.get('W', 1400)); SPP = int(os.environ.get('SPP', 96))

def srgb(h): h = h.lstrip('#'); return [((c / 255 + .055) / 1.055) ** 2.4 if c / 255 > .04045 else c / 255 / 12.92 for c in (int(h[i:i + 2], 16) for i in (0, 2, 4))] + [1]
def mat(name, color='#888888', rough=.5, metal=0., coat=0., aniso=0., emit=None, trans=0., tex=None):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); o = nt.nodes.new('ShaderNodeOutputMaterial'); b = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(b.outputs[0], o.inputs[0]); I = b.inputs
    I['Base Color'].default_value = srgb(color); I['Roughness'].default_value = rough; I['Metallic'].default_value = metal; I['Coat Weight'].default_value = coat; I['Coat Roughness'].default_value = .05; I['Anisotropic'].default_value = aniso; I['Transmission Weight'].default_value = trans
    if emit: I['Emission Color'].default_value = srgb(emit); I['Emission Strength'].default_value = 3
    return m, nt, b
LOOK = {  # 名字: (颜色, 粗糙, 金属, 清漆)
 'lp': dict(body=('#f1f1ee', .22, 0, .6), rubber=('#111111', .8), black=('#0d0d0e', .32, 0, .25), satin=('#b9bcbf', .3, 1), dark=('#1a1a1c', .5), alu=('#c9ccd0', .28, 1), brass=('#c79a4b', .25, 1), red=('#b3231d', .4), white=('#f2f2ee', .4), steel=('#d6d8da', .16, 1), gun=('#2a2c2f', .3, .8), accent=('#efefec', .3), glass=('#dfe9e6', .05, 0, 1), felt=('#1b1b1d', .95), ink=('#1a1a1a', .6), inkl=('#f0f0ee', .6), w1=('#e23b2e', .5), w2=('#2c6fd1', .5), w3=('#2f9d55', .5), w4=('#f0f0ee', .5)),
 'cd': dict(body=('#3a3b3d', .45, .3), dark=('#141416', .5), rubber=('#111111', .8), steel=('#d2d4d6', .18, 1), alu=('#c4c7ca', .3, 1), screen=('#050708', .08, 0, 1), black=('#0f0f11', .4), satin=('#cfd1d4', .24, 1), ledplay=('#3bd07a', .4), ledpause=('#e0a030', .4), white=('#f0f0ee', .4), red=('#b3231d', .4), ink=('#17181a', .6), inkl=('#efefec', .6)),
}

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = SPP; sc.cycles.use_adaptive_sampling = False; sc.cycles.max_bounces = 8
    sc.cycles.use_denoising = True; sc.cycles.denoiser = 'OPENIMAGEDENOISE'; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .35
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55; return sc
def area(at, to, size, power, color=(1, 1, 1)):
    l = bpy.data.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = size; l.energy = power; l.color = color; o = bpy.data.objects.new('a', l); bpy.context.collection.objects.link(o); o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
def ring(name, r0, r1, z, material, n=256, up=True):
    me = bpy.data.meshes.new(name); v = [(r * math.cos(i / n * math.tau), r * math.sin(i / n * math.tau), z) for r in (r0, r1) for i in range(n)]; f = [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
    me.from_pydata(v, [], f); u = me.uv_layers.new(name='UVMap'); [setattr(u.data[l.index], 'uv', (me.vertices[l.vertex_index].co.x / r1 / 2 + .5, me.vertices[l.vertex_index].co.y / r1 / 2 + .5)) for l in me.loops]; me.materials.append(material); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o
def around(nt, b):
    """切向绕着圆心：唱片纹路、碟面的反光拉成一道道"""
    t = nt.nodes.new('ShaderNodeTangent'); t.direction_type = 'RADIAL'; t.axis = 'Z'; nt.links.new(t.outputs[0], b.inputs['Tangent'])
def words(t, size, at, m, parent):
    c = bpy.data.curves.new('t', 'FONT'); c.body = t; c.font = bpy.data.fonts.load(FONT, check_existing=True); c.size = size; c.align_x = 'CENTER'; c.align_y = 'CENTER'; o = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(o); o.data.materials.append(m); o.parent = parent; o.location = at; return o
def load(f, look):
    bpy.ops.import_scene.gltf(filepath=f); [mat(m.name.split('.')[0] if m.name in LOOK[look] else m.name, *(LOOK[look].get(m.name) or ('#808080',))) for m in list(bpy.data.materials)]; return {o.name: o for o in bpy.data.objects if o.type == 'MESH'}
def shoot(sc, name, eye, to, lens, w=W, h=W):
    c = bpy.data.cameras.new('c'); c.lens = lens; o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); o.location = eye; o.rotation_euler = (Vector(to) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler(); sc.camera = o
    # 只留影子，底色由网页来铺
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, 0)); bpy.context.active_object.is_shadow_catcher = True; sc.render.film_transparent = True; sc.render.image_settings.color_mode = 'RGBA'
    sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True)

def lp():
    sc = reset(); P = load(DECK, 'lp'); z = .865; x, y = 1.75, 1.25; a = math.radians(244)
    for n, o in P.items():
        if n.startswith(('arm', 'yoke')): o.matrix_world = Matrix.Translation((x, y, 1.09)) @ Matrix.Rotation(a, 4, 'Z') @ o.matrix_world
    m, nt, b = mat('vinyl', '#050506', .3, 0, 0, .9); b.inputs['Specular IOR Level'].default_value = .32; around(nt, b); w = nt.nodes.new('ShaderNodeTexWave'); w.wave_type = 'RINGS'; w.rings_direction = 'Z'; w.inputs['Scale'].default_value = 60; bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = .05; tc = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tc.outputs['Object'], w.inputs['Vector']); nt.links.new(w.outputs[1], bump.inputs['Height']); nt.links.new(bump.outputs[0], b.inputs['Normal'])
    ring('grooves', .6, 1.46, z + .02, m); lead, nt, b = mat('lead', '#060607', .25); b.inputs['Specular IOR Level'].default_value = .3; ring('dead', .5, .605, z + .02, lead); ring('lip', 1.46, 1.508, z + .019, lead); bpy.ops.mesh.primitive_cylinder_add(radius=1.508, depth=.018, location=(0, 0, z + .0095), vertices=256); bpy.context.active_object.data.materials.append(lead)
    lab = mat('label', '#d5401f', .6)[0]; l = ring('label', .036, .5, z + .0215, lab); words('PlaVin', .17, (0, .24, .001 + z + .0215), mat('say', '#ffffff', .6)[0], l); l.rotation_euler = (0, 0, math.radians(28)); bpy.ops.mesh.primitive_cylinder_add(radius=.035, depth=.12, location=(0, 0, z + .05)); bpy.context.active_object.data.materials.append(mat('pin', '#d6d8da', .16, 1)[0])
    area((-4, 5, 6), (0, 0, .6), (5, 3), 420); area((5, -3, 5), (0, 0, .6), (3, 4), 160); area((0, 7, 2.4), (0, 0, .8), (8, 1.4), 170)
    shoot(sc, 'lp', (3.1, -7.4, 6.0), (.46, -.05, .3), 55, W, int(W * .82))

def cd():
    sc = reset(); P = load(PLAYER, 'cd'); out = 1.36
    for n, o in P.items():
        if n.startswith('drawer'): o.location.y -= out
    c = Vector((-.375, -.76 - out, .706)); alu, nt, b = mat('foil', '#d9dce0', .2, 1, .4, .8); around(nt, b)
    # 印了字的一面朝上：银底，中间一圈透明，衍射的彩色只在反光里带一点
    d = ring('disc', .23, .58, 0, alu); d.location = c; clear = mat('hub', '#e9eef0', .08, 0, .6, 0, None, .85)[0]; h = ring('hub', .075, .232, 0, clear); h.location = c; r = ring('rim', .58, .6, 0, clear); r.location = c; words('PlaVin', .15, (0, .38, .002), mat('say', '#17181a', .5)[0], d); words('COMPACT DISC SIMULATOR', .035, (0, -.42, .002), bpy.data.materials['say'], d)
    lw = nt.nodes.new('ShaderNodeTexGradient'); lw.gradient_type = 'RADIAL'; tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMath'); mp.operation = 'MULTIPLY'; mp.inputs[1].default_value = 3; fr = nt.nodes.new('ShaderNodeMath'); fr.operation = 'FRACT'; hs = nt.nodes.new('ShaderNodeCombineColor'); hs.mode = 'HSV'; hs.inputs[1].default_value = .42; hs.inputs[2].default_value = .9
    nt.links.new(tc.outputs['Object'], lw.inputs[0]); nt.links.new(lw.outputs[1], mp.inputs[0]); nt.links.new(mp.outputs[0], fr.inputs[0]); nt.links.new(fr.outputs[0], hs.inputs[0]); nt.links.new(hs.outputs[0], b.inputs['Base Color'])
    glow = mat('digits', '#0c2a22', .4, 0, 0, 0, '#7dffd2')[0]
    # 显示屏：第 1 首，3 分 24 秒
    SEG = [0b1110111, 0b0100100, 0b1011101, 0b1101101, 0b0101110, 0b1101011]; scr = [v.co for p in P['static'].data.polygons if P['static'].data.materials[p.material_index].name.startswith('screen') for v in [P['static'].data.vertices[i] for i in p.vertices]]
    x0, x1, z0, z1 = min(v.x for v in scr), max(v.x for v in scr), min(v.z for v in scr), max(v.z for v in scr); y = min(v.y for v in scr) - .004; print('屏', x0, x1, y, z0, z1)
    bars = [(0, 1, 1, 0), (-1, .5, 0, 1), (1, .5, 0, 1), (0, 0, 1, 0), (-1, -.5, 0, 1), (1, -.5, 0, 1), (0, -1, 1, 0)]; hh = (z1 - z0) * .19; ww = hh * .5
    for i, n in enumerate([0, 1, 0, 3, 2, 4]):
        cx = x0 + (x1 - x0) * (.12 + .13 * i + .07 * (i // 2)); cz = (z0 + z1) / 2 - .01
        for k, (dx, dz, flat, _) in enumerate(bars):
            if not SEG[n] >> k & 1: continue
            bpy.ops.mesh.primitive_plane_add(size=1, location=(cx + dx * ww, y, cz + dz * hh), rotation=(math.pi / 2, 0, 0)); o = bpy.context.active_object; o.scale = (ww * 1.5, .014, 1) if flat else (.014, hh * .8, 1); o.data.materials.append(glow)
    area((-4, 3, 7), (0, 0, .6), (6, 4), 460); area((4.5, -6, 4), (0, 0, .5), (3, 4), 150); area((-3, -8, 5), (0, 0, .3), (6, 2), 130); area((0, 7, 2.4), (0, 0, .8), (8, 1.4), 120)
    shoot(sc, 'cd', (3.1, -8.4, 4.7), (.2, -.75, .3), 55, W, int(W * .82))

def fade(name):
    """影子到画面边上淡掉，不留一条直边；存成带透明的 webp"""
    import numpy as np; from PIL import Image
    a = np.asarray(Image.open(f'{OUT}/{name}.png').convert('RGBA')).astype(np.float32); h, w = a.shape[:2]; y, x = np.mgrid[0:h, 0:w]; d = np.minimum(np.minimum(x, w - 1 - x) / w, np.minimum(y, h - 1 - y) / h); t = np.clip(d / .11, 0, 1); k = t * t * (3 - 2 * t); solid = a[..., 3] > 250
    a[..., 3] = np.where(solid, a[..., 3], a[..., 3] * k); Image.fromarray(a.astype(np.uint8)).save(f'{OUT}/door-{name}.webp', quality=86, method=6)
os.makedirs(OUT, exist_ok=True)
for n in WHICH: globals()[n](); fade(n)
