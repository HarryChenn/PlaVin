"""五台唱机：前四台各配一套桌面，留声机放 78 转。比例和布局照真实唱机的几种经典做法来，牌子和名字是虚构的。用法：python turntables.py 字体.ttf 输出目录 [机型…]；环境变量 RES 遮蔽图边长、SPP 采样
每个能动的部件是一个节点（platter、arm、yoke、start、rpm33、cue、vol、power、crank…），网页按名字接上动作。唱臂在自己的坐标里做：原点是支点，x 指向唱头。"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

FONT_FILE, OUT = sys.argv[1], sys.argv[2]; WHICH = sys.argv[3:] or ['slim', 'idler', 'radial', 'direct', 'horn']; RES = int(os.environ.get('RES', 512)); SPP = int(os.environ.get('SPP', 32))
# 和网页里同一套尺寸
HALF, ARM_Y, PIVOT_DIST, ARM_LEN, BETA = .011, .2, 2.15, 2.3, .37
def dims(top, deck):
    """盘面、台面离桌子多高：每台不一样，和 `src/scene/turntables.ts` 里的 top、deck 对得上"""
    global Y0, DECK, TOP; Y0, DECK, TOP = top, deck, top + HALF + ARM_Y
dims(1.3, 1.14); PX, PZ = 1.75, -1.25; ang = lambda r: math.acos((PIVOT_DIST ** 2 + ARM_LEN ** 2 - r * r) / (2 * PIVOT_DIST * ARM_LEN)); BASE = math.atan2(-PZ, -PX); REST = BASE - ang(2.04)
CB, SB = math.cos(BETA), math.sin(BETA); NX, NZ = ARM_LEN - .52 * CB, -.52 * SB
NAMES = 'body body2 alu steel satin black gun rubber dark wood felt glass brass leather cream grille gold white red ink inkl accent lamp33 lamp45 lampP lampT enamel w1 w2 w3 w4'.split()

# ---------- 唱臂 ----------
def cartridge(kind, M):
    """唱头：壳体、换针座、针杆、四根引线。原点在头壳根部，x 向前，针尖在 (.52, -.2, 0)"""
    if kind == 'coil':
        plate(.20, .50, -.085, .085, -.075, -.018, M['brass'], .02, .012, 3); plate(.23, .48, -.07, .07, -.135, -.07, M['black'], .03, .012, 3); lathe([(0, 0), (.03, 0), (.03, .01), (0, .01)], M['red'], (.355, -.105, .071), (0, 0, 1), 20, group=state['group'])
        rod((.44, -.128, 0), (.515, -.186, 0), .008, .006, M['steel'], 10, .002, **g())
    else:
        plate(.225, .495, -.085, .085, -.062, -.018, M['dark'], .012, .01, 3); plate(.24, .44, -.066, .066, -.12, -.055, M['dark'], .012, .01, 3)
        o = raw(prism([(0, 0), (.13, 0), (.158, .03), (.12, .082), (.02, .09), (0, .06)], -.052, .052, .008, 3), 'n'); me = bake_mods(o); bpy.data.objects.remove(o); me.transform(Matrix.Translation(P(.375, -.05, 0)) @ Matrix.Rotation(math.radians(90), 4, 'X') @ Matrix.Identity(4)); add(me, 'nose', M['accent'], None, state['group'], angle=40)
        for z in (-.0535, .0535): plate(.262, .35, z - .0006, z + .0006, -.1, -.072, M['inkl'], 0, 0, 1, fine=0)
        rod((.43, -.13, 0), (.518, -.188, 0), .0075, .005, M['steel'], 10, .002, **g())
    lathe([(0, 0), (.0022, .004), (.007, .02), (.007, .026), (0, .026)], M['steel'], (.52, -ARM_Y, 0), (0, 1, 0), 12, group=state['group'])
    for i, c in enumerate(('w1', 'w2', 'w3', 'w4')): z = (i - 1.5) * .036; tube([(.06, -.012, z * .6), (.12, -.05 - (i % 2) * .014, z), (.17, -.052, z * 1.1), (.235, -.045, z)], .0062, M[c], 7, 6, **g()); rod((.205, -.045, z), (.245, -.045, z), .0095, .0095, M['brass'], 8, .001, **g())

def shell(M, kind='slot', mat_='black'):
    """唱头壳：开槽减重，手指提片"""
    pts = [(-.05, -.05), (.10, -.098), (.485, -.098), (.505, -.08), (.505, .08), (.485, .098), (.10, .098), (-.05, .05)]
    if kind == 'holes': cuts = [ccut(.10 + i * .062, q, .0165, -.1, .1, 20) for i in range(5) for q in (-.04, .04)]
    else: cuts = [bcut(.17, .42, q - .012, q + .012, -.1, .1, .011) for q in (-.054, .054)] + ([ccut(.13, 0, .022, -.1, .1, 24)] if kind == 'slot' else [bcut(.12, .20, -.03, .03, -.1, .1, .028)])
    plate(0, 0, 0, 0, -.017, .012, M[mat_], 0, .006, 2, cuts, .004, pts=pts)
    for q in (-.054, .054): lathe([(0, 0), (.021, 0), (.021, .012), (.017, .016), (0, .016)], M['steel'], (.355, .012, q), (0, 1, 0), 20, group=state['group']); lathe([(0, 0), (.009, 0), (0, .001)], M['ink'], (.355, .0285, q), (0, 1, 0), 6, group=state['group'])
    tube([(.40, .006, -.09), (.43, .006, -.15), (.47, .012, -.215), (.485, .04, -.262)], lambda t: .014 - .004 * t, M['steel'], 12, 6, .55, **g())

def arm(kind, M, tube_='steel', shell_='black', weight='satin', cart='mm', r=.034):
    """yoke 只跟着转，arm 还会抬"""
    node('yoke'); ring = [(.150, -.028), (.186, -.028), (.186, .028), (.150, .028), (.150, -.028)]
    turned(ring, M['satin'], (0, 0, 0), (1, 0, 0), 72, .006)
    for s in (-1, 1): turned([(0, 0), (.03, 0), (.03, .035), (.022, .045), (0, .045)], M['steel'], (0, 0, s * .175), (0, 0, s), 24, .004); lathe([(0, 0), (.02, 0), (.02, .001), (0, .001)], M['dark'], (0, 0, s * .2205), (0, 0, s), 6, group='yoke')
    turned([(0, -.24), (.062, -.24), (.062, -.19), (.05, -.18), (.05, -.165), (.07, -.15), (0, -.14)], M['satin'], (0, 0, 0), n=40, b=.004)
    node('arm'); plate(-.075, .085, -.06, .06, -.062, .062, M['black'], .02, .014, 3)
    for s in (-1, 1): rod((0, 0, s * .055), (0, 0, s * .15), .012, .012, M['steel'], 12, .002, **g())
    if kind == 's': pts = [(.06, 0, 0), (.42, 0, .004), (.72, 0, .045), (1.02, 0, .035), (1.32, 0, -.10), (NX - .22 * CB, 0, NZ - .22 * SB), (NX, 0, NZ)]
    else: pts = [(.06, 0, 0), (NX * .5, 0, NZ * .5), (NX, 0, NZ)]
    tube(pts, r if kind == 's' else (lambda t: r * (1.12 - .2 * t)), M[tube_], 20, 12, **g()); turned([(0, 0), (r + .02, 0), (r + .02, .05), (r + .008, .07), (0, .07)], M['steel'], (.08, 0, 0), (1, 0, 0), 32, .004)
    # 平衡锤：后面滚花，前面是刻度环
    rod((-.62, 0, 0), (-.07, 0, 0), .03, .03, M['steel'], 20, .006, **g())
    if weight == 'satin':
        turned([(0, 0), (.13, 0), (.168, .012), (.168, .15), (.158, .16), (.158, .176), (.168, .186), (.168, .225), (0, .225)], M['satin'], (-.27, 0, 0), (-1, 0, 0), 72, .006); knurled([(.168, .02), (.1715, .022), (.1715, .14), (.168, .142)], M['satin'], (-.27, 0, 0), (-1, 0, 0), 110, .005, (.021, .141))
        turned([(.05, 0), (.155, 0), (.155, .034), (.05, .034)], M['black'], (-.232, 0, 0), (-1, 0, 0), 64, .004)
        for i in range(30):
            a = i / 30 * math.tau; L = .02 if i % 5 else .034; q = quad3((-.2495 + .0, math.cos(a) * .1556, math.sin(a) * .1556), (0, -math.sin(a) * .003, math.cos(a) * .003), (L * .45, 0, 0), M['inkl'])
    else: turned([(0, 0), (.12, 0), (.15, .02), (.15, .2), (.12, .22), (0, .22)], M[weight], (-.27, 0, 0), (-1, 0, 0), 64, .008); turned([(.149, .095), (.1535, .095), (.1535, .105), (.149, .105)], M['brass' if weight == 'black' else 'steel'], (-.27, 0, 0), (-1, 0, 0), 64, .002)
    k = len(bag); knurled([(0, -.05), (.046, -.05), (.056, -.04), (.056, .035), (.046, .045), (.04, .055), (0, .055)], M['steel' if kind == 's' else shell_], (0, 0, 0), (1, 0, 0), 36, .004, (-.04, .035)); shell(M, 'slot' if kind == 's' else 'pill', shell_); cartridge(cart, M)
    moved(k, Matrix.Translation(P(NX, 0, NZ)) @ rot('y', -math.degrees(BETA)))

def arm_base(M, y=None, disc='satin', ring='satin', r0=.45, ticks='ink'):
    y = y or DECK; node('static'); h = TOP - .24 - y
    turned([(0, 0), (r0, 0), (r0, h * .32), (r0 - .02, h * .36), (0, h * .36)], M[disc], (PX, y, PZ), n=96, b=.01)
    knurled([(.36, h * .36), (.36, h * .42), (.37, h * .44), (.37, h * .74), (.36, h * .76), (0, h * .76)], M[ring], (PX, y, PZ), teeth=140, depth=.005, band=(h * .435, h * .745)); turned([(0, h * .76), (.27, h * .76), (.27, h * .94), (.25, h * 1.0), (0, h)], M['satin'], (PX, y, PZ), n=72, b=.008)
    for i in range(24): a = i / 24 * math.tau; L = .03 if i % 4 else .05; strip_r(PX, PZ, r0 - .028 - L, r0 - .028, a, .004, y + h * .36 + .001, M[ticks])
    # 托住唱臂的升降片
    a0 = REST; q = [(PX + math.cos(a0 + d) * .47, TOP - .052, PZ + math.sin(a0 + d) * .47) for d in (-.34, -.1, .16, .42, .62)]; tube(q, .011, M['steel'], 10, 6, **g())
    for d in (-.1, .42): rod((PX + math.cos(a0 + d) * .47, y + .02, PZ + math.sin(a0 + d) * .47), (PX + math.cos(a0 + d) * .47, TOP - .05, PZ + math.sin(a0 + d) * .47), .015, .015, M['steel'], 14, .003, **g()); turned([(0, 0), (.035, 0), (.035, .03), (0, .03)], M['satin'], (PX + math.cos(a0 + d) * .47, y, PZ + math.sin(a0 + d) * .47), n=24, b=.004)

def arm_rest(M, y=None, post='black', clip='black'):
    y = y or DECK; node('static'); x, z = PX + math.cos(REST) * 1.02, PZ + math.sin(REST) * 1.02
    turned([(0, 0), (.055, 0), (.055, .03), (.03, .045), (.026, TOP - y - .1), (.034, TOP - y - .075), (0, TOP - y - .07)], M[post], (x, y, z), n=28, b=.004); k = len(bag)
    tube([(0, .062, -.056), (0, .02, -.056), (0, -.036, -.04), (0, -.052, 0), (0, -.036, .04), (0, .035, .056), (0, .075, .034)], .0125, M[clip], 10, 6, **g()); moved(k, Matrix.Translation(P(x, TOP - .008, z)) @ rot('y', -math.degrees(REST)))

def cue_lever(M, y=None, knob='black', x=2.32, z=-.98):
    y = y or DECK; node('static'); turned([(0, 0), (.075, 0), (.075, .035), (.062, .045), (0, .045)], M['satin'], (x, y, z), n=36, b=.005)
    y += .1; node('cue'); turned([(0, -.055), (.04, -.055), (.04, .015), (.03, .025), (0, .025)], M['steel'], (x, y, z), n=28, b=.004); tube([(x, y, z + .02), (x, y + .005, z + .2), (x, y + .022, z + .36)], .0165, M['steel'], 12, 6, **g()); turned([(0, 0), (.03, 0), (.044, .03), (.044, .11), (.036, .125), (0, .127)], M[knob], (x, y + .018, z + .325), (0, .1, 1), 32, .006)

def spindle(M): turned([(0, 0), (.036, 0), (.036, .135), (.026, .155), (0, .162)], M['steel'], (0, Y0 - .01, 0), n=32, b=.004)
def adaptor(M):
    node('adaptor'); turned([(.037, 0), (.186, 0), (.186, .03), (.16, .046), (.06, .05), (.037, .05)], M['satin'], (0, Y0, 0), n=72, b=.004)
def mat_rings(M, r1, r0=.52, m='rubber', top=None, dip=.012, step=.105):
    """橡胶垫：一圈圈凸棱，中间给标芯让出凹处"""
    p = [(.038, -.03), (.038, -dip), (r0 - .02, -dip), (r0, -.002)]; r = r0
    while r + step < r1 - .03: p += [(r + .012, 0), (r + .03, 0), (r + .042, -.007), (r + step - .008, -.007)]; r += step
    lathe((p + [(r1 - .03, -.004), (r1 - .012, -.004), (r1, -.014), (r1, -.03)])[::-1], M[m], (0, top or Y0, 0), n=128, group=state['group'], angle=28)
def rear(M, y0=.32, y1=.62, z=-1.8, x=1.55, w=.85):
    """背面接口：一对莲花座、接地柱、电源口、铭牌"""
    plate(x - w / 2, x + w / 2, z - .012, z + .03, y0, y1, M['black'], .0, .006, 2, **g()); yc = (y0 + y1) / 2
    for i, c in enumerate(('red', 'white')): cx = x + .12 + i * .17; turned([(0, 0), (.062, 0), (.062, .012), (.045, .014), (.045, .075), (.03, .075), (.03, .02), (0, .02)], M['brass'], (cx, yc, z - .012), (0, 0, -1), 28, .003); turned([(.046, .014), (.056, .014), (.056, .028), (.046, .028)], M[c], (cx, yc, z - .012), (0, 0, -1), 28, .002)
    knurled([(0, 0), (.03, 0), (.045, .01), (.045, .05), (.03, .06), (0, .06)], M['brass'], (x - .08, yc, z - .012), (0, 0, -1), 28, .004, (.01, .05)); plate(x - .36, x - .2, z - .02, z, yc - .07, yc + .07, M['dark'], 0, .008, 2, [prism([(x - .335, -1.9), (x - .225, -1.9), (x - .225, z - .004), (x - .335, z - .004)], yc - .045, yc + .045)], .004)
    text('PHONO  OUT', x + .2, y1 - .035, z - .0135, .035, M['inkl'], 'back'); text('GND', x - .08, y1 - .035, z - .0135, .03, M['inkl'], 'back'); text('AC IN', x - .28, y1 - .035, z - .0135, .03, M['inkl'], 'back')

def feet(M, h, kind='iso', xs=(-1.42, 2.42), zs=(-1.42, 1.42), y=None):
    for x in xs:
        for z in zs:
            if kind == 'iso': turned([(0, 0), (.2, 0), (.235, .02), (.235, h * .36), (.215, h * .42), (.215, h * .5), (.25, h * .56), (.25, h * .9), (.235, h), (0, h)], M['rubber'], (x, 0, z), n=56, b=.008); knurled([(.25, h * .58), (.2545, h * .6), (.2545, h * .86), (.25, h * .88)], M['satin'], (x, 0, z), teeth=90, depth=.005, band=(h * .59, h * .87))
            elif kind == 'spun': turned([(0, 0), (.13, 0), (.15, .012), (.15, .035), (0, .035)], M['rubber'], (x, 0, z), n=48, b=.006); turned([(0, .035), (.2, .035), (.225, .05), (.21, h - .03), (.19, h), (0, h)], M['satin'], (x, 0, z), n=64, b=.01)
            else: turned([(0, 0), (.13, 0), (.16, .02), (.17, h), (0, h)], M['rubber'], (x, 0, z), n=36, b=.008)

def button(n, x, z, M, w=0, d=0, r=0, h=.065, m='satin', label='', y=None, ink='ink', size=.075):
    y = y or DECK; node(n)
    if w: plate(x - w / 2, x + w / 2, z - d / 2, z + d / 2, y - .02, y + h, M[m], .03, .014, 3); 
    else: turned([(0, -.02), (r, -.02), (r, h - .02), (r - .015, h), (r - .03, h), (r - .045, h - .006), (0, h - .006)], M[m], (x, y, z), n=56, b=.004)
    if label: text(label, x, y + h + .0015 - (0 if w else .006), z, size, M[ink])

def mitred(x0, x1, z0, z1, y0, y1, t, M, rb=.022, off=(.1, .2)):
    """四块板斜角拼成的木框，木纹顺着各自的长边"""
    a, b, c, d = (x0, z1), (x1, z1), (x1, z0), (x0, z0); A, B, C, D = (x0 + t, z1 - t), (x1 - t, z1 - t), (x1 - t, z0 + t), (x0 + t, z0 + t)
    for i, (pts, gr) in enumerate((([a, b, B, A], 'x'), ([c, d, D, C], 'x'), ([b, c, C, B], 'z'), ([d, a, A, D], 'z'))): plate(0, 0, 0, 0, y0, y1, M['wood'], 0, rb, 3, (), .006, 'walnut', gr, pts=pts, off=(off[0] + i * .27, off[1] + i * .31))
def belt(M, mx, mz, R1, R2, y, h=.016):
    """皮带：绕着大轮和电机轮"""
    D = math.hypot(mx, mz); b = math.asin((R1 - R2) / D); a = math.atan2(mz, mx); path = []
    for i in range(65): t = a + math.pi / 2 - b + (math.pi + 2 * b) * i / 64; path.append((math.cos(t) * R1, math.sin(t) * R1))
    for i in range(17): t = a - math.pi / 2 + b + (math.pi - 2 * b) * i / 16; path.append((mx + math.cos(t) * R2, mz + math.sin(t) * R2))
    path.append(path[0]); bm = bmesh.new(); rg = [(bm.verts.new(P(x, y - h, z)), bm.verts.new(P(x, y + h, z))) for x, z in path]
    for A, B in zip(rg, rg[1:]): bm.faces.new([A[0], B[0], B[1], A[1]])
    me = bpy.data.meshes.new('belt'); bm.to_mesh(me); bm.free(); o = add(me, 'belt', M['rubber'], None, 'static', angle=60); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .008; s.offset = 0; bake_mods(o)
AIM = lambda a: rot('y', -math.degrees(a))   # 把 +x 转到俯视角度 a

# ---------- 原木：薄底座、玻璃唱盘 ----------
def slim(M):
    dims(.86, .56); node('static'); y0 = .335
    plate(-1.74, 2.73, -1.8, 1.8, y0, DECK, M['body'], .10, .02, 4, [ccut(0, 0, .74, DECK - .05, 2, 96)], .006)
    for x, z in ((-1.38, 1.40), (2.36, 1.40), (.5, -1.44)): turned([(0, 0), (.11, 0), (.165, .025), (.175, .085), (.15, .15), (.12, .20), (.15, y0 - .03), (.16, y0), (0, y0)], M['rubber'], (x, 0, z), n=56, b=.008)
    # 轴承到唱臂根部那条金属筋，盘边和唱臂之间露一截
    k = len(bag); plate(.3, PIVOT_DIST + .19, -.155, .155, 0, .026, M['satin'], .06, .006, 2, [ccut(1.72, 0, .05, -1, 1, 32)], .003); moved(k, Matrix.Translation(P(0, DECK, 0)) @ AIM(math.atan2(PZ, PX)))
    turned([(0, 0), (.2, 0), (.2, .05), (0, .05)], M['satin'], (0, DECK - .05, 0), n=64, b=.006); mx, mz = -.52, -.62
    turned([(0, 0), (.16, 0), (.16, .02), (0, .02)], M['dark'], (mx, DECK - .05, mz), n=48, b=.004); turned([(0, .02), (.06, .02), (.07, .05), (.06, .08), (.07, .11), (.06, .14), (0, .145)], M['alu'], (mx, DECK - .05, mz), n=36, b=.003); belt(M, mx, mz, .603, .065, DECK + .05)
    rear(M, y0 + .02, DECK - .015, -1.8, 1.55, .85); y = DECK + .0012
    # 左前角：船形开关和两档转速
    plate(-1.42 - .115, -1.42 + .115, 1.5 - .165, 1.5 + .165, DECK - .01, DECK + .014, M['dark'], .02, .006, 2, [bcut(-1.42 - .088, -1.42 + .088, 1.5 - .137, 1.5 + .137, DECK - .02, 2, .008)], .003)
    node('start'); o = raw(prism([(-.13, -.02), (.13, -.02), (.13, .042), (.115, .048), (0, .026), (-.115, .034), (-.13, .028)], -.081, .081, .005, 2), 'r'); me = bake_mods(o); bpy.data.objects.remove(o); me.transform(Matrix.Translation(P(-1.42, DECK, 1.5)) @ AIM(-math.pi / 2) @ rot('x', 90) @ Matrix.Identity(4)); add(me, 'rocker', M['black'], None, 'start', angle=30)
    node('static'); text('Halo', 2.30, y, 1.56, .115, M['ink'])
    for r, x in ((33, -1.04), (45, -.77)): button(f'rpm{r}', x, 1.575, M, r=.072, h=.034); node('static'); text(str(r), x, y, 1.70, .042, M['ink'], space=1.1); lathe([(0, 0), (.011, 0), (.01, .004), (0, .007)], M[f'lamp{r}'], (x, DECK, 1.465), n=16, **g())
    # 唱臂底座：三颗螺丝的法兰、一根立柱、伸出去的托架
    h = TOP - .24 - DECK; turned([(0, 0), (.27, 0), (.27, .03), (.2, .045), (.155, .06), (.155, h), (0, h)], M['black'], (PX, DECK + .026, PZ), n=72, b=.006)
    for i in range(3): a = i / 3 * math.tau + .5; screw(PX + math.cos(a) * .225, DECK + .056, PZ + math.sin(a) * .225, .026, M['steel'], dark=M['ink'], kind='hex')
    a0 = REST; q = [(PX + math.cos(a0 + d) * .40, TOP - .068, PZ + math.sin(a0 + d) * .40) for d in (-.3, 0, .3, .55)]; tube(q, .012, M['black'], 10, 6, **g()); a = a0 + .1; plate(0, 0, 0, 0, TOP - .13, TOP - .09, M['black'], 0, .008, 2, pts=[(PX + math.cos(a + d) * R, PZ + math.sin(a + d) * R) for d, R in ((-.35, .12), (-.12, .42), (.12, .42), (.35, .12))])
    for d in (-.05, .25): rod((PX + math.cos(a0 + d) * .40, TOP - .12, PZ + math.sin(a0 + d) * .40), (PX + math.cos(a0 + d) * .40, TOP - .066, PZ + math.sin(a0 + d) * .40), .012, .012, M['steel'], 12, .002, **g())
    arm_rest(M); cue_lever(M, x=2.24, z=-1.0)
    node('platter'); turned([(0, 0), (.62, 0), (.62, .02), (.6, .024), (.6, .076), (.62, .08), (.62, .1), (0, .1)], M['dark'], (0, DECK + .02, 0), n=96, b=.003); turned([(0, -.12), (1.515, -.12), (1.525, -.112), (1.525, -.008), (1.515, 0), (0, 0)], M['glass'], (0, Y0 - .02, 0), n=192, b=.004); turned([(.038, -.02), (.038, 0), (1.478, 0), (1.485, -.006), (1.485, -.02)][::-1], M['felt'], (0, Y0, 0), n=160, b=.004, tex='wool'); spindle(M); adaptor(M)
    # 唱臂：一体铸出来的锥管，根部粗、唱头壳和管子连着
    node('yoke'); turned([(0, -.24), (.155, -.24), (.155, -.165), (.13, -.15), (0, -.15)], M['black'], n=56, b=.006); plate(-.09, .09, -.165, .165, -.155, -.115, M['black'], .03, .008, 3)
    for s in (-1, 1): plate(-.075, .075, s * .15 - .018, s * .15 + .018, -.13, .07, M['black'], .012, .02, 3); turned([(0, 0), (.028, 0), (.028, .012), (0, .016)], M['steel'], (0, 0, s * .168), (0, 0, s), 20, .003)
    knurled([(0, 0), (.115, 0), (.115, .045), (.1, .055), (0, .055)], M['black'], (0, -.01, .186), (0, 0, 1), teeth=48, depth=.004, band=(.004, .042))
    for i in range(7): a = math.radians(-60 + i * 20) + math.pi / 2; quad3((math.cos(a) * .078, -.01 + math.sin(a) * .078, .2415), (-math.sin(a) * .0022, math.cos(a) * .0022, 0), (math.cos(a) * .014, math.sin(a) * .014, 0), M['inkl'])
    node('arm'); plate(-.12, .13, -.085, .085, -.075, .08, M['black'], .04, .03, 4); k = len(bag)
    lathe([(0, 0), (.07, 0), (.066, .05), (.052, .5), (.04, 1.1), (.0325, 1.6), (.0315, math.hypot(NX, NZ) + .03), (0, math.hypot(NX, NZ) + .03)], M['black'], (0, 0, 0), (1, 0, 0), 40, group='arm', angle=60); moved(k, AIM(math.atan2(NZ, NX)))
    rod((-.42, 0, 0), (-.1, 0, 0), .034, .034, M['steel'], 24, .006, **g()); turned([(0, 0), (.15, 0), (.158, .01), (.158, .175), (.15, .185), (0, .185)], M['gun'], (-.19, -.012, 0), (-1, 0, 0), 72, .006); turned([(.1575, .1), (.1595, .102), (.1595, .108), (.1575, .11)], M['steel'], (-.19, -.012, 0), (-1, 0, 0), 72, .001)
    k = len(bag); plate(0, 0, 0, 0, -.019, .014, M['black'], 0, .01, 3, (), .004, pts=[(-.09, -.034), (.06, -.05), (.17, -.092), (.47, -.092), (.50, -.07), (.50, .07), (.47, .092), (.17, .092), (.06, .05), (-.09, .034)]); 
    for q in (-.054, .054): screw(.355, .014, q, .02, M['steel'], dark=M['ink'], kind='hex')
    tube([(.39, .004, -.085), (.42, .008, -.15), (.45, .02, -.205), (.462, .045, -.24)], lambda t: .013 - .004 * t, M['black'], 12, 6, .6, **g()); cartridge('mm', M); moved(k, Matrix.Translation(P(NX, 0, NZ)) @ rot('y', -math.degrees(BETA)))

# ---------- 胡桃：斜角木座、奶白铸铝台面、旋钮换挡、带滑轨的长臂 ----------
def idler(M):
    dims(1.36, 1.10); node('static'); X0, X1, Z = -1.92, 2.92, 1.95
    plate(X0 + .14, X1 - .14, -Z + .14, Z - .14, .05, .2, M['dark'], .02, .006, 1, both=False); feet(M, .07, 'plain', (-1.55, 2.55), (-1.6, 1.6)); mitred(X0, X1, -Z, Z, .15, .98, .17, M)
    plate(X0 + .165, X1 - .165, -Z + .165, Z - .165, .86, .93, M['dark'], .02, 0, 1, fine=0); rear(M, .42, .72, -Z, 1.55)
    # 台面：铸铝喷漆，边上一圈台阶
    plate(-1.725, 2.725, -1.755, 1.755, .95, 1.045, M['enamel'], .24, .03, 4, (), .006); plate(-1.67, 2.67, -1.70, 1.70, 1.0, DECK, M['enamel'], .20, .035, 5, [ccut(0, 0, 1.56, DECK - .05, 2, 160), bcut(1.635, 2.565, -1.585, .945, DECK - .045, 2, .05)], .01, both=False)
    turned([(0, 0), (1.555, 0), (1.555, .004), (0, .004)], M['dark'], (0, DECK - .05, 0), n=128, b=.001); 
    for x, z in ((-1.52, -1.55), (2.42, 1.52), (-.02, 1.63)): screw(x, DECK, z, .036, M['steel'], dark=M['ink'], kind='hex')
    # 唱臂板：一块胡桃木，三颗螺丝
    yb = DECK + .04; plate(1.615, 2.585, -1.605, .965, DECK - .045, yb, M['wood'], .04, .014, 3, (), .004, 'walnut', 'z', off=(.62, .11))
    for x, z in ((1.71, -1.51), (2.49, -1.51), (2.10, .87)): screw(x, yb, z, .034, M['steel'], dark=M['ink'], kind='hex')
    # 换挡旋钮：OFF 朝前，左 33 右 45
    cx, cz = -1.36, 1.37; turned([(0, 0), (.232, 0), (.232, .012), (.22, .018), (0, .018)], M['steel'], (cx, DECK, cz), n=80, b=.003); y = DECK + .0012
    for a, t in ((math.pi, '33'), (0, '45'), (math.pi / 2, 'OFF')): text(t, cx + math.cos(a) * .315, y, cz + math.sin(a) * (.31 if t != 'OFF' else .285), .078 if t != 'OFF' else .05, M['ink'], space=1.05)
    for i in range(13): a = math.pi * i / 12; strip_r(cx, cz, .242, .262 if i % 6 else .272, a, .0032, y, M['ink'])
    node('start'); knurled([(0, .018), (.2, .018), (.205, .024), (.205, .062), (.19, .072), (0, .072)], M['black'], (cx, DECK, cz), teeth=72, depth=.004, band=(.023, .063)); k = len(bag)
    plate(-.055, .055, -.17, .17, .07, .175, M['black'], .05, .02, 4, (), .004); plate(-.0055, .0055, .02, .15, .1745, .1765, M['inkl'], 0, 0, 1, fine=0); moved(k, Matrix.Translation(P(cx, DECK, cz)))
    # 频闪小窗、铭牌
    node('static'); wx, wz = 1.22, 1.52; plate(wx - .20, wx + .20, wz - .095, wz + .095, DECK - .01, DECK + .022, M['steel'], .07, .01, 3, [bcut(wx - .15, wx + .15, wz - .05, wz + .05, DECK - .1, 2, .045)], .004); plate(wx - .152, wx + .152, wz - .052, wz + .052, DECK + .0005, DECK + .004, M['lampP'], .045, 0, 1, fine=0)
    for j in range(3):
        for i in range(9): plate(wx - .128 + i * .032 - .007, wx - .128 + i * .032 + .007, wz - .033 + j * .033 - .009, wz - .033 + j * .033 + .009, DECK + .004, DECK + .0055, M['ink'], 0, 0, 1, fine=0)
    plate(1.80, 2.30, 1.385, 1.535, DECK - .005, DECK + .012, M['black'], .02, .004, 2); text('ORCHARD', 2.05, DECK + .0132, 1.443, .066, M['gold'], space=1.2); text('TRANSCRIPTION  No. 2', 2.05, DECK + .0132, 1.503, .026, M['gold'], space=1.15)
    # 唱臂底座：带长槽的滑轨板，立柱能前后挪
    k = len(bag); plate(-.62, .40, -.235, .235, 0, .045, M['black'], .23, .012, 3, [bcut(-.46, .24, -.085, .085, -1, 1, .08)], .005); plate(-.27, .20, -.16, .16, .043, .085, M['satin'], .05, .012, 3)
    for x in (-.21, .14): screw(x, .085, -.105, .028, M['steel'], dark=M['ink'], kind='hex'); screw(x, .085, .105, .028, M['steel'], dark=M['ink'], kind='hex')
    for x in (-.535, .32): screw(x, .045, 0, .036, M['steel'], dark=M['ink'], kind='hex')
    moved(k, Matrix.Translation(P(PX, yb, PZ)) @ AIM(BASE)); h = TOP - .2 - yb; turned([(0, .08), (.125, .08), (.125, .13), (.1, .145), (.075, .15), (.075, h), (0, h)], M['satin'], (PX, yb, PZ), n=64, b=.005); turned([(.072, h - .05), (.098, h - .05), (.098, h - .015), (.072, h - .015)], M['steel'], (PX, yb, PZ), n=48, b=.004)
    a0 = REST; q = [(PX + math.cos(a0 + d) * .47, TOP - .05, PZ + math.sin(a0 + d) * .47) for d in (-.32, -.05, .2, .5)]; tube(q, .0115, M['steel'], 10, 6, **g()); d = .1; rod((PX + math.cos(a0 + d) * .47, yb, PZ + math.sin(a0 + d) * .47), (PX + math.cos(a0 + d) * .47, TOP - .05, PZ + math.sin(a0 + d) * .47), .02, .02, M['steel'], 16, .003, **g()); turned([(0, 0), (.055, 0), (.055, .1), (.03, .12), (0, .12)], M['satin'], (PX + math.cos(a0 + d) * .47, yb, PZ + math.sin(a0 + d) * .47), n=32, b=.004)
    arm_rest(M, yb, 'steel', 'steel'); cue_lever(M, yb, x=2.36, z=-.86)
    node('platter'); turned([(0, -.2), (1.42, -.2), (1.45, -.185), (1.47, -.15), (1.505, -.14), (1.515, -.13), (1.515, -.035), (1.505, -.025), (1.46, -.022), (0, -.022)], M['alu'], (0, Y0, 0), n=192, b=.006)
    for j in range(2): turned([(1.5148, -.105 + j * .035), (1.5175, -.103 + j * .035), (1.5175, -.095 + j * .035), (1.5148, -.093 + j * .035)], M['black'], (0, Y0, 0), n=160, b=.001)
    mat_rings(M, 1.485, .53, step=.08); spindle(M); adaptor(M)
    # 细长的 J 形钢管臂，打孔的唱头壳，两截配重和一根挂着小砝码的侧杆
    node('yoke'); turned([(0, -.205), (.07, -.205), (.07, -.15), (.055, -.14), (.055, -.09), (0, -.09)], M['steel'], n=48, b=.004); plate(-.075, .075, -.15, .15, -.1, -.07, M['satin'], .02, .008, 3)
    for s in (-1, 1): plate(-.06, .06, s * .135 - .014, s * .135 + .014, -.08, .045, M['satin'], .008, .012, 3); screw(0, 0, s * .149, .026, M['steel'], (0, 0, s), M['ink'], 'hex')
    node('arm'); plate(-.1, .1, -.075, .075, -.05, .062, M['satin'], .02, .016, 3); rod((0, 0, -.13), (0, 0, .13), .014, .014, M['steel'], 14, .002, **g()); plate(-.05, .05, -.045, .045, .06, .074, M['black'], .012, .005, 2)
    pts = [(.08, 0, 0), (.6, 0, .0), (1.15, 0, .0), (NX - .52, 0, -.035), (NX - .25 * CB, 0, NZ - .25 * SB), (NX, 0, NZ)]; tube(pts, .0255, M['steel'], 22, 14, **g()); turned([(0, 0), (.05, 0), (.05, .06), (.034, .075), (0, .075)], M['satin'], (.09, 0, 0), (1, 0, 0), 36, .004)
    rod((-.66, 0, 0), (-.08, 0, 0), .026, .026, M['steel'], 20, .005, **g()); turned([(0, 0), (.118, 0), (.128, .008), (.128, .115), (.118, .123), (0, .123)], M['satin'], (-.3, -.02, 0), (-1, 0, 0), 64, .005); knurled([(.128, .02), (.131, .022), (.131, .1), (.128, .102)], M['satin'], (-.3, -.02, 0), (-1, 0, 0), 90, .004, (.021, .101)); turned([(0, 0), (.118, 0), (.128, .008), (.128, .115), (.118, .123), (0, .123)], M['satin'], (-.445, -.02, 0), (-1, 0, 0), 64, .005)
    rod((-.42, .0, .125), (.06, .0, .125), .0095, .0095, M['steel'], 12, .002, **g()); plate(.0, .06, .06, .14, -.02, .02, M['satin'], .01, .006, 2); turned([(0, 0), (.045, 0), (.045, .08), (0, .08)], M['steel'], (-.12, 0, .125), (-1, 0, 0), 32, .004)
    for i in range(6): quad3((-.02 - i * .022 * 1.0, .0098, .125), (.001, 0, 0), (0, 0, .0055), M['ink'])
    k = len(bag); knurled([(0, -.06), (.036, -.06), (.044, -.05), (.044, .02), (.036, .03), (0, .03)], M['satin'], (0, 0, 0), (1, 0, 0), 32, .003, (-.045, .018)); shell(M, 'holes', 'satin'); cartridge('coil', M); moved(k, Matrix.Translation(P(NX, 0, NZ)) @ rot('y', -math.degrees(BETA)))

# ---------- 纯白：直线唱臂的全自动机，一整块拉丝铝 ----------
RZ = -1.5    # 滑车那条线离主轴多远
def radial(M):
    dims(.92, .80); node('static'); X0, X1, Z = -1.86, 2.98, 1.92
    plate(X0 + .2, X1 - .2, -Z + .2, Z - .2, 0, .3, M['dark'], .05, .01, 2, both=False); mitred(X0, X1, -Z, Z, .26, .745, .1, M, .012); rear(M, .30, .56, -Z, 1.55)
    plate(X0 + .09, X1 - .09, -Z + .09, Z - .09, .60, .70, M['dark'], .02, 0, 1, fine=0); S = 2.235; slot = bcut(.06, 2.15, RZ - .215, RZ + .215, DECK - .5, 2, .05); T0 = .735
    plate(X0 + .012, S - .006, -Z + .012, Z - .012, T0, DECK, M['alu'], .035, .010, 3, [ccut(0, 0, 1.60, .5, 2, 192), slot], .006); bx0, bx1, bz0, bz1 = 2.32, 2.88, .26, 1.70
    plate(S + .006, X1 - .012, -Z + .012, Z - .012, T0, DECK, M['alu'], .035, .010, 3, [bcut(bx0 - .012, bx1 + .012, bz0 - .012, bz1 + .012, .5, 2, .02)], .006); plate(bx0 - .012, bx1 + .012, bz0 - .012, bz1 + .012, .70, DECK - .045, M['dark'], .01, 0, 1, fine=0)
    turned([(0, 0), (1.605, 0), (1.605, .01), (0, .01)], M['dark'], (0, .70, 0), n=128, b=.001)
    # 滑车底下的两根导轨和丝杠
    for z, r_ in ((RZ - .15, .017), (RZ + .15, .017)): rod((.0, .735, z), (2.2, .735, z), r_, r_, M['steel'], 16, .002, **g())
    lathe([(0, 0)] + [(.012 + .005 * (i % 2), i * .0125) for i in range(176)] + [(0, 176 * .0125)], M['brass'], (.0, .73, RZ), (1, 0, 0), 12, group='static', angle=60); y = DECK + .0012
    text('Meridian', X0 + .14, y, Z - .16, .085, M['ink'], align='LEFT'); text('LINEAR  TRACKING', X0 + .14, y, Z - .075, .028, M['ink'], align='LEFT', space=1.2)
    # 停臂位置的小托
    plate(2.0, 2.08, -.30, -.18, DECK, DECK + .035, M['dark'], .02, .008, 2)
    # 右前角一整块按键
    def key(n, x0, x1, z0, z1, t='', size=.075):
        node(n); plate(x0 + .006, x1 - .006, z0 + .006, z1 - .006, DECK - .06, DECK - .004, M['satin'], .012, .008, 3, (), .004)
        if t: text(t, (x0 + x1) / 2, DECK - .0028, (z0 + z1) / 2, size, M['ink'], space=1.05)
    m = (bx0 + bx1) / 2; key('rpm33', bx0, m, bz0, .62, '33'); key('rpm45', m, bx1, bz0, .62, '45'); key('cue', bx0, bx1, .62, 1.04); key('start', bx0, bx1, 1.04, bz1, 'ON', .11)
    node('cue'); 
    for s in (-1, 1): o = raw(prism([(m + s * .09 - .045, .83 + .022 * s), (m + s * .09 + .045, .83 + .022 * s), (m + s * .09, .83 - .045 * s + .0)][::s], DECK - .0045, DECK - .0028), 't'); me = bake_mods(o); bpy.data.objects.remove(o); add(me, 'tri', M['ink'], None, 'cue', smooth=False)
    node('static')
    for r, x in ((33, bx0 + .045), (45, m + .045)): lathe([(0, 0), (.011, 0), (.01, .004), (0, .006)], M[f'lamp{r}'], (x, DECK - .004, bz0 + .045), n=16, **g())
    # 唱盘：黑色，二十四条长短相间的筋托着唱片
    node('platter'); turned([(0, -.17), (1.54, -.17), (1.565, -.15), (1.565, -.045), (1.555, -.035), (1.52, -.034), (0, -.034)], M['black'], (0, Y0, 0), n=192, b=.005); turned([(1.5655, -.13), (1.571, -.126), (1.571, -.058), (1.5655, -.054)], M['steel'], (0, Y0, 0), n=192, b=.002); turned([(.0, -.034), (.40, -.034), (.40, -.012), (.38, -.006), (.06, -.006), (0, -.006)], M['black'], (0, Y0, 0), n=96, b=.004)
    for i in range(24):
        a = i / 24 * math.tau; r0 = .52 if i % 2 == 0 else 1.0; k = len(bag); plate(r0, 1.49, -.022, .022, Y0 - .036, Y0, M['rubber'], .02, .009, 3, (), 0); moved(k, AIM(a))
    spindle(M); adaptor(M)
    # 滑车和两根平行的臂：右边拾音，左边找唱片边缘。坐标原点在滑车中心
    node('yoke'); lo = DECK - TOP; plate(-.375, .115, -.17, .17, lo - .05, lo + .012, M['dark'], .02, .004, 2)
    # 侧面是斜的：前脸往后倒，臂从一条黑缝里伸出来
    side = [(-.15, lo + .02), (.15, lo + .02), (.12, -.045), (.075, .058), (-.135, .058), (-.15, .04)]; o = raw(prism([(a, b) for a, b in side], -.35, .09, .012, 3), 'c'); me = bake_mods(o); bpy.data.objects.remove(o); me.transform(Matrix(((0, 0, 1, 0), (-1, 0, 0, 0), (0, -1, 0, 0), (0, 0, 0, 1)))); world_uv(me, 'brush', 'x'); add(me, 'carriage', M['satin'], None, 'yoke', angle=30); plate(-.345, .085, .06, .128, -.036, .036, M['dark'], .004, 0, 1, fine=0)
    plate(-.288, -.232, .1, 1.40, -.022, .022, M['satin'], .01, .009, 3, (), .003); plate(-.302, -.218, 1.34, 1.53, -.07, .026, M['satin'], .016, .014, 3, (), .003); plate(-.285, -.235, 1.40, 1.47, -.079, -.073, M['lampT'], .01, 0, 1, fine=0)
    node('arm'); plate(-.028, .028, .0, 1.25, -.022, .022, M['satin'], .01, .009, 3, (), .003); plate(-.052, .052, 1.2, 1.545, -.012, .026, M['satin'], .016, .012, 3, (), .003); plate(-.05, .05, 1.225, 1.53, -.125, -.008, M['black'], .016, .014, 3, (), .003); plate(-.05, .05, 1.30, 1.306, -.1255, .0, M['steel'], 0, 0, 1, fine=0)
    tube([(.045, .02, 1.42), (.08, .02, 1.46), (.115, .022, 1.485)], .008, M['steel'], 10, 6, .6, **g()); rod((0, -.122, 1.42), (0, -.186, 1.497), .008, .005, M['steel'], 12, .002, **g()); lathe([(0, 0), (.0022, .004), (.007, .02), (.007, .026), (0, .026)], M['steel'], (0, -ARM_Y, 1.5), (0, 1, 0), 12, group='arm')

# ---------- 深夜：直驱 ----------
def direct(M):
    dims(1.24, 1.06); node('static'); X0, X1, Z = -1.765, 2.765, 1.765; y = DECK + .0012
    plate(X0 + .05, X1 - .05, -Z + .05, Z - .05, .2, .54, M['rubber'], .14, .05, 4, both=True); plate(X0 + .02, X1 - .02, -Z + .02, Z - .02, .525, .60, M['dark'], .12, .012, 2)
    S, K = (-1.42, 1.48), (-1.0, -.72); pocket = [bcut(S[0] - .235, S[0] + .235, S[1] - .175, S[1] + .175, DECK - .05, 2, .03)] + [bcut(x - .118, x + .118, 1.575 - .082, 1.575 + .082, DECK - .04, 2, .02) for x in K]
    px, pz0, pz1 = 2.44, .30, 1.52
    plate(X0, X1, -Z, Z, .585, DECK, M['body'], .10, .055, 6, [ccut(0, 0, 1.70, DECK - .06, 2, 192), ccut(-1.40, -1.40, .205, DECK - .035, 2, 64), bcut(px - .05, px + .05, pz0, pz1, DECK - .05, 2, .03), *pocket], .010)
    for x, z in ((-1.63, -1.63), (2.63, -1.63), (2.63, 1.63), (-.45, 1.655)): turned([(0, 0), (.03, 0), (.03, .005), (0, .005)], M['steel'], (x, DECK, z), n=24, b=.002); lathe([(0, 0), (.016, 0), (0, .0005)], M['ink'], (x, DECK + .0055, z), n=6, **g())
    for x in (-.95, 1.95): plate(x - .2, x + .2, -Z - .055, -Z + .02, .70, .98, M['black'], .0, .015, 3); plate(x - .14, x + .14, -Z - .075, -Z - .045, .76, .92, M['dark'], 0, .01, 2)
    feet(M, .24, xs=(-1.42, 2.42), zs=(-1.40, 1.40)); rear(M, .26, .5, -Z + .05)
    turned([(0, 0), (.186, 0), (.186, .03), (.16, .046), (.055, .05), (.037, .046), (.037, .0)], M['satin'], (-1.40, DECK - .035, -1.40), n=72, b=.004); text('45', -1.40, y, -1.155, .045, M['inkl'])
    text('START · STOP', S[0], y, 1.262, .04, M['inkl'], space=1.1); text('STATIC LINE', 1.93, .83, Z + .0015, .082, M['inkl'], 'front', align='RIGHT', space=1.15); text('D–33', 2.02, .83, Z + .0015, .082, M['inkl'], 'front', align='LEFT', space=1.1); text('QUARTZ  DIRECT  DRIVE', -1.55, .83, Z + .0015, .045, M['inkl'], 'front', align='LEFT', space=1.25)
    for r, x in zip((33, 45), K): lathe([(0, 0), (.012, 0), (.011, .005), (0, .008)], M[f'lamp{r}'], (x, DECK, 1.452), n=16, **g())
    # 右边一条推子：刻度和中间的绿灯
    plate(px - .05, px + .05, pz0, pz1, DECK - .055, DECK - .045, M['ink'], 0, 0, 1, fine=0); pc = (pz0 + pz1) / 2; plate(px - .006, px + .006, pz0 + .05, pz1 - .05, DECK - .046, DECK - .04, M['steel'], 0, 0, 1, fine=0)
    for i in range(17): z = pc + (i - 8) * .065; L = .055 if i % 4 == 0 else .03; strip(px - .075 - L, px - .075, y, z - .0022, z + .0022, M['inkl'])
    for i, t in ((0, '–8'), (4, '4'), (8, '0'), (12, '4'), (16, '+8')): text(t, px - .185, y, pc + (i - 8) * .065, .042, M['inkl'], align='CENTER')
    lathe([(0, 0), (.011, 0), (.01, .004), (0, .007)], M['w3'], (px + .095, DECK, pc), n=16, **g()); text('PITCH', px, y, pz0 - .07, .034, M['inkl'], space=1.1)
    plate(px - .085, px + .085, pc - .06, pc + .06, DECK + .006, DECK + .055, M['satin'], .015, .012, 3, (), .004); plate(px - .02, px + .02, pc - .03, pc + .03, DECK - .045, DECK + .01, M['dark'], 0, 0, 1, fine=0); plate(px - .082, px + .082, pc - .004, pc + .004, DECK + .0545, DECK + .0562, M['ink'], 0, 0, 1, fine=0)
    # 照唱针的小灯：从台面里弹起来一截
    lx, lz = 1.56, 1.13; turned([(.088, 0), (.118, 0), (.118, .01), (.088, .01)], M['steel'], (lx, DECK, lz), n=48, b=.002); turned([(0, 0), (.084, 0), (.084, .125), (.076, .133), (0, .133)], M['satin'], (lx, DECK, lz), n=48, b=.004); k = len(bag); plate(.081, .087, -.034, .034, .07, .11, M['lampT'], .006, 0, 1, fine=0); moved(k, Matrix.Translation(P(lx, DECK, lz)) @ AIM(math.atan2(-lz, -lx)))
    # 抗滑旋钮
    knurled([(0, 0), (.1, 0), (.105, .008), (.105, .062), (.095, .07), (0, .07)], M['satin'], (2.44, DECK, -1.44), teeth=60, depth=.005, band=(.007, .063)); strip(2.436, 2.444, DECK + .0715, -1.535, -1.47, M['ink'])
    for i in range(9): strip_r(2.44, -1.44, .125, .15 if i % 2 else .165, -math.pi * .95 + i / 8 * math.pi * .9, .003, y, M['inkl'])
    arm_base(M, ring='black', r0=.47); arm_rest(M); cue_lever(M, z=-1.0)
    button('start', *S, M, .43, .31, h=.03)
    for r, x in zip((33, 45), K): button(f'rpm{r}', x, 1.575, M, .205, .135, h=.022, label=str(r), size=.066)
    node('power'); tx, tz = -1.55, .98; turned([(0, 0), (.15, 0), (.15, .03), (0, .03)], M['satin'], (tx, DECK, tz), n=56, b=.006); knurled([(.112, .03), (.118, .036), (.118, .10), (.112, .106), (.104, .11), (.104, .19), (.09, .205), (0, .21)], M['satin'], (tx, DECK, tz), teeth=56, depth=.005, band=(.035, .101))
    k = len(bag); plate(.085, .125, -.045, .045, .115, .18, M['black'], .01, .008, 2); plate(.122, .1275, -.03, .03, .127, .168, M['lampP'], .004, 0, 1, fine=0); moved(k, Matrix.Translation(P(tx, DECK, tz)) @ AIM(math.atan2(-tz, -tx))); node('static'); text('ON · OFF', tx, y, 1.175, .032, M['inkl'])
    node('platter'); q = Y0 - 1.3; turned([(1.52, .0), (1.60, .0), (1.603, -.006), (1.597, -.012), (1.50, -.012)][::-1], M['alu'], (0, 1.283 + q, 0), n=192, b=.003); turned([(1.45, 1.135 + q), (1.672, 1.135 + q), (1.676, 1.139 + q), (1.668, 1.145 + q)], M['alu'], (0, 0, 0), n=192, b=.002); turned([(0, 1.268 + q), (1.53, 1.268 + q), (1.53, 1.283 + q)], M['alu'], n=128, b=.003); mat_rings(M, 1.51); spindle(M); adaptor(M)
    arm('s', M, shell_='black')

# ---------- 78 转老唱片：留声机 ----------
def horn(M):
    dims(1.3, 1.14); node('static')
    W = lambda x0, x1, z0, z1, a, b, rc=.05, rb=.03, cuts=(), gr='x', o=None: plate(x0, x1, z0, z1, a, b, M['wood'], rc, rb, 4, cuts, .01, 'walnut', gr, off=o)
    W(-1.95, 2.95, -2.0, 2.0, .08, .24, .06, .05); W(-1.86, 2.86, -1.91, 1.91, .22, .33, .05, .05); W(-1.75, 2.75, -1.8, 1.8, .3, .98, .04, .02, o=(.1, .3)); W(-1.86, 2.86, -1.91, 1.91, .96, 1.05, .05, .04); W(-1.80, 2.80, -1.85, 1.85, 1.03, DECK, .05, .035, [ccut(0, 0, 1.63, DECK - .04, 2, 128)], o=(.5, .15))
    feet(M, .1, 'plain', (-1.6, 2.6), (-1.6, 1.6))
    # 四角圆柱、四面嵌线
    for x in (-1.70, 2.70):
        for z in (-1.75, 1.75): lathe([(.0, .33), (.10, .33), (.11, .35), (.11, .38), (.075, .41), (.085, .5), (.095, .65), (.085, .8), (.075, .88), (.11, .91), (.11, .94), (.10, .96), (0, .96)], M['wood'], (x, 0, z), n=36, tex='walnut', group='static', angle=60)
    for a, b in ((-1.45, .4), (.6, 2.45)): plate(a, b, 1.795, 1.83, .42, .86, M['wood'], .0, .02, 3, [prism([(a + .09, 1.81), (b - .09, 1.81), (b - .09, 2), (a + .09, 2)], .51, .77)], .008, 'walnut', 'x')
    plate(.32, .68, 1.822, 1.842, .56, .72, M['brass'], 0, .008, 2); plate(.336, .664, 1.83, 1.8435, .576, .704, M['black'], 0, .001, 1); text('SERENADE', .5, .64, 1.8445, .055, M['inkl'], 'front', space=1.1)
    # 右前角：快慢旋钮和装唱针的小铜碗
    sx, sz = 2.22, 1.42; turned([(0, 0), (.17, 0), (.17, .012), (.155, .018), (0, .018)], M['brass'], (sx, DECK, sz), n=64, b=.003); knurled([(0, .018), (.075, .018), (.08, .024), (.08, .07), (.07, .08), (0, .08)], M['steel'], (sx, DECK, sz), teeth=40, depth=.004, band=(.023, .071))
    for i in range(9): strip_r(sx, sz, .1, .135 if i % 4 else .148, -math.pi * .85 + i / 8 * math.pi * .7, .003, DECK + .0192, M['ink'])
    text('SLOW', sx - .15, DECK + .0015, sz + .235, .038, M['gold'], space=1.1); text('FAST', sx + .15, DECK + .0015, sz + .235, .038, M['gold'], space=1.1)
    turned([(0, .012), (.10, .012), (.128, .03), (.135, .055), (.142, .06), (.148, .055), (.14, .02), (.11, 0), (0, 0)], M['brass'], (2.34, DECK, .55), n=56, b=.002, angle=60)
    for i in range(7): a = i * 1.7; x, z = 2.34 + math.cos(a) * .045, .55 + math.sin(a * 1.3) * .045; rod((x, DECK + .016 + i * .003, z), (x + math.cos(a * 2) * .06, DECK + .02 + i * .004, z + math.sin(a * 2) * .06), .0045, .001, M['steel'], 8, .0005, **g())
    # 喇叭：十瓣，口沿起伏，瓣间有棱
    k = len(bag); N = 10; prof = [(.095, 0), (.105, .3), (.13, .6), (.19, .9), (.30, 1.2), (.47, 1.5), (.74, 1.82), (1.12, 2.1), (1.50, 2.28), (1.72, 2.34)]
    def hf(u, v):
        t = v * (len(prof) - 1); i = min(int(t), len(prof) - 2); q = spl(prof, i, t - i); a = u * math.tau; s = smoothstep(q[1], .9, 2.3); seam = abs(math.cos(a * N / 2)); r = q[0] * (1 + s * (.055 * (1 - (1 - seam) ** 2) ) - s * .05 * (seam < .05)); lip = s * .10 * (seam ** .8 - .5); return (math.cos(a) * r, q[1] + lip, math.sin(a) * r)
    for d, fl in ((0, False), (.012, True)): sheet(lambda u, v: (lambda p: (p[0] * (1 + d * .3), p[1] - d, p[2] * (1 + d * .3)))(hf(u, v)), N * 16, 44, M['brass'], flip=not fl, group='static', angle=50)
    tube([hf(i / 160, 1) for i in range(161)], .016, M['brass'], 8, 1, **g())
    for y, r in ((.02, .115), (.42, .125)): turned([(r - .02, 0), (r + .012, 0), (r + .012, .05), (r - .02, .05)], M['steel'], (0, y, 0), n=40, b=.008)
    E = Matrix.Translation(P(1.72, 2.0, -1.55)) @ (rot('x', math.degrees(.62)) @ rot('z', math.degrees(.42))); moved(k, E)
    tube([(1.75, DECK - .02, -1.66), (1.78, 1.45, -1.80), (1.76, 1.75, -1.72), (1.72, 2.02, -1.54)], lambda t: .125 - .025 * t, M['brass'], 24, 12, **g()); turned([(0, 0), (.3, 0), (.3, .03), (.2, .06), (.16, .10), (0, .1)], M['brass'], (1.75, DECK, -1.62), n=64, b=.01); turned([(0, 0), (.30, 0), (.30, .03), (.24, .055), (.17, .07), (.145, .12), (.145, TOP - .26 - DECK), (0, TOP - .26 - DECK)], M['brass'], (PX, DECK, PZ), n=72, b=.008); arm_rest(M, post='brass', clip='brass')
    for i in range(4): a = i / 4 * math.tau + .6; screw(PX + math.cos(a) * .255, DECK + .045, PZ + math.sin(a) * .255, .024, M['steel'], dark=M['ink'], kind='hex')
    # 刹车：一根扳杆，头上的皮垫顶着盘边
    node('static'); bx, bz = 1.36, 1.42; turned([(0, 0), (.1, 0), (.1, .02), (.085, .03), (0, .03)], M['brass'], (bx, DECK, bz), n=48, b=.004); node('start'); turned([(0, .03), (.05, .03), (.05, .07), (.03, .085), (0, .09)], M['steel'], (bx, DECK, bz), n=36, b=.004)
    tube([(bx - .24, DECK + .055, bz - .26), (bx - .1, DECK + .055, bz - .12), (bx, DECK + .055, bz), (bx + .16, DECK + .06, bz + .08), (bx + .3, DECK + .08, bz + .1)], .018, M['steel'], 12, 6, .7, **g()); turned([(0, 0), (.03, 0), (.044, .03), (.04, .08), (0, .095)], M['wood'], (bx + .28, DECK + .078, bz + .1), (1, .1, .1), 28, .006, tex='walnut'); rod((bx - .245, DECK + .03, bz - .262), (bx - .245, DECK + .12, bz - .262), .042, .042, M['leather'], 24, .006, **g())
    node('crank'); turned([(0, 0), (.1, 0), (.1, .03), (.05, .05), (.038, .06), (.038, .3), (0, .3)], M['brass'], (2.76, .66, .5), (1, 0, 0), 32, .006); tube([(3.03, .66, .5), (3.10, .62, .5), (3.12, .5, .5), (3.12, .15, .5), (3.14, .05, .5), (3.22, .02, .5)], .034, M['steel'], 14, 8, **g()); turned([(0, 0), (.05, 0), (.075, .05), (.08, .15), (.07, .26), (.05, .30), (0, .31)], M['wood'], (3.2, .02, .5), (1, 0, 0), 36, .01, tex='walnut')
    node('platter'); turned([(0, -.12), (1.5, -.12), (1.55, -.10), (1.55, -.03), (1.535, -.008), (0, -.008)], M['steel'], (0, 1.29, 0), n=160, b=.008); turned([(.038, -.015), (.038, 0), (1.52, 0), (1.53, -.006), (1.53, -.015)][::-1], M['felt'], (0, Y0, 0), n=128, b=.004, tex='wool'); spindle(M); adaptor(M)
    # 音臂是一根往前渐细的铜管，头上是带振膜的音头
    node('yoke'); turned([(0, -.24), (.13, -.24), (.13, -.10), (.11, -.07), (0, -.07)], M['brass'], n=48, b=.008)
    node('arm'); lathe([(0, -.13), (.09, -.10), (.125, 0), (.09, .10), (0, .13)], M['brass'], n=40, group='arm', angle=80); tube([(0, .0, 0), (.35, .05, .0), (.9, .055, .02), (1.38, .03, -.04), *[(NX + x * CB - z * SB, y, NZ + x * SB + z * CB) for x, y, z in ((-.12, .02, -.10), (.14, .03, -.185), (.29, .03, -.165), (.33, .03, -.05))]], lambda t: .10 - .05 * t, M['brass'], 24, 10, **g()); rod((-.34, 0, 0), (-.06, 0, 0), .05, .05, M['steel'], 20, .01, **g()); turned([(0, 0), (.12, 0), (.14, .02), (.14, .15), (.1, .18), (0, .18)], M['brass'], (-.22, 0, 0), (-1, 0, 0), 56, .01)
    k = len(bag); turned([(0, -.06), (.17, -.06), (.205, -.045), (.205, .03), (.18, .045), (.165, .02), (.10, .014), (.03, .03), (0, .034)], M['steel'], (.33, .03, 0), (0, 0, 1), 72, .006); turned([(0, 0), (.02, 0), (.02, .02), (0, .024)], M['brass'], (.33, .03, .032), (0, 0, 1), 20, .003)
    tube([(.33, .03, .07), (.38, -.02, .075), (.46, -.115, .04), (.485, -.145, 0)], .011, M['steel'], 10, 6, **g()); turned([(0, 0), (.026, 0), (.026, .06), (0, .06)], M['steel'], (.475, -.12, 0), (.6, -.8, 0), 20, .004); rod((.49, -.14, 0), (.52, -ARM_Y, 0), .009, .002, M['steel'], 10, .001, **g()); moved(k, Matrix.Translation(P(NX, 0, NZ)) @ rot('y', -math.degrees(BETA)))

def smoothstep(x, a, b): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def spl(p, i, t):
    a, b, c, d = p[max(i - 1, 0)], p[i], p[i + 1], p[min(i + 2, len(p) - 1)]; return [.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3) for k in (0, 1)]

for w in WHICH:
    reset(); FONT.clear(); FONT['f'] = bpy.data.fonts.load(FONT_FILE); M = {n: mat(n) for n in NAMES}; node('static'); globals()[w](M); finish(OUT, w, RES, SPP, lambda n: '~arm' if n in ('arm', 'yoke') else '~' + n if n == 'adaptor' else 'body')
