"""八台唱机，照真实型号做，每套桌面配一台：Rega Planar 3（slim）、Thorens TD 124 MkII 装 SME 3009（idler）、Beogram 4000（radial）、Technics SL-1210MK2（direct）、Garrard 301（garrard）、Linn Sondek LP12（sondek）、Pro-Ject Debut EVO 2（evo），放 78 转的 Victor V 留声机（horn）。铭牌是用开源字体排的字，不是各家的标志图形。
用法：python turntables.py 字体.ttf 输出目录 [机型…]；环境变量 RES 遮蔽图边长、SPP 采样、FONTS 放 serif.ttf（Besley 700）、round.ttf（Jost 400）、roundb.ttf（Jost 600）的目录
每个能动的部件是一个节点（platter、arm、yoke、start、rpm33、cue、vol、power、crank…），网页按名字接上动作。唱臂在自己的坐标里做：原点是支点，x 指向唱头。"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

FONT_FILE, OUT = sys.argv[1], sys.argv[2]; WHICH = sys.argv[3:] or ['slim', 'idler', 'radial', 'direct', 'garrard', 'sondek', 'evo', 'horn']; RES = int(os.environ.get('RES', 512)); SPP = int(os.environ.get('SPP', 32)); FONTS = os.environ.get('FONTS', '')
# 和网页里同一套尺寸
HALF, ARM_Y, PIVOT_DIST, ARM_LEN, BETA = .011, .2, 2.15, 2.3, .37
def dims(top, deck):
    """盘面、台面离桌子多高：每台不一样，和 `src/scene/turntables.ts` 里的 top、deck 对得上"""
    global Y0, DECK, TOP; Y0, DECK, TOP = top, deck, top + HALF + ARM_Y
ang = lambda r: math.acos((PIVOT_DIST ** 2 + ARM_LEN ** 2 - r * r) / (2 * PIVOT_DIST * ARM_LEN))
def pivot(x, z):
    """唱臂支点在哪：每台不一样，离主轴都是 215 毫米。和 `src/scene/turntables.ts` 里的 pivot 对得上"""
    global PX, PZ, BASE, REST; PX, PZ = x, z; BASE = math.atan2(-z, -x); REST = BASE - ang(2.04)
dims(1.3, 1.14); pivot(1.75, -1.25)
CB, SB = math.cos(BETA), math.sin(BETA); NX, NZ = ARM_LEN - .52 * CB, -.52 * SB
NAMES = 'body body2 alu steel satin black gun rubber dark wood felt glass brass leather cream grille gold white red ink inkl accent lamp33 lamp45 lampP lampT enamel w1 w2 w3 w4 lime gloss seam carbon slate'.split()

# ---------- 唱臂 ----------
def cartridge(kind, M):
    """唱头：壳体、换针座、针杆、四根引线。原点在头壳根部，x 向前，针尖在 (.52, -.2, 0)。底离唱片三四毫米，针杆露出六七毫米，斜二十几度"""
    if kind == 'coil':
        plate(.20, .50, -.085, .085, -.075, -.018, M['brass'], .02, .012, 3); plate(.23, .478, -.07, .07, -.162, -.07, M['black'], .03, .012, 3); lathe([(0, 0), (.03, 0), (.03, .01), (0, .01)], M['red'], (.355, -.116, .071), (0, 0, 1), 20, group=state['group'])
        rod((.455, -.158, 0), (.52, -.1885, 0), .0062, .0045, M['steel'], 10, .002, **g())
    else:
        plate(.225, .495, -.085, .085, -.062, -.018, M['dark'], .012, .01, 3); plate(.24, .44, -.066, .066, -.152, -.055, M['dark'], .012, .01, 3)
        o = raw(prism([(0, 0), (.112, 0), (.138, .028), (.098, .112), (.02, .118), (0, .08)], -.052, .052, .008, 3), 'n'); me = bake_mods(o); bpy.data.objects.remove(o); me.transform(Matrix.Translation(P(.375, -.05, 0)) @ Matrix.Rotation(math.radians(90), 4, 'X') @ Matrix.Identity(4)); add(me, 'nose', M['accent'], None, state['group'], angle=40)
        for z in (-.0535, .0535): plate(.262, .35, z - .0006, z + .0006, -.1, -.072, M['inkl'], 0, 0, 1, fine=0)
        rod((.455, -.16, 0), (.522, -.1885, 0), .006, .0042, M['steel'], 10, .002, **g())
    lathe([(0, 0), (.002, .003), (.0052, .0095), (.0052, .0135), (0, .0135)], M['steel'], (.52, -ARM_Y, 0), (0, 1, 0), 12, group=state['group'])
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

def arm_rest(M, y=None, post='black', clip='black', hang=0):
    """停臂的夹子：立在台面上，或者（hang）从底座伸出一条托臂，离支点多远"""
    y = y or DECK; node('static'); d = hang or 1.02; x, z = PX + math.cos(REST) * d, PZ + math.sin(REST) * d
    if hang: k = len(bag); plate(.08, d + .045, -.038, .038, -.205, -.165, M[post], .03, .010, 3); moved(k, Matrix.Translation(P(PX, TOP, PZ)) @ AIM(REST)); turned([(0, 0), (.032, 0), (.026, .05), (.03, .12), (0, .125)], M[post], (x, TOP - .185, z), n=24, b=.004); k = len(bag)
    else: turned([(0, 0), (.055, 0), (.055, .03), (.03, .045), (.026, TOP - y - .1), (.034, TOP - y - .075), (0, TOP - y - .07)], M[post], (x, y, z), n=28, b=.004); k = len(bag)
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

# ---------- 原木：Rega Planar 3 ----------
def slim(M):
    dims(.86, .56); pivot(1.75, -1.25); node('static'); y0 = .35
    plate(-1.74, 2.73, -1.72, 1.8, y0, DECK, M['body'], .03, .014, 3, [ccut(0, 0, .74, DECK - .05, 2, 96)], .006)
    for x, z in ((-1.40, 1.44), (2.38, 1.44), (.5, -1.40)): turned([(0, 0), (.11, 0), (.165, .025), (.175, .085), (.15, .15), (.12, .20), (.15, y0 - .03), (.16, y0), (0, y0)], M['rubber'], (x, 0, z), n=56, b=.008)
    for x in (-1.32, 2.22): plate(x - .17, x + .17, -1.79, -1.71, y0 + .035, DECK - .03, M['black'], 0, .012, 2)   # 防尘罩的两个铰座
    # 轴承到唱臂根部那条加强筋，盘边和唱臂之间露一截
    k = len(bag); plate(.3, PIVOT_DIST + .19, -.155, .155, 0, .026, M['satin'], .06, .006, 2, [ccut(1.72, 0, .05, -1, 1, 32)], .003); moved(k, Matrix.Translation(P(0, DECK, 0)) @ AIM(math.atan2(PZ, PX)))
    turned([(0, 0), (.2, 0), (.2, .05), (0, .05)], M['satin'], (0, DECK - .05, 0), n=64, b=.006); mx, mz = -.52, -.62
    turned([(0, 0), (.16, 0), (.16, .02), (0, .02)], M['dark'], (mx, DECK - .05, mz), n=48, b=.004); turned([(0, .02), (.06, .02), (.07, .05), (.06, .08), (.07, .11), (.06, .14), (0, .145)], M['alu'], (mx, DECK - .05, mz), n=36, b=.003); belt(M, mx, mz, .603, .065, DECK + .05)
    rear(M, y0 + .015, DECK - .02, -1.72, 1.55, .85); y = DECK + .0012; text('rega', 2.27, y, 1.56, .17, M['ink'], font='round', space=1.05); text('PLANAR 3', 2.27, y, 1.688, .046, M['ink'], font='round', space=1.25)
    # 开关在左前角底座下面：面上没有一个键，手伸到沿下面拨
    plate(-1.66, -1.34, 1.40, 1.745, y0 - .05, y0 + .01, M['dark'], .02, .008, 2); node('start'); plate(-1.60, -1.40, 1.56, 1.862, y0 - .085, y0 - .022, M['black'], .03, .02, 3); plate(-1.545, -1.455, 1.858, 1.8655, y0 - .058, y0 - .05, M['inkl'], 0, 0, 1, fine=0); node('static')
    # 唱臂底座：三颗螺丝的法兰、一根立柱、伸出去的托架
    h = TOP - .24 - DECK; turned([(0, 0), (.27, 0), (.27, .03), (.2, .045), (.155, .06), (.155, h), (0, h)], M['black'], (PX, DECK + .026, PZ), n=72, b=.006)
    for i in range(3): a = i / 3 * math.tau + .5; screw(PX + math.cos(a) * .225, DECK + .056, PZ + math.sin(a) * .225, .026, M['steel'], dark=M['ink'], kind='hex')
    a0 = REST; q = [(PX + math.cos(a0 + d) * .40, TOP - .068, PZ + math.sin(a0 + d) * .40) for d in (-.3, 0, .3, .55)]; tube(q, .012, M['black'], 10, 6, **g()); a = a0 + .1; plate(0, 0, 0, 0, TOP - .13, TOP - .09, M['black'], 0, .008, 2, pts=[(PX + math.cos(a + d) * R, PZ + math.sin(a + d) * R) for d, R in ((-.35, .12), (-.12, .42), (.12, .42), (.35, .12))])
    for d in (-.05, .25): rod((PX + math.cos(a0 + d) * .40, TOP - .12, PZ + math.sin(a0 + d) * .40), (PX + math.cos(a0 + d) * .40, TOP - .066, PZ + math.sin(a0 + d) * .40), .012, .012, M['steel'], 12, .002, **g())
    arm_rest(M, hang=.68)
    # 抬臂杆：从底座右边伸出来的短杆，头上是黑色圆柱钮
    cy = TOP - .20; rod((PX + .12, cy, -1.14), (2.17, cy, -1.14), .034, .034, M['black'], 24, .008, **g()); node('cue'); turned([(0, -.055), (.05, -.055), (.05, .055), (0, .055)], M['black'], (2.10, cy, -1.14), (1, 0, 0), 28, .006); tube([(2.10, cy, -1.12), (2.10, cy + .012, -.98), (2.10, cy + .03, -.84)], .017, M['steel'], 12, 6, **g()); turned([(0, 0), (.036, 0), (.046, .02), (.046, .15), (.038, .16), (0, .162)], M['black'], (2.10, cy + .024, -.88), (0, .1, 1), 36, .006)
    node('platter'); turned([(0, 0), (.62, 0), (.62, .02), (.6, .024), (.6, .076), (.62, .08), (.62, .1), (0, .1)], M['dark'], (0, DECK + .02, 0), n=96, b=.003); turned([(0, -.12), (1.515, -.12), (1.525, -.112), (1.525, -.008), (1.515, 0), (0, 0)], M['glass'], (0, Y0 - .02, 0), n=192, b=.004); turned([(.038, -.02), (.038, 0), (1.478, 0), (1.485, -.006), (1.485, -.02)][::-1], M['felt'], (0, Y0, 0), n=160, b=.004, tex='wool'); spindle(M); adaptor(M)
    # RB330：一体铸出来的锥管，根部粗、唱头壳和管子连着
    node('yoke'); turned([(0, -.24), (.155, -.24), (.155, -.165), (.13, -.15), (0, -.15)], M['black'], n=56, b=.006); plate(-.09, .09, -.165, .165, -.155, -.115, M['black'], .03, .008, 3)
    for s in (-1, 1): plate(-.075, .075, s * .15 - .018, s * .15 + .018, -.13, .07, M['black'], .012, .02, 3); turned([(0, 0), (.028, 0), (.028, .012), (0, .016)], M['steel'], (0, 0, s * .168), (0, 0, s), 20, .003)
    knurled([(0, 0), (.115, 0), (.115, .045), (.1, .055), (0, .055)], M['black'], (0, -.01, .186), (0, 0, 1), teeth=48, depth=.004, band=(.004, .042))
    for i in range(7): a = math.radians(-60 + i * 20) + math.pi / 2; quad3((math.cos(a) * .078, -.01 + math.sin(a) * .078, .2415), (-math.sin(a) * .0022, math.cos(a) * .0022, 0), (math.cos(a) * .014, math.sin(a) * .014, 0), M['inkl'])
    node('arm'); plate(-.12, .13, -.085, .085, -.075, .08, M['black'], .04, .03, 4); text('RB330', .0, .0812, 0, .05, M['inkl'], turn=-90, font='round', space=1.1); k = len(bag)
    lathe([(0, 0), (.07, 0), (.066, .05), (.052, .5), (.04, 1.1), (.0325, 1.6), (.0315, math.hypot(NX, NZ) + .03), (0, math.hypot(NX, NZ) + .03)], M['black'], (0, 0, 0), (1, 0, 0), 40, group='arm', angle=60); moved(k, AIM(math.atan2(NZ, NX)))
    rod((-.42, 0, 0), (-.1, 0, 0), .034, .034, M['steel'], 24, .006, **g()); turned([(0, 0), (.15, 0), (.158, .01), (.158, .175), (.15, .185), (0, .185)], M['gun'], (-.19, -.012, 0), (-1, 0, 0), 72, .006); turned([(.1575, .1), (.1595, .102), (.1595, .108), (.1575, .11)], M['steel'], (-.19, -.012, 0), (-1, 0, 0), 72, .001)
    k = len(bag); plate(0, 0, 0, 0, -.019, .014, M['black'], 0, .01, 3, (), .004, pts=[(-.09, -.034), (.06, -.05), (.17, -.092), (.47, -.092), (.50, -.07), (.50, .07), (.47, .092), (.17, .092), (.06, .05), (-.09, .034)])
    for x, q in ((.355, -.054), (.355, .054), (.21, 0)): screw(x, .014, q, .02, M['steel'], dark=M['ink'], kind='hex')
    tube([(.39, .004, -.085), (.42, .008, -.15), (.45, .02, -.205), (.462, .045, -.24)], lambda t: .013 - .004 * t, M['black'], 12, 6, .6, **g()); cartridge('mm', M); moved(k, Matrix.Translation(P(NX, 0, NZ)) @ rot('y', -math.degrees(BETA)))

# ---------- 胡桃：Thorens TD 124 MkII，装 SME 3009 唱臂 ----------
def idler(M):
    dims(1.36, 1.10); pivot(1.87, -1.061); node('static'); X0, X1, Z = -2.0, 2.80, 1.98
    plate(X0 + .14, X1 - .14, -Z + .14, Z - .14, .05, .2, M['dark'], .02, .006, 1, both=False); feet(M, .07, 'plain', (-1.6, 2.4), (-1.6, 1.6)); mitred(X0, X1, -Z, Z, .15, .90, .52, M)
    plate(X0 + .5, X1 - .5, -Z + .5, Z - .5, .78, .88, M['dark'], .02, 0, 1, fine=0); rear(M, .40, .70, -Z, 1.55)
    # 台面 394 × 324 毫米：铸铝喷浅灰漆，下沿比上沿宽一点；四角各留一个口，里面是调平的滚花轮
    A0, A1, B0, B1 = -1.56, 2.38, -1.56, 1.68; wheels = [(-1.36, B1), (2.16, B1), (-1.36, B0), (2.16, B0)]; slots = [bcut(x - .12, x + .12, z - .09, z + .13, .5, 2, .03) for x, z in wheels]
    plate(A0, A1, B0, B1, .903, 1.0, M['enamel'], .20, .02, 3, slots, .006, both=False); plate(A0 + .025, A1 - .025, B0 + .025, B1 - .025, .97, DECK, M['enamel'], .18, .035, 5, [ccut(0, 0, 1.555, DECK - .05, 2, 160), bcut(1.47, 3, -3, 3, DECK - .045, 2, .02), *slots], .008, both=False)
    turned([(0, 0), (1.55, 0), (1.55, .004), (0, .004)], M['dark'], (0, DECK - .05, 0), n=128, b=.001)
    for x, z in wheels: s = 1 if z > 0 else -1; knurled([(0, 0), (.094, 0), (.10, .008), (.10, .12), (.094, .128), (0, .128)], M['satin'], (x, .915, z - s * .085), teeth=44, depth=.006, band=(.01, .118)); rod((x, .85, z - s * .085), (x, 1.075, z - s * .085), .024, .024, M['steel'], 16, .004, **g())
    # 唱臂板：一条胡桃木占住整个右边，三颗螺丝
    yb = DECK + .03; plate(1.48, A1 - .025, B0 + .025, B1 - .025, DECK - .045, yb, M['wood'], .05, .014, 3, slots[1::2], .004, 'walnut', 'z', off=(.62, .11))
    for x, z in ((1.57, -1.44), (1.57, 1.50), (2.27, .62)): screw(x, yb, z, .034, M['steel'], dark=M['ink'], kind='hex')
    # 左前角沿着盘边的弯月形铝牌：旋钮、四档转速、频闪窗。档与档之间都是停
    cx, cz = -1.19, 1.27; y = DECK + .009; arc = [(math.cos(math.radians(a)) * 1.592, math.sin(math.radians(a)) * 1.592) for a in range(143, 98, -3)]; rim = [Vector((x, z, 0)) for x, z in ((-.25, 1.575), (-.34, 1.602), (-.62, 1.606), (-1.0, 1.606), (-1.28, 1.60), (-1.45, 1.50), (-1.492, 1.30), (-1.455, 1.10), (-1.36, .985), (-1.30, .955))]
    plate(0, 0, 0, 0, DECK - .01, DECK + .008, M['satin'], 0, .004, 2, (), 0, pts=arc + [(v.x, v.y) for v in spline(rim, 5)])
    for i, t in enumerate(('16', '0', '33', '0', '45', '0', '78')):
        a = math.pi - math.pi * i / 6 * 1.0; c, s = math.cos(a), math.sin(a)
        if t == '0': turned([(0, 0), (.0085, 0), (.0085, .001), (0, .001)], M['ink'], (cx + c * .226, y - .0005, cz + s * .226), n=16, b=0)
        else: text(t, cx + c * .243, y, cz + s * .236, .062, M['ink'], font='roundb')
    node('start'); knurled([(0, .008), (.168, .008), (.173, .014), (.173, .06), (.16, .07), (0, .07)], M['black'], (cx, DECK, cz), teeth=60, depth=.004, band=(.013, .061)); k = len(bag)
    turned([(0, .07), (.125, .07), (.118, .15), (.108, .172), (.09, .18), (0, .18)], M['black'], n=56, b=.006); plate(-.03, .03, -.02, .165, .068, .186, M['black'], .02, .012, 3, (), .004); plate(-.006, .006, .05, .155, .1855, .1872, M['inkl'], 0, 0, 1, fine=0); moved(k, Matrix.Translation(P(cx, DECK, cz)))
    # 频闪窗：斜着的小镜子照出盘底的点子
    node('static'); wx, wz = -.60, 1.545; plate(wx - .20, wx + .20, wz - .058, wz + .052, DECK - .004, DECK + .02, M['steel'], .04, .008, 3, [bcut(wx - .172, wx + .172, wz - .034, wz + .030, DECK - .1, 2, .024)], .003); plate(wx - .174, wx + .174, wz - .036, wz + .032, DECK + .0085, DECK + .011, M['lampP'], .024, 0, 1, fine=0)
    for j in range(2):
        for i in range(11): plate(wx - .152 + i * .0305 - .006, wx - .152 + i * .0305 + .006, wz - .017 + j * .03 - .009, wz - .017 + j * .03 + .009, DECK + .011, DECK + .0122, M['ink'], 0, 0, 1, fine=0)
    y = DECK + .0012; text('THORENS', .82, y, 1.535, .092, M['ink'], font='roundb', space=1.12); text('TD 124 / II', .82, y, 1.615, .046, M['ink'], font='round', space=1.1)
    # 离合拨片：把上面那层铝盘从惰轮上抬起来；旁边是调平用的圆水平泡
    plate(1.20, 1.265, .98, 1.20, DECK - .004, DECK + .004, M['ink'], .03, 0, 2, fine=0); plate(1.195, 1.27, 1.0, 1.075, DECK, DECK + .075, M['black'], .02, .014, 3)
    turned([(.085, 0), (.125, 0), (.125, .02), (.112, .03), (.085, .03)], M['steel'], (1.26, DECK, 1.42), n=56, b=.004); turned([(0, 0), (.087, 0), (.087, .02), (0, .024)], M['lime'], (1.26, DECK, 1.42), n=48, b=.002); turned([(.034, 0), (.037, 0), (.037, .001), (.034, .001)], M['ink'], (1.26, DECK + .0225, 1.42), n=40, b=0); turned([(0, 0), (.026, 0), (.024, .003), (0, .004)], M['white'], (1.266, DECK + .0225, 1.414), n=28, b=.001)
    # 唱臂底座：带长槽的滑轨板，立柱能前后挪
    k = len(bag); plate(-.50, .40, -.225, .225, 0, .045, M['black'], .22, .012, 3, [bcut(-.36, .24, -.085, .085, -1, 1, .08)], .005); plate(-.27, .20, -.16, .16, .043, .085, M['satin'], .05, .012, 3)
    for x in (-.21, .14): screw(x, .085, -.105, .028, M['steel'], dark=M['ink'], kind='hex'); screw(x, .085, .105, .028, M['steel'], dark=M['ink'], kind='hex')
    for x in (-.43, .32): screw(x, .045, 0, .034, M['steel'], dark=M['ink'], kind='hex')
    text('SME', -.05, .0862, .122, .042, M['ink'], turn=180, font='roundb'); moved(k, Matrix.Translation(P(PX, yb, PZ)) @ AIM(BASE)); h = TOP - .2 - yb; turned([(0, .08), (.125, .08), (.125, .13), (.1, .145), (.075, .15), (.075, h), (0, h)], M['satin'], (PX, yb, PZ), n=64, b=.005); turned([(.072, h - .05), (.098, h - .05), (.098, h - .015), (.072, h - .015)], M['steel'], (PX, yb, PZ), n=48, b=.004)
    a0 = REST; q = [(PX + math.cos(a0 + d) * .47, TOP - .05, PZ + math.sin(a0 + d) * .47) for d in (-.32, -.05, .2, .5)]; tube(q, .0115, M['steel'], 10, 6, **g()); d = .1; rod((PX + math.cos(a0 + d) * .47, yb, PZ + math.sin(a0 + d) * .47), (PX + math.cos(a0 + d) * .47, TOP - .05, PZ + math.sin(a0 + d) * .47), .02, .02, M['steel'], 16, .003, **g()); turned([(0, 0), (.055, 0), (.055, .1), (.03, .12), (0, .12)], M['satin'], (PX + math.cos(a0 + d) * .47, yb, PZ + math.sin(a0 + d) * .47), n=32, b=.004)
    arm_rest(M, yb, 'steel', 'steel'); cue_lever(M, yb, x=2.22, z=-.80)
    # 盘：铝盖盖在十斤重的铁盘上，边是素的；胶垫一圈圈细棱
    node('platter'); turned([(0, -.2), (1.40, -.2), (1.44, -.185), (1.46, -.155), (1.495, -.15), (1.508, -.14), (1.508, -.04), (1.498, -.026), (1.46, -.022), (0, -.022)], M['alu'], (0, Y0, 0), n=192, b=.006)
    mat_rings(M, 1.478, .53, step=.08); spindle(M); adaptor(M)
    # SME 3009：细长的 J 形钢管臂，打孔的唱头壳，两截配重和一根挂着小砝码的侧杆
    node('yoke'); turned([(0, -.205), (.07, -.205), (.07, -.15), (.055, -.14), (.055, -.09), (0, -.09)], M['steel'], n=48, b=.004); plate(-.075, .075, -.15, .15, -.1, -.07, M['satin'], .02, .008, 3)
    for s in (-1, 1): plate(-.06, .06, s * .135 - .014, s * .135 + .014, -.08, .045, M['satin'], .008, .012, 3); screw(0, 0, s * .149, .026, M['steel'], (0, 0, s), M['ink'], 'hex')
    node('arm'); plate(-.1, .1, -.075, .075, -.05, .062, M['satin'], .02, .016, 3); rod((0, 0, -.13), (0, 0, .13), .014, .014, M['steel'], 14, .002, **g()); plate(-.05, .05, -.045, .045, .06, .074, M['black'], .012, .005, 2)
    pts = [(.08, 0, 0), (.6, 0, .0), (1.15, 0, .0), (NX - .52, 0, -.035), (NX - .25 * CB, 0, NZ - .25 * SB), (NX, 0, NZ)]; tube(pts, .0255, M['steel'], 22, 14, **g()); turned([(0, 0), (.05, 0), (.05, .06), (.034, .075), (0, .075)], M['satin'], (.09, 0, 0), (1, 0, 0), 36, .004)
    rod((-.66, 0, 0), (-.08, 0, 0), .026, .026, M['steel'], 20, .005, **g()); turned([(0, 0), (.118, 0), (.128, .008), (.128, .115), (.118, .123), (0, .123)], M['satin'], (-.3, -.02, 0), (-1, 0, 0), 64, .005); knurled([(.128, .02), (.131, .022), (.131, .1), (.128, .102)], M['satin'], (-.3, -.02, 0), (-1, 0, 0), 90, .004, (.021, .101)); turned([(0, 0), (.118, 0), (.128, .008), (.128, .115), (.118, .123), (0, .123)], M['satin'], (-.445, -.02, 0), (-1, 0, 0), 64, .005)
    rod((-.42, .0, .125), (.06, .0, .125), .0095, .0095, M['steel'], 12, .002, **g()); plate(.0, .06, .06, .14, -.02, .02, M['satin'], .01, .006, 2); turned([(0, 0), (.045, 0), (.045, .08), (0, .08)], M['steel'], (-.12, 0, .125), (-1, 0, 0), 32, .004)
    for i in range(6): quad3((-.02 - i * .022 * 1.0, .0098, .125), (.001, 0, 0), (0, 0, .0055), M['ink'])
    k = len(bag); knurled([(0, -.06), (.036, -.06), (.044, -.05), (.044, .02), (.036, .03), (0, .03)], M['satin'], (0, 0, 0), (1, 0, 0), 32, .003, (-.045, .018)); shell(M, 'holes', 'satin'); cartridge('coil', M); moved(k, Matrix.Translation(P(NX, 0, NZ)) @ rot('y', -math.degrees(BETA)))

# ---------- 纯白：Bang & Olufsen Beogram 4000。各处位置是从正俯视的实物照片上量的 ----------
RZ = -1.5    # 滑车那条线离主轴多远
def radial(M):
    dims(.865, .80); node('static'); X0, X1, Z = -1.72, 3.10, 1.71; T0 = .725; S = 1.631; y = DECK + .0012
    plate(X0 + .2, X1 - .2, -Z + .2, Z - .2, 0, .3, M['dark'], .05, .01, 2, both=False); mitred(X0, X1, -Z, Z, .24, .785, .058, M, .008); rear(M, .30, .56, -Z - .02, 1.55); plate(X0 + .05, X1 - .05, -Z + .05, Z - .05, .58, .69, M['dark'], .02, 0, 1, fine=0)
    # 后沿是烟色罩子的铰座
    o = raw(prism([(-Z - .22, .34), (-Z - .02, .34), (-Z - .02, DECK + .035), (-Z - .16, DECK + .035)], X0 + .02, X1 - .06, .01, 2), 'h'); me = bake_mods(o); bpy.data.objects.remove(o); me.transform(Matrix(((0, 0, 1, 0), (-1, 0, 0, 0), (0, -1, 0, 0), (0, 0, 0, 1)))); add(me, 'hinge', M['dark'], None, 'static', angle=30)
    plate(-.01, 2.34, -Z - .01, -Z + .07, .70, .789, M['dark'], 0, 0, 1, fine=0)   # 滑车走的缝底下是黑的
    # 台面分四块：左边一大块带盘井，右后一块，右前是显示条和按键
    a0, a1, b0, b1 = X0 + .063, X1 - .066, -Z + .012, Z - .063; slot = bcut(.0, 2.33, -Z - 1, -Z + .055, DECK - .5, 2, 0); G = .005
    plate(a0, S - G, b0, b1, T0, DECK, M['alu'], .008, .005, 2, [ccut(0, 0, 1.532, .5, 2, 192), slot], .004); plate(S + G, a1, b0, .247, T0, DECK, M['alu'], .008, .005, 2, [slot], .004)
    W = (1.678, 1.818), (1.878, 2.972); plate(S + G, a1, .257, .708, T0, DECK, M['alu'], .008, .005, 2, [bcut(p, q, .409, .557, .5, 2, .004) for p, q in W], .003)
    for p, q in W: plate(p - .01, q + .01, .40, .566, DECK - .04, DECK - .008, M['gloss'], 0, 0, 1, fine=0)
    for i in range(41): strip(1.925 + i * .025 - .0012, 1.925 + i * .025 + .0012, DECK - .0072, .53 - (.022 if i % 5 == 0 else .011), .53, M['inkl'])
    text('BEOGRAM 4000', 2.90, y, .362, .052, M['ink'], font='round', align='RIGHT', space=1.05); text('B&O', 2.955, y, .352, .05, M['ink'], font='roundb', align='CENTER', space=.86)
    for r, x, s in ((33, 2.096, 1), (45, 2.553, -1)): turned([(0, 0), (.02, 0), (.017, .004), (0, .006)], M[f'lamp{r}'], (x, DECK, .652), n=24, b=.001); text(str(r), x + s * .062, y, .652, .038, M['ink'], font='round')
    turned([(0, 0), (1.533, 0), (1.533, .01), (0, .01)], M['dark'], (0, .69, 0), n=128, b=.001)
    # 三块铝板就是全部按键：左边一条管转速，中间一整块按四个方向管唱臂，右边一条开和关
    P0, P1, Q0, Q1 = 1.865, 2.796, .718, b1
    def pad(n, x0, x1): node(n); plate(x0 + G, x1 - G, Q0, Q1, DECK - .06, DECK - .001, M['alu'], .008, .005, 2, (), .003)
    y = DECK + .0003; pad('rpm33', S, P0); text('45', (S + P0) / 2, y, .785, .05, M['ink'], font='round'); text('33', (S + P0) / 2, y, 1.578, .05, M['ink'], font='round'); pad('start', P1, a1 + G); text('OFF', (P1 + a1) / 2, y, .785, .05, M['ink'], font='round'); text('ON', (P1 + a1) / 2, y, 1.578, .05, M['ink'], font='round'); pad('cue', P0, P1); mx, mz = (P0 + P1) / 2, (Q0 + Q1) / 2
    for dx, dz, ex, ez in ((0, -1, 0, .39), (0, 1, 0, .39), (-1, 0, .40, 0), (1, 0, .40, 0)):
        tx, tz = mx + dx * ex, mz + dz * ez; k = len(bag)
        for s in (-1, 1): plate(-.032, .003, -.0028, .0028, 0, .0012, M['ink'], 0, 0, 1, fine=0); bag[-1].data.transform(rot('y', s * 45))
        moved(k, Matrix.Translation(P(tx, y - .0005, tz)) @ AIM(math.atan2(dz, dx)))
    # 唱盘：和台面齐平的拉丝铝，二十四条黑色细筋托着唱片，外圈一道黑缝
    node('platter'); t = .834 - Y0; turned([(0, -.13), (1.49, -.13), (1.503, -.12), (1.503, t), (0, t)], M['alu'], (0, Y0, 0), n=192, b=.004)
    for i in range(24): k = len(bag); plate(.49, 1.44, -.0195, .0195, Y0 + t - .004, Y0, M['rubber'], .006, .006, 2, (), 0); moved(k, AIM(i / 24 * math.tau))
    spindle(M); adaptor(M)
    # 滑车和两根平行的臂：右边拾音，左边探唱片边缘。坐标原点在拾音臂的根部
    node('yoke'); lo = DECK - TOP; plate(-.30, .10, -.195, -.165, lo - .06, lo + .03, M['dark'], .01, 0, 1, fine=0); plate(-.418, .243, -.209, .03, lo + .022, .045, M['satin'], .01, .008, 3, (), .003, tex='brush')
    text('TRACKING  WEIGHT  ADJUSTING', -.12, .0462, -.078, .036, M['ink'], font='roundb', space=.98); plate(.168, .206, -.178, -.060, .044, .0465, M['gloss'], .003, 0, 1, fine=0); plate(.170, .204, -.112, -.104, .0465, .0472, M['red'], 0, 0, 1, fine=0)
    plate(-.327, -.255, .02, 1.50, -.03, .018, M['satin'], .004, .005, 2, (), .002); plate(-.327, -.255, 1.488, 1.503, -.034, .0185, M['dark'], 0, .002, 1); plate(-.31, -.272, 1.40, 1.46, -.036, -.0295, M['lampT'], .006, 0, 1, fine=0)
    node('arm'); plate(-.038, .038, .02, 1.33, -.03, .018, M['satin'], .004, .005, 2, (), .002)
    # 插进去的唱头：浅灰的小方块，前面一截透出磁极的窗
    plate(-.047, .047, 1.315, 1.48, -.085, .012, M['white'], .010, .010, 3, (), .003); plate(-.036, .036, 1.385, 1.476, -.16, -.08, M['white'], .012, .010, 3, (), .003); plate(-.026, .026, 1.345, 1.40, .0118, .0128, M['dark'], .004, 0, 1, fine=0)
    tube([(.0, .008, 1.47), (.0, .012, 1.515), (.0, .03, 1.55)], .006, M['white'], 10, 6, 1.6, **g()); rod((0, -.156, 1.436), (0, -.1885, 1.502), .006, .0042, M['steel'], 12, .002, **g()); lathe([(0, 0), (.002, .003), (.0052, .0095), (.0052, .0135), (0, .0135)], M['steel'], (0, -ARM_Y, 1.5), (0, 1, 0), 12, group='arm')

# ---------- 深夜：Technics SL-1210MK2。各处位置是把实物照片拉正以后量的 ----------
def direct(M):
    dims(1.24, 1.06); pivot(1.985, -.826); node('static'); X0, X1, Z = -1.765, 2.765, 1.765; y = DECK + .0012; SL = .80
    # 下半截是橡胶底座，上半截是压铸铝面板
    plate(X0 + .045, X1 - .045, -Z + .045, Z - .045, .33, SL + .01, M['rubber'], .07, .03, 3); S, K = (-1.435, 1.505), (-1.045, -.80); pocket = [bcut(S[0] - .222, S[0] + .222, S[1] - .187, S[1] + .187, DECK - .05, 2, .012), bcut(-1.19, -.655, 1.587, 1.697, DECK - .04, 2, .012)]
    px, pz0, pz1 = 2.36, .21, 1.36; plate(X0, X1, -Z, Z, SL, DECK, M['body'], .055, .022, 4, [ccut(0, 0, 1.70, DECK - .06, 2, 192), ccut(-1.31, -1.42, .205, DECK - .035, 2, 64), bcut(px - .038, px + .038, pz0, pz1, DECK - .05, 2, .03), bcut(2.25, 2.47, -.135, -.06, DECK - .05, 2, .01), *pocket], .008)
    for p in ((S[0], S[1], .22, .185), (-.9225, 1.642, .265, .053)): plate(p[0] - p[2], p[0] + p[2], p[1] - p[3], p[1] + p[3], DECK - .051, DECK - .045, M['ink'], 0, 0, 1, fine=0)
    for x in (-.85, 1.85): plate(x - .2, x + .2, -Z - .05, -Z + .06, .62, DECK - .03, M['black'], 0, .015, 3); plate(x - .14, x + .14, -Z - .07, -Z - .04, .70, .92, M['dark'], 0, .01, 2)
    for x in (-1.42, 2.42):
        for z in (-1.40, 1.40): turned([(0, 0), (.17, 0), (.185, .02), (.185, .06), (0, .06)], M['rubber'], (x, 0, z), n=56, b=.006); knurled([(0, .05), (.222, .05), (.23, .058), (.23, .18), (.222, .188), (0, .188)], M['black'], (x, 0, z), teeth=70, depth=.007, band=(.057, .181)); turned([(0, .18), (.205, .18), (.205, .34), (0, .34)], M['black'], (x, 0, z), n=64, b=.008)
    rear(M, .42, .68, -Z + .045); turned([(0, 0), (.186, 0), (.186, .03), (.16, .046), (.055, .05), (.037, .046), (.037, .0)], M['satin'], (-1.31, DECK - .035, -1.42), n=72, b=.004)
    text('Technics', 1.19, y, 1.572, .118, M['inkl'], font='serif', align='LEFT', space=.98); text('DIRECT DRIVE TURNTABLE SYSTEM  SL-1210MK2', 1.194, y, 1.662, .031, M['inkl'], align='LEFT', space=1.02)
    # 变速推杆：左边一排刻度，正中有绿灯
    plate(px - .095, px + .12, .10, 1.40, DECK - .002, DECK + .0012, M['dark'], .012, 0, 2, [bcut(px - .037, px + .037, pz0 + .001, pz1 - .001, 0, 2, .03)], 0); plate(px - .04, px + .04, pz0 - .01, pz1 + .01, DECK - .055, DECK - .045, M['ink'], 0, 0, 1, fine=0); pc = .72; plate(px - .006, px + .006, pz0 + .04, pz1 - .04, DECK - .046, DECK - .04, M['steel'], 0, 0, 1, fine=0)
    for i in range(9): turned([(0, 0), (.008, 0), (.008, .001), (0, .001)], M['inkl'], (px - .125, DECK + .0002, pc + (i - 4) * .125), n=16, b=0); text(('8', '6', '4', '2', '0', '2', '4', '6', '8')[i], px - .175, y, pc + (i - 4) * .125, .042, M['inkl'])
    text('–', px - .215, y, pc - .5, .042, M['inkl']); text('+', px - .215, y, pc + .5, .042, M['inkl']); text('PITCH ADJ.', px + .02, y, 1.445, .034, M['inkl'], space=1.05); lathe([(0, 0), (.011, 0), (.01, .004), (0, .007)], M['w3'], (px + .085, DECK + .001, pc), n=16, **g())
    plate(px - .078, px + .078, pc - .075, pc + .075, DECK + .006, DECK + .062, M['satin'], .012, .012, 3, (), .004); plate(px - .02, px + .02, pc - .03, pc + .03, DECK - .045, DECK + .01, M['dark'], 0, 0, 1, fine=0); plate(px - .076, px + .076, pc - .004, pc + .004, DECK + .0615, DECK + .0632, M['ink'], 0, 0, 1, fine=0)
    # 照唱针的小灯：从台面里弹起来一截，旁边是把它按出来的钮
    lx, lz = .81, 1.615; turned([(.062, 0), (.082, 0), (.082, .008), (.062, .008)], M['steel'], (lx, DECK, lz), n=48, b=.002); turned([(0, 0), (.058, 0), (.058, .125), (.052, .133), (0, .133)], M['satin'], (lx, DECK, lz), n=48, b=.004); k = len(bag); plate(.055, .0605, -.026, .026, .07, .11, M['lampT'], .006, 0, 1, fine=0); moved(k, Matrix.Translation(P(lx, DECK, lz)) @ AIM(math.atan2(-lz, .75 - lx)))
    turned([(.04, 0), (.055, 0), (.055, .006), (.04, .006)], M['steel'], (.945, DECK, 1.64), n=36, b=.001); turned([(0, 0), (.037, 0), (.037, .012), (0, .016)], M['satin'], (.945, DECK, 1.64), n=36, b=.003)
    # 唱臂底座：银圈、黑色的调高刻度环、右边立着防滑钮
    h = TOP - .24 - DECK; turned([(0, 0), (.555, 0), (.555, .012), (.54, .018), (.5, .018), (.49, .008), (0, .008)], M['satin'], (PX, DECK, PZ), n=128, b=.003); knurled([(0, .008), (.47, .008), (.47, .02), (.462, .024), (.462, .075), (.45, .084), (0, .084)], M['black'], (PX, DECK, PZ), teeth=150, depth=.004, band=(.023, .076))
    for i in range(36): a = i / 36 * math.tau; strip_r(PX, PZ, .40 if i % 6 else .375, .435, a, .0032, DECK + .0852, M['inkl'])
    turned([(0, .084), (.35, .084), (.35, .10), (.33, .112), (.27, .114), (.27, h - .012), (.25, h), (0, h)], M['satin'], (PX, DECK, PZ), n=96, b=.005); ax, az = PX + .43, PZ - .10; turned([(0, 0), (.10, 0), (.10, .10), (0, .10)], M['black'], (ax, DECK + .008, az), n=48, b=.006); knurled([(0, .10), (.088, .10), (.094, .108), (.094, .185), (.084, .195), (0, .195)], M['satin'], (ax, DECK + .008, az), teeth=48, depth=.005, band=(.107, .186))
    for i in range(7): strip_r(ax, az, .03, .07 if i % 3 else .078, i / 7 * math.tau, .0028, DECK + .2042, M['ink'])
    a0 = REST; q = [(PX + math.cos(a0 + d) * .47, TOP - .052, PZ + math.sin(a0 + d) * .47) for d in (-.30, -.05, .2, .45, .62)]; tube(q, .012, M['black'], 10, 6, **g())
    for d in (0, .4): rod((PX + math.cos(a0 + d) * .47, DECK + .02, PZ + math.sin(a0 + d) * .47), (PX + math.cos(a0 + d) * .47, TOP - .05, PZ + math.sin(a0 + d) * .47), .015, .015, M['steel'], 14, .003, **g())
    arm_rest(M, hang=.74, y=DECK)
    # 抬臂杆：右边台面上一片会翘起来的金属舌头
    plate(2.25, 2.47, -.135, -.06, DECK - .052, DECK - .045, M['ink'], 0, 0, 1, fine=0)
    node('cue'); cy = DECK + .03; rod((2.262, cy, -.10), (2.458, cy, -.10), .022, .022, M['satin'], 20, .004, **g()); plate(2.275, 2.445, -.105, .055, cy + .004, cy + .024, M['satin'], .018, .008, 3); plate(2.275, 2.445, .035, .06, cy + .01, cy + .042, M['satin'], .006, .006, 2)
    node('start'); plate(S[0] - .215, S[0] + .215, S[1] - .18, S[1] + .18, DECK - .03, DECK + .028, M['body'], .012, .010, 3); text('START · STOP', S[0], DECK + .0295, S[1] - .05, .040, M['inkl'], space=1.12)
    for r, x in zip((33, 45), K): node(f'rpm{r}'); plate(x - .117, x + .117, 1.596, 1.688, DECK - .03, DECK + .016, M['body'], .008, .006, 2); text(str(r), x - .03, DECK + .0172, 1.642, .05, M['inkl']); lathe([(0, 0), (.0105, 0), (.0095, .003), (0, .005)], M[f'lamp{r}'], (x + .062, DECK + .0155, 1.642), n=16, **g())
    # 电源钮就是频闪灯的灯筒：拧上面一圈开关
    node('power'); tx, tz = -1.505, 1.05; turned([(0, 0), (.142, 0), (.142, .11), (0, .11)], M['satin'], (tx, DECK, tz), n=64, b=.006); knurled([(0, .11), (.128, .11), (.134, .118), (.134, .20), (.124, .212), (0, .212)], M['black'], (tx, DECK, tz), teeth=64, depth=.005, band=(.117, .201)); strip(tx - .004, tx + .004, DECK + .2132, tz + .03, tz + .115, M['inkl'])
    k = len(bag); plate(.12, .1445, -.05, .05, .03, .095, M['black'], .008, .006, 2); plate(.143, .1465, -.034, .034, .042, .083, M['lampP'], .004, 0, 1, fine=0); moved(k, Matrix.Translation(P(tx, DECK, tz)) @ AIM(math.atan2(-tz, -tx))); node('static')
    for j, t in enumerate(('+6%', '+3.3', '0', '–3.3')):
        zz = 1.185 + j * .026
        for i in range(3): turned([(0, 0), (.0065 if j != 2 else .009, 0), (.006, .0008), (0, .0008)], M['inkl'], (-1.40 + i * .026, y - .0008, zz), n=12, b=0)
        text(t, -1.325, y, zz, .024, M['inkl'], align='LEFT')
    node('platter'); q = Y0 - 1.3; turned([(1.52, .0), (1.60, .0), (1.603, -.006), (1.597, -.012), (1.50, -.012)][::-1], M['alu'], (0, 1.283 + q, 0), n=192, b=.003); turned([(1.45, 1.135 + q), (1.672, 1.135 + q), (1.676, 1.139 + q), (1.668, 1.145 + q)], M['alu'], (0, 0, 0), n=192, b=.002); turned([(0, 1.268 + q), (1.53, 1.268 + q), (1.53, 1.283 + q)], M['alu'], n=128, b=.003); mat_rings(M, 1.51); spindle(M); adaptor(M)
    arm('s', M, shell_='black')

# ---------- 78 转老唱片：Victor V，橡木箱、橡木喇叭 ----------
def horn(M):
    dims(1.72, 1.55); pivot(.30, -2.129); node('static'); CX, CZ = .12, -.06
    def W(h, a, b, rc=.03, rb=.03, cuts=(), o=None): plate(CX - h, CX + h, CZ - h, CZ + h, a, b, M['wood'], rc, rb, 4, cuts, .008, 'tiger', 'x', off=o)
    # 箱子一层层收进去：三级底座、箱身、外挑的顶板
    W(2.03, .04, .17, .03, .02); W(1.96, .15, .27, .04, .05); W(1.84, .25, .37, .03, .04); W(1.62, .33, 1.24, .02, .01, o=(.1, .3)); W(1.79, 1.20, 1.32, .03, .03); W(1.88, 1.30, 1.42, .04, .05); W(1.98, 1.40, DECK, .05, .045, o=(.5, .15)); feet(M, .05, 'plain', (-1.6, 1.84), (-1.72, 1.6))
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = CX + sx * 1.60, CZ + sz * 1.60
            for h, a, b, rb in ((.20, .35, .53, .02), (.165, .50, 1.10, .012), (.18, 1.06, 1.12, .015), (.20, 1.10, 1.24, .02)): plate(x - h, x + h, z - h, z + h, a, b, M['wood'], .015, rb, 3, (), .004, 'tiger', 'y')
    fz = CZ + 1.62; plate(.86, 1.34, fz - .01, fz + .016, .94, 1.07, M['brass'], 0, .006, 2); plate(.875, 1.325, fz, fz + .0175, .955, 1.055, M['black'], 0, .001, 1); text('VICTOR', 1.10, .992, fz + .0185, .062, M['gold'], 'front', font='serif', space=1.1); text('TYPE  V', 1.10, .966 + .068, fz + .0185, .024, M['gold'], 'front', font='roundb', space=1.2)
    # 右前角：调快慢的滚花钮；放唱针的小铜碗
    sx, sz = 1.58, 1.42; turned([(0, 0), (.13, 0), (.13, .012), (.118, .018), (0, .018)], M['steel'], (sx, DECK, sz), n=64, b=.003); knurled([(0, .018), (.062, .018), (.068, .024), (.068, .075), (.058, .085), (0, .085)], M['steel'], (sx, DECK, sz), teeth=36, depth=.004, band=(.023, .076))
    for i in range(9): strip_r(sx, sz, .08, .105 if i % 4 else .113, -math.pi * .85 + i / 8 * math.pi * .7, .0026, DECK + .0192, M['ink'])
    turned([(0, .012), (.09, .012), (.115, .03), (.122, .055), (.128, .06), (.134, .055), (.126, .02), (.10, 0), (0, 0)], M['steel'], (1.82, DECK, .62), n=56, b=.002, angle=60)
    for i in range(7): a = i * 1.7; x, z = 1.82 + math.cos(a) * .04, .62 + math.sin(a * 1.3) * .04; rod((x, DECK + .016 + i * .003, z), (x + math.cos(a * 2) * .055, DECK + .02 + i * .004, z + math.sin(a * 2) * .055), .0045, .001, M['steel'], 8, .0005, **g())
    # 箱背上的铸铁托架：托着弯管和喇叭
    tube([(PX, .72, -1.70), (PX, .86, -1.98), (PX, 1.15, -2.36), (PX, 1.6, -2.47), (PX, TOP + .22, -2.45), (PX, TOP + .34, -2.36)], lambda t: .085 - .02 * t, M['black'], 16, 8, 1.5, **g()); plate(PX - .22, PX + .22, -1.72, -1.66, .52, .98, M['black'], 0, .02, 3)
    for y in (.60, .90): screw(PX, y, -1.72, .04, M['steel'], (0, 0, -1), M['ink'])
    turned([(.145, 0), (.215, 0), (.215, .10), (.145, .10)], M['black'], (PX, TOP + .28, PZ), n=56, b=.012); knurled([(0, 0), (.03, 0), (.045, .012), (.045, .06), (0, .07)], M['steel'], (PX + .20, TOP + .33, PZ), (1, 0, 0), teeth=24, depth=.004, band=(.014, .058))
    # 弯头：从托架的圈里出来，拐向喇叭；喇叭可以转，这里斜着朝右前，不挡唱片
    az, el, L, R1 = math.radians(HORN[0]), math.radians(HORN[1]), HORN[2], HORN[3]; d = Vector((math.cos(az) * math.cos(el), math.sin(el), math.sin(az) * math.cos(el))); o = Vector((PX, TOP + .30, PZ)); e = o + Vector((0, .42, 0)) + d * .22
    tube([tuple(o - Vector((0, .04, 0))), tuple(o + Vector((0, .16, 0))), tuple(o + Vector((0, .34, 0)) + d * .04), tuple(e), tuple(e + d * .30)], .135, M['steel'], 32, 12, **g())
    # 橡木喇叭：八片拼成，片与片之间一道缝，靠口沿嵌着一圈矛尖形的木片
    w = d.cross(Vector((0, 1, 0))).normalized(); q = w.cross(d).normalized(); b0 = e + d * .16; prof = [(.165, 0), (.20, .12), (.27, .27), (.38, .43), (.55, .58), (.80, .72), (1.15, .84), (1.62, .93), (2.05, .98), (2.45, 1.0)]
    def rad(v): t = v * (len(prof) - 1); i = min(int(t), len(prof) - 2); return spl(prof, i, t - i)
    def hf(u, v, off=0): r, s = rad(v); r = .165 + (r - .165) * (R1 - .165) / (2.45 - .165) + off; a = u * math.tau; return tuple(b0 + d * (s * L) + w * (math.cos(a) * r) + q * (math.sin(a) * r))
    for off, fl in ((0, False), (.022, True)): sheet(lambda u, v: hf(u, v, off), 160, 44, M['wood'], flip=fl, uv=lambda a, b: (b * .9 + .1, a * 4.0), group='static', angle=80)
    tube([hf(i / 160, 1, .011) for i in range(161)], .024, M['wood'], 10, 1, **g()); N = 8
    turned([(.15, 0), (.20, 0), (.20, .16), (.185, .18), (.15, .18)], M['steel'], tuple(b0 - d * .10), tuple(d), n=48, b=.01)
    for i in range(N):
        u0 = i / N; tube([hf(u0, .04 + .96 * j / 24, .011) for j in range(25)], .0145, M['seam'], 8, 1, **g())
        for s in (-1, 1): tube([hf(u0 + (.5 + s * .30 * (1 - (j / 20) ** 1.7)) / N, 1 - .40 * j / 20, .011) for j in range(21)], .0135, M['seam'], 8, 1, **g())
    # 刹车：一根扳杆，头上的皮垫顶着盘边
    bx, bz = -.82, 1.49; turned([(0, 0), (.1, 0), (.1, .02), (.085, .03), (0, .03)], M['steel'], (bx, DECK, bz), n=48, b=.004); node('start'); turned([(0, .03), (.05, .03), (.05, .08), (.03, .095), (0, .10)], M['steel'], (bx, DECK, bz), n=36, b=.004)
    tube([(bx - .271, DECK + .075, bz - .213), (bx - .13, DECK + .065, bz - .11), (bx, DECK + .062, bz), (bx + .16, DECK + .066, bz + .07), (bx + .34, DECK + .085, bz + .12)], .018, M['steel'], 12, 6, .7, **g()); turned([(0, 0), (.026, 0), (.04, .03), (.036, .09), (0, .105)], M['black'], (bx + .32, DECK + .082, bz + .115), (1, .1, .3), 28, .006); rod((bx - .275, DECK + .03, bz - .217), (bx - .275, DECK + .135, bz - .217), .042, .042, M['leather'], 24, .006, **g())
    node('crank'); cy, cz = .86, .2; turned([(0, 0), (.13, 0), (.13, .02), (.06, .04), (.042, .05), (.042, .32), (0, .32)], M['steel'], (CX + 1.62, cy, cz), (1, 0, 0), 32, .006); x = CX + 1.92; tube([(x, cy, cz), (x + .08, cy - .04, cz), (x + .10, cy - .16, cz), (x + .10, cy - .52, cz), (x + .13, cy - .62, cz), (x + .21, cy - .65, cz)], .036, M['steel'], 14, 8, **g()); turned([(0, 0), (.05, 0), (.075, .05), (.08, .15), (.07, .26), (.05, .30), (0, .31)], M['black'], (x + .19, cy - .65, cz), (1, 0, 0), 36, .01)
    node('platter'); turned([(0, -.115), (1.49, -.115), (1.525, -.10), (1.525, -.02), (1.51, -.006), (0, -.006)], M['steel'], (0, Y0 - .008, 0), n=160, b=.008); turned([(.038, -.015), (.038, 0), (1.49, 0), (1.50, -.006), (1.50, -.015)][::-1], M['felt'], (0, Y0, 0), n=128, b=.004, tex='wool'); spindle(M); adaptor(M)
    # 音臂：一根往前渐细的镀镍管，后头拐上去接弯头，前头的鹅颈管上夹着 Exhibition 音头
    node('yoke'); turned([(.0, .10), (.16, .10), (.16, .20), (.145, .22), (.145, .30), (0, .30)], M['steel'], n=56, b=.01)
    node('arm'); tube([(0, .22, 0), (.0, .10, 0), (.05, .02, .0), (.18, -.005, 0), (.6, .02, .0), (1.05, .04, .01), (1.42, .035, -.03), *[(NX + x * CB - z * SB, y, NZ + x * SB + z * CB) for x, y, z in ((-.14, .03, -.12), (.12, .04, -.20), (.28, .035, -.175), (.33, .03, -.05))]], lambda t: .128 - .075 * t, M['steel'], 26, 10, **g())
    k = len(bag); turned([(0, -.07), (.155, -.07), (.19, -.055), (.19, .035), (.172, .048), (.155, .03), (.145, .016), (0, .016)], M['black'], (.33, .03, 0), (0, 0, 1), 72, .006); turned([(0, .016), (.143, .016), (.10, .020), (.04, .024), (.03, .034), (0, .036)], M['alu'], (.33, .03, 0), (0, 0, 1), 64, .003)
    for i in range(3): a = i / 3 * math.tau + .5; screw(.33 + math.cos(a) * .17, .03 + math.sin(a) * .17, .047, .014, M['steel'], (0, 0, 1), M['ink'])
    tube([(.33, .03, .07), (.38, -.02, .075), (.46, -.115, .04), (.485, -.145, 0)], .011, M['steel'], 10, 6, **g()); turned([(0, 0), (.026, 0), (.026, .06), (0, .06)], M['steel'], (.475, -.12, 0), (.6, -.8, 0), 20, .004); rod((.49, -.14, 0), (.52, -ARM_Y, 0), .009, .002, M['steel'], 10, .001, **g()); moved(k, Matrix.Translation(P(NX, 0, NZ)) @ rot('y', -math.degrees(BETA)))

HORN = (48, 33, 5.2, 2.42)   # 喇叭朝哪：俯视角度、仰角、长、口沿半径

# ---------- 红砖：Garrard 301 ----------
def spu(M):
    """SPU 那种唱头：唱头壳和唱头是一整块圆角的黑胶木，前面伸出提手"""
    plate(0, 0, 0, 0, -.125, .055, M['gloss'], 0, .04, 5, (), .004, pts=[(v.x, v.y) for v in spline([(x, z, 0) for x, z in ((.06, -.085), (.16, -.112), (.38, -.112), (.47, -.095), (.505, 0), (.47, .095), (.38, .112), (.16, .112), (.06, .085))], 4)])
    turned([(0, 0), (.062, 0), (.062, .1), (.05, .11), (0, .11)], M['steel'], (.08, -.03, 0), (-1, 0, 0), 32, .004); plate(.20, .40, -.052, .052, .0545, .0565, M['alu'], .02, 0, 1, fine=0); text('SPU', .30, .0572, 0, .062, M['ink'], turn=-90, font='roundb', space=1.1)
    tube([(.49, .0, 0), (.56, .02, 0), (.63, .055, 0), (.67, .06, 0)], lambda t: .016 - .004 * t, M['gloss'], 12, 6, 1.6, **g()); plate(.235, .452, -.056, .056, -.158, -.12, M['dark'], .014, .010, 3); rod((.44, -.155, 0), (.522, -.1885, 0), .006, .0042, M['steel'], 10, .002, **g()); lathe([(0, 0), (.002, .003), (.0052, .0095), (.0052, .0135), (0, .0135)], M['steel'], (.52, -ARM_Y, 0), (0, 1, 0), 12, group=state['group'])
def garrard(M):
    dims(1.42, 1.10); pivot(2.0, -.789); node('static'); X0, X1, Z0, Z1 = -2.0, 2.78, -1.92, 2.22
    # 石板底座：切得方方正正，棱上磨一刀；下面四只铜脚
    plate(X0, X1, Z0, Z1, .16, .98, M['slate'], .06, .02, 2, [ccut(0, 0, 1.2, .8, 2, 64)], .006, tex='slate'); [turned([(0, 0), (.05, 0), (.17, .10), (.17, .165), (0, .165)], M['brass'], (x, 0, z), n=48, b=.006) for x in (X0 + .4, X1 - .4) for z in (Z0 + .4, Z1 - .4)]; rear(M, .40, .72, Z0, 1.55)
    # 铸铝机身：后面两角大圆，前面伸出一条放控制件；边上往下一道弧
    C = [(v.x, v.y) for v in spline([(x, z, 0) for x, z in ((-1.63, 1.55), (-1.645, 0), (-1.60, -.62), (-1.28, -1.22), (-.62, -1.56), (0, -1.62), (.62, -1.56), (1.28, -1.22), (1.60, -.62), (1.645, 0), (1.63, 1.55), (1.60, 1.86), (1.40, 1.99), (1.10, 2.01), (0, 2.02), (-1.10, 2.01), (-1.40, 1.99), (-1.60, 1.86), (-1.63, 1.55))], 5)][:-1]
    plate(0, 0, 0, 0, .975, DECK, M['enamel'], 0, .055, 5, [ccut(0, 0, 1.56, DECK - .035, 2, 160)], .006, pts=C[::-1], both=False); turned([(0, 0), (1.56, 0), (1.56, .004), (0, .004)], M['dark'], (0, DECK - .036, 0), n=128, b=.001)
    for x, z in ((-1.42, 1.18), (1.42, 1.18), (-1.05, -1.27), (1.05, -1.27)): turned([(0, 0), (.075, 0), (.075, .012), (.06, .02), (0, .02)], M['steel'], (x, DECK - .002, z), n=32, b=.004); plate(x - .055, x + .055, z - .009, z + .009, DECK + .0175, DECK + .0188, M['ink'], 0, 0, 1, fine=0)
    # 左边开关、右边转速：圆盘上刻着字，中间一根两头圆的拨柄；当中的小滚花轮微调转速
    y = DECK + .0125
    for nm, x, marks in (('start', -1.16, ((-34, 'OFF'), (34, 'ON'))), ('dial', 1.16, ((-52, '33'), (0, '45'), (52, '78')))):
        node('static'); turned([(0, 0), (.262, 0), (.262, .006), (.25, .012), (0, .012)], M['satin'], (x, DECK - .001, 1.70), n=72, b=.002)
        for a, t in marks: a = math.radians(a); text(t, x + math.sin(a) * .212, y, 1.70 - math.cos(a) * .212, .062 if len(t) == 2 and t != 'ON' else .052, M['ink'], turn=-math.degrees(a), font='roundb')
        node(nm); k = len(bag); a = math.radians(marks[0 if nm == 'dial' else 1][0]); turned([(0, .012), (.135, .012), (.128, .05), (.10, .07), (0, .07)], M['black'], n=56, b=.006); plate(-.052, .052, -.175, .13, .06, .155, M['black'], .05, .026, 4, (), .004); plate(-.005, .005, -.155, -.05, .1545, .1562, M['inkl'], 0, 0, 1, fine=0)
        moved(k, Matrix.Translation(P(x, DECK, 1.70)) @ rot('y', -math.degrees(a)))
    node('static'); plate(-.34, .34, 1.70, 1.965, DECK - .002, DECK + .008, M['satin'], .06, .003, 2); knurled([(0, 0), (.088, 0), (.092, .006), (.092, .05), (.085, .058), (0, .058)], M['black'], (0, DECK + .006, 1.80), teeth=56, depth=.005, band=(.008, .048)); text('SPEED', -.22, DECK + .0088, 1.80, .042, M['ink'], font='round', space=1.05); text('ADJUST', .22, DECK + .0088, 1.80, .042, M['ink'], font='round', space=1.05)
    text('GARRARD', -.62, y - .011, 1.83, .088, M['ink'], font='roundb', space=1.12); text('MODEL 301', .62, y - .011, 1.83, .058, M['ink'], font='round', space=1.1)
    # 盘：厚重的铸铝盘，边上车出两道线；橡胶垫一圈圈粗棱
    node('platter'); turned([(0, -.29), (1.46, -.29), (1.50, -.275), (1.505, -.215), (1.498, -.21), (1.498, -.20), (1.52, -.195), (1.52, -.06), (1.508, -.03), (1.46, -.024), (0, -.024)], M['alu'], (0, Y0, 0), n=192, b=.006); mat_rings(M, 1.485, .54, step=.135); spindle(M); adaptor(M)
    # 唱臂：S 形钢管，SPU 唱头，后面一只大配重；底座、夹子、升降杆都立在石板上
    yb = .98; h = TOP - .24 - yb; node('static'); turned([(0, 0), (.32, 0), (.32, .03), (.27, .055), (.24, .06), (.24, .10), (.15, .13), (.13, .15), (.13, h), (0, h)], M['satin'], (PX, yb, PZ), n=80, b=.008)
    for i in range(3): a = i / 3 * math.tau + .3; screw(PX + math.cos(a) * .285, yb + .042, PZ + math.sin(a) * .285, .022, M['steel'], dark=M['ink'], kind='hex')
    a0 = REST; q = [(PX + math.cos(a0 + d) * .46, TOP - .055, PZ + math.sin(a0 + d) * .46) for d in (-.32, -.05, .2, .5)]; tube(q, .0115, M['steel'], 10, 6, **g()); d = .1; rod((PX + math.cos(a0 + d) * .46, yb, PZ + math.sin(a0 + d) * .46), (PX + math.cos(a0 + d) * .46, TOP - .055, PZ + math.sin(a0 + d) * .46), .024, .02, M['steel'], 16, .003, **g()); turned([(0, 0), (.06, 0), (.06, .12), (.035, .15), (0, .15)], M['satin'], (PX + math.cos(a0 + d) * .46, yb, PZ + math.sin(a0 + d) * .46), n=32, b=.004)
    arm_rest(M, yb, 'steel', 'steel'); cue_lever(M, yb, x=2.42, z=-.52)
    node('yoke'); turned([(0, -.24), (.075, -.24), (.075, -.16), (.06, -.15), (.06, -.11), (0, -.11)], M['steel'], n=48, b=.004); plate(-.085, .085, -.155, .155, -.125, -.085, M['satin'], .03, .01, 3)
    for sd in (-1, 1): plate(-.07, .07, sd * .14 - .016, sd * .14 + .016, -.10, .055, M['satin'], .01, .014, 3); turned([(0, 0), (.032, 0), (.032, .018), (.02, .026), (0, .026)], M['steel'], (0, 0, sd * .156), (0, 0, sd), 24, .003)
    node('arm'); turned([(0, -.115), (.075, -.115), (.085, -.10), (.085, .10), (.075, .115), (0, .115)], M['satin'], (0, 0, 0), (1, 0, 0), 48, .008); rod((0, 0, -.13), (0, 0, .13), .014, .014, M['steel'], 14, .002, **g())
    tube([(.08, 0, 0), (.42, 0, .004), (.72, 0, .05), (1.02, 0, .045), (1.32, 0, -.095), (NX - .22 * CB, 0, NZ - .22 * SB), (NX, 0, NZ)], .0315, M['steel'], 22, 14, **g()); turned([(0, 0), (.052, 0), (.052, .05), (.04, .065), (0, .065)], M['satin'], (.10, 0, 0), (1, 0, 0), 36, .004)
    rod((-.68, 0, 0), (-.1, 0, 0), .028, .028, M['steel'], 20, .005, **g()); turned([(.128, .01), (.132, 0), (.15, 0), (.172, .02), (.172, .19), (.15, .21), (0, .21)], M['gun'], (-.27, 0, 0), (-1, 0, 0), 72, .006); turned([(0, .006), (.131, .006), (.131, .03), (0, .03)], M['black'], (-.27, 0, 0), (-1, 0, 0), 72, .002); knurled([(.10, 0), (.118, .004), (.118, .062), (.10, .066), (0, .066)], M['satin'], (-.485, 0, 0), (-1, 0, 0), 72, .005, (.006, .06))
    k = len(bag); knurled([(0, -.07), (.042, -.07), (.052, -.058), (.052, .03), (.042, .04), (0, .04)], M['satin'], (0, 0, 0), (1, 0, 0), 36, .004, (-.05, .025)); spu(M); moved(k, Matrix.Translation(P(NX, 0, NZ)) @ rot('y', -math.degrees(BETA)))

# ---------- 和室：Linn Sondek LP12，装 Ittok 唱臂 ----------
def fluted(x0, x1, z0, z1, y0, y1, t, M, n=5):
    """四块实木斜角拼成的框，外面一圈圈横着的凹槽（LP12 的老式底座）。每块自己一个网格，木纹顺着长边"""
    prof = [(-.012, y0), (0, y0 + .012)]; a, b = y0 + .10, y1 - .13; w = (b - a) / n
    for i in range(n):
        c = a + w * (i + .5); hw = w * .39; prof.append((0, c - hw))
        for k in range(1, 8): u = k / 8 * 2 - 1; prof.append((-.026 * (1 - u * u) ** .5, c + hw * u))
        prof.append((0, c + hw))
    prof += [(0, y1 - .022), (-.006, y1 - .007), (-.022, y1), (-t + .012, y1), (-t, y1 - .012), (-t, y0)]; loop = prof + [prof[0]]
    cs = lambda o: ((x0 - o, z1 + o), (x1 + o, z1 + o), (x1 + o, z0 - o), (x0 - o, z0 - o))
    for i, gr in enumerate('xzxz'):
        bm = bmesh.new(); rows = [(bm.verts.new(P(cs(o)[i][0], y, cs(o)[i][1])), bm.verts.new(P(cs(o)[(i + 1) % 4][0], y, cs(o)[(i + 1) % 4][1]))) for o, y in prof]; m_ = len(rows)
        for k in range(m_): A, B = rows[k], rows[(k + 1) % m_]; bm.faces.new([A[0], A[1], B[1], B[0]])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('side'); bm.to_mesh(me); bm.free(); world_uv(me, 'walnut', gr, (.17 + i * .23, .31 + i * .29)); add(me, 'side', M['wood'], None, state['group'], angle=32)
        c0, c1 = cs(0)[i], cs(-t)[i]; quad3(((c0[0] + c1[0]) / 2, y1 + .0006, (c0[1] + c1[1]) / 2), ((c1[0] - c0[0]) / 2, 0, (c1[1] - c0[1]) / 2), (.0016 * (1 if i % 2 else -1), 0, .0016), M['seam'])
def sondek(M):
    dims(1.27, .99); pivot(1.95, -.905); node('static'); X0, X1, Z = -1.72, 2.73, 1.78; t = .20
    fluted(X0, X1, -Z, Z, .14, 1.03, t, M); plate(X0 + .1, X1 - .1, -Z + .1, Z - .1, .10, .16, M['dark'], .02, .006, 1, both=False); feet(M, .10, 'plain', (X0 + .42, X1 - .42), (-1.36, 1.36)); rear(M, .36, .66, -Z, 1.55, .85)
    # 拉丝不锈钢台面，右边开口嵌一块黑色唱臂板；四周留一条细缝
    B0, B1, B2, B3 = 1.655, 2.45, -1.50, 1.50; plate(X0 + t + .012, X1 - t - .012, -Z + t + .012, Z - t - .012, DECK - .03, DECK, M['satin'], .012, .004, 2, [ccut(0, 0, 1.12, 0, 2, 96), bcut(B0 - .012, B1 + .012, B2 - .012, B3 + .012, 0, 2, .012)], .003)
    plate(B0, B1, B2, B3, DECK - .035, DECK + .012, M['black'], .012, .006, 2); plate(X0 + t, X1 - t, -Z + t, Z - t, .80, .84, M['dark'], 0, 0, 1, fine=0)
    for x, z in ((X0 + t + .12, -Z + t + .12), (B0 - .13, -Z + t + .12), (B0 - .13, Z - t - .12)): screw(x, DECK, z, .028, M['steel'], dark=M['ink'], kind='hex')
    # 左前角一个方形按键，旁边两点小灯：33、45
    sx, sz = -1.30, 1.37; plate(sx - .175, sx + .175, sz - .125, sz + .125, DECK - .01, DECK + .012, M['black'], .025, .006, 2, [bcut(sx - .145, sx + .055, sz - .095, sz + .095, 0, 2, .014)], .003)
    for d, n_, l_ in ((-.05, '33', 'lamp33'), (.05, '45', 'lamp45')): turned([(0, 0), (.012, 0), (.009, .007), (0, .008)], M[l_], (sx + .098, DECK + .012, sz + d), n=20, b=.002); text(n_, sx + .142, DECK + .0126, sz + d, .034, M['inkl'], font='round')
    node('start'); plate(sx - .138, sx + .048, sz - .088, sz + .088, DECK - .02, DECK + .034, M['gloss'], .012, .010, 3); node('static')
    text('LINN', 1.30, DECK + .0008, 1.375, .082, M['ink'], font='roundb', space=1.1); text('SONDEK LP12', 1.30, DECK + .0008, 1.468, .034, M['ink'], font='round', space=1.12)
    # 外盘：整块车出来的，边上斜一刀；黑毡垫铺到边
    node('platter'); turned([(0, -.10), (1.10, -.10), (1.10, 0), (0, 0)], M['dark'], (0, Y0 - .16, 0), n=96, b=.004); turned([(0, -.225), (1.47, -.225), (1.505, -.21), (1.522, -.185), (1.522, -.052), (1.508, -.036), (1.49, -.03), (0, -.03)], M['alu'], (0, Y0, 0), n=192, b=.005); turned([(.038, -.032), (.038, 0), (1.482, 0), (1.49, -.008), (1.49, -.032)][::-1], M['felt'], (0, Y0, 0), n=160, b=.005, tex='wool'); spindle(M); adaptor(M)
    # Ittok：黑色的直管臂。三颗螺丝的底座、一侧调针压的大刻度盘、升降杆在底座右边
    node('static'); yb = DECK + .012; h = TOP - .22 - yb; turned([(0, 0), (.285, 0), (.285, .035), (.215, .05), (.165, .07), (.165, h - .05), (.15, h), (0, h)], M['black'], (PX, yb, PZ), n=80, b=.007)
    for i in range(3): a = i / 3 * math.tau + .9; screw(PX + math.cos(a) * .24, yb + .034, PZ + math.sin(a) * .24, .028, M['steel'], dark=M['ink'], kind='hex')
    a0 = REST; q = [(PX + math.cos(a0 + d) * .42, TOP - .072, PZ + math.sin(a0 + d) * .42) for d in (-.3, 0, .3, .55)]; tube(q, .0125, M['black'], 10, 6, **g()); a = a0 + .1; plate(0, 0, 0, 0, TOP - .145, TOP - .10, M['black'], 0, .008, 2, pts=[(PX + math.cos(a + d) * R, PZ + math.sin(a + d) * R) for d, R in ((-.35, .12), (-.12, .44), (.12, .44), (.35, .12))])
    for d in (-.05, .25): rod((PX + math.cos(a0 + d) * .42, TOP - .13, PZ + math.sin(a0 + d) * .42), (PX + math.cos(a0 + d) * .42, TOP - .07, PZ + math.sin(a0 + d) * .42), .012, .012, M['steel'], 12, .002, **g())
    arm_rest(M, hang=.74); cy = TOP - .21; cz = PZ + .13; rod((PX + .12, cy, cz), (2.30, cy, cz), .036, .036, M['black'], 24, .008, **g()); node('cue'); turned([(0, -.055), (.05, -.055), (.05, .055), (0, .055)], M['black'], (2.25, cy, cz), (1, 0, 0), 28, .006); tube([(2.25, cy, cz + .02), (2.25, cy + .012, cz + .17), (2.25, cy + .03, cz + .33)], .017, M['steel'], 12, 6, **g()); turned([(0, 0), (.032, 0), (.042, .02), (.042, .13), (.034, .14), (0, .142)], M['black'], (2.25, cy + .024, cz + .29), (0, .1, 1), 36, .006)
    node('yoke'); turned([(0, -.22), (.15, -.22), (.15, -.15), (.13, -.135), (0, -.135)], M['black'], n=56, b=.006); plate(-.10, .10, -.16, .16, -.14, -.10, M['black'], .03, .008, 3)
    for sd in (-1, 1): plate(-.085, .085, sd * .148 - .02, sd * .148 + .02, -.12, .085, M['black'], .012, .02, 3)
    turned([(0, 0), (.07, 0), (.07, .02), (.045, .028), (0, .028)], M['black'], (0, 0, -.166), (0, 0, -1), 36, .004); knurled([(0, 0), (.128, 0), (.128, .05), (.115, .062), (0, .062)], M['black'], (0, -.005, .167), (0, 0, 1), teeth=64, depth=.004, band=(.004, .046)); turned([(.0, 0), (.052, 0), (.052, .012), (0, .014)], M['satin'], (0, -.005, .228), (0, 0, 1), 32, .003)
    for i in range(13): a = math.radians(-120 + i * 20) + math.pi / 2; L_ = .010 if i % 2 else .016; quad3((math.cos(a) * .088, -.005 + math.sin(a) * .088, .2296), (-math.sin(a) * .0018, math.cos(a) * .0018, 0), (math.cos(a) * L_, math.sin(a) * L_, 0), M['inkl'])
    node('arm'); turned([(0, -.115), (.082, -.115), (.092, -.10), (.092, .10), (.078, .12), (0, .12)], M['black'], (0, 0, 0), (1, 0, 0), 56, .008); L = math.hypot(NX, NZ); k = len(bag); lathe([(0, 0), (.053, 0), (.053, L - .05), (.047, L - .02), (0, L - .02)], M['black'], (0, 0, 0), (1, 0, 0), 48, group='arm', angle=40); turned([(.0535, .22), (.0545, .222), (.0545, .236), (.0535, .238)], M['steel'], (0, 0, 0), (1, 0, 0), 48, .001); moved(k, AIM(math.atan2(NZ, NX))); text('ITTOK LVII', .62, .0538, NZ * .62 / NX, .05, M['inkl'], turn=-math.degrees(math.atan2(NZ, NX)), font='round', space=1.1)
    rod((-.56, 0, 0), (-.1, 0, 0), .04, .04, M['black'], 24, .006, **g()); turned([(0, 0), (.152, 0), (.165, .013), (.165, .15), (.152, .163), (0, .163)], M['black'], (-.235, -.01, 0), (-1, 0, 0), 72, .006); turned([(0, 0), (.13, 0), (.142, .012), (.142, .05), (.13, .062), (0, .062)], M['gun'], (-.402, -.01, 0), (-1, 0, 0), 72, .005)
    k = len(bag); turned([(0, -.06), (.05, -.06), (.054, -.05), (.054, .02), (.046, .035), (0, .035)], M['black'], (0, 0, 0), (1, 0, 0), 36, .004); shell(M, 'slot', 'black'); cartridge('mm', M); moved(k, Matrix.Translation(P(NX, 0, NZ)) @ rot('y', -math.degrees(BETA)))

# ---------- 粉彩：Pro-Ject Debut EVO 2 ----------
def evo(M):
    dims(.93, .62); pivot(1.78, -1.206); node('static'); y0 = .27; X0, X1, Z = -1.66, 2.49, 1.60
    plate(X0, X1, -Z, Z, y0, DECK, M['body'], .05, .022, 4, [ccut(0, 0, .74, DECK - .05, 2, 96)], .006)
    # 三只可调的铝脚，底下是减震胶
    for x, z in ((X0 + .36, 1.24), (X1 - .36, 1.24), ((X0 + X1) / 2, -1.22)): turned([(0, 0), (.155, 0), (.165, .012), (.165, .055), (0, .055)], M['rubber'], (x, 0, z), n=56, b=.006); turned([(0, .055), (.20, .055), (.212, .07), (.212, .20), (.20, .215), (.07, .215), (.07, y0), (0, y0)], M['satin'], (x, 0, z), n=72, b=.006)
    for x in (-1.24, 2.07): plate(x - .16, x + .16, -Z - .07, -Z + .01, y0 + .05, DECK - .04, M['black'], 0, .012, 2)
    turned([(0, 0), (.2, 0), (.2, .05), (0, .05)], M['satin'], (0, DECK - .05, 0), n=64, b=.006); mx, mz = -.88, -.42; turned([(0, 0), (.16, 0), (.16, .02), (0, .02)], M['dark'], (mx, DECK + .001, mz), n=48, b=.004); turned([(0, .02), (.06, .02), (.07, .05), (.06, .08), (0, .085)], M['alu'], (mx, DECK, mz), n=36, b=.003); belt(M, mx, mz, .603, .065, DECK + .05)
    rear(M, y0 + .025, DECK - .025, -Z, 1.55, .85); text('Pro-Ject', 1.98, (y0 + DECK) / 2, Z + .0012, .125, M['ink'], 'front', font='roundb', space=1.04)
    # 开关在左前角底座下面，跟 Rega 一样伸手到沿下拨
    plate(-1.56, -1.24, 1.18, 1.545, y0 - .05, y0 + .01, M['dark'], .02, .008, 2); node('start'); plate(-1.50, -1.30, 1.34, 1.662, y0 - .085, y0 - .022, M['black'], .03, .02, 3); plate(-1.445, -1.355, 1.658, 1.6655, y0 - .058, y0 - .05, M['inkl'], 0, 0, 1, fine=0); node('static')
    # 唱臂底座：圆法兰上一根方立柱，侧面挂着防滑的小砝码
    h = TOP - .235 - DECK; turned([(0, 0), (.275, 0), (.275, .035), (.26, .045), (0, .045)], M['black'], (PX, DECK, PZ), n=72, b=.006); turned([(0, .04), (.145, .04), (.145, h), (0, h)], M['satin'], (PX, DECK, PZ), n=64, b=.008); plate(PX - .10, PX + .10, PZ - .34, PZ - .10, DECK + .04, TOP - .11, M['black'], .02, .012, 3)
    for i in range(3): a = i / 3 * math.tau + .2; screw(PX + math.cos(a) * .225, DECK + .045, PZ + math.sin(a) * .225, .024, M['steel'], dark=M['ink'], kind='hex')
    a0 = REST; q = [(PX + math.cos(a0 + d) * .42, TOP - .066, PZ + math.sin(a0 + d) * .42) for d in (-.3, 0, .3, .55)]; tube(q, .012, M['black'], 10, 6, **g()); a = a0 + .1; plate(0, 0, 0, 0, TOP - .13, TOP - .09, M['black'], 0, .008, 2, pts=[(PX + math.cos(a + d) * R, PZ + math.sin(a + d) * R) for d, R in ((-.35, .12), (-.12, .44), (.12, .44), (.35, .12))])
    for d in (-.05, .25): rod((PX + math.cos(a0 + d) * .42, TOP - .12, PZ + math.sin(a0 + d) * .42), (PX + math.cos(a0 + d) * .42, TOP - .066, PZ + math.sin(a0 + d) * .42), .012, .012, M['steel'], 12, .002, **g())
    wx, wz = PX + .235, PZ - .235; tube([(PX + .08, TOP - .16, PZ - .22), (PX + .17, TOP - .10, PZ - .235), (wx, TOP + .015, wz), (wx + .02, TOP + .03, wz + .005), (wx + .03, TOP + .01, wz + .01)], .0085, M['steel'], 8, 6, **g()); tube([(PX + .02, TOP + .075, PZ - .02), (wx + .012, TOP + .032, wz + .003)], .0022, M['dark'], 5, 2, **g()); tube([(wx + .014, TOP + .03, wz + .003), (wx + .03, TOP - .12, wz + .004), (wx + .032, TOP - .27, wz + .004)], .0022, M['dark'], 5, 4, **g()); turned([(0, 0), (.036, 0), (.036, .085), (.012, .10), (0, .10)], M['steel'], (wx + .032, TOP - .37, wz + .004), n=28, b=.004)
    arm_rest(M, post='black', clip='black'); cy = TOP - .20; cz = PZ + .11; rod((PX + .12, cy, cz), (2.13, cy, cz), .034, .034, M['black'], 24, .008, **g()); node('cue'); turned([(0, -.05), (.048, -.05), (.048, .05), (0, .05)], M['black'], (2.08, cy, cz), (1, 0, 0), 28, .006); tube([(2.08, cy, cz + .02), (2.08, cy + .012, cz + .16), (2.08, cy + .03, cz + .30)], .016, M['steel'], 12, 6, **g()); turned([(0, 0), (.03, 0), (.036, .015), (.036, .12), (.028, .13), (0, .131)], M['black'], (2.08, cy + .024, cz + .27), (0, .1, 1), 32, .005)
    # 压铸铝盘，里圈垫着一环减震胶，边上车亮一刀；黑毡垫
    node('platter'); turned([(0, 0), (.62, 0), (.62, .02), (.6, .024), (.6, .076), (.62, .08), (.62, .1), (0, .1)], M['dark'], (0, DECK + .02, 0), n=96, b=.003); turned([(0, -.15), (1.10, -.15), (1.10, -.185), (1.18, -.19), (1.18, -.165), (1.46, -.165), (1.49, -.155), (1.502, -.14), (1.502, -.055), (1.484, -.032), (1.468, -.026), (0, -.026)], M['alu'], (0, Y0, 0), n=192, b=.004); turned([(1.5022, -.115), (1.504, -.113), (1.504, -.087), (1.5022, -.085)], M['steel'], (0, Y0, 0), n=192, b=.001); turned([(.038, -.028), (.038, 0), (1.452, 0), (1.46, -.007), (1.46, -.028)][::-1], M['felt'], (0, Y0, 0), n=160, b=.004, tex='wool'); spindle(M); adaptor(M)
    # 一体成型的碳纤维臂：从支点到唱头壳是一根，根部粗、往前收，到头压扁成唱头壳；中间穿过万向节的圆环
    node('yoke'); turned([(0, -.235), (.09, -.235), (.09, -.18), (.07, -.165), (0, -.165)], M['satin'], n=48, b=.004); turned([(.150, -.026), (.182, -.026), (.182, .026), (.150, .026), (.150, -.026)], M['black'], (0, 0, 0), (1, 0, 0), 72, .005)
    for sd in (-1, 1): turned([(0, 0), (.028, 0), (.028, .03), (.02, .038), (0, .038)], M['steel'], (0, 0, sd * .172), (0, 0, sd), 24, .003); turned([(0, 0), (.028, 0), (.028, .03), (.02, .038), (0, .038)], M['steel'], (0, sd * .172, 0), (0, sd, 0), 24, .003)
    node('arm'); plate(-.10, .10, -.072, .072, -.07, .07, M['black'], .025, .02, 4)
    for sd in (-1, 1): rod((0, 0, sd * .066), (0, 0, sd * .155), .011, .011, M['steel'], 12, .002, **g())
    L = math.hypot(NX, NZ); k = len(bag); lathe([(0, 0), (.06, 0), (.059, .08), (.048, .7), (.039, 1.4), (.036, L + .02), (0, L + .02)], M['carbon'], (0, 0, 0), (1, 0, 0), 48, group='arm', angle=60); moved(k, AIM(math.atan2(NZ, NX)))
    rod((-.46, 0, 0), (-.08, 0, 0), .034, .034, M['steel'], 24, .006, **g()); turned([(0, 0), (.13, 0), (.14, .01), (.14, .16), (.13, .17), (0, .17)], M['black'], (-.215, -.008, 0), (-1, 0, 0), 72, .006); turned([(.1395, .072), (.1435, .074), (.1435, .094), (.1395, .096)], M['steel'], (-.215, -.008, 0), (-1, 0, 0), 72, .001)
    k = len(bag); plate(0, 0, 0, 0, -.018, .016, M['carbon'], 0, .011, 3, [bcut(.19, .44, q - .010, q + .010, -.1, .1, .009) for q in (-.054, .054)], .003, pts=[(v.x, v.y) for v in spline([(x, z, 0) for x, z in ((-.12, -.030), (.02, -.042), (.16, -.086), (.44, -.090), (.50, -.062), (.505, 0), (.50, .062), (.44, .090), (.16, .086), (.02, .042), (-.12, .030))], 4)])
    for q in (-.054, .054): screw(.355, .016, q, .019, M['steel'], dark=M['ink'], kind='hex')
    tube([(.39, .004, -.082), (.42, .008, -.145), (.45, .02, -.20), (.462, .045, -.235)], lambda t: .0125 - .004 * t, M['steel'], 12, 6, .6, **g()); cartridge('mm', M); moved(k, Matrix.Translation(P(NX, 0, NZ)) @ rot('y', -math.degrees(BETA)))

def smoothstep(x, a, b): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def spl(p, i, t):
    a, b, c, d = p[max(i - 1, 0)], p[i], p[i + 1], p[min(i + 2, len(p) - 1)]; return [.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3) for k in (0, 1)]

for w in WHICH:
    reset(); FONT.clear(); FONT['f'] = bpy.data.fonts.load(FONT_FILE); FONT.update({n: bpy.data.fonts.load(p) for n in ('serif', 'round', 'roundb') if os.path.exists(p := os.path.join(FONTS, n + '.ttf'))}); M = {n: mat(n) for n in NAMES}; node('static'); globals()[w](M); finish(OUT, w, RES, SPP, lambda n: '~arm' if n in ('arm', 'yoke') else '~' + n if n == 'adaptor' else 'body')
