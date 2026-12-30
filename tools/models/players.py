"""CD 那边的东西：塑料盒（case）和几台 CD 机，照真实型号做。
用法和 turntables.py 一样：python players.py 字体.ttf 输出目录 [名字…]；环境变量 RES、SPP、FONTS。
塑料盒平放着做：x 向右，y 朝封面外，z 朝封面下沿；网页里再立起来。能动的部件各是一个节点。"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

FONT_FILE, OUT = sys.argv[1], sys.argv[2]; WHICH = sys.argv[3:] or ['case']; RES = int(os.environ.get('RES', 512)); SPP = int(os.environ.get('SPP', 32)); FONTS = os.environ.get('FONTS', '')
NAMES = 'body alu satin steel black dark gloss rubber glass clear clearrim tray ink inkl screen accent ledplay ledpause ledrepeat white red lampw lcd wood'.split()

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

# ---------- 酒窖：Sony CDP-101，1982 ----------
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
    for a, b, c, d in small[:2]: pad(L(a), L(b), Y0 + c, Y0 + d, .022, M['satin'], .01, .006)
    front(k, ZF)
    # REPEAT 两个键：重复这一首、重复整张
    for n, t, (a, b, c, d) in (('one', '1', small[2]), ('all', 'ALL', small[3])): node(n); k = len(bag); pad(L(a), L(b), Y0 + c, Y0 + d, .022, M['satin'], .01, .006); mark(t, L((a + b) / 2), Y0 + (c + d) / 2, .0226, .040, M['ink'], font='round'); front(k, ZF)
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

def slope(k, y, z, ang):
    """面板上的东西贴到往后仰 ang 度的斜面上；(y, z) 是斜面下沿"""
    moved(k, Matrix.Translation(P(0, y, z)) @ rot('x', 90 - ang))
def un(me): me.transform(rot('z', -90)); return me
def hull(pts, x0, x1, m, rb=.02, cuts=(), fine=.004, seg=3):
    """侧面是 pts（高, 前后）的一整条机身，从 x0 拉到 x1"""
    k = len(bag); plate(0, 0, 0, 0, -x1, -x0, m, 0, rb, seg, [un(c) for c in cuts], fine, pts=pts); moved(k, rot('z', 90)); o = bag[-1]; world_uv(o.data, 'brush', 'x', (0, 0)); return o
def feet(M, x0, x1, z0, z1, h, r=.12):
    for x in (x0, x1):
        for z in (z0, z1): turned([(0, 0), (r * .92, 0), (r, .015), (r, h + .02), (0, h + .02)], M['rubber'], (x, 0, z), n=40, b=.006)
def hub(M, x, y, z, m='black', r=.105, balls=True):
    """卡碟的转轴头：一圈托着碟，中间穿过中孔，边上三颗弹珠"""
    turned([(0, -.04), (.17, -.04), (.17, 0), (.078, 0), (.072, .022), (.05, .034), (0, .036)], M[m], (x, y, z), n=72, b=.004)
    if balls:
        for i in range(3): a = i / 3 * math.tau + .5; turned([(0, -.012), (.0085, -.0085), (.012, 0), (.0085, .0085), (0, .012)], M['steel'], (x + .068 * math.cos(a), y + .013, z + .068 * math.sin(a)), n=14, b=0)

# ---------- 客厅：Rega Apollo，2006 ----------
def apollo(M):
    X0, X1, ZB, ZF, Y0, Y1, CX = -1.675, 2.675, -1.25, 1.45, .10, .94, .5; node('static'); feet(M, X0 + .4, X1 - .4, ZB + .3, ZF - .35, Y0)
    # 一整块挤出来的铝壳：上沿前后圆下来
    r = .13; prof = [(Y0, ZB + .02), (Y0, ZF - .03)] + [(Y0 + .03, ZF)] + [(Y1 - r + r * math.sin(a), ZF - r + r * math.cos(a)) for a in [i / 10 * math.pi / 2 for i in range(11)]] + [(Y1, ZB + .02)]
    wx, wy = .62, .185; keys = {'play': (0, .15), 'stop': (0, -.15), 'prev': (-.19, 0), 'next': (.19, 0)}; kx, ky = 2.06, .50
    def hole(x, y, r): me = ccut(x, -y, r, -.3, .3, 40); me.transform(Matrix.Translation(P(0, 0, ZF)) @ rot('x', 90)); return me
    win = bcut(CX - wx, CX + wx, -(.50 + wy), -(.50 - wy), -.03, .2, .03); win.transform(Matrix.Translation(P(0, 0, ZF)) @ rot('x', 90))
    hull(prof, X0, X1, M['body'], .012, [ccut(CX, -.02, .70, .74, 1.2, 128), win, hole(-1.18, .50, .072)] + [hole(kx + a, ky + b, .072) for a, b in keys.values()], .005)
    turned([(.695, .935), (.695, .79), (.64, .775), (.60, .76), (0, .76)], M['black'], (CX, 0, -.02), n=128, b=.004); hub(M, CX, .845, -.02)
    # 光头的缝和镜片
    plate(CX + .20, CX + .62, -.09, .05, .752, .764, M['dark'], .06, .003, 2); turned([(0, 0), (.045, 0), (.045, .02), (.03, .03), (0, .034)], M['gloss'], (CX + .36, .762, -.02), n=28, b=.003)
    k = len(bag); pad(CX - wx + .004, CX + wx - .004, .50 - wy + .004, .50 + wy - .004, -.006, M['screen'], .026, .004); mark('REGA', X0 + .28, .77, .0008, .11, M['ink'], font='f', align='LEFT', space=1.15); mark('Apollo', X1 - .28, .77, .0008, .075, M['ink'], font='round', align='RIGHT'); front(k, ZF)
    for n, (a, b) in keys.items():
        node(n); k = len(bag); turned([(0, -.05), (.064, -.05), (.064, .020), (.054, .030), (0, .031)], M['satin'], (kx + a, 0, -(ky + b)), n=40, b=.004); glyph({'play': 'tri', 'stop': 'sq', 'prev': 'pp', 'next': 'nn'}[n], kx + a, ky + b, .024 if n in ('play', 'stop') else .017, .0318, M['ink']); front(k, ZF)
    node('power'); k = len(bag); turned([(0, -.05), (.064, -.05), (.064, .020), (.054, .030), (0, .031)], M['satin'], (-1.18, 0, -.50), n=40, b=.004); front(k, ZF)
    # 盖子：微微鼓起来的一块，前沿一道扣手
    node('lid'); w, z0, z1 = .86, -.92, .80; plate(CX - w, CX + w, z0, z1, .945, .985, M['gloss'], .36, .018, 4); plate(CX - w + .06, CX + w - .06, z0 + .06, z1 - .06, .983, 1.004, M['gloss'], .32, .018, 4); plate(CX - .24, CX + .24, z1 - .05, z1 + .035, .950, .978, M['satin'], .03, .012, 3); turned([(0, .905), (.15, .905), (.16, .915), (.16, .95), (0, .95)], M['black'], (CX, 0, -.02), n=48, b=.004)
    mark('REGA', CX, -.52, 1.0046, .10, M['inkl'], space=1.15); node('static'); rear_jacks(M, .5, ZB + .02)

# ---------- 书房：Philips CD100，1982 ----------
def cd100(M):
    X0, X1, ZB, ZF, CX, CZ = -1.1, 2.1, -1.35, 1.35, -.14, -.06; node('static'); feet(M, X0 + .3, X1 - .3, ZB + .3, ZF - .35, .07, .09); A = 38; yb, zb = .27, ZF; ln = .60; yt, zt = yb + ln * math.cos(math.radians(A)), zb - ln * math.sin(math.radians(A))
    prof = [(.07, ZB), (.07, ZF - .02), (.09, ZF), (yb, zb), (yt, zt), (yt, ZB)]; on = lambda me: (me.transform(Matrix.Translation(P(0, yb, zb)) @ rot('x', 90 - A)), me)[1]
    keys = {'stop': (.66, .86), 'pause': (.89, 1.09), 'prev': (1.12, 1.32), 'next': (1.35, 1.55), 'play': (1.58, 1.78), 'all': (1.84, 2.02)}; v0, v1 = .10, .25; X = lambda a: a
    lx0, lx1, lz0, lz1 = CX - .82, CX + .82, -.98, zt - .03; hull(prof, X0, X1, M['body'], .014, [bcut(lx0 - .008, lx1 + .008, lz0 - .008, 2, yt - .045, 2, .02), ccut(CX, CZ, .665, yt - .16, 2, 128)] + [on(bcut(a - .006, b + .006, -v1 - .006, -v0 + .006, -.07, .2, .012)) for a, b in keys.values()] + [on(bcut(-.956, -.574, -v1 - .006, -v0 + .006, -.07, .2, .012)), on(bcut(.86, 1.98, -.50, -.40, -.02, .2, .01))], .004)
    # 顶上右边一片散热缝，和一道分界的凹线
    for i in range(16): strip(.98, 1.92, yt + .0006, -1.02 + i * .062, -1.02 + i * .062 + .024, M['dark'])
    turned([(.662, yt - .045), (.655, yt - .13), (.60, yt - .15), (0, yt - .15)], M['black'], (CX, 0, CZ), n=128, b=.004); y = yt - .085; hub(M, CX, y, CZ); plate(CX + .20, CX + .60, CZ - .07, CZ + .07, yt - .155, yt - .143, M['dark'], .06, .003, 2); turned([(0, 0), (.045, 0), (.045, .02), (.03, .03), (0, .034)], M['gloss'], (CX + .34, yt - .148, CZ), n=28, b=.003)
    k = len(bag); pad(.864, 1.976, .404, .496, -.012, M['screen'], .008, .002); mark('PHILIPS', -.95, .45, .0008, .085, M['ink'], align='LEFT', space=1.08); mark('CD 100', .60, .45, .0008, .062, M['ink'], font='round', align='RIGHT', space=1.04)
    for i in range(15): mark(str(i + 1), .92 + i * 1.0 / 14, .345, .0008, .034, M['ink'], font='round')
    for n, (a, b) in keys.items(): mark({'stop': 'STOP', 'pause': 'PAUSE', 'prev': 'PREV', 'next': 'NEXT', 'play': 'PLAY', 'all': 'REPEAT'}[n], (a + b) / 2, .055, .0008, .034, M['ink'], font='round', space=1.05)
    pad(1.915, 1.945, .283, .297, .003, M['ledrepeat'], .004, .002); mark('OPEN', -.765, .055, .0008, .034, M['ink'], font='round', space=1.05); slope(k, yb, zb, A)
    for n, (a, b) in {**keys, 'open': (-.95, -.58)}.items(): node(n); k = len(bag); pad(a, b, v0, v1, .030, M['black' if n != 'play' else 'satin'], .010, .009); n in ('open', 'all') or glyph({'stop': 'sq', 'pause': 'bars', 'prev': 'pp', 'next': 'nn', 'play': 'tri'}[n], (a + b) / 2, (v0 + v1) / 2, .030 if n in ('play', 'pause', 'stop') else .020, .0308, M['inkl' if n != 'play' else 'ink']); slope(k, yb, zb, A)
    # 盖子：黑框里一整片茶色透明塑料，合上也看得见碟在转
    node('lid'); plate(lx0, lx1, lz0, lz1, yt - .040, yt + .012, M['black'], .03, .010, 3, [ccut(CX, CZ, .575, 0, 2, 128)], .004); turned([(0, yt - .005), (.572, yt - .005), (.572, yt + .004), (0, yt + .004)], M['clear'], (CX, 0, CZ), n=96, b=.002); turned([(0, yt - .045), (.12, yt - .045), (.13, yt - .035), (.13, yt - .006), (0, yt - .006)], M['black'], (CX, 0, CZ), n=40, b=.004)
    node('static'); rear_jacks(M, .42, ZB, 1.5)

# ---------- 画廊：B&O BeoSound 3000，2000 ----------
def bs3000(M):
    X0, X1, ZB, ZF, Y0, Y1, CX, CY = -1.1, 2.1, -.88, .62, .05, 3.62, .5, 2.26; node('static')
    plate(CX - 1.35, CX + 1.35, ZB + .1, ZF - .1, 0, .06, M['rubber'], .1, .01, 2); W = .035
    # 机壳：两边、上下是黑的，正面让进去一截，门在最前面滑
    for x0, x1 in ((X0, X0 + W), (X1 - W, X1)): plate(x0, x1, ZB, ZF, Y0, Y1, M['black'], .01, .008, 2)
    plate(X0 + .01, X1 - .01, ZB, ZF, Y1 - .05, Y1, M['alu'], .02, .012, 3); plate(X0 + .01, X1 - .01, ZB, ZF + .06, Y0, Y0 + .05, M['alu'], .02, .012, 3); plate(X0 + .02, X1 - .02, ZB, ZB + .03, Y0, Y1 - .02, M['black'], .01, .004, 1)
    # 里面：上半是碟的地方，下半是按键
    k = len(bag); z = .20; pad(X0 + .03, X1 - .03, 1.20, Y1 - .05, 0, M['alu'], .004, .003, cuts=[ccut(CX, -CY, .70, -.03, .3, 128)]); turned([(.70, 0), (.69, -.035), (.62, -.05), (0, -.05)], M['black'], (CX, 0, -CY), n=128, b=.004)
    pad(X0 + .03, X1 - .03, Y0 + .05, 1.19, 0, M['gloss'], .004, .003); pad(CX - .78, CX + .78, .82, 1.06, .003, M['screen'], .01, .003); hub(M, CX, .028, -CY, 'satin'); pad(CX - .62, CX + .62, Y1 - .125, Y1 - .095, .012, M['lampw'], .01, .004)
    # 光头那条缝
    plate(CX + .20, CX + .62, -CY - .06, -CY + .06, -.052, -.044, M['dark'], .05, .002, 2); turned([(0, 0), (.045, 0), (.045, .02), (.03, .03), (0, .034)], M['gloss'], (CX + .36, -.045, -CY), n=28, b=.003)
    mark('BANG & OLUFSEN', CX, .20, .0008, .055, M['inkl'], space=1.25); front(k, z)
    for n, x in {'prev': -.60, 'play': -.20, 'stop': .20, 'next': .60}.items(): node(n); k = len(bag); turned([(0, -.02), (.125, -.02), (.125, .018), (.112, .030), (0, .032)], M['satin'], (CX + x, 0, -.50), n=56, b=.005); glyph({'play': 'tri', 'stop': 'sq', 'prev': 'pp', 'next': 'nn'}[n], CX + x, .50, .040 if n in ('play', 'stop') else .028, .0328, M['ink']); front(k, z)
    # 两扇茶色玻璃门，开的时候往两边滑出去
    for n, x0, x1, e in (('doorl', X0 - .03, CX - .006, 1), ('doorr', CX + .006, X1 + .03, -1)): node(n); k = len(bag); pad(x0, x1, Y0 + .065, Y1 - .005, .022, M['clear'], .01, .006, 0); front(k, ZF + .004); k = len(bag); pad(*((x1 - .018, x1) if e > 0 else (x0, x0 + .018)), Y0 + .065, Y1 - .005, .030, M['satin'], .006, .006, 0); front(k, ZF + .004)
    node('static'); rear_jacks(M, .6, ZB, 1.2)

# ---------- 酒吧：Technics SL-P1200，1987 ----------
def slp1200(M):
    X0, X1, ZB, ZF = -1.65, 2.65, -2.05, 1.72; node('static'); feet(M, X0 + .4, X1 - .4, ZB + .4, ZF - .4, .14, .16); y0, z0, G = .56, ZF - .02, 9; t = math.radians(G); at = lambda v: (y0 + v * math.sin(t), z0 - v * math.cos(t)); L1 = 2.36; y1, z1 = at(L1); B = 38; L2 = .82; yb, zb = y1 + L2 * math.cos(math.radians(B)), z1 - L2 * math.sin(math.radians(B))
    prof = [(.14, ZB), (.14, ZF - .05), (.18, ZF), (y0 - .02, ZF), (y0, z0), (y1, z1), (yb, zb), (yb, ZB + .04), (yb - .04, ZB)]
    flat = lambda me: (me.transform(Matrix.Translation(P(0, y0, z0)) @ rot('x', G)), me)[1]
    # 平面上的尺寸：u 向右，v 从前沿往后；做的时候 z = −v
    CX, V = -.62, 1.22; lid = (CX - .84, CX + .84, V - .86, V + .92); keys = {'stop': (.48, .80, .20, .44), 'pause': (.86, 1.18, .20, .44), 'play': (1.24, 1.72, .20, .44), 'prev': (.48, .72, .62, .80), 'next': (.78, 1.02, .62, .80), 'open': (-1.44, -1.02, .10, .26)}; num = {'123456789_0'[i]: (.48 + i % 3 * .21, .48 + i % 3 * .21 + .16, 1.62 - i // 3 * .19, 1.62 - i // 3 * .19 + .13) for i in range(11) if i != 9}
    cuts = [flat(bcut(lid[0] - .008, lid[1] + .008, -lid[3] - .008, -lid[2] + .008, -.05, .4, .03)), flat(ccut(CX, -V, .67, -.17, .4, 128))] + [flat(bcut(a - .007, b + .007, -d - .007, -c + .007, -.07, .3, .012)) for a, b, c, d in list(keys.values()) + list(num.values())] + [flat(ccut(1.62, -1.55, .43, -.06, .3, 96)), flat(bcut(2.29, 2.35, -1.95, -.45, -.08, .3, .02))]
    hull(prof, X0, X1, M['body'], .016, cuts, .005); k = len(bag)
    turned([(.668, -.05), (.66, -.14), (.61, -.16), (0, -.16)], M['black'], (CX, 0, -V), n=128, b=.004); hub(M, CX, -.093, -V); plate(CX + .20, CX + .60, -V - .07, -V + .07, -.165, -.153, M['dark'], .06, .003, 2); turned([(0, 0), (.045, 0), (.045, .02), (.03, .03), (0, .034)], M['gloss'], (CX + .34, -.158, -V), n=28, b=.003)
    # 寻曲的大转盘：外圈滚花，盘面上一个放手指的坑；右边一条变速推杆
    moved(k, Matrix.Translation(P(0, y0, z0)) @ rot('x', G)); node('dial'); k = len(bag); knurled([(0, .075), (.33, .075), (.35, .085), (.375, .085), (.40, .07), (.405, .02), (.405, -.05), (0, -.05)], M['black'], (1.62, 0, -1.55), teeth=110, depth=.007, band=(-.05, .066)); turned([(.0, .0755), (.31, .0755), (.31, .079), (0, .079)], M['satin'], (1.62, 0, -1.55), n=96, b=.002); turned([(0, .0795), (.07, .0795), (.085, .083), (.09, .0795)], M['steel'], (1.62 - .15, 0, -1.55 - .14), n=40, b=.002); moved(k, Matrix.Translation(P(0, y0, z0)) @ rot('x', G)); node('static'); k = len(bag)
    plate(2.292, 2.348, -1.948, -.452, -.06, -.03, M['dark'], .02, 0, 1); pad(2.21, 2.43, 1.13, 1.27, .060, M['black'], .02, .016); pad(2.21, 2.43, 1.196, 1.204, .0606, M['inkl'], 0, 0, .05)
    for i in range(9): pad(2.40 + (.06 if i == 4 else 0), 2.46 + (.02 if i == 4 else 0), .555 + i * .16, .561 + i * .16, .0008, M['inkl'], 0, 0, 0)
    for s, x, v, z in (('SEARCH', 1.62, 2.06, .05), ('PITCH', 2.32, 2.06, .05), ('PLAY', 1.48, .50, .042), ('PAUSE', 1.02, .50, .042), ('STOP', .64, .50, .042), ('SKIP', .75, .86, .042), ('OPEN', -.90, .18, .042)): mark(s, x, v, .0008, z, M['inkl'], font='round', space=1.06)
    mark('Technics', 2.44, .12, .0008, .115, M['inkl'], font='roundb', align='RIGHT', space=.98); moved(k, Matrix.Translation(P(0, y0, z0)) @ rot('x', G))
    for n, (a, b, c, d) in keys.items(): node(n); k = len(bag); pad(a, b, c, d, .030, M['satin' if n == 'play' else 'dark'], .012, .010); glyph({'stop': 'sq', 'pause': 'bars', 'prev': 'pp', 'next': 'nn', 'play': 'tri', 'open': 'ej'}[n], (a + b) / 2, (c + d) / 2, .040 if n in ('play', 'pause', 'stop') else .028, .0308, M['ink' if n == 'play' else 'inkl']); moved(k, Matrix.Translation(P(0, y0, z0)) @ rot('x', G))
    for n, (a, b, c, d) in num.items(): node('n' + n); k = len(bag); pad(a, b, c, d, .020, M['dark'], .010, .007); mark(n, (a + b) / 2, (c + d) / 2, .0206, .055, M['inkl'], font='round'); moved(k, Matrix.Translation(P(0, y0, z0)) @ rot('x', G))
    # 盖子
    node('lid'); k = len(bag); plate(lid[0], lid[1], -lid[3], -lid[2], -.040, .022, M['black'], .03, .012, 3, [ccut(CX, -V, .55, -1, 1, 128)], .004); turned([(0, -.004), (.547, -.004), (.547, .008), (0, .008)], M['clear'], (CX, 0, -V), n=96, b=.002); turned([(0, -.05), (.12, -.05), (.13, -.04), (.13, -.005), (0, -.005)], M['black'], (CX, 0, -V), n=40, b=.004); moved(k, Matrix.Translation(P(0, y0, z0)) @ rot('x', G))
    # 后面立起来的一截：大显示窗、电源
    node('static'); k = len(bag); pad(-1.42, 1.62, .13, .69, .006, M['screen'], .02, .005); mark('COMPACT DISC PLAYER  SL-P1200', 2.42, .62, .0008, .05, M['inkl'], font='round', align='RIGHT', space=1.05); mark('POWER', 2.22, .13, .0008, .042, M['inkl'], font='round', space=1.06); slope(k, y1, z1, B); node('power'); k = len(bag); pad(2.06, 2.38, .20, .38, .045, M['dark'], .012, .010); slope(k, y1, z1, B)
    print('SLP', at(V), at(lid[3]), (y1, z1), (yb, zb)); node('static'); rear_jacks(M, .7, ZB, 1.7)

# ---------- 和室：无印良品壁挂式，深泽直人 1999。挂在一块杉木板上 ----------
def muji(M):
    """照着维基共享资源上纽约店里的实物照片量的：175 × 175 × 41 毫米，圆角很大；碟坑边是一道圆唇，坑里一块黑机芯从左边伸到主轴。
    正面一圈圈的喇叭孔是网页里贴的（players.ts 的 grille）"""
    CX, CY, W, ZF, D = .5, 2.42, .876, .455, .41; node('static')
    plate(CX - .75, CX + .75, -.62, .62, 0, .11, M['wood'], .04, .02, 3); plate(CX - .55, CX + .55, -.10, .04, .10, 3.52, M['wood'], .02, .012, 3)
    k = len(bag); R = .722; q = lambda x, y: (CX + x, -(CY + y))
    pad(CX - W, CX + W, CY - W, CY + W, 0, M['white'], .20, .028, -D, cuts=[ccut(CX, -CY, R, -.14, .3, 160)], fine=0)
    turned([(R, 0)] + [(R - .05 * math.sin(a), -.05 * (1 - math.cos(a))) for a in [i / 10 * math.pi / 2 for i in range(1, 11)]] + [(.668, -.084), (.655, -.088), (.650, -.079), (.638, -.079), (.632, -.090), (0, -.090)], M['white'], (CX, 0, -CY), n=160, b=.003)
    # 机芯：黑的一块，中间开口里是光头；左端卡进圆唇
    out = [(-.66, .245), (-.084, .240), (.125, .122), (.136, -.132), (0, -.362), (-.307, -.358), (-.313, -.245), (-.647, -.235)]; win = bcut(CX - .625, CX - .150, -CY - .10, -CY + .10, -.2, .2, .012)
    plate(0, 0, 0, 0, -.092, -.062, M['black'], 0, .006, 2, [win, bcut(CX - .59, CX - .15, -(CY + .222), -(CY + .197), -.2, .2, .006)], .003, pts=[q(*p) for p in out][::-1]); plate(CX - .64, CX - .14, -CY - .23, -CY + .11, -.0915, -.0885, M['dark'], 0, 0, 1, fine=0)
    plate(0, 0, 0, 0, -.092, -.013, M['black'], 0, .006, 2, pts=[q(*p) for p in [(-.712, .19), (-.700, .235), (-.628, .235), (-.628, -.235), (-.665, -.235), (-.712, -.06)]][::-1])
    plate(CX - .49, CX - .32, -CY - .085, -CY + .095, -.089, -.066, M['dark'], .008, .004, 2); turned([(0, 0), (.044, 0), (.044, .012), (.030, .022), (0, .026)], M['gloss'], (CX - .43, -.067, -CY + .02), n=36, b=.003)
    for z in (-.055, .075): plate(CX - .455, CX - .405, -CY + z - .006, -CY + z + .006, -.066, -.063, M['steel'], .003, .001, 1)
    # 主轴：六个小爪子卡住碟
    hub(M, CX, -.03, -CY, 'black', balls=False)
    for i in range(6): n = len(bag); plate(.028, .0735, -.009, .009, -.03, .009, M['dark'], .003, .003, 1); moved(n, Matrix.Translation(P(CX, 0, -CY)) @ rot('y', 60 * i + 15))
    turned([(0, .006), (.014, .006), (.010, .014), (0, .016)], M['steel'], (CX, 0, -CY), n=20, b=.001)
    for x, y in ((-.05, .160), (-.293, -.320), (-.03, -.330), (-.650, -.190)): turned([(0, -.0618), (.012, -.0618), (0, -.0616)], M['gloss'], (CX + x, 0, -(CY + y)), n=16, b=0)
    # 右边一个两孔的电源座，左上一张铭牌
    plate(CX + .26, CX + .417, -CY - .029, -CY + .047, -.092, -.0875, M['gloss'], .037, .001, 1, fine=0)
    for x in (.302, .375): turned([(0, 0), (.011, 0), (.011, .012), (0, .013)], M['steel'], (CX + x, -.088, -CY + .009), n=16, b=.002)
    plate(CX - .47, CX - .085, -(CY + .385), -(CY + .258), -.092, -.0885, M['accent'], .004, 0, 1, fine=0); front(k, ZF)
    # 顶上几个小键
    zc = ZF - .20
    for n, x in (('prev', .30), ('next', .46)): node(n); plate(CX + x - .055, CX + x + .055, zc - .05, zc + .05, CY + W - .02, CY + W + .014, M['white'], .012, .006, 2); k = len(bag); glyph('pp' if n == 'prev' else 'nn', CX + x, -zc, .016, CY + W + .0146, M['ink'])
    # 拉绳就是电源线：从底下正中垂下来，中间一截圆柱坠子，再往下落到底座上，绕到后面去
    node('play'); y0 = CY - W; rod((CX, .125, zc), (CX, y0 + .02, zc), .019, .019, M['white'], 14, .002, group='play'); turned([(0, 0), (.050, 0), (.055, .006), (.055, .205), (.050, .211), (0, .211)], M['white'], (CX, .48, zc), n=36, b=.004)
    node('static'); tube([(CX, .13, zc), (CX + .06, .13, zc + .03), (CX + .36, .13, zc), (CX + .66, .13, .02), (CX + .69, .13, -.34), (CX + .50, .13, -.56), (CX + .38, .06, -.74), (CX + .34, .022, -1.1), (CX + .36, .022, -2.4), (CX + .36, .02, -3.0), (CX + .36, -.12, -3.2), (CX + .36, -.9, -3.26)], .019, M['white'], 40, 10, group='static')

# ---------- 海边：Sony D-50，1984 ----------
def d50(M):
    CX, W, ZF, ZB, Y0, Y1 = .5, .6375, 1.25, -.08, .03, .40; Z = .60; node('static')
    for x in (CX - .48, CX + .48):
        for z in (ZB + .16, ZF - .16): turned([(0, 0), (.05, 0), (.055, .01), (.055, .035), (0, .035)], M['rubber'], (x, 0, z), n=28, b=.004)
    ys = .30; plate(CX - W, CX + W, ZB, ZF, Y0, ys, M['black'], .035, .012, 3, [ccut(CX, Z, .625, .20, 1, 128)], .003); turned([(.624, .298), (.62, .215), (.58, .205), (0, .205)], M['dark'], (CX, 0, Z), n=128, b=.003); hub(M, CX, .262, Z)
    plate(CX + .18, CX + .56, Z - .06, Z + .06, .200, .211, M['black'], .05, .002, 2); turned([(0, 0), (.04, 0), (.04, .015), (.028, .024), (0, .028)], M['gloss'], (CX + .32, .206, Z), n=28, b=.003)
    # 正面：左半是液晶，右半一片拉丝铝，上面四个键
    k = len(bag); pad(CX - W + .035, CX - .03, .065, .265, .010, M['gloss'], .012, .005); pad(CX - W + .085, CX - .085, .095, .235, .0108, M['lcd'], .004, .001, 0); keys = [('prev', .02), ('next', .165), ('play', .31), ('stop', .455)]; pad(CX + .0, CX + W - .035, .065, .265, .008, M['alu'], .012, .004, cuts=[bcut(CX + a - .004, CX + a + .124, -.214, -.086, -.02, .1, .008) for _, a in keys], fine=.002); mark('SONY', CX - W + .06, .286, .0008, .030, M['inkl'], font='serif', align='LEFT'); front(k, ZF)
    for n, a in keys: node(n); k = len(bag); pad(CX + a, CX + a + .12, .09, .21, .024, M['satin' if n != 'play' else 'white'], .007, .006); glyph({'prev': 'pp', 'next': 'nn', 'play': 'tri', 'stop': 'sq'}[n], CX + a + .06, .15, .022 if n in ('play', 'stop') else .015, .0246, M['ink']); front(k, ZF)
    # 顶盖：几乎就是一张碟大小；右前角一颗三角形的开盖键
    node('lid'); q = .17; a, b = CX - W, CX + W; plate(0, 0, 0, 0, ys + .003, Y1, M['alu'], 0, .014, 3, pts=[(a, ZB + .005), (b, ZB + .005), (b, ZF - q), (b - q, ZF), (a, ZF)]); turned([(0, .295), (.11, .295), (.12, .302), (0, .304)], M['black'], (CX, 0, Z), n=40, b=.002)
    mark('COMPACT DISC', a + .10, -(ZF - .12), Y1 + .0006, .045, M['ink'], font='round', align='LEFT', space=1.05); mark('D-50', a + .10, -(ZF - .20), Y1 + .0006, .040, M['ink'], font='round', align='LEFT', space=1.05); node('open'); plate(0, 0, 0, 0, ys + .003, Y1 - .01, M['accent'], 0, .010, 3, pts=[(b, ZF - q + .012), (b, ZF), (b - q + .012, ZF)])
    node('static'); turned([(0, 0), (.03, 0), (.03, .05), (0, .05)], M['steel'], (CX + .3, .16, ZB), (0, 0, -1), 24, .003)

for w in WHICH:
    reset(); FONT.clear(); FONT['f'] = bpy.data.fonts.load(FONT_FILE); FONT.update({n: bpy.data.fonts.load(p) for n in ('serif', 'round', 'roundb') if os.path.exists(p := os.path.join(FONTS, n + '.ttf'))}); M = {n: mat(n) for n in NAMES}; node('static'); globals()[w](M); finish(OUT, w, RES, SPP, lambda n: '~' + n if w == 'case' else n)
