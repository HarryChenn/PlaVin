"""听音室，七套：oak 客厅（浅橡木矮柜）、walnut 书房（胡桃木高脚柜，两边落地音箱）、white 画廊（挂在墙上的一块板）、night 酒吧（吧台和背光酒架）、brick 酒窖（厚木板架在橡木桶上）、tatami 和室（席地坐的矮柜，墙上开圆窗）、pastel 海边（灰泥长台）。房间的壳、窗和人待的位置都一样，地面高低、台子、灯和摆设各是各的。
用法：THEME=oak python room.py 贴图目录 输出目录 [烘焙边长] [采样数]；PREVIEW=图片 只渲染几个角度看看
桌上的规矩：唱机居中，两边对称；右边空出来，那是封套靠墙的地方；桌后留一道槽，线从那里落下去，不在桌面上爬。"""
import sys, os, math, random
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

TEX, OUT = sys.argv[1], sys.argv[2]; RES = int(sys.argv[3]) if len(sys.argv) > 3 else 1024; SPP = int(sys.argv[4]) if len(sys.argv) > 4 else 64
THEME = os.environ.get('THEME', 'oak'); FLOOR = {'night': -10.4, 'brick': -10.1, 'tatami': -4.0}.get(THEME, -6.6)   # 台面总在 0，地面跟着台子的高矮走：吧台、酒桶高，席地坐的矮
CEIL, WL, WR, WF, WB = 19.4, -17, 19, -3.4, 31                         # 顶、左右前后墙
reset(); R = random.Random(3)

# 材质只记平均色，用来算光的反弹；网页里再换成真贴图。-n 结尾的是主光照得到的近处
OAK, WAL, WHI, NIG, BRI, TAT, PAS = (THEME == t for t in ('oak', 'walnut', 'white', 'night', 'brick', 'tatami', 'pastel')); WOOD = 'walnut' if WAL or BRI else 'oak'
M = {n: mat(n, c) for n, c in {
    'wall-n': srgb('#e6e2d9'), 'wall': srgb('#e6e2d9'), 'trim': srgb('#f0eee8'), 'ceil': srgb('#f4f2ed'), 'floor': (.54, .38, .22), 'oak-n': (.57, .38, .20), 'oak': (.57, .38, .20), 'dark-n': (.02, .02, .02), 'dark': (.02, .02, .02), 'inside-n': (.42, .27, .14),
    'spine-n': (.22, .18, .15), 'spine': (.22, .18, .15), 'wool': (.60, .57, .50), 'cloth': (.42, .44, .38), 'linen': (.66, .60, .50), 'curtain': (.8, .78, .72), 'leaf': (.05, .11, .04), 'clay': srgb('#b9a48c'), 'soil': (.04, .03, .02), 'paper': (.8, .77, .7), 'shade': (.75, .68, .55), 'art': (.5, .45, .38), 'brass': (.5, .35, .14), 'glassy': (.7, .7, .7), 'outside': (.6, .65, .6), 'white': (.75, .73, .69), 'proxy': (.22, .18, .15), 'slat-n': (.03, .02, .015), 'globe': (.8, .77, .7), 'brass-n': (.5, .35, .14), 'white-n': (.75, .73, .69), 'clay-n': (.3, .26, .2), 'leaf-n': (.10, .14, .08), 'band-n': (.5, .25, .18), 'band': (.5, .25, .18), 'bottle': (.5, .5, .48), 'bottle-n': (.5, .5, .48), 'wine-n': (.3, .06, .04), 'iron-n': (.12, .11, .10), 'tile-n': (.25, .42, .40), 'iron': (.12, .11, .10), 'glass-n': (.8, .8, .8), 'led': (.9, .7, .45), 'flame': (.9, .6, .3), 'view': (.6, .65, .6), 'wool-n': (.60, .57, .50) }.items()}
g_ = M['glass-n'].node_tree; t_, x_ = g_.nodes.new('ShaderNodeBsdfTransparent'), g_.nodes.new('ShaderNodeMixShader'); x_.inputs[0].default_value = .1; g_.links.new(t_.outputs[0], x_.inputs[1]); g_.links.new(g_.nodes['Principled BSDF'].outputs[0], x_.inputs[2]); g_.links.new(x_.outputs[0], g_.nodes['Material Output'].inputs[0])   # 玻璃不挡光：烤的时候光从里面穿过去
for n, c in {'walnut': {'wall-n': srgb('#5d6a5c'), 'wall': srgb('#5d6a5c'), 'trim': srgb('#5d6a5c'), 'floor': (.30, .16, .08), 'oak-n': (.17, .08, .04), 'oak': (.17, .08, .04), 'inside-n': (.12, .055, .03), 'cloth': (.25, .10, .04), 'wool': (.52, .44, .33)},
             'white': {'wall-n': srgb('#eeeeec'), 'wall': srgb('#eeeeec'), 'trim': srgb('#f2f2f0'), 'floor': srgb('#c6c5c1'), 'oak-n': srgb('#ececea'), 'oak': srgb('#ececea'), 'inside-n': srgb('#dededc'), 'cloth': srgb('#d8d6d0'), 'linen': srgb('#8d8f90'), 'wool': srgb('#d9d8d4')},
             'night': {'wall-n': srgb('#2b2826'), 'wall': srgb('#3a3532'), 'trim': srgb('#2b2826'), 'ceil': srgb('#3a3633'), 'floor': (.06, .035, .022), 'oak-n': (.05, .038, .032), 'oak': (.05, .038, .032), 'inside-n': (.02, .016, .014), 'cloth': (.16, .055, .025), 'linen': (.12, .10, .08), 'wool': (.09, .05, .04), 'curtain': (.10, .07, .055), 'white': (.05, .045, .04)},
             'brick': {'wall-n': srgb('#8d5a48'), 'wall': srgb('#8d5a48'), 'trim': srgb('#26272a'), 'ceil': srgb('#dcd7cd'), 'floor': srgb('#8f8d88'), 'oak-n': (.20, .10, .052), 'oak': (.20, .10, .052), 'inside-n': (.08, .05, .035), 'cloth': (.30, .12, .045), 'linen': (.10, .11, .12), 'wool': srgb('#b9ad9b')},
             'tatami': {'wall-n': srgb('#d3c5a6'), 'wall': srgb('#d3c5a6'), 'trim': srgb('#7a5a3e'), 'ceil': srgb('#ece3d0'), 'floor': srgb('#c3b78a'), 'oak-n': (.60, .42, .23), 'oak': (.60, .42, .23), 'inside-n': (.40, .27, .14), 'cloth': srgb('#3d5068'), 'linen': srgb('#3b4238'), 'leaf-n': (.32, .09, .04)},
             'pastel': {'wall-n': srgb('#ecd3c6'), 'wall': srgb('#ecd3c6'), 'trim': srgb('#f4ede3'), 'ceil': srgb('#f6f0e7'), 'floor': srgb('#cbbaa7'), 'oak-n': srgb('#9db3a0'), 'oak': srgb('#9db3a0'), 'inside-n': srgb('#e9dfd2'), 'cloth': srgb('#d8a548'), 'linen': srgb('#ecd3c6'), 'wool': srgb('#dfe3e2'), 'band-n': srgb('#d08c70'), 'band': srgb('#d08c70')}}.get(THEME, {}).items(): M[n].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1)
near = dict(group='near')

curve = lambda pts, n=6: [(max(0, q.x), q.y) for q in spline([(r, h, 0) for r, h in pts], n)]
def book(x, y, z, w, h, t, tint, stand, turn=0):
    """一本精装书：两片硬壳、书脊、缩进去的书页，书脊上印两道。书脊朝 -x。stand 立着，否则平放、绕中心转 turn 度"""
    c, spin = .026, dict(turn=rot('y', turn), about=(x + w / 2, y, z + h / 2)) if turn else {}
    def part(x0, x1, a0, a1, b0, b1, col, r):  # a 沿厚度，b 沿书的高
        q = (y + b0, y + b1, z + a0, z + a1) if stand else (y + a0, y + a1, z + b0, z + b1); box(x + x0, x + x1, *q, M['white'], r, 1, tint=col, **spin)
    part(.015, w, 0, c, 0, h, tint, .009); part(.015, w, t - c, t, 0, h, tint, .009); part(0, .05, .002, t - .002, 0, h, tint, .02); part(.03, w - .06, c - .004, t - c + .004, .045, h - .045, (.93, .88, .77), 0)
    ink = tuple(min(1, v * 1.9 + .12) if sum(tint) < 1.9 else v * .34 for v in tint)
    for b0, b1 in ((.16, .19), (.72, .75)): part(-.003, .004, t * .2, t * .8, h * b0, h * b1, ink, 0)

# ---------- 墙、顶、地 ----------
def quad(a, b, c, d, m, uv=None, **k):
    va = [Vector(q) for q in (a, b, c, d)]; f = lambda u, v: va[0].lerp(va[1], u).lerp(va[3].lerp(va[2], u), v); o = sheet(f, k.pop('nu', 1), k.pop('nv', 1), m, uv=uv, **k); return o
# 看不见的墙不留：藏在门板、护墙色后面的墙烤出来是全黑的，边上的像素偶尔会把它透出来，看着是断断续续的黑线
DX0, DX1, DT = -12, -4, FLOOR + (18.4 if TAT else 20.8)                                          # 后墙的门
BY_ = 3.75; LOW_ = BY_ - .004 if PAS else FLOOR                       # 海边那间的墙，齐腰往下是另一片
WALLS = [quad((WL, LOW_, WF), (WR, LOW_, WF), (WR, CEIL, WF), (WL, CEIL, WF), M['wall-n'], **near)]
if not TAT: fl = quad((WL, FLOOR, WB), (WR, FLOOR, WB), (WR, FLOOR, WF), (WL, FLOOR, WF), M['floor']); world_uv(fl.data, 'terrazzo' if PAS else 'floor', 'z', (0, 0))
else:        # 榻榻米：一张一米八长、九十公分宽，长边包黑绿色的布边；相邻两排横竖错开
    for x0, x1, z0, z1, g_ in [(WL + 18 * i, WL + 18 * i + 18, a, b, 'x') for i in (0, 1) for a, b in ((WF, WF + 9), (WF + 27, WB))] + [(WL + 9 * i, WL + 9 * i + 9, WF + 9, WF + 27, 'z') for i in range(4)]:
        o = quad((x0, FLOOR, z1), (x1, FLOOR, z1), (x1, FLOOR, z0), (x0, FLOOR, z0), M['floor'], tint=(R.uniform(.93, 1),) * 3); world_uv(o.data, 'tatami', g_)
        for a, b, c, d in ((x0, x1, z0, z0 + .3), (x0, x1, z1 - .3, z1)) if g_ == 'x' else ((x0, x0 + .3, z0, z1), (x1 - .3, x1, z0, z1)): o = quad((a, FLOOR + .015, d), (b, FLOOR + .015, d), (b, FLOOR + .015, c), (a, FLOOR + .015, c), M['linen']); world_uv(o.data, 'cloth', g_)
quad((WL, CEIL, WF), (WR, CEIL, WF), (WR, CEIL, WB), (WL, CEIL, WB), M['ceil'])
def holed(xs, ys, z, holes, m, tint=None):
    """朝屋里的一片后墙，按 xs（从大到小）、ys 分格，holes 里的格子空着"""
    bm = bmesh.new(); g = [[bm.verts.new(P(x, y, z)) for y in ys] for x in xs]
    for i in range(len(xs) - 1):
        for j in range(len(ys) - 1):
            if (i, j) not in holes: bm.faces.new([g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]])
    me = bpy.data.meshes.new('sheet'); bm.to_mesh(me); bm.free(); return add(me, 'sheet', m, tint, angle=80)
WALLS += [quad((WR, LOW_, WF), (WR, LOW_, WB), (WR, CEIL, WB), (WR, CEIL, WF), M['wall']), holed((WR, DX1 + .25, DX0 - .25, WL), (LOW_, DT + .25, CEIL), WB, {(1, 0)}, M['wall'])]
Z0, Z1, Y0, Y1 = 2.2, 17.4, -1.4, 15.6                                # 窗洞
left = lambda y0, y1, z0, z1, m='wall': quad((WL, y0, z1), (WL, y0, z0), (WL, y1, z0), (WL, y1, z1), M[m])
WALLS += [left(Y1, CEIL, WF, WB), left(max(Y0, LOW_), Y1, WF, Z0), left(max(Y0, LOW_), Y1, Z1, WB)] + ([] if PAS else [left(FLOOR, Y0, WF, WB)])
for w_, g_ in zip(WALLS, 'xzxzzzz'): world_uv(w_.data, 'brick' if BRI else 'plaster', g_, (.13, .37))
D = 1.5                                                               # 墙厚：窗洞四边
for q_, g_ in ((((WL, Y0, Z0), (WL - D, Y0, Z0), (WL - D, Y1, Z0), (WL, Y1, Z0)), 'x'), (((WL - D, Y0, Z1), (WL, Y0, Z1), (WL, Y1, Z1), (WL - D, Y1, Z1)), 'x'), (((WL - D, Y1, Z0), (WL - D, Y1, Z1), (WL, Y1, Z1), (WL, Y1, Z0)), 'z')):
    o = quad(*q_, M['wall'])
    if BRI: world_uv(o.data, 'brick', g_, (.13, .37))
box(WL - D, WL + .36, Y0 - .22, Y0, Z0 - .3, Z1 + .3, M['trim'], .05)
quad((WL - D, Y0, Z1), (WL - D, Y0, Z0), (WL - D, Y1, Z0), (WL - D, Y1, Z1), M['outside'], uv=lambda u, v: (u, v))
fx = WL - D + .25
for z in (Z0 + .2, (Z0 + Z1) / 2, Z1 - .2): box(fx - .2, fx + .2, Y0, Y1, z - .2, z + .2, M['trim'], .04)
for y in (Y0 + .2, 4.2, 9.9, Y1 - .2): box(fx - .15, fx + .15, y - .13, y + .13, Z0, Z1, M['trim'], .03)
if BRI:      # 老厂房的钢窗：大格里再分小格，细细的黑窗棂
    for z in (4.8, 7.3, 12.3, 14.8): box(fx - .08, fx + .08, Y0, Y1, z - .055, z + .055, M['trim'], .02)
    for y in (1.4, 7.05, 12.7): box(fx - .08, fx + .08, y - .055, y + .055, Z0, Z1, M['trim'], .02)
    for z in (1.0, 9.0, 17.0, 25.0): box(WL, WR, CEIL - 1.0, CEIL, z - .32, z + .32, M['oak'], .04, 1, WOOD, 'x', tint=(.62, .6, .58))   # 顶上的木梁
if PAS:      # 墙刷两种颜色：齐腰往下是陶土粉
    e = .012; box_ = lambda *q, m='band', **k: world_uv(quad(*q, M[m], **k).data, 'plaster', 'x')
    box_((WL + e, FLOOR, WF + e), (WR - e, FLOOR, WF + e), (WR - e, BY_, WF + e), (WL + e, BY_, WF + e), m='band-n', **near); box_((WR - e, FLOOR, WF + e), (WR - e, FLOOR, WB - e), (WR - e, BY_, WB - e), (WR - e, BY_, WF + e))   # 角上正好对齐：压着的那一点烤出来是黑的
    for a, b, h in ((Z1 + .3, WB - e, BY_), (Z0 - .3, Z1 + .3, Y0 - .22), (WF + e, Z0 - .3, BY_)): box_((WL + e, FLOOR, b), (WL + e, FLOOR, a), (WL + e, h, a), (WL + e, h, b))
    for a, b in ((-3.5, WR - e), (WL + e, -12.5)): box_((b, FLOOR, WB - e), (a, FLOOR, WB - e), (a, BY_, WB - e), (b, BY_, WB - e))
if TAT:      # 柱子、长押、天花的压条；窗上是糊纸的障子，光透进来是匀的
    for x in (-9.75, 10.55): box(x - .45, x + .45, FLOOR, CEIL, WF, WF + .28, M['oak-n'], .03, 2, WOOD, 'y', **near)
    for y0_, y1_ in ((13.75, 14.6), (CEIL - .55, CEIL)): box(WL, WR, y0_, y1_, WF, WF + .22, M['oak-n'], .03, 2, WOOD, 'x', **near)
    for x in range(-14, 19, 4): box(x - .12, x + .12, CEIL - .16, CEIL, WF, WB, M['oak'], .02, 1, WOOD, 'z', skip='u')
    for y0_, y1_ in ((Y0 - .55, Y0 - .1), (Y1 + .05, Y1 + .5)): box(WL, WL + .62, y0_, y1_, Z0 - .5, Z1 + .5, M['oak'], .03, 2, WOOD, 'z')
    pw = (Z1 - Z0 + .3) / 4
    for i in range(4):
        a, b, x = Z0 - .15 + pw * i, Z0 - .15 + pw * (i + 1), WL + (.12 if i in (0, 3) else .34); lo, hi = Y0 - .1, Y1 + .05; sb = lambda z0, z1, y0, y1, d=.09, x=x: box(x, x + d * 2, y0, y1, z0, z1, M['oak'], .012, 1, WOOD, 'y' if y1 - y0 > z1 - z0 else 'z')
        sb(a - .04, a + .2, lo, hi); sb(b - .2, b + .04, lo, hi); sb(a, b, hi - .24, hi); sb(a, b, lo, lo + .3); sb(a, b, lo + 2.0, lo + 2.16); box(x + .05, x + .1, lo + .2, lo + 2.1, a + .1, b - .1, M['oak'], 0, 1, WOOD, 'z')
        quad((x + .06, lo + 2.1, b - .1), (x + .06, lo + 2.1, a + .1), (x + .06, hi - .1, a + .1), (x + .06, hi - .1, b - .1), M['curtain'])
        for k in range(1, 4): z = a + .2 + (b - a - .4) * k / 4; sb(z - .035, z + .035, lo + 2.1, hi - .2, .055)
        for k in range(1, 9): y = lo + 2.16 + (hi - lo - 2.4) * k / 9; sb(a + .18, b - .18, y - .035, y + .035, .05)
# 踢脚线
base = lambda x0, x1, z0, z1, **k: box(x0, x1, FLOOR, FLOOR + .95, z0, z1, M['trim'], .035, **k)
NIG or BRI or base(WL, WR, WF, WF + .13)
if not BRI: base(WR - .13, WR, WF, WB); base(WL, WL + .13, WF, WB); base(WL, -12.4, WB - .13, WB); base(-3.6, WR, WB - .13, WB)
# 后墙的门
if TAT:      # 襖：两扇糊纸的推拉门，黑漆细边、圆手抠；上面一道长押
    dm = (DX0 + DX1) / 2
    for x0, x1, y0, y1 in ((DX0 - .5, DX0, FLOOR, DT), (DX1, DX1 + .5, FLOOR, DT), (DX0 - 1.2, DX1 + 1.2, DT, DT + .85)): box(x0, x1, y0, y1, WB - .3, WB, M['oak'], .03, 2, WOOD, 'y' if y1 - y0 > 2 else 'x')
    for x0, x1, z, px in ((DX0, dm + .12, WB - .12, DX0 + .62), (dm - .12, DX1, WB - .24, DX1 - .62)):
        quad((x1 - .15, FLOOR, z), (x0 + .15, FLOOR, z), (x0 + .15, DT, z), (x1 - .15, DT, z), M['ceil'])
        for a, b, c, d in ((x0, x0 + .17, FLOOR, DT), (x1 - .17, x1, FLOOR, DT), (x0, x1, FLOOR, FLOOR + .3), (x0, x1, DT - .2, DT)): box(a, b, c, d, z - .05, z + .02, M['linen'], .015, 1, tint=(.35, .33, .32))
        lathe([(0, .03), (.2, .03), (.22, .05), (.27, .05), (.28, 0), (0, 0)], M['linen'], (px, FLOOR + 6.4, z), (0, 0, -1), 32, tint=(.3, .28, .27))
else:
  for x0, x1, y0, y1, sk in ((DX0 - .5, DX0, FLOOR, DT, 'fu'), (DX1, DX1 + .5, FLOOR, DT, 'fu'), (DX0 - .5, DX1 + .5, DT, DT + .5, 'f')): box(x0, x1, y0, y1, WB - .22, WB, M['trim'], .04, skip=sk)
  # 门板就在墙面上，不往门框里埋：埋着的那一截烤出来是黑的，会从缝里渗成断断续续的黑线
  holed((DX1 + .03, DX1 - 1, DX0 + 1, DX0 - .03), (FLOOR, FLOOR + 1.3, FLOOR + 8, FLOOR + 8.9, DT - 1, DT + .03), WB - .012, {(1, 1), (1, 3)}, M['trim'])
  for y0, y1 in ((FLOOR + 1.3, FLOOR + 8), (FLOOR + 8.9, DT - 1)):   # 两块门芯，各围一圈压条；压条底下不留面，影子才匀
      a, b, w = DX0 + 1, DX1 - 1, .17; holed((b - w, a + w), (y0 + w, y1 - w), WB - .012, (), M['trim'], (.93,) * 3)
      for *q, sk in ((a, b, y0, y0 + w, 'f'), (a, b, y1 - w, y1, 'f'), (a, a + w, y0 + w, y1 - w, 'fud'), (b - w, b, y0 + w, y1 - w, 'fud')): box(*q, WB - .1, WB - .012, M['trim'], .03, 2, skip=sk)
  lathe([(0, 0), (.3, 0), (.3, .05), (.09, .08), (.09, .5), (0, .5)], M['brass'], (DX1 - .55, FLOOR + 8.6, WB - .012), (0, 0, -1), 24); tube([(DX1 - .55, FLOOR + 8.6, WB - .55), (DX1 - 1, FLOOR + 8.6, WB - .57), (DX1 - 1.75, FLOOR + 8.6, WB - .55)], .085, M['brass'], 12)
sw = FLOOR + 10; box(-2.5, -1.7, sw, sw + .8, WB - .09, WB, M['trim'], .03); box(-2.32, -1.88, sw + .15, sw + .65, WB - .13, WB, M['trim'], .03)

# ---------- 酒、酒杯：酒吧、酒窖、海边都用得着 ----------
BOT = {'bdx': [(0, 0), (.36, 0), (.375, .04), (.375, 1.95), (.34, 2.1), (.19, 2.3), (.145, 2.45), (.14, 2.9), (.158, 2.91), (.158, 3.0), (0, 3.0)], 'bur': [(0, 0), (.4, 0), (.415, .04), (.415, 1.5), (.37, 1.78), (.22, 2.2), (.15, 2.48), (.14, 2.9), (.158, 2.91), (.158, 3.0), (0, 3.0)],
       'rum': [(0, 0), (.42, 0), (.44, .05), (.44, 1.6), (.38, 1.82), (.18, 1.98), (.16, 2.3), (.21, 2.31), (.21, 2.6), (0, 2.6)], 'gin': [(0, 0), (.36, 0), (.38, .05), (.38, 2.1), (.33, 2.24), (.17, 2.34), (.16, 2.62), (.19, 2.63), (.19, 2.95), (0, 2.95)], 'dec': [(0, 0), (.5, 0), (.54, .07), (.54, .95), (.46, 1.2), (.2, 1.4), (.17, 1.75), (.22, 1.76), (.27, 1.95), (.22, 2.14), (0, 2.18)]}
def bottle(x, y, z, kind, tint, label=None, foil=None, sfx='', n=28, turn=0):
    """站着的一瓶。label 是瓶身上的纸标，foil 是瓶口的封套，都只是颜色"""
    k = dict(group='near' if sfx else 'far'); q = BOT[kind]; lathe(q, M['bottle' + sfx], (x, y, z), n=n, angle=50, tint=tint, **k); r = max(a for a, _ in q) + .008; h = max(b for a, b in q if a > r - .02)
    if label: lathe([(r, h * .30), (r, h * .82)], M['white' + sfx], (x, y, z), n=n * 2, angle=80, arc=.42, turn=rot('y', 194.4 + turn), tint=label, **k)
    if foil: top = q[-1][1]; lathe([(a + .005, b) for a, b in q if b > top * .8 and a > 0] + [(0, top + .004)], M['white' + sfx], (x, y, z), n=n, angle=50, tint=foil, **k)
def lying(x, y, z, tint, foil, sfx='', n=12):
    """躺着的一瓶，瓶口朝人：只看得见瓶口、瓶颈和瓶肩"""
    k = dict(group='near' if sfx else 'far'); lathe([(.375, 0), (.375, 1.0), (.34, 1.14), (.18, 1.36), (.14, 1.5)], M['bottle' + sfx], (x, y, z - 2.05), (0, 0, 1), n, angle=60, tint=tint, **k); lathe([(.146, 1.46), (.146, 1.94), (.165, 1.95), (.165, 2.04), (0, 2.05)], M['white' + sfx], (x, y, z - 2.05), (0, 0, 1), n, angle=50, tint=foil, **k)
FOILS = ((.32, .05, .07), (.10, .10, .11), (.62, .48, .24), (.16, .24, .18), (.45, .12, .10), (.80, .76, .66)); GLASSES = ((.05, .085, .045), (.075, .10, .04), (.035, .05, .035), (.10, .085, .035))
def cup(x, z, fill, y=0, k=1.0):
    """高脚杯，盛着酒。杯子透明，酒是实的"""
    c = curve([(.032, .80), (.10, .85), (.30, .97), (.43, 1.18), (.465, 1.45), (.44, 1.80), (.375, 2.25)], 6)[1:]; q = [(r * k, h * k) for r, h in [(0, .05), (.36, .02), (.38, .035), (.1, .07), (.035, .14), (.032, .78)] + c]; lathe(q, M['glass-n'], (x, y, z), n=48, angle=70, **near); lathe([(r * k * .955, h * k) for r, h in c[::-1]], M['glass-n'], (x, y, z), n=48, angle=70, **near)
    if fill: w = [(r * .95, h + .02) for r, h in c if .86 < h < 1.36]; lathe([(0, .87 * k)] + [(r * k, h * k) for r, h in w] + [(w[-1][0] * k, 1.39 * k), (0, 1.385 * k)], M['wine-n'], (x, y, z), n=56, angle=40, tint=fill, **near)
    lathe([(0, 0), (.46, 0), (.46, .02), (0, .02)], M['dark-n'], (x, y - .001, z), n=40, tint=(1.6, 1.2, .9), **near)

# ---------- 台子 ----------
# 桌面后沿离墙 .3：线从这道槽里落下去
CX0, CX1 = {'white': (-9.4, 10.4), 'night': (-11.6, 12.4), 'pastel': (WL + .01, WR - .01)}.get(THEME, (-8.3, 9.0)); CZ0, CZ1, CB = WF + .3, 2.9, FLOOR + .1 if TAT else -4.35
def oak(x0, x1, y0, y1, z0, z1, g, r=.03, seg=2, m='oak-n', gr='near', **k): return box(x0, x1, y0, y1, z0, z1, M[m], r, seg, WOOD, g, gr, **k)
LPS = []   # 台子底下的唱片：左、右、底、装几成
bays = 5; TH = .3
if WHI:
    # 一块板从墙里伸出来，下面什么都没有；左边另挂一只敞口的盒子放唱片。板后沿藏着一条灯带，往下照着墙
    TH = .42; BAYS = (); oak(CX0, CX1, -TH, 0, CZ0, CZ1, 'x', .02, 2)
    for x in (-6.5, .5, 7.5): box(x - .7, x + .7, -TH + .04, -.3, WF, CZ0 + .1, M['white'], 0, 1, **near)
    bx0, bx1, by1, W_ = -8.7, -4.98, -1.2, .16; by0 = by1 - 2 * W_ - 3.26; bz = CZ1 - .16
    oak(bx0, bx1, by1 - W_, by1, WF, bz, 'x', .012, 2); oak(bx0, bx1, by0, by0 + W_, WF, bz, 'x', .012, 2)
    for x in (bx0, bx1 - W_): oak(x, x + W_, by0 + W_ - .02, by1 - W_ + .02, WF, bz, 'y', .012)
    box(bx0 + W_, bx1 - W_, by0 + W_, by1 - W_, WF, WF + .1, M['inside-n'], 0, 1, **near); LPS.append((bx0 + W_ + .02, bx1 - W_ - .02, by0 + W_, .96)); box(CX0 + .3, CX1 - .3, -TH - .05, -TH - .005, CZ0 + .1, CZ0 + .2, M['led'], 0, 1)
elif BRI:
    # 两块厚木板架在两只橡木桶上；中间摞着三只木箱，两只放唱片，一只放酒。音箱各站一只桶
    TH = .6; BAYS = ()
    for z0, z1, o_ in ((CZ0, -.11, .31), (-.07, CZ1, .77)): world_uv(oak(CX0, CX1, -TH, 0, z0, z1, 'x', .05, 3, tint=(.98, .95, .92)).data, WOOD, 'x', (o_, .62))
    def barrel(cx, cz, y0, H=9.5, re=2.85, rm=3.42, N=30):
        """橡木桶：一条条桶板，六道铁箍，桶盖缩进去一截"""
        rr = lambda v: re + (rm - re) * (1 - (2 * v - 1) ** 2) ** 1.05; r_ = random.Random(int(cx * 10) + 99)
        for i in range(N):
            a0, a1 = i / N * math.tau, (i + 1) / N * math.tau; ou, ov = r_.random(), r_.random(); g_ = r_.uniform(.74, 1.0); E = (0, .10, .90, 1)
            def stave(u, v, a0=a0, a1=a1): k = round(u * 3); a = a0 + (a1 - a0) * E[k]; r = rr(v) - (.035 if k in (0, 3) else 0); return (cx + r * math.cos(a), y0 + H * v, cz + r * math.sin(a))
            sheet(stave, 3, 12, M['oak-n'], flip=True, tint=(g_, g_ * .93, g_ * .84), uv=lambda u, v, ou=ou, ov=ov: (ou + v * H / 9, ov + u * .16), angle=25, **near)
        for v in (.035, .125, .30, .70, .875, .965): w_ = .17; r0, r1 = rr(v - w_ / H), rr(v + w_ / H); lathe([(r0 - .01, y0 + H * v - w_), (r0 + .028, y0 + H * v - w_ + .01), (rr(v) + .03, y0 + H * v), (r1 + .028, y0 + H * v + w_ - .01), (r1 - .01, y0 + H * v + w_)], M['iron-n'], (cx, 0, cz), n=60, angle=40, **near)
        lathe([(re - .02, y0 + H), (re - .13, y0 + H + .01), (re - .17, y0 + H - .3)], M['oak-n'], (cx, 0, cz), n=60, tex=WOOD, grain='y', tint=(.8, .74, .66), **near); lathe([(re - .14, y0 + H - .26), (0, y0 + H - .26)], M['oak-n'], (cx, 0, cz), n=48, tex=WOOD, grain='x', tint=(.84, .78, .70), **near)
        turned([(0, 0), (.2, 0), (.18, .1), (0, .12)], M['clay-n'], (cx, y0 + H * .5, cz + rm - .02), (0, 0, 1), 24, .02, group='near', tint=(.34, .20, .11))
    for cx, cz in ((-5.3, .12), (6.0, .12), (-12.7, 1.95), (13.4, 1.95)): barrel(cx, cz, FLOOR)
    def crate(x0, x1, y0, h, z0, z1):
        """松木箱，口朝人"""
        t = .13; c = (1.0, .90, .72); kw = dict(tint=c); oak(x0, x1, y0, y0 + t, z0, z1, 'x', .012, 1, **kw); oak(x0, x1, y0 + h - t, y0 + h, z0, z1, 'x', .012, 1, **kw)
        for x in (x0, x1 - t): oak(x, x + t, y0 + t, y0 + h - t, z0, z1, 'z', .012, 1, **kw)
        oak(x0 + t, x1 - t, y0 + t, y0 + h - t, z0, z0 + t, 'x', 0, 1, **kw)
    kx0, kx1 = -1.62, 2.32
    for k in range(2): y = FLOOR + k * 3.72; crate(kx0 + .05 * k, kx1 + .05 * k, y, 3.70, CZ0 + .2, CZ1 - .35 - .1 * k); LPS.append((kx0 + .05 * k + .15, kx1 + .05 * k - .15, y + .13, (1, .93)[k], CZ1 - .55 - .1 * k))
    y = FLOOR + 7.44; crate(kx0 + .02, kx1 + .02, y, 2.0, CZ0 + .2, CZ1 - .5); r_ = random.Random(5)
    for j in range(2):
        for i in range(4): lying(kx0 + .60 + i * .92 + (.04 if j else 0), y + .13 + .4 + j * .78, CZ1 - .8 + r_.uniform(-.08, .08), GLASSES[r_.randrange(4)], FOILS[r_.randrange(6)], '-n')
elif PAS:
    # 从这头墙砌到那头墙的一道灰泥长台：圆边，下面一排拱洞，放唱片和杂物；台面靠墙贴两排手工小方砖
    TH = .36; BAYS = (); pz = CZ1 - .28; pl = dict(group='near'); R_, SP, yb = 1.46, -3.12, FLOOR + .9; cs = [.35 + 3.92 * k for k in range(-4, 5)]
    plate(CX0, CX1, CZ0, CZ1, -TH, 0, M['white-n'], 0, .13, 5, tex='plaster', **pl)
    cuts = []
    for c in cs: cuts.append(prism([(c - R_, -yb), (c + R_, -yb), (c + R_, -SP)] + [(c + R_ * math.cos(a), -SP - R_ * math.sin(a)) for a in [math.pi * i / 24 for i in range(1, 24)]] + [(c - R_, -SP)], -1, 9))
    k = len(bag); plate(CX0, CX1, TH - .04, -FLOOR, pz - .3, pz, M['white-n'], 0, 0, 2, cuts, .05, tex='plaster', **pl); moved(k, rot('x', 90))
    for c in cs:   # 每个洞的里面：底、两边、拱顶一张皮，再加背板
        pr = [(c + R_, yb), (c + R_, SP)] + [(c + R_ * math.cos(a), SP + R_ * math.sin(a)) for a in [math.pi * i / 16 for i in range(1, 16)]] + [(c - R_, SP), (c - R_, yb), (c + R_, yb)]; n = len(pr) - 1
        sheet(lambda u, v, pr=pr, n=n: (*pr[round(u * n)], pz - .2 - v * 3.3), n, 1, M['inside-n'], flip=False, angle=40, **near); quad((c - R_, yb, pz - 3.48), (c + R_, yb, pz - 3.48), (c + R_, SP + R_, pz - 3.48), (c - R_, SP + R_, pz - 3.48), M['inside-n'], **near)
    for k, f_ in ((3, 1), (4, .94), (5, 1)): LPS.append((cs[k] - R_ + .06, cs[k] + R_ - .06, yb + .005, f_, pz - .42))
    r_ = random.Random(6); y = yb
    for x, h, r, c in ((cs[2] - .55, 2.5, .72, (.98, .80, .62)), (cs[2] + .75, 1.4, .5, (.62, .76, .74)), (cs[6] - .5, 1.7, .78, (.93, .60, .46)), (cs[6] + .72, 2.7, .52, (.96, .90, .80)), (cs[1], 2.1, .95, (.96, .88, .76)), (cs[7] + .1, 2.2, .9, (.60, .73, .70))): lathe([(0, 0)] + curve([(r * .55, 0), (r * .95, h * .25), (r, h * .5), (r * .62, h * .8), (r * .42, h * .92), (r * .5, h)]) + [(r * .42, h * .99), (r * .34, h * .88), (0, h * .84)], M['clay-n'], (x, y, pz - 1.5), n=56, angle=70, tint=c, **near)
    n = 71; w_ = (WR - WL) / n
    for i in range(n):
        for j in range(2): g_ = r_.uniform(.80, 1.12); d_ = r_.uniform(-.012, .012); box(WL + i * w_ + .012, WL + (i + 1) * w_ - .012, .012 + j * .5, .5 + j * .5, WF + .012, WF + .07 + d_, M['tile-n'], .02, 1, tint=(.36 * g_, .62 * g_, .60 * g_), skip='b', **near)
elif NIG:
    # 吧台：一整条厚木台面，底下五格唱片、五格躺着的酒，两头是竖条的柜门；一根铜脚杆
    TH = .5; CB = -4.35; inner0, inner1 = -8.02, 8.72; bw = (inner1 - inner0) / bays; BAYS = ((0, 1), (1, .97), (2, 1), (3, 1), (4, .9)); y0_ = FLOOR + .9; top = oak(CX0, CX1, -TH, 0, CZ0, CZ1, 'x', .16, 6); world_uv(top.data, WOOD, 'x', (.42, .40))
    for i in range(bays + 1): x = inner0 + bw * i; oak(x - .1, x + .1, y0_, -TH, CZ0 + .04, CZ1 - .16, 'y')
    for a, b in ((CB, CB + .24), (y0_, y0_ + .24)): oak(inner0, inner1, a, b, CZ0 + .1, CZ1 - .18, 'x', .02)
    box(inner0, inner1, y0_, -TH, CZ0 + .04, CZ0 + .12, M['inside-n'], 0, 1, WOOD, 'x', **near); box(CX0 + .4, CX1 - .4, FLOOR, y0_, CZ0 + .1, CZ1 - .8, M['dark-n'], .01, **near)
    for x0, x1 in ((CX0 + .12, inner0 - .1), (inner1 + .1, CX1 - .12)):
        n = 19; z = CZ1 - .2; oak(x0, x1, y0_, -TH, z - .2, z - .1, 'y', 0); oak(x0, x1, y0_, -TH, CZ0 + .04, CZ0 + .2, 'y', 0)
        for x in (x0, x1 - .12): oak(x, x + .12, y0_, -TH, CZ0 + .04, z - .1, 'y', .02)
        for k in range(n): a, b = x0 + (x1 - x0) * k / n, x0 + (x1 - x0) * (k + 1) / n; oak(a + .004, b - .004, y0_ + .01, -TH - .01, z - .13, z, 'y', .088, 4, skip='bud')
    r_ = random.Random(5); rows_ = 5; ph = (CB - y0_ - .24) / rows_
    for i in range(bays):
        a, b = inner0 + bw * i + .1, inner0 + bw * (i + 1) - .1
        for j in range(rows_):
            y = y0_ + .24 + ph * j; j and oak(a, b, y - .04, y + .03, CZ0 + .3, CZ1 - .5, 'x', .01, 1)
            for k in range(3):
                if r_.random() < .9: lying(a + (b - a) * (k + .5) / 3, y + .03 + .378, CZ1 - .58 + r_.uniform(-.07, .05), GLASSES[r_.randrange(4)], FOILS[r_.randrange(6)], '-n')
    tube([(CX0 + .2, FLOOR + 2.0, CZ1 + .7), (0, FLOOR + 2.0, CZ1 + .7), (CX1 - .2, FLOOR + 2.0, CZ1 + .7)], .13, M['brass-n'], 14, 4, **near)
    for x in (CX0 + 1.2, inner0 + bw, inner0 + bw * 2.5, inner0 + bw * 4, CX1 - 1.2): tube([(x, FLOOR + .06, CZ1 + .1), (x, FLOOR + 1.0, CZ1 + .55), (x, FLOOR + 1.95, CZ1 + .7)], .07, M['brass-n'], 10, 6, **near); lathe([(.21, -.14), (.21, .14)], M['brass-n'], (x, FLOOR + 2.0, CZ1 + .7), (1, 0, 0), 24, **near)
else:
    top = oak(CX0, CX1, -TH, 0, CZ0, CZ1, 'x', .055, 4); world_uv(top.data, WOOD, 'x', (.42, .30 if WAL else .40))
    for x in (CX0 + .04, CX1 - .28): oak(x, x + .24, CB, -TH, CZ0, CZ1 - .06, 'y')
    oak(CX0 + .04, CX1 - .04, CB - .02, CB + .24, CZ0, CZ1 - .06, 'x'); inner0, inner1 = CX0 + .28, CX1 - .28; bw = (inner1 - inner0) / bays
    DOORS = {'oak': (1, 2, 3), 'walnut': (0, 4), 'tatami': (1, 2, 3)}[THEME]; BAYS = {'oak': ((0, .98), (4, .9)), 'tatami': ((0, .92), (4, 1)), 'walnut': ((1, 1), (2, .93), (3, 1))}[THEME]
    for i in range(1, bays): x = inner0 + bw * i; oak(x - .1, x + .1, CB + .24, -TH, CZ0 + .04, CZ1 - (.62 if i in DOORS and i - 1 in DOORS else .1), 'y')
    box(inner0, inner1, CB + .2, -TH, CZ0 + .04, CZ0 + .12, M['inside-n'], 0, 1, WOOD, 'x', **near)
    if TAT: box(CX0 + .3, CX1 - .3, FLOOR, CB, CZ0 + .1, CZ1 - .4, M['dark-n'], .01, **near)   # 席地坐的矮柜：高度正好放下一张唱片，底座缩进去
    for i in DOORS:
        x0 = inner0 + bw * i + (.1 if i - 1 not in DOORS else -.02); x1 = inner0 + bw * (i + 1) - (.1 if i + 1 not in DOORS else -.02)
        if OAK:  # 竖条推拉门
            n = int((x1 - x0) / .155); z = CZ1 - .42 + (.09 if i == 2 else 0); oak(x0, x1, CB + .25, -.31, z - .08, z - .02, 'y', 0)
            for k in range(n):
                x = x0 + (k + .5) * (x1 - x0) / n; w = (x1 - x0) / n * .43; oak(x - w, x + w, CB + .25, -.31, z - .03, z + .06, 'y', .03, 2, skip='bud')
        elif TAT:  # 推拉板门：框里嵌素板，凹进去的圆手抠
            z = CZ1 - .30 + (.11 if i == 2 else 0); y0_, y1_ = CB + .25, -.31; oak(x0, x1, y0_, y1_, z - .1, z - .05, 'x', 0)
            for a, b in ((x0, x0 + .17), (x1 - .17, x1)): oak(a, b, y0_, y1_, z - .1, z, 'y', .012)
            for a, b in ((y0_, y0_ + .17), (y1_ - .17, y1_), ((y0_ + y1_) / 2 - .06, (y0_ + y1_) / 2 + .06)): oak(x0 + .16, x1 - .16, a, b, z - .1, z - .004, 'x', .012)
            px = x0 + .42 if i == 3 else x1 - .42; turned([(0, 0), (.13, 0), (.14, .02), (.17, .02), (.17, -.02), (0, -.02)][::-1], M['dark-n'], (px, y0_ + 1.0, z - .045), (0, 0, 1), 36, .004, group='near')
        else:    # 平板门，黄铜圆钮
            z = CZ1 - .22; oak(x0 + .015, x1 - .015, CB + .265, -TH - .015, z - .12, z, 'x', .015); px = x1 - .5 if i == 0 else x0 + .5; turned([(0, 0), (.05, 0), (.05, .1), (.13, .14), (.14, .2), (.11, .24), (0, .25)], M['brass'], (px, -2.3, z), (0, 0, 1), 32, .01, group='far')
    if not TAT:  # 四条腿和横撑
        for x, sx in ((CX0 + 1.3, -1), (CX1 - 1.3, 1)):
            for z, sz in ((CZ0 + .75, -.4), (CZ1 - .75, .7)):
                a, b = Vector((x, CB, z)), Vector((x + sx * .28, FLOOR, z + sz * .28)); q = a.lerp(b, .78); rod(a, q if WAL else b, .2, .14 if WAL else .125, M['oak-n'], 24, tex=WOOD, grain='y', **near)
                if WAL: rod(q, b, .142, .12, M['brass'], 24)
            oak(x - .13, x + .13, CB - .26, CB - .02, CZ0 + .5, CZ1 - .5, 'z')
PROX = []
def shelf_of_lps(x0, x1, y, z, depth, m, group, axis='x', full=1.0, lean=90):
    """一格唱片：每张只留书脊和上边，最后几张歪着靠过去。光照不逐张烘焙：整格共用一个方块（代理）的前、上、侧三面"""
    x, stop, xz, id_ = x0, x0 + (x1 - x0) * full, axis == 'x', len(PROX); H = 3.16; s = 1 if xz else -1; c = lambda a, b, q: (a, b, q) if xz else (q, b, a); PROX.append({})
    fr0, bk0 = z - .02 * s, z - depth * s; end = min(x1, stop + .35) if full < .99 else stop; lean = min(lean, math.degrees(math.asin(min(1, (x1 - .03 - stop) / 3.17)))) if full < .99 else 0  # 斜靠的几张，上沿最多碰到隔板
    corner = {0: ((x0, 0, fr0), (end, 0, fr0), (end, H, fr0), (x0, H, fr0)), 1: ((x0, H, fr0), (end, H, fr0), (end, H, bk0), (x0, H, bk0)), 2: ((end, 0, fr0), (end, 0, bk0), (end, H, bk0), (end, H, fr0))}
    for k, q in corner.items():
        pts = [c(a, y + b, d) for a, b, d in q]; o = quad(*pts, M['proxy'], group=group); PROX[id_][k] = [tuple(round(v, 3) for v in P(*c(a, y + b, d))) for a, b, d in q]; at_ = o.data.attributes.new('px', 'INT', 'FACE'); at_.data[0].value = id_ * 3 + k + 1
    while x < stop - .05:
        t = R.choice([.03, .034, .04, .055, .034]); h = 3.14 + R.uniform(-.02, .02); back = R.uniform(0, .09); k = R.randrange(64); tilt = min(lean, 6 + (x - stop + .32) * 30) if full < .99 and x > stop - .32 else 0; ca, sa = math.cos(math.radians(tilt)), math.sin(math.radians(tilt)); f, bk = z - back * s, z - (back + depth) * s
        pt = lambda a, b, q: (x + (a - x) * ca + b * sa, b * ca - (a - x) * sa, q); u0, u1 = (k + .06) / 64, (k + .94) / 64; w = 1 / 64; e = t * .22; g = .012 * s; X = x + t
        bm = bmesh.new(); L = bm.loops.layers.uv.new('UVMap'); G = bm.loops.layers.uv.new('Light')
        def face(ps, uvs, side):
            fa = bm.faces.new([bm.verts.new(P(*c(p[0], y + p[1], p[2]))) for p in ps])
            for lo, uv, p in zip(fa.loops, uvs, ps):
                lo[L].uv = uv; q = (abs(p[2] - fr0) / depth) if side else 0; along = (p[0] - x0) / (end - x0); st = ((along, p[1] / H), (along, q), (q, p[1] / H))[side]; lo[G].uv = (id_ * 3 + side + min(.985, max(.015, st[0])), min(.985, max(.015, st[1])))
        face([pt(x, 0, f - g), pt(x + e, 0, f), pt(x + e, h, f), pt(x, h, f - g)], [(u0, 0), (u0 + .2 * w, 0), (u0 + .2 * w, 1), (u0, 1)], 0)
        face([pt(x + e, 0, f), pt(X - e, 0, f), pt(X - e, h, f), pt(x + e, h, f)], [(u0 + .2 * w, 0), (u1 - .2 * w, 0), (u1 - .2 * w, 1), (u0 + .2 * w, 1)], 0)
        face([pt(X - e, 0, f), pt(X, 0, f - g), pt(X, h, f - g), pt(X - e, h, f)], [(u1 - .2 * w, 0), (u1, 0), (u1, 1), (u1 - .2 * w, 1)], 0)
        face([pt(x, h, f - g), pt(X, h, f - g), pt(X, h, bk), pt(x, h, bk)], [(u0, .97), (u1, .97), (u1, .99), (u0, .99)], 1)
        if tilt or X >= stop - .05: face([pt(X, 0, f), pt(X, 0, bk), pt(X, h, bk), pt(X, h, f)], [(u0, .3)] * 4, 2)
        me = bpy.data.meshes.new('lp'); bm.to_mesh(me); bm.free(); v = R.uniform(.82, 1); add(me, 'lp', m, (v, v, v), 'lp', smooth=False); x += t + .004
for x0, x1, y, full, *z in LPS: shelf_of_lps(x0, x1, y, z[0] if z else CZ1 - .32, 3.1, M['spine-n'], 'near', 'x', full)
for i, full in BAYS: shelf_of_lps(inner0 + bw * i + (.12 if i else .02), inner0 + bw * (i + 1) - (.12 if i < 4 else .02), CB + .24, CZ1 - .32, 3.1, M['spine-n'], 'near', 'x', full)

# ---------- 地毯 ----------
if not TAT:
    rx0, rx1, rz0, rz1 = -4.6, 9.4, 6.2, 19.4
    def rugf(u, v):
        x, z = rx0 + (rx1 - rx0) * u, rz0 + (rz1 - rz0) * v; e = min(u, 1 - u) * (rx1 - rx0), min(v, 1 - v) * (rz1 - rz0); h = .15 * min(1, min(e) / .12) ** .5; return (x + .05 * math.sin(z * 1.3), FLOOR + .005 + h + .012 * math.sin(x * 1.7) * math.sin(z * 1.1), z + .05 * math.sin(x * 1.1))
    rug = sheet(rugf, 70, 66, M['wool'], flip=True, uv=lambda u, v: (u * 14 / 2.2, v * 13.2 / 2.2))
    for v0 in (0, 1):                                                       # 两头的流苏
        for k in range(150):
            x = rx0 + (k + .5) / 150 * (rx1 - rx0); z = rz0 if v0 == 0 else rz1; s = -1 if v0 == 0 else 1; j = R.uniform(-.05, .05); w = .03; sheet(lambda u, v: (x + (u - .5) * 2 * w + j * v, FLOOR + .02 + .07 * (1 - v), z + s * (.55 * v - .02) + .05 * math.sin(x * 1.1)), 1, 2, M['wool'], flip=s > 0)

# ---------- 单人椅 ----------
if not TAT:
    FR = M['dark'] if WHI or BRI else M['white'] if PAS else M['oak']; turn = rot('y', 200); at = Matrix.Translation(P(6.7, FLOOR, 21.4)) @ turn; mark = len(bag)
    w = 3.0
    for s in (-1, 1):
        rod((s * w, 0, 2.5), (s * w, 5.15, 2.15), .14, .19, FR, 20, tex=WOOD, grain='y'); rod((s * w, 0, -2.9), (s * w, 5.0, -2.1), .14, .19, FR, 20, tex=WOOD, grain='y')
        tube([(s * w, 5.22, 2.75), (s * (w + .05), 5.3, 1.2), (s * (w + .02), 5.16, -.8), (s * w, 5.02, -2.5)], lambda t: .30 - .10 * abs(t - .25), FR, 16, 8, .42, tex=WOOD, grain='z')
        rod((s * w, 2.35, 2.35), (s * w, 1.95, -2.7), .13, .13, FR, 16, tex=WOOD, grain='z')
    for y, z in ((2.45, 2.3), (1.95, -2.55), (4.6, -2.3)): rod((-w, y, z), (w, y, z), .15, .15, FR, 16, tex=WOOD, grain='x')
    rod((-w, 8.6, -4.0), (w, 8.6, -4.0), .16, .16, FR, 16, tex=WOOD, grain='x')
    for s in (-1, 1): rod((s * (w - .28), 1.9, -2.2), (s * (w - .28), 8.9, -4.1), .15, .13, FR, 16, tex=WOOD, grain='y')
    for k in range(7): x = -2.2 + k * .733; rod((x, 2.2, -2.45), (x, 8.6, -4.0), .075, .075, FR, 10, tex=WOOD, grain='y')
    cushion(5.4, 1.2, 4.9, M['cloth'], Matrix.Translation(P(0, 3.5, .1)) @ rot('x', 5), seed=1, puff=.75); cushion(5.4, 1.25, 5.8, M['cloth'], Matrix.Translation(P(0, 6.35, -2.55)) @ rot('x', 106.5) , seed=2)
    cushion(3.6, 1.15, 2.5, M['linen'], Matrix.Translation(P(.2, 4.75, -1.0)) @ rot('x', 104), seed=3, puff=1.6, res=22)
    for o in bag[mark:]: o.data.transform(at)

else:        # 席地而坐：一张圆矮桌，两只蓝染的坐垫，桌上一把壶、两只杯
    cx, cz = 5.2, 17.2; lathe([(0, 2.9), (3.0, 2.9), (3.12, 2.95), (3.15, 3.05), (3.12, 3.16), (3.05, 3.2), (0, 3.2)], M['oak'], (cx, FLOOR, cz), n=80, tex=WOOD, grain='x')
    for k in range(4): a = k * math.pi / 2 + .5; rod((cx + math.cos(a) * 2.3, FLOOR + 2.95, cz + math.sin(a) * 2.3), (cx + math.cos(a) * 2.45, FLOOR, cz + math.sin(a) * 2.45), .17, .12, M['oak'], 20, tex=WOOD, grain='y')
    for x, z, a, sd in ((cx - .6, cz + 5.4, 8, 5), (cx + 5.6, cz + .6, 95, 6)): cushion(5.4, 1.0, 5.4, M['cloth'], Matrix.Translation(P(x, FLOOR + .48, z)) @ rot('y', a), seed=sd, puff=.8)
    ty = FLOOR + 3.2; lathe([(0, 0)] + curve([(.42, 0), (.72, .2), (.8, .55), (.62, .9), (.3, 1.02)]) + [(.29, 1.04), (.1, 1.08), (.1, 1.16), (0, 1.2)], M['clay'], (cx - .5, ty, cz - .3), n=64, angle=70, tint=(.32, .30, .29)); tube([(cx + .2, ty + .5, cz - .3), (cx + .55, ty + .7, cz - .3), (cx + .72, ty + .95, cz - .3)], lambda t: .11 - .05 * t, M['clay'], 14, 6, tint=(.32, .30, .29)); tube([(cx - .95, ty + .85, cz - .3), (cx - .75, ty + 1.6, cz - .3), (cx - .2, ty + 1.6, cz - .3), (cx - .05, ty + .85, cz - .3)], .05, M['oak'], 10, 8)
    for x, z in ((cx + 1.1, cz + .9), (cx - 1.4, cz + 1.2)): lathe([(0, 0), (.2, 0), (.26, .03), (.3, .2), (.32, .5), (.3, .51), (.27, .2), (0, .08)], M['white'], (x, ty, z), n=40, angle=60)
# ---------- 边几、落地灯 ----------
if not TAT:
    sx, sz = 12.2, 19.2; lathe([(0, 4.66), (1.55, 4.66), (1.6, 4.7), (1.6, 4.82), (1.55, 4.86), (0, 4.86)], M['oak'], (sx, FLOOR, sz), (0, 1, 0), 64, WOOD, 'x')
    for k in range(3): a = k * math.tau / 3 + .4; rod((sx + math.cos(a) * .9, FLOOR + 4.66, sz + math.sin(a) * .9), (sx + math.cos(a) * 1.45, FLOOR, sz + math.sin(a) * 1.45), .12, .09, M['oak'], 16, tex=WOOD, grain='y')
    ty = FLOOR + 4.86; book(sx - .62, ty, sz - .4, .98, 1.36, .22, (.55, .28, .2), False, 104); book(sx - .55, ty + .22, sz - .32, .86, 1.2, .16, (.86, .83, .76), False, 84)
    lathe([(0, 0), (.26, 0), (.31, .015), (.345, .05), (.36, .11), (.366, .3), (.38, .8), (.377, .818), (.365, .825), (.352, .818), (.346, .79), (.334, .3), (.32, .14), (.27, .09), (0, .08)], M['clay'], (sx + .45, ty, sz - .82), (0, 1, 0), 56, angle=60)
LX, LZ = 14.6, 22.6
if not TAT:
    lathe([(0, 0), (1.35, 0), (1.4, .04), (1.4, .16), (1.3, .2), (.1, .24), (0, .24)], M['dark'], (LX, FLOOR, LZ), n=56); rod((LX, FLOOR + .2, LZ), (LX, 7.4, LZ), .07, .07, M['brass'], 14)
    lathe([(1.72, 5.2), (1.25, 8.2)], M['shade'], (LX, 0, LZ), n=64, angle=80); lathe([(1.24, 8.2), (1.71, 5.2)], M['shade'], (LX, 0, LZ), n=64, angle=80)
    for r_, y_ in ((1.715, 5.2), (1.25, 8.19)): lathe([(r_ + .012, y_ - .015), (r_ + .02, y_), (r_ + (.012 if y_ < 6 else .022), y_ + .05), (r_ - .012, y_ + .05), (r_ - .02, y_ - .015), (r_ + .012, y_ - .015)], M['white'], (LX, 0, LZ), n=64, angle=50, tint=(.93, .88, .78))
    for k in range(3): a = k * math.tau / 3; rod((LX, 7.35, LZ), (LX + math.cos(a) * 1.36, 7.35, LZ + math.sin(a) * 1.36), .025, .025, M['brass'], 6, .005)
else:        # 行灯：细木架撑着一只方纸罩
    q = 1.18
    for a, b in ((-q, -q), (q, -q), (q, q), (-q, q)): box(LX + a - .07, LX + a + .07, FLOOR, 8.45, LZ + b - .07, LZ + b + .07, M['oak'], .015, 1, WOOD, 'y')
    for y in (FLOOR + 1.6, 5.1, 8.25):
        for a in (-q, q): box(LX - q, LX + q, y - .05, y + .05, LZ + a - .05, LZ + a + .05, M['oak'], .012, 1, WOOD, 'x'); box(LX + a - .05, LX + a + .05, y - .05, y + .05, LZ - q, LZ + q, M['oak'], .012, 1, WOOD, 'z')
    for (a, b), (c, d) in (((-q, q), (q, q)), ((q, q), (q, -q)), ((q, -q), (-q, -q)), ((-q, -q), (-q, q))): quad((LX + a, 5.2, LZ + b), (LX + c, 5.2, LZ + d), (LX + c, 8.2, LZ + d), (LX + a, 8.2, LZ + b), M['shade']); quad((LX + c * .985, 5.2, LZ + d * .985), (LX + a * .985, 5.2, LZ + b * .985), (LX + a * .985, 8.2, LZ + b * .985), (LX + c * .985, 8.2, LZ + d * .985), M['shade'])
LAMP2 = (LX, 6.7, LZ)

# ---------- 右墙的唱片架 ----------
SX0, SX1, SZ0, SZ1, cell = WR - 3.75, WR - .16, 5.4, 19.8, 3.55
def so(x0, x1, y0, y1, z0, z1, g, **k): return oak(x0, x1, y0, y1, z0, z1, g, .025, 2, 'oak', 'far', **k)
for i in range(5): z = SZ0 + i * (cell + .05); so(SX0, SX1, FLOOR, FLOOR + 3 * (cell + .22) + .14, z - .11, z + .11, 'y')
for j in range(4): y = FLOOR + .25 + j * (cell + .22) - (.0 if j else .0); so(SX0 - .02, SX1, y - .22, y, SZ0 - .13, SZ0 + 4 * (cell + .05) + .13, 'z')
so(SX1 - .06, SX1, FLOOR, FLOOR + 3 * (cell + .22), SZ0, SZ0 + 4 * (cell + .05), 'z')
for j in range(3):
    for i in range(4):
        y = FLOOR + .25 + j * (cell + .22); z0 = SZ0 + i * (cell + .05) + .13; z1 = z0 + cell - .2; kind = {(2, 0): 'vase', (1, 3): 'box', (2, 2): 'half'}.get((j, i), 'lp')
        if kind in ('lp', 'half'): shelf_of_lps(z0, z1, y, SX0 + .28, 3.1, M['spine'], 'far', 'z', .55 if kind == 'half' else R.choice([1, 1, .94, .88]), 11.5 if kind == 'half' else 90)
        if kind == 'vase': lathe([(0, 0)] + curve([(.55, 0), (.92, .42), (1.05, 1.1), (.8, 1.75), (.38, 2.12), (.3, 2.4), (.4, 2.56)]) + [(.36, 2.57), (.27, 2.4), (0, 2.38)], M['clay'], (SX0 + 1.5, y, z0 + 1.2), n=72, angle=70); lathe([(0, 0)] + curve([(.35, 0), (.53, .22), (.55, .5), (.42, .77), (.26, .86)]) + [(.22, .84), (.2, .78), (0, .76)], M['white'], (SX0 + 1.3, y, z0 + 2.7), n=64, angle=70)
        if kind == 'box':
            for k in range(3): box(SX0 + .4, SX1 - .3, y + k * 1.0, y + k * 1.0 + .94, z0 + .1, z1 - .15, M['linen'], .03, tex='cloth', tint=((.75, .72, .66), (.35, .4, .38), (.75, .72, .66))[k]); lathe([(0, 0), (.14, 0), (.14, .03), (.09, .03), (.09, .01), (0, .01)], M['brass'], (SX0 + .4, y + k + .47, (z0 + z1) / 2), (-1, 0, 0), 20)
        if kind == 'half':
            zz = z0 + 2.35
            for k, (t, c, h) in enumerate(((.26, (.72, .30, .2), 2.4), (.2, (.86, .82, .74), 2.2), (.3, (.23, .28, .32), 2.5), (.17, (.8, .62, .3), 2.05))): book(SX0 + .5, y, zz, 1.72, h, t, c, True); zz += t + .012
ST = FLOOR + .25 + 3 * (cell + .22)
for k, (h, c, d) in enumerate(((.28, (.3, .34, .36), 2.4), (.22, (.86, .82, .74), 2.3), (.34, (.7, .42, .26), 2.1))): y = ST + sum((.28, .22, .34)[:k]); book(SX0 + .7, y, SZ0 + 1, d * .74, d, h, c, False, (4, -5, 9)[k])
# 靠在架子上的一张小画
fr = rot('z', -9); box(SX1 - .75, SX1 - .55, ST, ST + 4.4, 13.2, 16.6, M['dark'], .02, turn=fr, about=(SX1 - .65, ST, 15)); a0 = quad((SX1 - .765, ST + .3, 13.5), (SX1 - .765, ST + .3, 16.3), (SX1 - .765, ST + 4.1, 16.3), (SX1 - .765, ST + 4.1, 13.5), M['art'], uv=lambda u, v: (.36 + u * .44, .1 + v * .85)); c = Matrix.Translation(P(SX1 - .65, ST, 15)); a0.data.transform(c @ fr @ c.inverted())

# 唱机上方那面墙空着：挂收藏的唱片，没有收藏时挂一幅画，都由网页来（`src/scene/wall.ts`）

# ---------- 吊灯：纸灯笼 ----------
GX, GY, GZ, GR = 4.4, 14.4, 6.8, 2.1; pts = []
if TAT:      # 扁圆的纸灯笼
    for i in range(73): a = -math.pi / 2 + .2 + (math.pi - .4) * i / 72; rib = .03 * abs(math.sin(i * math.pi / 3)); pts.append(((2.35 + rib) * math.cos(a) ** .82, 1.25 * math.sin(a)))
    GR = 1.4; lathe(pts, M['paper'], (GX, GY, GZ), n=80, angle=80)
elif PAS:    # 乳白玻璃球，上面叠两圈陶土色的环
    GR = 1.55; lathe([(GR * math.cos(a), GR * math.sin(a)) for a in [-math.pi / 2 + math.pi * .92 * i / 60 for i in range(61)]], M['globe'], (GX, GY, GZ), n=80, angle=80)
    for r_, y0_, h_, c in ((.62, GR * .93, .22, (.92, .52, .38)), (.44, GR * .93 + .22, .2, (1.0, .80, .42)), (.26, GR * .93 + .42, .18, (.92, .52, .38))): turned([(0, 0), (r_, 0), (r_, h_), (0, h_)], M['white'], (GX, GY + y0_, GZ), n=56, b=.06, group='far', tint=c)
elif OAK or WHI:
    for i in range(73):
        a = -math.pi / 2 + .16 + (math.pi - .32) * i / 72; rib = .028 * abs(math.sin(i * math.pi / 3)) ; pts.append(((GR + rib) * math.cos(a), GR * .93 * math.sin(a)))
    lathe(pts, M['paper'], (GX, GY, GZ), n=72, angle=80)
elif WAL:    # 一只乳白玻璃球，黄铜帽
    GR = 1.35; lathe([(GR * math.cos(a), GR * math.sin(a)) for a in [-math.pi / 2 + math.pi * .94 * i / 60 for i in range(61)]], M['globe'], (GX, GY, GZ), n=72, angle=80); turned([(0, .1), (.3, .1), (.3, -.12), (.26, -.12)][::-1], M['brass'], (GX, GY + GR, GZ), n=48, group='far')
else:        # 黑色圆罩，光只往下走
    GR = 2.0 if BRI else 1.7; dome = [(GR * math.cos(a), GR * .72 * math.sin(a)) for a in [math.pi / 2 * i / 24 for i in range(25)]]; lathe(dome, M['dark'], (GX, GY, GZ), n=72, angle=80); lathe([(max(0, r - .05), h - .05) for r, h in dome][::-1], M['white'], (GX, GY, GZ), n=72, angle=80, tint=(8, 7.4, 6.6)); lathe([(.62, .3), (0, .3)], M['globe'], (GX, GY, GZ), n=48, angle=80)
tube([(GX, GY + GR * (.7 if NIG or BRI else .9), GZ), (GX, 17, GZ), (GX, CEIL, GZ)], .025, M['dark'], 8); lathe([(0, 0), (.42, 0), (.42, -.12), (.36, -.2), (0, -.2)][::-1], M['dark' if NIG or BRI else 'white'], (GX, CEIL, GZ), n=32)

# ---------- 绿植：窗边一盆橡皮树 ----------
WIDE = np.array([(q.x, q.y) for q in spline([(0, .05, 0), (.04, .29, 0), (.12, .62, 0), (.25, .90, 0), (.42, 1, 0), (.6, .93, 0), (.75, .70, 0), (.86, .41, 0), (.93, .18, 0), (.97, .075, 0), (1, .012, 0)], 6)])  # 叶子各处的半宽：中段最宽，叶尖收成细尾巴
def leaf(base, direction, L, W, droop, tint, up=Vector((0, 1, 0)), m='leaf', nu=22, **k_):
    d = Vector(direction).normalized(); s = d.cross(up).normalized(); n = s.cross(d).normalized(); b = Vector(base)
    k = droop * 2; ph = b.x * 7 + b.y * 5; T = lambda u: .55 * u + .45 * (.5 - .5 * math.cos(math.pi * u)); Q = lambda v: math.copysign(abs(v * 2 - 1) ** 1.25, v - .5)
    def f(u, v):  # 沿一段圆弧往下垂，两半顺着主脉微微折起，边上有一点起伏
        t, q = T(u), Q(v); wide = float(np.interp(t, WIDE[:, 0], WIDE[:, 1])); lift = W * wide * (.24 * abs(q) ** 1.35 + .05 * q * q * math.sin(t * 8 + ph + (1.7 if q > 0 else 0))); return b + d * (L * math.sin(k * t) / k) - n * (L * (1 - math.cos(k * t)) / k) + (n * math.cos(k * t) + d * math.sin(k * t)) * lift + s * (q * W * wide)
    return sheet(f, nu, 6, M[m], tint=tint, uv=lambda u, v: (T(u), .5 + Q(v) / 2), angle=180, **k_)
if OAK or WAL or PAS:   # 两边站着落地音箱、开着拱窗的，挪到右边
    k_ = len(bag); PX, PZ = (-12.4, .9) if OAK else (15.6, .9); POT = (.95, .60, .46) if PAS else (.93, .91, .87); lathe([(0, 0), (1.15, 0), (1.25, .08), (1.6, 2.6), (1.62, 2.75), (1.5, 2.75), (1.42, 2.4), (0, 2.4)], M['white'], (PX, FLOOR, PZ), n=64, tint=POT); lathe([(0, 2.42), (1.43, 2.42)][::-1], M['soil'], (PX, FLOOR, PZ), n=32)
    for si, (ox, oz, h, bx, bz) in enumerate(((0, .1, 9.6, -.8, .5), (.35, -.2, 7.4, 1.3, .9), (-.4, -.1, 6.2, -.6, -1.0), (.1, .5, 5.2, 1.0, 1.9))):
        b = Vector((PX + ox, FLOOR + 2.4, PZ + oz)); top_ = b + Vector((bx, h, bz)); mid = b.lerp(top_, .5) + Vector((-bx * .2, .2, -bz * .2)); tube([b, mid, top_], lambda t: .11 - .065 * t, M['clay'], 14, 10, tint=(.42, .39, .28)); tube([top_ - Vector((0, .04, 0)), top_ + Vector((bx * .02, .32, bz * .02)), top_ + Vector((bx * .06, .78, bz * .06))], lambda t: .05 * (1 - t) ** .7 + .003, M['clay'], 10, 5, tint=(.78, .36, .28)); n = int(h * 1.55)
        for k in range(n):
            t = .22 + .78 * (k + 1) / n; q = b.lerp(mid, t * 2) if t < .5 else mid.lerp(top_, t * 2 - 1); a = k * 2.4 + si; el = .15 + .95 * t ** 2; d = Vector((math.cos(a) * math.cos(el), math.sin(el), math.sin(a) * math.cos(el))); L = R.uniform(1.7, 2.35) * (1.05 - .35 * t); g = R.uniform(.75, 1.15); e = q + d * .35; tube([q, q + d * .17 - Vector((0, .035, 0)), e + d * .02], lambda t: .036 - .010 * t, M['leaf'], 8, 4, tint=(1, 1, .72)); leaf(e, d, L, L * .30, R.uniform(.12, .5), (g * R.uniform(.85, 1.2), g, g * .8))
    if PAS: moved(k_, Matrix.Translation(P(16.7, 0, -.7)) @ Matrix.Scale(.42, 4) @ Matrix.Translation(-P(PX, FLOOR, PZ)))   # 台子砌到墙边，落地的放不下，缩成一小盆放在台上

# ---------- 桌上的摆设：一间最多一样，放在功放后面 ----------
if OAK:      # 粗陶瓶，插几枝桉树叶
    VX, VZ = -5.35, -2.25; lathe([(0, 0)] + curve([(.36, 0), (.56, .18), (.64, .55), (.55, .95), (.26, 1.22), (.17, 1.42), (.2, 1.62)], 8) + [(.19, 1.64), (.15, 1.6), (.13, 1.42), (0, 1.38)], M['white-n'], (VX, 0, VZ), n=80, angle=70, tint=(.98, .95, .89), **near); r_ = random.Random(12)
    for bx, by, bz, n in ((-.7, 2.9, .3, 8), (.5, 3.2, .35, 9), (1.25, 2.1, 0, 7)):
        a = Vector((VX, 1.35, VZ)); b = a + Vector((bx, by, bz)); mid = a.lerp(b, .5) + Vector((-bx * .28, .25, 0)); pts_ = [Vector(q) for q in spline([a, mid, b], 12)]; tube([a, mid, b], lambda t: .028 - .018 * t, M['clay-n'], 8, 8, tint=(.75, .66, .48), **near)
        for k in range(n):
            t = .24 + .76 * (k + 1) / n; q = pts_[min(len(pts_) - 1, int(t * (len(pts_) - 1)))]; d_ = (pts_[-1] - pts_[-4]).normalized()
            for sd in (0, 1) if k < n - 1 else (0,):
                az = k * 1.9 + sd * math.pi; o = Vector((math.cos(az), 0, math.sin(az))); dr = (o * .9 + d_ * (.55 if k < n - 1 else 3)).normalized(); L = r_.uniform(.36, .5) * (1.12 - .4 * t); g_ = r_.uniform(.85, 1.15); leaf(q + dr * .03, dr, L, L * .36, r_.uniform(.1, .35), (.80 * g_, .92 * g_, .84 * g_), m='leaf-n', nu=8, **near)
if TAT:      # 床之间：一根原木柱子、抬高一截的地板、一幅字画，黑陶瓶里斜插一枝红枫
    TX0, TX1, TY, TZ = 11.4, WR - .14, FLOOR + 1.3, WF + 3.3; oak(TX0, TX1, FLOOR, TY, WF, TZ, 'x', .04, 2, 'oak', 'far'); rod((TX0 - .1, FLOOR, TZ - .35), (TX0 - .1, 13.7, TZ - .35), .42, .38, M['oak'], 28, tex=WOOD, grain='y', tint=(.78, .70, .62)); oak(TX0, TX1, 12.2, 13.0, TZ - .5, TZ - .15, 'x', .04, 2, 'oak', 'far'); quad((TX0, 13.0, TZ - .32), (TX1, 13.0, TZ - .32), (TX1, CEIL, TZ - .32), (TX0, CEIL, TZ - .32), M['wall'])
    sx_, sw_ = 14.9, 1.55; zz = WF + .1; world_uv(quad((sx_ - sw_, .4, zz), (sx_ + sw_, .4, zz), (sx_ + sw_, 11.6, zz), (sx_ - sw_, 11.6, zz), M['cloth']).data, 'cloth', 'y'); quad((sx_ - sw_ + .22, 2.7, zz + .02), (sx_ + sw_ - .22, 2.7, zz + .02), (sx_ + sw_ - .22, 9.0, zz + .02), (sx_ - sw_ + .22, 9.0, zz + .02), M['art'], uv=lambda u, v: (.60 + u * .20, .10 + v * .675))
    for y in (.34, 11.66): rod((sx_ - sw_ - .22, y, zz + .06), (sx_ + sw_ + .22, y, zz + .06), .11, .11, M['oak'], 16, tex=WOOD, grain='x', tint=(.4, .3, .25))
    tube([(sx_ - .9, 11.7, zz + .06), (sx_, 12.1, zz + .03), (sx_ + .9, 11.7, zz + .06)], .02, M['linen'], 6, 4)
    VX, VZ = 17.0, WF + 1.5; lathe([(0, 0)] + curve([(.30, 0), (.62, .16), (.78, .42), (.66, .70), (.24, .86), (.15, 1.0), (.19, 1.12)], 8) + [(.18, 1.14), (.13, 1.1), (.11, .98), (0, .95)], M['white'], (VX, TY, VZ), n=80, angle=70, tint=(.17, .16, .155), group='far'); r_ = random.Random(21)
    for way, n in (((( 0, .95, 0), (-.25, 1.8, .15), (-.75, 2.6, .25), (-.95, 3.6, .2), (-.55, 4.5, .1)), 13), (((-.62, 2.35, .22), (-.1, 2.9, .4), (.75, 3.1, .5), (1.35, 3.45, .45)), 8), (((-.92, 3.3, .22), (-1.5, 3.7, .35), (-1.95, 4.2, .3)), 6)):
        pts_ = [Vector((VX, TY, VZ)) + Vector(q) for q in way]; tube(pts_, lambda t: .034 - .022 * t, M['clay'], 8, 8, tint=(.36, .27, .22), group='far'); c_ = spline(pts_, 8)
        for k in range(n):
            t = .22 + .78 * k / (n - 1); q = c_[min(len(c_) - 1, int(t * (len(c_) - 1)))]; az = k * 2.4 + len(way); o = Vector((math.cos(az), .25 + .3 * math.sin(k * 1.7), math.sin(az) * .8)).normalized(); e = q + o * .22; tube([q, e], .009, M['clay'], 5, 2, tint=(.6, .25, .2), group='far'); g_ = r_.uniform(.8, 1.2); size = r_.uniform(.30, .44); right = o.cross(Vector((0, 1, 0))).normalized()
            for f_ in (-2, -1, 0, 1, 2): d_ = (o * math.cos(f_ * .62) + right * math.sin(f_ * .62)).normalized(); leaf(e, d_, size * (1 - .13 * abs(f_)), size * .115, .25, (1.0 * g_, .92 * g_, .8 * g_), m='leaf', nu=5, group='far')
    # 台上：黑漆小托盘，一把酒壶、两只杯
    ax, az = 5.35, 1.55; plate(ax - 1.0, ax + 1.0, az - .62, az + .62, 0, .09, M['dark-n'], .16, .02, 3, [bcut(ax - .93, ax + .93, az - .55, az + .55, .035, 1, .12)], .008, tint=(1.5, .7, .5), group='near'); ty = .037
    lathe([(0, 0)] + curve([(.30, 0), (.42, .14), (.45, .45), (.34, .80), (.15, 1.02), (.13, 1.2), (.21, 1.36)], 8) + [(.18, 1.36), (.11, 1.2), (.1, 1.0), (0, .98)], M['white-n'], (ax - .42, ty, az - .12), n=56, angle=70, tint=(.80, .84, .80), **near)
    for x, z in ((ax + .30, az + .16), (ax + .62, az - .22)): lathe([(0, 0), (.13, 0), (.14, .05), (.2, .12), (.23, .34), (.215, .35), (.18, .14), (0, .08)], M['white-n'], (x, ty, z), n=40, angle=60, tint=(.80, .84, .80), **near)
    # 左边墙上开一扇圆窗，看得见院子里的竹子
    RX, RY, RR = -13.5, 6.0, 2.95; lathe([(RR + .02, .03), (0, .03)][::-1], M['view'], (RX, RY, WF), (0, 0, 1), 72); lathe([(RR, 0), (RR, .34), (RR + .06, .40), (RR + .30, .40), (RR + .36, .34), (RR + .36, 0)][::-1], M['oak'], (RX, RY, WF), (0, 0, 1), 96, WOOD, 'x', angle=40, tint=(.62, .52, .44))
    for d in (-1.55, 0, 1.55): h = math.sqrt(RR * RR - d * d); oak(RX + d - .045, RX + d + .045, RY - h, RY + h, WF + .1, WF + .2, 'y', .01, 1, 'oak', 'far', tint=(.62, .52, .44)); oak(RX - h, RX + h, RY + d - .035, RY + d + .035, WF + .12, WF + .18, 'x', .01, 1, 'oak', 'far', tint=(.62, .52, .44))
    # 台前两只坐垫
    for x, z, a, sd in ((-2.9, 9.6, 4, 7), (4.0, 9.9, -6, 8)): cushion(5.4, 1.0, 5.4, M['cloth'], Matrix.Translation(P(x, FLOOR + .48, z)) @ rot('y', a), seed=sd, puff=.8)
if BRI:      # 酒窖：两边墙上砌着拱形酒龛；台上一截蜡烛、一瓶一杯
    r_ = random.Random(33)
    for cx in (-13.1, 14.2):
        hw, sp, y0, zf = 2.75, 8.4, FLOOR, WF + 1.55; g_ = 'far'; world_uv(quad((cx - hw, y0, WF + .03), (cx + hw, y0, WF + .03), (cx + hw, sp + hw, WF + .03), (cx - hw, sp + hw, WF + .03), M['dark']).data, 'plaster', 'x')
        for s_ in (-1, 1): a, b = sorted((cx + s_ * hw, cx + s_ * (hw + .95))); world_uv(box(a, b, y0, sp, WF, zf + .1, M['wall'], .03, 1, 'brick', 'x').data, 'brick', 'x', (.13, .37))
        n = 23
        for i in range(n):   # 一圈楔形砖
            a = math.pi * (i + .5) / n; t_ = math.pi * (hw + .05) / n - .05; v = r_.uniform(.74, 1.1); box(cx + hw, cx + hw + .95, sp - t_ / 2, sp + t_ / 2, WF, zf + .1, M['clay'], .03, 1, tint=(.36 * v, .135 * v, .085 * v), turn=rot('z', math.degrees(a)), about=(cx, sp, WF + .5))
        cols = 6; pw = hw * 2 / cols; rows_ = int((sp + hw + 1.6) / pw) + 1; yb = -1.6; inside = lambda x, y, m=.42: abs(x - cx) < hw - m * .9 and (y < sp or (x - cx) ** 2 + (y - sp) ** 2 < (hw - m) ** 2)
        for j in range(rows_ + 1):
            y = yb + j * pw; h = hw if y < sp else math.sqrt(max(0, hw * hw - (y - sp) ** 2)); h > .2 and box(cx - h, cx + h, y - .04, y + .04, WF + .1, zf - .12, M['oak'], .01, 1, WOOD, 'x', tint=(.55, .5, .46))
        for i in range(1, cols): x = cx - hw + i * pw; h = sp + math.sqrt(max(0, hw * hw - (x - cx) ** 2)); box(x - .04, x + .04, yb, h, WF + .1, zf - .12, M['oak'], .01, 1, WOOD, 'y', tint=(.55, .5, .46))
        for i in range(cols):
            for j in range(rows_):
                x, y = cx - hw + (i + .5) * pw, yb + j * pw + .04 + .378
                if inside(x, y) and r_.random() < .88: lying(x, y, zf - .16 + r_.uniform(-.05, .05), GLASSES[r_.randrange(4)], FOILS[r_.randrange(6)])
    bottle(7.75, 0, -1.7, 'bur', GLASSES[1], (.93, .89, .78), FOILS[0], '-n', 32, -12); cup(5.45, 1.45, (.20, .012, .028)); turned([(0, 0), (.115, 0), (.12, .4), (0, .4)], M['clay-n'], (6.55, .12, .75), (1, 0, .35), 20, .02, group='near', tint=(.86, .70, .50))
    KX, KZ = -7.72, -1.9; turned([(0, 0), (.42, 0), (.46, .05), (.44, .09), (.24, .1), (.22, .22), (0, .22)], M['iron-n'], (KX, 0, KZ), n=48, b=.01, group='near'); lathe([(0, .2), (.19, .2), (.2, .5), (.195, 1.62), (.17, 1.70), (.10, 1.66), (0, 1.63)], M['white-n'], (KX, 0, KZ), n=40, angle=60, tint=(.98, .92, .78), **near); rod((KX, 1.6, KZ), (KX, 1.82, KZ), .012, .012, M['dark-n'], 8, .002, **near); lathe([(0, 1.76), (.045, 1.82), (.06, 1.92), (.035, 2.08), (0, 2.22)], M['flame'], (KX, 0, KZ), n=20, angle=80)
if NIG:      # 吧台后面两边的酒架：灯带藏在每层后沿，从瓶子后面照上来；台前两只高脚凳
    r_ = random.Random(17); SPIRIT = (('rum', (.60, .27, .07), (.90, .84, .70)), ('gin', (.72, .80, .82), (.94, .94, .92)), ('rum', (.42, .15, .04), (.10, .10, .10)), ('bdx', (.07, .10, .05), (.92, .88, .78)), ('gin', (.12, .30, .22), (.90, .88, .80)), ('dec', (.66, .34, .10), None), ('gin', (.80, .62, .26), (.20, .12, .10)), ('bur', (.09, .12, .05), (.95, .92, .84)), ('rum', (.70, .38, .12), (.82, .72, .50)), ('gin', (.16, .26, .46), (.92, .92, .92)))
    BARS = ((-16.5, -10.4), (11.1, 18.5))
    for x0, x1 in BARS:
        for j, y in enumerate((.5, 4.55, 8.6)):
            oak(x0, x1, y - .15, y, WF + .14, WF + 1.4, 'x', .025, 2, 'oak', 'far', tint=(1.5, 1.35, 1.2)); box(x0 + .12, x1 - .12, y, y + .05, WF + .18, WF + .24, M['led'], 0, 1); x, k = x0 + .55, r_.randrange(10)
            while x < x1 - .45: q, t, l = SPIRIT[k % 10]; bottle(x, y, WF + .85 + r_.uniform(-.06, .06), q, t, l, r_.choice(FOILS), turn=r_.uniform(-14, 14)); x += .98 + r_.uniform(0, .10) + (.12 if q == 'dec' else 0); k += r_.choice((1, 1, 3, 4))
        oak(x0, x1, 12.45, 12.6, WF + .14, WF + 1.4, 'x', .025, 2, 'oak', 'far', tint=(1.5, 1.35, 1.2))
        for x in (x0 + .1, x1 - .1): rod((x, .2, WF + 1.3), (x, 12.5, WF + 1.3), .045, .045, M['brass'], 12, .004)
    for x, z in ((-9.9, 6.6), (11.0, 6.9)):
        turned([(0, 0), (1.75, 0), (1.8, .05), (1.75, .14), (.3, .24), (0, .24)], M['dark'], (x, FLOOR, z), n=64, b=.03, group='far'); rod((x, FLOOR + .2, z), (x, FLOOR + 7.0, z), .19, .19, M['brass'], 24); tube([(x + 1.5 * math.cos(a), FLOOR + 2.6, z + 1.5 * math.sin(a)) for a in [i / 24 * math.tau for i in range(25)]], .085, M['brass'], 10, 2)
        for i in range(3): a = i * math.tau / 3 + .5; rod((x, FLOOR + 2.6, z), (x + 1.45 * math.cos(a), FLOOR + 2.6, z + 1.45 * math.sin(a)), .06, .06, M['brass'], 10, .004)
        lathe([(0, 0), (1.55, 0), (1.62, .06), (1.62, .16), (0, .16)], M['brass'], (x, FLOOR + 6.95, z), n=64); lathe([(0, 0), (1.66, 0)] + [(1.66 + .16 * math.sin(t), .36 - .36 * math.cos(t)) for t in [i / 10 * math.pi for i in range(1, 10)]] + [(1.6, .72), (1.1, .80), (0, .82)], M['cloth'], (x, FLOOR + 7.1, z), n=72, tex='wool', grain='x', angle=60)
    bottle(7.6, 0, -1.75, 'bdx', GLASSES[0], (.93, .89, .80), FOILS[0], '-n', 32, -10); cup(5.5, 1.45, (.20, .012, .028))
if PAS:      # 甜甜圈花瓶，插三枝郁金香
    VX, VZ, VR, vr = -5.35, -2.25, .52, .25; vt = (.98, .78, .42); lathe([(VR + vr * math.cos(a), vr * math.sin(a)) for a in [i / 28 * math.tau for i in range(29)]], M['white-n'], (VX, VR + vr + .07, VZ), (0, 0, 1), 72, angle=80, tint=vt, **near); turned([(0, 0), (.36, 0), (.33, .10), (0, .12)], M['white-n'], (VX, 0, VZ), n=56, b=.02, group='near', tint=vt); ty = (VR + vr) * 2 + .02; lathe([(.15, 0), (.12, .12), (.13, .26), (.17, .34), (.155, .35), (.115, .27), (.1, .1)], M['white-n'], (VX, ty - .02, VZ), n=48, angle=60, tint=vt, **near); r_ = random.Random(44)
    for bx, by, bz, c in ((-.62, 1.75, .12, (1.25, .62, .50)), (.12, 2.25, -.05, (1.35, .98, .62)), (.72, 1.55, .2, (1.25, .62, .50))):
        a = Vector((VX, ty, VZ)); b = a + Vector((bx, by, bz)); mid = a.lerp(b, .5) + Vector((-bx * .22, .12, 0)); tube([a, mid, b], .026, M['leaf-n'], 10, 10, tint=(.95, 1.05, .8), **near); up_ = (b - mid).normalized()
        for k in range(6):
            az = k * math.tau / 6; sd = Vector((math.cos(az), 0, math.sin(az))); sd = (sd - up_ * sd.dot(up_)).normalized(); tn = up_.cross(sd); rr = .17 if k % 2 else .15
            sheet(lambda u, v, b=b, sd=sd, tn=tn, rr=rr: b + up_ * (.50 * u - .03) + sd * (rr * math.sin(math.pi * min(1, u * .82 + .06)) ** .7) + tn * ((v - .5) * 1.25 * rr * math.sin(math.pi * min(1, u * .93 + .05)) ** .6), 9, 4, M['clay-n'], tint=c, angle=180, flip=True, **near)
        leaf(a.lerp(b, .18) + Vector((0, .0, .02)), Vector((bx * .6 + .15, 1, .25)), r_.uniform(1.0, 1.3), .13, .5, (1, 1.05, .85), m='leaf-n', nu=12, **near)
if WHI:      # 展台上一件石头雕塑：一个扭着的环，接头藏在底下，两头多绕一点叠进去
    ex, ez = 15.3, .5; plate(ex - 1.35, ex + 1.35, ez - 1.35, ez + 1.35, FLOOR, -1.1, M['white'], .02, .02, 2, group='far')
    ring_ = [(ex + (1.32 + .22 * math.cos(2 * a)) * math.cos(a), .92 + (1.32 + .22 * math.cos(2 * a)) * math.sin(a), ez + .42 * math.sin(2 * a + .6)) for a in [(i / 40 - .25) * math.tau for i in range(-1, 42)]]; tube(ring_, .44, M['clay'], 28, 3)
ARCHES = (-13.1, 14.3)
if PAS:      # 两边墙上各一扇拱窗，外面是海；台上一杯橙酒、一碗柠檬
    for cx in ARCHES:
        hw, y0, sp = 2.6, 1.35, 8.3; pr = [(cx + hw, y0), (cx + hw, sp)] + [(cx + hw * math.cos(a), sp + hw * math.sin(a)) for a in [math.pi * i / 32 for i in range(1, 32)]] + [(cx - hw, sp), (cx - hw, y0)]
        for a_, b_ in zip(pr, pr[1:]): q = quad((cx, sp if a_[1] > y0 or b_[1] > y0 else y0, WF + .03), (*a_, WF + .03), (*b_, WF + .03), (cx, sp, WF + .03), M['view'])
        quad((cx, sp, WF + .03), (cx - hw, y0, WF + .03), (cx + hw, y0, WF + .03), (cx, sp, WF + .03), M['view']); C = (0, .30); w_ = .34
        def trim(u, v, pr=pr, cx=cx, sp=sp, w_=w_):
            i = round(u * (len(pr) - 1)); x, y = pr[i]; d = Vector((x - cx, max(0, y - sp))); d = d.normalized() if y > sp else Vector((math.copysign(1, x - cx), 0)); r, z = ((0, 0), (0, .24), (.03, .28), (w_ - .03, .28), (w_, .24), (w_, 0))[round(v * 5)]; return (x + d.x * r, y + d.y * r, WF + z)
        sheet(trim, len(pr) - 1, 5, M['trim'], flip=False, angle=40); box(cx - hw - .55, cx + hw + .55, y0 - .24, y0, WF, WF + .62, M['trim'], .05)
        box(cx - .06, cx + .06, y0, sp + hw - .02, WF + .06, WF + .2, M['trim'], .02, 1)
        for y in (4.7, sp): box(cx - hw, cx + hw, y - .06, y + .06, WF + .06, WF + .2, M['trim'], .02, 1)
    cup(5.35, 1.45, (.98, .36, .05)); lathe([(0, 0), (.42, 0), (.45, .05)] + curve([(.62, .12), (.86, .34), (.98, .66)], 6) + [(.94, .67), (.8, .36), (.5, .17), (0, .14)], M['clay-n'], (9.9, 0, -.9), n=64, angle=60, tint=(.62, .78, .76), **near)
    for x, y, z, a in ((9.55, .46, -.9, 20), (10.15, .47, -.62, 80), (10.1, .46, -1.2, 140), (9.85, .86, -.86, 50)): lathe([(0, -.42), (.05, -.38), (.12, -.33), (.24, -.2), (.29, 0), (.24, .2), (.12, .31), (.04, .35), (0, .36)], M['clay-n'], (x, y, z), (math.cos(math.radians(a)), .1, math.sin(math.radians(a))), 28, angle=80, tint=(1.0, .82, .18), **near)
if WAL:      # 球形台灯，夜里亮着
    BX, BZ, BY, BR = -4.75, -2.15, 1.8, .7; turned([(0, 0), (.46, 0), (.47, .03), (.47, .11), (.44, .14), (.06, .17), (.055, BY - BR - .1), (.2, BY - BR - .06), (.26, BY - BR + .06), (.24, BY - BR + .08), (0, BY - BR + .05)], M['brass-n'], (BX, 0, BZ), n=72, b=.012, group='near')
    lathe([(BR * math.cos(a), BR * math.sin(a)) for a in [-math.pi / 2 + .34 + (math.pi - .34) * i / 60 for i in range(61)]], M['globe'], (BX, BY, BZ), n=80, angle=80)
if NIG:      # 木格栅墙：每根一前两侧三个面，光照按贴着的那块墙取
    id_ = len(PROX); w0 = WALLS[0].data; cs = ((WL, FLOOR, WF), (WR, FLOOR, WF), (WR, CEIL, WF), (WL, CEIL, WF)); PROX.append({0: [tuple(round(v, 3) for v in P(*c)) for c in cs]}); at_ = w0.attributes.new('px', 'INT', 'FACE'); at_.data[0].value = id_ * 3 + 1
    bm = bmesh.new(); L = bm.loops.layers.uv.new('UVMap'); G = bm.loops.layers.uv.new('Light'); C = bm.loops.layers.float_color.new('Col'); x = WL + .06; r_ = random.Random(8)
    while x < WR - .3:
        ou, ov, tn = r_.random(), r_.random(), r_.uniform(.82, 1.12); a, b, zf = x, x + .27, WF + .13
        for ps, ks in ((((a, zf), (b, zf)), (1, 1)), (((b, zf), (b, WF)), (.7, .12)), (((a, WF), (a, zf)), (.12, .7))):
            fa = bm.faces.new([bm.verts.new(P(px, y, pz)) for (px, pz), y in ((ps[0], FLOOR), (ps[1], FLOOR), (ps[1], CEIL), (ps[0], CEIL))])
            for lo, ((px, pz), y), kk in zip(fa.loops, ((ps[0], FLOOR), (ps[1], FLOOR), (ps[1], CEIL), (ps[0], CEIL)), (ks[0], ks[1], ks[1], ks[0])): lo[L].uv = (y / 10 + ou, (px + pz) / 5 + ov); lo[G].uv = (id_ * 3 + min(.9995, max(.0005, (px - WL) / (WR - WL))), min(.9995, max(.0005, (y - FLOOR) / (CEIL - FLOOR)))); lo[C] = (kk * tn, kk * tn, kk * tn, 1)
        x += .4
    me = bpy.data.meshes.new('slats'); bm.to_mesh(me); bm.free(); me.materials.append(M['slat-n']); ob = bpy.data.objects.new('slats', me); bpy.context.collection.objects.link(ob); ob['group'] = 'lp'; me.color_attributes.active_color = me.color_attributes['Col']; bag.append(ob)

# ---------- 窗帘 ----------
def drape(z0, z1, seed, m, x=WL + .95, amp=.26, full=8.0):
    r = random.Random(seed); ph = [r.uniform(0, 6.28) for _ in range(4)]; n = int((z1 - z0) * full)
    def f(u, v):
        z = z0 + (z1 - z0) * u; a = (z1 - z0) * u * 5.4; g = .55 + .45 * v; w = math.sin(a + ph[0] + .7 * math.sin(a * .31 + ph[1])) * amp * (1.15 - .35 * v) + .07 * math.sin(a * 2.1 + ph[2]) * (1 - v); return (x + w + .10 * math.sin(z * .5 + ph[3]) * (1 - v), FLOOR + .06 + (16.9 - FLOOR) * v, z + .10 * math.sin(a * .5 + ph[2]) * (1 - v))
    return sheet(f, n, 16, m, uv=lambda u, v: (u * (z1 - z0), v * 23.4), angle=100)
if not (BRI or TAT):
    drape(.4, 8.2, 1, M['curtain']); drape(12.2, 19.6, 2, M['curtain'])
    rod((WL + .95, 16.98, -.3), (WL + .95, 16.98, 20.3), .1, .1, M['brass'], 14)
    for z in (-.35, 20.35): lathe([(0, -.18), (.12, -.14), (.17, 0), (.12, .14), (0, .18)], M['brass'], (WL + .95, 16.98, z), n=20)

print('物体', len(bag), '面', sum(len(o.data.polygons) for o in bag))
# ---------- 灯：分三次烘焙 ----------
def light(kind, loc, power, size=1, size_y=None, aim=None, col=(1, 1, 1)):
    l = bpy.data.lights.new('l', kind); l.energy = power; l.color = col
    if kind == 'AREA': l.shape = 'RECTANGLE'; l.size = size; l.size_y = size_y
    else: l.shadow_soft_size = size
    o = bpy.data.objects.new('l', l); bpy.context.collection.objects.link(o); o.location = P(*loc)
    if aim: o.rotation_euler = P(*aim).to_track_quat('-Z', 'Z').to_euler()
    return o
# 唱机旁的球灯、桌后那道往上打的灯带，和落地灯算一组
day = [light('AREA', (WL - .25, (Y0 + Y1) / 2, (Z0 + Z1) / 2), 6000, Z1 - Z0, Y1 - Y0, (1, -.18, 0))]
lamp = [light('POINT', (GX, GY - (.1 if NIG or BRI else 0), GZ), 3600 if NIG or BRI else 3000, .5 if NIG or BRI else GR * .95)]
lamp2 = [light('POINT', LAMP2, 1000, .5), light('POINT', (LX, 7.0, LZ), 260, 1.7)]
if WAL: lamp2.append(light('POINT', (BX, BY, BZ), 150, BR * .95))
if NIG:
    lamp2.append(light('AREA', (.35, -.12, WF + .19), 1100, 17, .14, (0, 1, -.04), (1, .93, .84)))
    for x0, x1 in BARS: lamp2 += [light('AREA', ((x0 + x1) / 2, y + .07, WF + .24), 170, x1 - x0 - .4, .1, (0, 1, -.12), (1, .92, .78)) for y in (.5, 4.55, 8.6)]
if WHI: lamp2.append(light('AREA', ((CX0 + CX1) / 2, -TH - .07, WF + .5), 700, CX1 - CX0 - .8, .1, (0, -1, -.35), (1, .95, .88)))
if BRI: lamp2 += [light('POINT', (KX, 2.0, KZ), 90, .12, col=(1, .72, .4))] + [light('AREA', (cx, 11.0, WF + 2.6), 420, 3.4, .3, (0, -1, -.42), (1, .84, .62)) for cx in (-13.1, 14.2)]
if TAT: day.append(light('AREA', (RX, RY, WF + .06), 480, RR * 1.7, RR * 1.7, (0, -.12, 1)))
if PAS: day += [light('AREA', (cx, 6, WF + .05), 1000, 4.8, 9, (0, -.16, 1)) for cx in ARCHES]
def save_light(k, a): np.save(f'{OUT}/{k}.npy', a.astype(np.float16))  # 压成 webp 在 light.py，换参数不用重烤
SETS = {'day': day, 'lamp': lamp, 'floor': lamp2}
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SPP; sc.cycles.max_bounces = 6; sc.cycles.diffuse_bounces = 6; sc.cycles.use_adaptive_sampling = False; sc.cycles.caustics_reflective = sc.cycles.caustics_refractive = False; sc.view_settings.view_transform = 'Standard'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
def only(k):
    for n, ls in SETS.items():
        for l in ls: l.hide_render = n != k
def hide(names, on=True):
    for o in bag:
        if o.data.materials[0].name in names: o.hide_render = on

if os.environ.get('PREVIEW'):
    sc.render.resolution_x, sc.render.resolution_y = (int(v) for v in os.environ.get('SIZE', '960x600').split('x')); sc.cycles.samples = SPP; hide(['proxy', 'curtain', 'paper', 'outside', 'shade', 'globe', 'led', 'view', 'flame'])
    for l in day + lamp + lamp2: l.hide_render = False
    lamp[0].data.energy *= .3
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); cam.data.angle = math.radians(62); sc.collection.objects.link(cam); sc.camera = cam
    for i, (p, t) in enumerate((((1.5, 5.5, 14), (1.5, 0, 0)), ((-6, 7, 2), (10, 0, 22)), ((16, 9, 28), (-12, 0, 2)), ((1.8, -1, 13), (2, -2.5, 0)))):
        if str(i) not in os.environ.get('SHOTS', '0123'): continue
        cam.location = P(*p); cam.rotation_euler = (P(*t) - P(*p)).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f"{os.environ['PREVIEW']}-{i}.png"; bpy.ops.render.render(write_still=True)
    sys.exit()

# 灯笼、灯罩、窗帘自己会发亮，不参加烘焙，单独留一组
glow = [o for o in bag if o.data.materials[0].name in ('curtain', 'paper', 'outside', 'shade', 'globe', 'led', 'view', 'flame')]
lps, near_, far_ = [o for o in bag if o['group'] == 'lp'], [o for o in bag if o['group'] == 'near'], [o for o in bag if o['group'] == 'far' and o not in glow]; lps = join(lps, 'lps'); groups = {'near': join(near_, 'near'), 'far': join(far_, 'far')}; glow = join(glow, 'glow')
bpy.ops.object.select_all(action='DESELECT')
for g in groups.values(): light_uv(g)
# 两组排进同一张图：左右各占一块，按表面积分
area = {k: sum(p.area for p in g.data.polygons) for k, g in groups.items()}; print('面积', area)
bpy.ops.object.select_all(action='DESELECT')
for g in groups.values(): g.select_set(True)
bpy.context.view_layer.objects.active = groups['far']; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.0016, margin_method='FRACTION', rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
os.makedirs(OUT, exist_ok=True)
glow.hide_render = lps.hide_render = True
if os.environ.get('DBG'):
    for n, g in groups.items(): a_ = g.data.attributes['px']; print(n, 'px', [(f.index, a_.data[f.index].value, tuple(round(x, 1) for x in f.normal), tuple(round(x, 1) for x in f.center)) for f in g.data.polygons if a_.data[f.index].value][:9])
    sys.exit()
# 唱片的光照坐标：按代理面排好的位置换算过去，再把代理面删掉
spot = {}
for g in groups.values():
    me = g.data; at_, uv = me.attributes['px'], me.uv_layers['Light']
    for f in me.polygons:
        if at_.data[f.index].value: spot[at_.data[f.index].value - 1] = {tuple(round(v, 3) for v in me.vertices[me.loops[i].vertex_index].co): uv.data[i].uv.copy() for i in f.loop_indices}
for d in lps.data.uv_layers['Light'].data:
    k = int(d.uv.x); s_, t_ = d.uv.x - k, d.uv.y; a, b, c, e = [min(spot[k].items(), key=lambda i: sum((m - n) ** 2 for m, n in zip(i[0], q)))[1] for q in PROX[k // 3][k % 3]]; d.uv = a.lerp(b, s_).lerp(e.lerp(c, s_), t_)
os.makedirs(OUT, exist_ok=True)
for k in () if os.environ.get('KEEP') else SETS:  # KEEP=1：光照用上回烤好的，只重新导出形体（面和光照坐标不能动过）
    only(k); img = bpy.data.images.new(k, RES, RES, float_buffer=True, alpha=True); img.generated_color = (0, 0, 0, 0)
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        nt = m.node_tree; n = nt.nodes.get('bake') or nt.nodes.new('ShaderNodeTexImage'); n.name = 'bake'; n.image = img; nt.nodes.active = n
    sc.render.bake.use_clear = False; sc.render.bake.margin = 1  # 往外只涂 1 个像素：后烤的那组涂多了会盖到先烤的，暗处就冒出亮斑。空白由 light.py 填
    for g, ob in groups.items():
        bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'INDIRECT'} if g == 'near' and k == 'lamp' else {'DIRECT', 'INDIRECT'}, use_clear=False, margin=1)
    a = np.empty(RES * RES * 4, np.float32); img.pixels.foreach_get(a); a = a.reshape(RES, RES, 4)[::-1, :, :3].copy(); save_light(k, denoise(a))
for g in groups.values():
    bm = bmesh.new(); bm.from_mesh(g.data); i = [m.name for m in g.data.materials].index('proxy'); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index == i], context='FACES'); bm.to_mesh(g.data); bm.free(); g.data.attributes.remove(g.data.attributes['px'])
# 墙、地、顶是一块块拼的，边贴着边，压缩坐标后会漏出一丝黑底：每块往外多伸 4 毫米，互相搭住
for g in groups.values():
    names = [m.name for m in g.data.materials]
    for f in g.data.polygons:
        if names[f.material_index] not in ('wall', 'wall-n', 'floor', 'ceil') or f.area < 4: continue
        c = f.center.copy(); vs = [g.data.vertices[i] for i in f.vertices]; big = [max(abs(v.co[a] - c[a]) for v in vs) > .1 for a in range(3)]
        for v in vs: v.co = [v.co[a] + (math.copysign(.04, v.co[a] - c[a]) if big[a] else 0) for a in range(3)]
for o in (*groups.values(), glow, lps): o.select_set(True)
for g in (*groups.values(), lps): g.data.uv_layers.active = g.data.uv_layers['UVMap']; g.data.uv_layers['UVMap'].active_render = True
bpy.ops.export_scene.gltf(filepath=f'{OUT}/room.glb', export_format='GLB', use_selection=True, export_materials='EXPORT', export_image_format='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_normals=True, export_yup=True, export_apply=False)
print('完成', os.path.getsize(f'{OUT}/room.glb') // 1024, 'KB')
import light; light.pack(OUT, day=98.5 if TAT else 99.7)
