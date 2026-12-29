"""CD 那边的东西：塑料盒（case）和几台 CD 机，照真实型号做。
用法和 turntables.py 一样：python players.py 字体.ttf 输出目录 [名字…]；环境变量 RES、SPP、FONTS。
塑料盒平放着做：x 向右，y 朝封面外，z 朝封面下沿；网页里再立起来。能动的部件各是一个节点。"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

FONT_FILE, OUT = sys.argv[1], sys.argv[2]; WHICH = sys.argv[3:] or ['case']; RES = int(os.environ.get('RES', 512)); SPP = int(os.environ.get('SPP', 32)); FONTS = os.environ.get('FONTS', '')
NAMES = 'body alu satin steel black dark gloss rubber glass clear clearrim tray ink inkl screen accent ledplay ledpause white red'.split()

# ---------- 塑料盒：142 × 125 × 10.4 毫米 ----------
def case(M):
    W, H, D, DX = .71, .625, .052, .052
    # 盒盖：前面一片，上下两道边一直包到底，里面几只半圆小耳朵卡住歌词本
    node('lid'); plate(-W, W, -H, H, D - .012, D, M['clear'], .012, .004, 3)
    for s in (-1, 1):
        plate(-W, W, min(s * H, s * (H - .0115)), max(s * H, s * (H - .0115)), -D, D - .012, M['clearrim'], .004, .003, 2)
        for x in (-.36, .42): plate(0, 0, 0, 0, .0135, .0215, M['clearrim'], 0, .003, 2, pts=[(x + .075 * math.cos(a), s * (H - .0115) - s * .05 * math.sin(a)) for a in [i / 14 * math.pi for i in range(15)]][::(1 if s < 0 else -1)])
        turned([(0, 0), (.022, 0), (.022, .008), (0, .008)], M['clearrim'], (-.655, -.026, s * (H - .0115)), (0, 0, -s), 20, .002)
    # 盒底：一片底、左右两道立边，封底纸折上来的两条边就贴在立边里面
    node('base'); plate(-W + .001, W, -H + .013, H - .013, -D, -D + .011, M['clear'], .01, .003, 2)
    for x0, x1 in ((-W + .001, -W + .012), (W - .011, W)): plate(x0, x1, -H + .013, H - .013, -D + .011, D - .014, M['clearrim'], .004, .003, 2)
    # 碟托：圆坑、四角掏出放手指的缺口；中间一圈凸台托着碟，十二片小爪子卡住中孔
    node('tray'); y0, y1, f = -D + .015, .010, -.024; X0, X1, Z = -W + .0135, W - .0135, H - .0145
    q = .425; plate(X0 + .105, X1, -Z, Z, y0, y1, M['tray'], .012, .004, 2, [ccut(DX, 0, .618, f, 1, 112)] + [ccut(DX + sx * q, sz * q, .165, f, 1, 32) for sx in (-1, 1) for sz in (-1, 1)], .003)
    plate(X0, X0 + .106, -Z, Z, y0, y1 - .012, M['tray'], .008, .003, 2); n = 48
    for i in range(n): z = -Z + .03 + (2 * Z - .06) * i / (n - 1); plate(X0 + .012, X0 + .094, z - .0062, z + .0062, y1 - .014, y1 - .002, M['tray'], 0, .003, 1)
    turned([(.20, f - .002), (.255, f - .002), (.250, -.0085), (.205, -.0085)], M['tray'], (DX, 0, 0), n=96, b=.002); turned([(.0, f - .002), (.105, f - .002), (.100, -.012), (0, -.012)], M['tray'], (DX, 0, 0), n=64, b=.002)
    for i in range(12):
        a = i / 12 * math.tau; k = len(bag); plate(.026, .0725, -.0135, .0135, -.014, .013, M['tray'], .004, .005, 1); moved(k, Matrix.Translation(P(DX, 0, 0)) @ rot('y', math.degrees(a)))

# ---------- 朝前的面板 ----------
def front(k, z):
    """k 以后做的都是平躺着做的面板：x 不变，朝上变成朝前，z 是 −高度。立起来，贴到深度 z 上"""
    moved(k, Matrix.Translation(P(0, 0, z)) @ rot('x', 90))
def pad(x0, x1, y0, y1, h, m, rc=.02, rb=.008, back=-.05, **k):
    """面板上的一块：高度 y0..y1，凸出 h"""
    return plate(x0, x1, -y1, -y0, back, h, m, rc, rb, 3, **k)
def mark(t, x, y, h, size, m, **k): return text(t, x, h, -y, size, m, **k)

# ---------- 红砖：Sony CDP-101，1982 ----------
def cdp101(M):
    X0, X1, Y0, Y1, ZB, ZF = -1.275, 2.275, .12, 1.17, -1.73, 1.50; node('static')
    # 铁皮机壳：上盖包到两侧，后半截开着散热槽；四只脚
    slots = [bcut(x - .012, x + .012, -1.45, -.55, Y1 - .1, Y1 + .1, .012) for x in [-.95 + i * .075 for i in range(40)]]
    plate(X0 + .012, X1 - .012, ZB, ZF - .05, Y1 - .025, Y1 - .012, M['body'], .015, .008, 2, slots, .003); plate(X0 + .03, X1 - .03, ZB + .02, ZF - .06, Y1 - .20, Y1 - .19, M['dark'], 0, 0, 1, fine=0)
    for x0, x1 in ((X0 + .012, X0 + .03), (X1 - .03, X1 - .012)): plate(x0, x1, ZB, ZF - .05, Y0, Y1 - .018, M['body'], .004, .004, 2)
    plate(X0 + .02, X1 - .02, ZB, ZF - .05, Y0, Y0 + .02, M['dark'], .01, .004, 1); plate(X0 + .02, X1 - .02, ZB, ZB + .02, Y0, Y1 - .02, M['dark'], .004, .004, 1)
    for x in (X0 + .35, X1 - .35):
        for z in (ZB + .35, ZF - .4): turned([(0, 0), (.13, 0), (.145, .02), (.15, .12), (0, .12)], M['rubber'], (x, 0, z), n=48, b=.006)
    for z in (-1.1, .6): screw(X0 + .010, .66, z, .035, M['steel'], (-1, 0, 0), M['ink']); screw(X1 - .010, .66, z, .035, M['steel'], (1, 0, 0), M['ink'])
    # 面板：一整块拉丝铝，左边碟仓的口子，右边显示窗，底下一条深色带
    k = len(bag); L = lambda x: X0 + x; keys = [('open', 1.80, 2.02, .60, .78), ('play', 2.12, 2.56, .30, .48), ('pause', 2.62, 2.90, .30, .48), ('stop', 2.96, 3.24, .30, .48), ('prev', 2.12, 2.36, .13, .22), ('next', 2.42, 2.66, .13, .22)]; small = [(2.74 + i * .155, 2.74 + i * .155 + .115, .13, .22) for i in range(4)]
    cut = [bcut(L(a - .008), L(b + .008), -(Y0 + d + .008), -(Y0 + c - .008), -.2, .2, .012) for _, a, b, c, d in keys] + [bcut(L(a - .006), L(b + .006), -(Y0 + d + .006), -(Y0 + c - .006), -.2, .2, .01) for a, b, c, d in small]
    cut += [bcut(L(.12), L(1.68), -(Y0 + .80), -(Y0 + .46), -.2, .2, .012), bcut(L(2.12), L(3.42), -(Y0 + .92), -(Y0 + .60), -.2, .2, .012), bcut(L(.14), L(.40), -(Y0 + .30), -(Y0 + .15), -.2, .2, .012), bcut(L(1.02), L(1.56), -(Y0 + .235), -(Y0 + .205), -.2, .2, .012), ccut(L(.72), -(Y0 + .22), .036, -.2, .2, 40)]
    plate(X0, X1, -Y1, -Y0, -.06, 0, M['alu'], .02, .012, 3, cut, .003)
    plate(X0 + .02, X1 - .02, -Y1 + .02, -Y0 - .02, -.12, -.058, M['dark'], .01, 0, 1, [bcut(L(.12), L(1.68), -(Y0 + .80), -(Y0 + .46), -.2, .2, .012)], 0)
    # 显示窗：一片茶色玻璃，里面的字由网页画
    pad(L(2.125), L(3.415), Y0 + .605, Y0 + .915, -.004, M['screen'], .01, .003); y = .0008
    # 耳机孔、音量推杆
    turned([(.032, -.02), (.032, .006), (.052, .006), (.056, 0), (.056, -.01)], M['steel'], (L(.72), 0, -(Y0 + .22)), n=48, b=.002); turned([(0, -.05), (.033, -.05), (.033, -.02), (0, -.02)], M['black'], (L(.72), 0, -(Y0 + .22)), n=32, b=0)
    plate(L(1.02), L(1.56), -(Y0 + .235), -(Y0 + .205), -.05, -.02, M['black'], .01, 0, 1, fine=0); pad(L(1.30), L(1.38), Y0 + .165, Y0 + .275, .045, M['satin'], .012, .012); pad(L(1.337), L(1.343), Y0 + .170, Y0 + .270, .0462, M['ink'], 0, 0, .03)
    mark('SONY', L(.14), Y0 + .885, y, .105, M['ink'], font='serif', align='LEFT', space=1.05); mark('COMPACT DISC PLAYER  CDP-101', L(1.68), Y0 + .885, y, .046, M['ink'], font='round', align='RIGHT', space=1.06)
    for t, x, yy in (('POWER', .27, .345), ('PHONES', .72, .345), ('HEADPHONE LEVEL', 1.29, .345), ('OPEN/CLOSE', 1.91, .84), ('PLAY', 2.34, .525), ('PAUSE', 2.76, .525), ('STOP', 3.10, .525), ('AMS', 2.39, .262), ('INDEX', 2.875, .262), ('REPEAT', 3.185, .262)): mark(t, L(x), Y0 + yy, y, .036, M['ink'], font='round', space=1.06)
    for i in range(7): pad(L(1.045 + i * .0817), L(1.049 + i * .0817), Y0 + .255, Y0 + (.285 if i in (0, 6) else .275), .0009, M['ink'], 0, 0, 0)
    for a, b, c, d in small: pad(L(a), L(b), Y0 + c, Y0 + d, .022, M['satin'], .01, .006)
    front(k, ZF)
    # 键：每个自己一个部件，按下去往里走
    sign = {'play': 'tri', 'pause': 'bars', 'stop': 'sq', 'prev': 'pp', 'next': 'nn', 'open': 'ej'}
    for n, a, b, c, d in keys:
        node(n); k = len(bag); x, yy, h = L((a + b) / 2), Y0 + (c + d) / 2, .032; pad(L(a), L(b), Y0 + c, Y0 + d, h, M['satin'], .014, .009); glyph(sign[n], x, yy, .036 if n in ('play', 'pause', 'stop') else .026, h + .0008, M['ink']); front(k, ZF)
    for n, x in (('play', 2.34), ('pause', 2.76)): node('static'); k = len(bag); pad(L(x - .05), L(x + .05), Y0 + .565, Y0 + .577, .004, M['led' + n], .004, .002); front(k, ZF)
    node('power'); k = len(bag); pad(L(.147), L(.393), Y0 + .157, Y0 + .293, .05, M['satin'], .014, .010); front(k, ZF)
    # 抽屉：前面一块和面板同一种铝，后面黑色的托，中间一个放碟的浅坑
    node('drawer'); k = len(bag); pad(L(.13), L(1.67), Y0 + .47, Y0 + .79, .012, M['alu'], .014, .010, -.045); pad(L(.20), L(1.60), Y0 + .505, Y0 + .513, .0128, M['ink'], 0, 0, 0); front(k, ZF)
    cx, y0 = L(.90), Y0 + .60; plate(cx - .70, cx + .70, ZF - 1.42, ZF - .04, y0 - .05, y0, M['black'], .03, .008, 3, [ccut(cx, ZF - .74, .632, y0 - .028, y0 + .2, 128), ccut(cx, ZF - .74, .425, y0 - .045, y0 + .2, 96), bcut(cx - .16, cx + .16, ZF - 1.6, ZF - .74, y0 - .2, y0 + .2, .02), ccut(cx, ZF - .74, .16, y0 - .2, y0 + .2, 64)], .004)
    for s in (-1, 1): plate(min(cx + s * .70, cx + s * .74), max(cx + s * .70, cx + s * .74), ZF - 1.7, ZF - .06, y0 - .07, y0 - .02, M['steel'], .004, .004, 2)
    node('static'); rear_jacks(M, .55, ZB)

def glyph(kind, x, y, s, h, m):
    """播放、暂停这些通行的符号"""
    q = lambda pts: plate(0, 0, 0, 0, h - .001, h, m, 0, 0, 1, fine=0, pts=[(x + a * s, -(y + b * s)) for a, b in pts][::-1]); tri = lambda c, d=1: q([(c - .5 * d, -.75), (c + .75 * d, 0), (c - .5 * d, .75)][::d]); bar = lambda c, w=.2, t=.75: q([(c - w, -t), (c + w, -t), (c + w, t), (c - w, t)])
    if kind == 'tri': tri(0)
    elif kind == 'bars': bar(-.38); bar(.38)
    elif kind == 'sq': bar(0, .62, .62)
    elif kind == 'nn': tri(-.55); tri(.55); bar(1.4, .12)
    elif kind == 'pp': tri(.55, -1); tri(-.55, -1); bar(-1.4, .12)
    elif kind == 'ej': q([(-.8, -.1), (.8, -.1), (0, .8)]); q([(-.8, -.6), (.8, -.6), (.8, -.35), (-.8, -.35)])
def rear_jacks(M, y, z, x=1.9):
    for i, m in ((0, 'white'), (1, 'red')): turned([(0, 0), (.062, 0), (.062, .02), (.042, .02), (.042, .09), (0, .09)], M['steel'], (x + i * .19, y, z), (0, 0, -1), 28, .003); turned([(.043, .02), (.053, .02), (.053, .032), (.043, .032)], M[m], (x + i * .19, y, z), (0, 0, -1), 28, 0)

for w in WHICH:
    reset(); FONT.clear(); FONT['f'] = bpy.data.fonts.load(FONT_FILE); FONT.update({n: bpy.data.fonts.load(p) for n in ('serif', 'round', 'roundb') if os.path.exists(p := os.path.join(FONTS, n + '.ttf'))}); M = {n: mat(n) for n in NAMES}; node('static'); globals()[w](M); finish(OUT, w, RES, SPP, lambda n: '~' + n if w == 'case' else n)
