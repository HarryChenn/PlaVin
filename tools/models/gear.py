"""每个场景自带的功放和音箱，都照真实型号做，铭牌用开源字体排字，不画标志图形。
用法：python gear.py 字体.ttf 输出目录 套名（oak walnut white night brick tatami pastel）；环境变量 RES、SPP
一套里有 amp（机身）、knob（音量旋钮，网页里会转；B&O 是一格会走的红灯）、speaker（一只，网页摆两次）、cone（跟着低频动的纸盆，有的没有）。
都以自己的底面为 0；功放正面朝 +z，摆在哪儿、线从哪儿走写在 `src/scene/gear.ts`。尺寸照厂家资料，资料没写的细部照型号的样子做，没有对照实物照片。"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

FONT_FILE, OUT, SET = sys.argv[1], sys.argv[2], sys.argv[3]; RES = int(os.environ.get('RES', 1024)); SPP = int(os.environ.get('SPP', 32))
Z, BK = (0, 0, 1), (0, 0, -1); TAU = math.tau; cos, sin = math.cos, math.sin
class Mats(dict):
    def __missing__(s, k): s[k] = mat(k); return s[k]
M = Mats()

# 正对人的面板：先平躺着做，再竖起来。平躺时 (x, 厚度, -高)
def upright(k): moved(k, rot('x', 90))
def front(x0, x1, h0, h1, z0, z1, m, rc=.05, rb=.02, cuts=(), fine=.008, **k): i = len(bag); o = plate(x0, x1, -h1, -h0, z0, z1, M[m], rc, rb, 4, cuts, fine, **k); upright(i); return o
hole = lambda x, h, r, a, b=9, n=96: ccut(x, -h, r, a, b, n)
slot = lambda x0, x1, h0, h1, a, b=9, rc=.02: bcut(x0, x1, -h1, -h0, a, b, rc)
def hexes(x, h, z, r, m='steel'): lathe([(0, 0), (r, 0), (r, r * .35), (r * .8, r * .6), (0, r * .6)], M[m], (x, h, z), Z, 20, **g()); lathe([(0, 0), (r * .5, 0), (0, .001)], M['ink'], (x, h, z + r * .6 + .0006), Z, 6, **g())
ring = lambda pts, m, x, h, z=0, b=.004, n=96, ax=Z: turned(pts, M[m], (x, h, z), ax, n, b)
disc = lambda r, z0, z1, m, x, h, n=48: lathe([(0, z0), (r, z0), (r, z1), (0, z1)], M[m], (x, h, 0), Z, n, **g())
say = lambda t, x, h, z, s, m='ink', al='CENTER', sp=1.05: text(t, x, h, z, s, M[m], 'front', al, space=sp)
mark_ = lambda x0, x1, h0, h1, z, m='ink': front(x0, x1, h0, h1, z, z + .001, m, 0, 0, fine=0)
def ticks(x, h, r0, r1, z, n=11, sweep=270, m='ink', w=.004):
    """旋钮外面一圈刻度"""
    for i in range(n):
        a = math.radians(sweep) * (.5 - i / (n - 1)); k = len(bag); mark_(-w, w, r0, r1, z, m); moved(k, Matrix.Translation(P(x, h, 0)) @ rot('z', math.degrees(a)))
def knob(x, h, z, r, d, m, line='ink', teeth=0, skirt=0, cap=None, part='knob', edge=.02):
    """旋钮：从面板 z 起，高 d。skirt 底下宽出一圈；teeth 滚花；cap 顶面另一种材质；line 指示线"""
    node(part); body = [(0, 0), (r + skirt, 0), (r + skirt, .03), (r, .045)] if skirt else [(0, 0), (r, 0)]
    pts = body + [(r, d - edge), (r - edge, d), (r - edge * 1.6, d - .004), (0, d - .004)]
    (knurled(pts, M[m], (x, h, z), Z, teeth, .006, (.05, d - edge)) if teeth else turned(pts, M[m], (x, h, z), Z, 72, .003))
    if cap: lathe([(0, d - .0035), (r - edge * 1.7, d - .0035), (0, d - .003)], M[cap], (x, h, z), Z, 64, **g())
    if line: k = len(bag); front(-.007, .007, r * .4, r * .93, d - .003, d - .001, line, 0, 0, fine=0); moved(k, Matrix.Translation(P(x, h, z)))
    node('amp')
def feet(xs, zs, y1, r=.12, m='rubber'):
    for x in xs:
        for z in zs: turned([(0, 0), (r * .86, 0), (r, .012), (r, y1 + .004), (0, y1 + .004)], M[m], (x, 0, z), n=36, b=.004)
def post(x, h, z, c):
    """背面的接线柱"""
    turned([(0, 0), (.07, 0), (.07, .02), (.03, .02), (.03, .05), (0, .05)], M['brass'], (x, h, z), BK, 24, .003); knurled([(0, .05), (.05, .05), (.055, .06), (.055, .12), (.045, .13), (0, .13)], M[c], (x, h, z), BK, 18, .005, (.055, .125))
def jack(x, h, z, c):
    turned([(0, 0), (.055, 0), (.055, .012), (.042, .014), (.042, .07), (.028, .07), (.028, .02), (0, .02)], M['brass'], (x, h, z), BK, 20, .002); turned([(.043, .014), (.052, .014), (.052, .026), (.043, .026)], M[c], (x, h, z), BK, 20, .002)
def rear(x0, x1, h0, h1, z, posts, jacks, y=None):
    front(x0, x1, h0, h1, z - .02, z + .02, 'dark', .02, .005); y = y or (h0 + h1) / 2
    for i, x in enumerate(posts): post(x, y, z - .02, 'red' if i % 2 else 'black')
    for x in jacks:
        for k, c in ((.10, 'white'), (-.10, 'red')): jack(x, y + k, z - .02, c)
def driver(x, h, R, r, face, deep, cone='paper', cap='cap', rim='rim', surround='rubber', screws=4, lip=.03, dome=.36, hexm='steel', ribs=0, cup=False):
    """锥盆单元。R 盆架外径，r 纸盆外径，face 面板的 z；纸盆算在 cone 里"""
    node('speaker'); s = r * .13
    turned([(r + s * .9, face - .06), (R, face - .06), (R, face + lip * .6), (R - .01, face + lip), (r + s * 1.35, face + lip), (r + s * 1.05, face + lip * .4), (r + s * .9, face)], M[rim], (x, h, 0), Z, 96, .005)
    for i in range(screws): a = (i + .5) / screws * TAU; q = (R + r + s * 1.35) / 2; hexes(x + cos(a) * q, h + sin(a) * q, face + lip, min(.03, (R - r - s * 1.35) * .3), hexm)
    lathe([(r + s * 1.1, face + lip * .3)] + [(r + s * .5 + cos(t) * s * .55, face + lip * .3 + sin(t) * s * .5) for t in [i / 12 * math.pi for i in range(13)]] + [(r - s * .1, face)], M[surround], (x, h, 0), Z, 96, **g(), angle=60)
    lathe([(0, face - deep - .12), (r * 1.1, face - deep - .12), (r * 1.1, face - deep - .1), (0, face - deep - .1)], M['dark'], (x, h, 0), Z, 40, **g())
    node('cone'); q = r * dome; prof = [(r + .004, face + .002), (r * .93, face - deep * .16), (r * .75, face - deep * .5), (r * .55, face - deep * .8), (q * .98, face - deep)]
    lathe(prof, M[cone], (x, h, 0), Z, 96, **g(), angle=60)
    for i in range(ribs): t = .92 - i * .13; z = face - deep * (1 - (t - dome) / (1 - dome)) ** .9; lathe([(r * t + .008, z + .004), (r * t, z + .012), (r * t - .008, z - .003)], M[cone], (x, h, 0), Z, 96, **g(), angle=70)
    if cup: lathe([(q, face - deep), (q * .8, face - deep - .03), (q * .4, face - deep - .055), (0, face - deep - .06)], M[cap], (x, h, 0), Z, 64, **g(), angle=60)
    else: lathe([(q * 1.04, face - deep + .004)] + [(q * cos(t), face - deep + .01 + q * .42 * sin(t)) for t in [i / 12 * math.pi / 2 for i in range(13)]], M[cap], (x, h, 0), Z, 64, **g(), angle=70)
    node('speaker')
def dome(x, h, R, r, face, plate_='guide', m='dome', horn=.02, screws=4):
    """球顶高音：圆面板、浅浅的波导、丝膜"""
    turned([(r * 1.05, face - .05), (R, face - .05), (R, face + .02), (R - .01, face + .028), (r * 1.9, face + .024), (r * 1.25, face - horn), (r * 1.05, face - horn - .01)], M[plate_], (x, h, 0), Z, 80, .003)
    lathe([(r * 1.2, face - horn - .012), (r * 1.08, face - horn + .008), (r, face - horn)] + [(r * cos(t), face - horn + r * .62 * sin(t)) for t in [i / 12 * math.pi / 2 for i in range(13)]], M[m], (x, h, 0), Z, 56, **g(), angle=70)
    for i in range(screws): a = (i + .5) / screws * TAU; hexes(x + cos(a) * R * .85, h + sin(a) * R * .85, face + .026, .018)
def cabinet(w, h, z0, z1, m, tex=None, cuts=(), y0=0, rc=.03, rb=.02, grain='z'): return front(-w, w, y0, y0 + h, z0, z1, m, rc, rb, cuts, .006, tex=tex, grain=grain)
def terminal(h, z, w=.34, k=.12):
    front(-w, w, h - .3, h + .3, z - .01, z + .02, 'dark', .03, 0, fine=0)
    for x, c in ((-k, 'red'), (k, 'black')): post(x, h, z - .01, c)

# ---------- 客厅：Rega Brio，DALI Oberon 1 浅橡木 ----------
def oak():
    node('amp'); hx, f = 1.08, 1.72   # 216 × 79 × 365 毫米
    vents = [bcut(-.62 + i * .078 - .016, -.62 + i * .078 + .016, z - .3, z + .3, .7, 2, .015) for i in range(17) for z in (-.95, -.15)]
    plate(-hx, hx, -1.88, f - .04, .1, .79, M['shell'], .03, .02, 4, vents, .004); plate(-.7, .7, -1.35, .25, .73, .735, M['dark'], 0, 0, 1, (), 0)
    front(-hx, hx, .1, .79, f - .035, f + .02, 'face', .03, .012, [hole(.72, .45, .235, f - .01), hole(-.86, .45, .062, f - .01, n=40), hole(-.62, .45, .04, f - .01, n=32), slot(-.4, -.2, .41, .49, f - .01, rc=.035)], .005)
    turned([(0, 0), (.055, 0), (.055, .03), (.048, .036), (0, .036)], M['steel'], (-.86, .45, f - .008), Z, 36, .004); ring([(.012, 0), (.036, 0), (.036, .02), (.024, .026), (.014, .02)], 'steel', -.62, .45, f - .008, n=32)
    front(-.392, -.208, .417, .483, f - .01, f + .028, 'steel', .03, .006); lathe([(0, 0), (.014, 0), (.012, .006), (0, .008)], M['led'], (-.86, .56, f + .018), Z, 20, **g())
    for i in range(5): lathe([(0, 0), (.0095, 0), (.008, .005), (0, .006)], M['led' if i == 1 else 'guide'], (-.08 + i * .1, .52, f + .018), Z, 16, **g()); say(str(i + 1), -.08 + i * .1, .455, f + .0208, .036, 'inkl')
    say('rega', .12, .3, f + .0208, .12, 'inkl', sp=1.0); say('Brio', -.86, .3, f + .0208, .05, 'inkl'); knob(.72, .45, f - .008, .225, .2, 'knob', 'inkb', edge=.012)
    feet((-.88, .88), (-1.6, 1.4), .1, .1); rear(-hx + .06, hx - .06, .16, .73, -1.89, (-.86, -.7, -.5, -.34), (-.08, .12, .32, .52), .45); front(.72, .94, .33, .55, -1.92, -1.89, 'black', .01, .006)
    node('speaker'); w, H, D = .81, 2.72, 1.17   # 162 × 274 × 234 毫米
    wy, ty = .98, 2.06; hs = [hole(0, wy, .60, .4), hole(0, ty, .36, .4)]; cabinet(w, H, -D, D - .2, 'wood', 'oak', [*hs, hole(0, 2.1, .2, -2, -D + .12, 48)], .02); front(-w, w, .02, .02 + H, D - .2, D, 'baffle', .03, .025, hs, .008)
    driver(0, wy, .72, .5, D, .26, 'fibre', 'fibre', 'baffle', 'rubber', 4, .022, .4, 'baffle'); node('speaker'); dome(0, ty, .5, .145, D, 'guide', 'dome', .025)
    front(-.13, .13, .16, .225, D - .001, D + .006, 'rim', .01, .003); say('DALI', 0, .192, D + .0068, .05, 'ink', sp=1.2)
    ring([(.15, -.1), (.2, -.01), (.235, .012), (.25, 0), (.2, 0)][::-1], 'rubber', 0, 2.1, -D, n=48, ax=BK); terminal(.75, -D); feet((-.6, .6), (-.9, .9), .02, .07)

# ---------- 书房：Quad 33 前级和 303 后级，AR-3a ----------
def walnut():
    node('amp'); x0, x1, f = -.35, 2.25, .92; c = (x0 + x1) / 2   # 33：258 × 90 × 165 毫米
    plate(x0, x1, -.73, f - .05, .06, .92, M['shell'], .04, .03, 4, (), .006); front(x0, x1, .06, .92, f - .06, f, 'shell', .04, .02, [slot(x0 + .06, x1 - .06, .12, .86, f - .03, rc=.02)], .006)
    kx = x0 + .52; front(x0 + .065, x1 - .065, .125, .855, f - .032, f - .024, 'face', .015, 0, [hole(kx, .57, .16, f - .1)], .004); zf = f - .024
    ring([(.225, 0), (.29, 0), (.29, .02), (.27, .03), (.225, .03)], 'rim', kx, .57, zf); knob(kx, .57, zf, .21, .19, 'knob', 'inkl', teeth=60, cap='rim')
    say('VOLUME', kx, .815, zf + .002, .038, 'ink', sp=1.15)
    # 一排长方按钮：橙黄色的是选音源的
    for i, t in enumerate(('DISC', 'RADIO 1', 'RADIO 2', 'TAPE')): x = kx - .27 + i * .18; front(x - .075, x + .075, .165, .265, zf - .01, zf + .06, 'amber', .012, .01); say(t, x, .295, zf + .002, .022, 'ink')
    for i, t in enumerate(('CANCEL', '10k', '7k', '5k')): x = 1.28 + i * .18; front(x - .075, x + .075, .165, .265, zf - .01, zf + .06, 'ivory', .012, .01); say(t, x, .295, zf + .002, .022, 'ink')
    for x, t in ((1.0, 'BASS'), (1.42, 'TREBLE'), (1.84, 'SLOPE')): knob(x, .6, zf, .125, .15, 'knob', 'inkl', teeth=44, cap='rim', part='amp'); say(t, x, .8, zf + .002, .034, 'ink', sp=1.15); ticks(x, .6, .15, .175, zf + .001, 9, 270, 'ink', .003)
    front(.52, .84, .5, .7, zf - .002, zf + .004, 'amber', .015, .002); say('QUAD', .68, .6, zf + .0055, .085, 'ink', sp=1.1); say('33', .68, .43, zf + .002, .05, 'ink')
    rear(x0 + .1, x1 - .1, .16, .82, -.74, (), (.0, .3, .6, .9, 1.2), .5); feet((x0 + .25, x1 - .25), (-.5, .65), .06, .08)
    # 303：120 × 159 × 324 毫米，正面就是一片竖着的散热片
    a0, a1 = -1.95, -.75; g3 = .9; plate(a0, a1, -2.3, g3 - .16, .07, 1.6, M['shell'], .03, .025, 4, [bcut(a0 + .14 + i * .075 - .014, a0 + .14 + i * .075 + .014, -1.9, .1, 1.5, 3, .012) for i in range(13)], .005)
    for i in range(12): x = a0 + .05 + i * (a1 - a0 - .1) / 11; front(x - .016, x + .016, .1, 1.24, g3 - .2, g3 + .02, 'shell', .006, .005, fine=0)
    front(a0, a1, .07, 1.27, g3 - .2, g3 - .15, 'shell', .01, .004); front(a0, a1, 1.27, 1.6, g3 - .2, g3 + .02, 'shell', .03, .02); front(a0 + .1, a1 - .1, 1.36, 1.5, g3 + .018, g3 + .026, 'face', .01, .002); say('QUAD 303', (a0 + a1) / 2, 1.43, g3 + .0275, .08, 'ink', sp=1.1)
    feet((a0 + .16, a1 - .16), (-2.0, .5), .07, .07); front(a0 + .08, a1 - .08, .2, 1.4, -2.33, -2.29, 'dark', .02, .005)
    for i, q in enumerate((-.35, -.15, .15, .35)): post((a0 + a1) / 2 + q, .5, -2.33, 'red' if i % 2 else 'black')
    node('speaker'); w, H, D = 1.78, 6.35, 1.46; b = .16; st = 2.65   # 356 × 635 × 292 毫米，站在一只胡桃木脚架上
    front(-w, w, st, st + H, -D, D, 'wood', .02, .015, [slot(-w + b, w - b, st + b, st + H - b, D - .3, rc=.01)], .006, tex='walnut', grain='y')
    front(-w + b + .012, w - b - .012, st + b + .012, st + H - b - .012, D - .3, D - .1, 'linen', .05, .035, fine=0, tex='cloth', grain='y')
    front(-w + .32, -w + .86, st + .33, st + .56, D - .101, D - .082, 'brass', .012, .006); say('AR-3a', -w + .59, st + .445, D - .0805, .115, 'ink', sp=1.0)
    terminal(st + 1.0, -D); wb = dict(tex='walnut', group=state['group'])
    for z in (-D + .3, D - .3): box(-w + .12, w - .12, st - .26, st, z - .11, z + .11, M['wood'], .025, 2, grain='x', **wb)
    for x in (-w + .24, w - .24): box(x - .11, x + .11, st - .25, st - .01, -D + .3, D - .3, M['wood'], .02, 2, grain='z', **wb)
    for x in (-1, 1):
        for z in (-1, 1): p0, p1 = Vector((x * (w - .26), st - .1, z * (D - .3))), Vector((x * (w - .04), .32, z * (D - .1))); rod(p0, p1, .16, .105, M['wood'], 24, tex='walnut', grain='y', **g()); rod(p1, p1 + (p1 - p0).normalized() * .32, .107, .09, M['brass'], 24, **g())

# ---------- 画廊：B&O Beomaster 1900，BeoLab 8000 ----------
def white():
    node('amp'); hx, f = 3.1, 1.25   # 620 × 60 × 250 毫米：一片铝板，前沿一道黑色显示带，触摸点是压在铝板里的小圆窝
    dim = [ccut(1.5 + i * .3, .62, .055, .56, 2, 32) for i in range(4)] + [ccut(-2.7 + i * .3, .62, .055, .56, 2, 32) for i in range(5)] + [ccut(-.6 + i * .3, .62, .055, .56, 2, 32) for i in range(3)]
    plate(-hx, hx, -f, f - .02, .06, .5, M['shell'], .03, .015, 4, (), .004); plate(-hx, hx, -f, .02, .5, .6, M['face'], .02, .01, 4, (), .004); plate(-hx, hx, .04, f - .32, .5, .6, M['face'], .02, .01, 4, dim, .006)
    # 显示带往前斜下去
    k = len(bag); plate(-hx, hx, 0, .4, -.03, 0, M['screen'], .01, .004, 2, (), 0); moved(k, Matrix.Translation(P(0, .597, f - .325)) @ rot('x', 24)); q = math.radians(24)
    def lab(t, x, u, s=.05, m='inkl'): k = len(bag); text(t, x, .0012, u, s, M[m], 'top', space=1.05); moved(k, Matrix.Translation(P(0, .597, f - .325)) @ rot('x', 24))
    for i, t in enumerate(('0', '1', '2', '3', '4', '5', '6')): lab(t, 1.48 + i * .19, .27, .055)
    lab('VOLUME', 2.05, .1, .04)   # 音量条在哪头没有资料可查：放在靠唱机、够得着的这头
    for i, t in enumerate(('P1', 'P2', 'P3', 'P4', 'P5')): lab(t, -2.7 + i * .3, .1, .045)
    for i, t in enumerate(('PHONO', 'TAPE', 'OFF')): lab(t, -.6 + i * .3, .1, .04)
    text('BANG & OLUFSEN', -2.94, .6012, -1.05, .075, M['ink'], 'top', 'LEFT', space=1.08); text('BEOMASTER 1900', 2.94, .6012, -1.05, .06, M['ink'], 'top', 'RIGHT', space=1.05); strip(-hx + .05, hx - .05, .6012, -.02, -.012, M['ink'])
    front(-hx + .1, hx - .1, .1, .46, -f - .012, -f + .01, 'dark', .01, .003); feet((-2.8, 2.8), (-1, .8), .06, .12)
    for x in (-1.0, -.6, 1.2, 1.6): jack(x, .28, -f - .012, 'black')
    node('knob'); k = len(bag); plate(1.48 - .045, 1.48 + .045, .335, .365, .001, .004, M['red'], .008, 0, 2, (), 0); moved(k, Matrix.Translation(P(0, .597, f - .325)) @ rot('x', 24))
    node('speaker'); H, r = 13.2, .46   # 170 × 1320 × 170 毫米的底座，一根细柱
    lathe([(0, 0), (.85, 0), (.85, .05), (.83, .075), (.3, .16), (0, .17)], M['base'], (0, 0, 0), n=96, **g(), angle=30); turned([(.2, .15), (.06, .3), (.05, .62), (.2, .82), (.44, .98), (0, .98)][::-1], M['shell'], (0, 0, 0), n=64, b=.02)
    prof = lambda s: [(s * r * cos(a), s * r * sin(a)) for a in [math.radians(35 - 250 * i / 40) for i in range(41)]]   # 后面大半圈是抛光的铝
    o = raw(prism(prof(1), .98, H - .06, .012, 2), 'shellp'); add(o.data.copy(), 'col', M['shell'], None, state['group'], angle=35); bpy.data.objects.remove(o)
    pts = [(-.40, .20), (.40, .20), (.40, .36), (.33, .46), (-.33, .46), (-.40, .36)]; o = raw(prism(pts, 1.0, H - .08, .05, 4, False), 'cloth'); add(o.data.copy(), 'cl', M['grille'], None, state['group'], angle=35); bpy.data.objects.remove(o)
    turned([(0, 0), (r + .004, 0), (r + .004, .045), (r - .02, .06), (0, .06)], M['shell'], (0, H - .06, 0), n=72, b=.01); say('BANG & OLUFSEN', 0, 1.35, .462, .045, 'inkl')
    lathe([(0, 0), (.012, 0), (0, .006)], M['led'], (0, 1.24, .461), Z, 12, **g())

# ---------- 酒吧：McIntosh MA6900，Yamaha NS-10M Studio ----------
def night():
    node('amp'); hx, f, H = 2.22, 1.75, 1.81   # 445 × 181 × 445 毫米
    vents = [bcut(-1.5 + i * .13 - .03, -1.5 + i * .13 + .03, -1.75, -.55, 1.62, 3, .028) for i in range(24)]
    plate(-hx + .06, hx - .06, -2.2, f - .06, .14, 1.72, M['shell'], .03, .02, 4, vents, .004); plate(-1.6, 1.6, -1.8, -.5, 1.6, 1.605, M['dark'], 0, 0, 1, (), 0)
    my, mx = 1.13, 1.02; win = [slot(s * mx - .56, s * mx + .56, my - .32, my + .32, f - .5, rc=.03) for s in (-1, 1)]; hk = [hole(s * 1.78, .5, .1, f - .1, n=40) for s in (-1, 1)]
    front(-hx + .05, hx - .05, .13, H, f - .06, f, 'screen', .03, .008, win + hk, .004)
    for s in (-1, 1): front(min(s * hx, s * (hx - .06)), max(s * hx, s * (hx - .06)), .1, H + .02, f - .1, f + .035, 'rim', .01, .01)   # 两头的铝条
    for s in (-1, 1): front(s * mx - .58, s * mx + .58, my - .34, my + .34, f - .14, f - .12, 'dark', 0, 0, fine=0)
    say('McIntosh', 0, 1.62, f + .0015, .17, 'logo', sp=1.0); say('MA6900', 0, 1.46, f + .0015, .06, 'logo'); say('INTEGRATED AMPLIFIER', 0, 1.38, f + .0015, .035, 'logo', sp=1.15)
    say('INPUT', -1.78, .16, f + .0015, .04, 'logo', sp=1.15); say('VOLUME', 1.78, .16, f + .0015, .04, 'logo', sp=1.15); ticks(1.78, .5, .29, .32, f + .0005, 11, 270, 'logo', .004); ticks(-1.78, .5, .29, .32, f + .0005, 7, 180, 'logo', .004)
    knob(1.78, .5, f - .005, .22, .26, 'knob', 'inkl', cap='rim', skirt=.03); knob(-1.78, .5, f - .005, .22, .26, 'knob', 'inkl', cap='rim', skirt=.03, part='amp')
    for i, t in enumerate(('30', '150', '500', '1.5k', '10k')): x = -.92 + i * .46; knob(x, .56, f - .002, .1, .16, 'knob', 'inkl', cap='rim', part='amp', edge=.012); say(t, x, .4, f + .0015, .036, 'logo'); ticks(x, .56, .118, .136, f + .0005, 7, 270, 'logo', .0025)
    for i in range(6): x = -.95 + i * .38; ring([(0, 0), (.036, 0), (.036, .045), (.03, .052), (0, .052)], 'steel', x, .24, f - .002, n=28)
    feet((-1.8, 1.8), (-1.9, 1.35), .13, .17); rear(-2.0, 2.0, .3, 1.55, -2.21, (-1.7, -1.45, -1.1, -.85), (-.4, -.1, .2, .5, .8, 1.1), .8)
    node('speaker'); w, H, D = 1.075, 3.82, .995   # 215 × 382 × 199 毫米，竖着放
    wy, tx, ty = 1.32, .3, 3.02; hs = [hole(0, wy, .80, .4), hole(tx, ty, .43, .4)]; cabinet(w, H, -D, D - .16, 'shell', None, hs, .02, .015, .012); front(-w, w, .02, .02 + H, D - .16, D, 'shell', .015, .012, hs, .006)
    driver(0, wy, .93, .74, D, .3, 'cone', 'cone', 'frame', 'rubber', 4, .03, .34, 'frame', 0); node('speaker'); dome(tx, ty, .52, .175, D, 'frame', 'dome', .02)
    say('YAMAHA', -.68, 3.5, D + .0008, .085, 'inkl', sp=1.1); say('NS-10M STUDIO', -.62, 3.38, D + .0008, .048, 'inkl', sp=1.05); terminal(1.2, -D); feet((-.8, .8), (-.75, .75), .02, .08)

# ---------- 酒窖：Marantz 2270，JBL L100 Classic（四方格的橙色泡棉面罩） ----------
def brick():
    node('amp'); hx, f, H = 2.2, 1.55, 1.37   # 440 × 137 × 356 毫米
    vents = [bcut(-1.5 + i * .125 - .028, -1.5 + i * .125 + .028, -1.5, .1, 1.28, 3, .026) for i in range(25)]
    plate(-hx, hx, -1.95, f - .08, .09, 1.37, M['wood'], .02, .015, 4, vents, .004, tex='walnut', grain='x'); plate(-1.6, 1.6, -1.55, .15, 1.26, 1.265, M['dark'], 0, 0, 1, (), 0)
    dw = slot(-1.95, 1.18, .84, 1.24, f - .3, rc=.03); wh = slot(1.36, 1.98, .92, 1.16, f - .3, rc=.03); ky = .4; ks = [(-1.93, .13, 'BASS'), (-1.5, .13, 'MID'), (-1.07, .13, 'TREBLE'), (-.6, .13, 'BALANCE'), (.0, .2, 'VOLUME'), (1.72, .17, 'SELECTOR')]
    front(-hx, hx, .07, 1.4, f - .08, f, 'face', .02, .015, [dw, wh] + [hole(x, ky + .06, .06, f - .3, n=32) for x, *_ in ks], .006)
    front(-1.96, 1.19, .83, 1.25, f - .09, f - .075, 'dark', 0, 0, fine=0); front(1.35, 1.99, .91, 1.17, f - .3, f - .29, 'dark', 0, 0, fine=0)
    # 横躺着的调谐轮，只露前面一小截
    o = knurled([(0, -.1), (.36, -.1), (.36, .1), (0, .1)], M['knob'], (1.67, 1.04, f - .31), (0, 1, 0), 70, .012, (-.09, .09))
    say('marantz', -2.06, 1.315, f + .0008, .1, 'ink', 'LEFT', 1.0); say('MODEL 2270 STEREOPHONIC RECEIVER', 1.16, 1.31, f + .0008, .042, 'ink', 'RIGHT', 1.12); say('GYRO-TOUCH TUNING', 1.67, .855, f + .0008, .034, 'ink', sp=1.08)
    for x, r, t in ks:
        say(t, x, .72, f + .0008, .038, 'ink', sp=1.12); ticks(x, ky + .06, r + .035, r + .06, f + .0003, 11, 270, 'ink', .003)
        if t == 'VOLUME': knob(x, ky + .06, f - .002, r, .22, 'knob', 'ink', skirt=.02, cap='face')
        elif r < .15: knob(x, ky + .06, f - .002, r, .12, 'knob', None, part='amp', cap='face'); knob(x, ky + .06, f + .1, r * .7, .13, 'knob', 'ink', part='amp', cap='face')
        else: knob(x, ky + .06, f - .002, r, .2, 'knob', 'ink', skirt=.02, part='amp', cap='face')
    for i, t in enumerate(('TAPE 1', 'TAPE 2', 'MONO', 'LO FILTER', 'HI FILTER', 'LOUDNESS', 'MUTING', 'MAIN', 'REMOTE')): x = .42 + (i % 5) * .24; y = .56 if i < 5 else .27; front(x - .05, x + .05, y - .034, y + .034, f - .004, f + .06, 'knob', .01, .008); say(t, x, y + .07, f + .0008, .023, 'ink')
    for x in (-1.93, 2.0): ring([(.035, 0), (.065, 0), (.065, .012), (.05, .02), (.035, .014)], 'steel', x, .17, f - .002, n=36)
    feet((-1.85, 1.85), (-1.6, 1.2), .09, .14); rear(-2.0, 2.0, .2, 1.2, -1.96, (-1.7, -1.45, -1.1, -.85), (-.4, -.1, .2, .5, .8), .7)
    node('speaker'); w, D = 1.95, 1.86; H = 6.37; b = .1; F0 = 0   # 390 × 637 × 372 毫米，站在橡木桶的盖子上
    front(-w, w, F0, H, -D, D, 'wood', .02, .015, [slot(-w + b, w - b, F0 + b, H - b, D - .16, rc=.01)], .006, tex='walnut', grain='y'); front(-w + b, w - b, F0 + b, H - b, D - .17, D - .155, 'dark', 0, 0, fine=0)
    # 泡棉切成一个个小方块，中间一道道沟
    nx, ny = 11, 19; X0, X1, Y0, Y1 = -w + b + .02, w - b - .02, F0 + b + .02, H - b - .02; ax, ay = (X1 - X0) / nx, (Y1 - Y0) / ny; z0, z1, gp = D - .12, D + .34, .035; bm = bmesh.new()
    front(X0, X1, Y0, Y1, D - .15, z0 + .1, 'foam', .02, .01, fine=0)
    for i in range(nx):
        for j in range(ny):
            cx, cy = X0 + ax * (i + .5), Y0 + ay * (j + .5); r0, r1 = ax / 2 - gp / 2, ax / 2 - gp / 2 - .022; s0, s1 = ay / 2 - gp / 2, ay / 2 - gp / 2 - .022
            e = min(1, min(i, nx - 1 - i) * .5 + .5) * min(1, min(j, ny - 1 - j) * .5 + .5); zz = z1 - (1 - e) * .1
            A = [bm.verts.new(P(cx + p * r0, cy + q * s0, z0)) for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; B = [bm.verts.new(P(cx + p * r0, cy + q * s0, zz - .03)) for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; C = [bm.verts.new(P(cx + p * r1, cy + q * s1, zz)) for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            for U, V in ((A, B), (B, C)):
                for k in range(4): bm.faces.new([U[k], U[(k + 1) % 4], V[(k + 1) % 4], V[k]])
            bm.faces.new(C)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('foam'); bm.to_mesh(me); bm.free(); add(me, 'foam', M['foam'], None, state['group'], angle=20)
    front(-w + b + .12, -w + b + .5, Y0 + .1, Y0 + .27, z1 - .05, z1 + .02, 'amber', .012, .006); say('JBL', -w + b + .31, Y0 + .185, z1 + .0212, .12, 'inkw', sp=1.05); terminal(F0 + 1.43, -D)

# ---------- 和室：Luxman SQ-N150，Rogers LS3/5A ----------
def tatami():
    node('amp'); hx, f = 1.485, 1.2; y1 = .92   # 297 × 188 × 251 毫米
    plate(-hx, hx, -1.3, f - .08, .12, y1, M['shell'], .03, .02, 4, (), .004); my, mw = .6, .4; win = slot(-.52, .52, my - .19, my + .19, f - .3, rc=.03)
    front(-hx, hx, .1, y1 + .02, f - .08, f, 'face', .03, .02, [win] + [hole(x, h, .05, f - .3, n=32) for x, h in ((1.08, .62), (-1.08, .62))], .006); front(-.53, .53, my - .2, my + .2, f - .075, f - .06, 'dark', 0, 0, fine=0)
    knob(1.08, .6, f - .002, .235, .24, 'knob', 'ink', skirt=.012); knob(-1.08, .6, f - .002, .19, .22, 'knob', 'ink', skirt=.012, part='amp'); ticks(1.08, .6, .27, .3, f + .0005, 11, 270); ticks(-1.08, .6, .225, .25, f + .0005, 5, 150)
    say('VOLUME', 1.08, .25, f + .0008, .042, sp=1.15); say('INPUT', -1.08, .25, f + .0008, .042, sp=1.15); say('LUXMAN', 0, .85, f + .0008, .062, sp=1.25); say('SQ-N150', 0, .2, f + .0008, .036, sp=1.15)
    for x, t in ((-.45, 'BASS'), (-.15, 'TREBLE'), (.15, 'BALANCE')): knob(x, .305, f - .002, .055, .1, 'knob', 'ink', part='amp', edge=.008); say(t, x, .215, f + .0008, .022)
    for x in (.38, .5): ring([(0, 0), (.03, 0), (.03, .04), (.024, .046), (0, .046)], 'steel', x, .305, f - .002, n=24)
    turned([(.03, 0), (.06, 0), (.06, .01), (.045, .018), (.03, .012)], M['steel'], (-1.3, .22, f - .002), Z, 28, .002)
    # 机箱顶上：前面一排管子，后面三只变压器罩
    plate(-hx + .02, hx - .02, -1.28, f - .1, y1 - .01, y1 + .015, M['shell'], .03, .008)
    for x, r, h in ((-.98, .115, .62), (-.62, .115, .62), (.62, .115, .62), (.98, .115, .62), (-.2, .105, .46), (.2, .105, .46)):
        z = .32 if h > .5 else .42; turned([(0, 0), (r + .05, 0), (r + .05, .03), (r + .03, .045), (0, .045)], M['ivory'], (x, y1 + .015, z), n=40, b=.004); b0 = y1 + .06
        lathe([(0, 0), (r * .85, 0), (r * .85, .05), (0, .05)], M['dark'], (x, b0, z), n=32, **g()); box(x - r * .45, x + r * .45, b0 + .06, b0 + h * .66, z - r * .28, z + r * .28, M['plate'], .01, 1, group=state['group']); rod((x, b0 + .05, z), (x, b0 + h * .7, z), .012, .012, M['lamp'], 10, .004, **g())
        for y in (b0 + .07, b0 + h * .68): lathe([(0, 0), (r * .8, 0), (r * .8, .008), (0, .008)], M['ivory'], (x, y, z), n=28, **g())
        lathe([(r, .01), (r, h * .72)] + [(r * cos(t), h * .72 + r * .95 * sin(t)) for t in [i / 8 * math.pi / 2 for i in range(1, 8)]] + [(.018, h * .72 + r * .98), (.012, h * .72 + r * 1.2), (0, h * .72 + r * 1.22)], M['clear'], (x, b0, z), n=40, **g(), angle=70)
        lathe([(r * .99 * cos(t), h * .72 + r * .94 * sin(t)) for t in [i / 6 * math.pi / 2 for i in range(3, 7)]], M['getter'], (x, b0, z), n=32, **g(), angle=70)
    for x0, x1, h in ((-1.42, -.56, .86), (-.46, .46, .94), (.56, 1.42, .86)): plate(x0, x1, -1.22, -.3, y1 + .01, y1 + h, M['shell'], .06, .04, 4, (), 0)
    feet((-1.2, 1.2), (-1, .9), .12, .13); rear(-1.35, 1.35, .2, .84, -1.31, (-1.15, -.95, -.7, -.5), (-.1, .15, .4, .65), .52)
    node('speaker'); w, H, D = .95, 3.05, .8; b = .08   # 190 × 305 × 160 毫米，面罩拿掉了
    wy, ty = 1.02, 2.36; hs = [hole(0, wy, .60, .2), hole(0, ty, .28, .2)]
    front(-w, w, .02, .02 + H, -D, D, 'wood', .015, .012, [slot(-w + b, w - b, .02 + b, .02 + H - b, D - .14, rc=.008)] + hs, .005, tex='walnut', grain='y'); zf = D - .13; front(-w + b, w - b, .02 + b, .02 + H - b, zf - .08, zf, 'baffle', .005, 0, hs, .004)
    driver(0, wy, .70, .48, zf, .24, 'cone', 'cone', 'rim', 'rubber', 4, .02, .34, 'steel'); node('speaker'); dome(0, ty, .5, .1, zf, 'rim', 'dome', .015, 0)
    lathe([(.135, zf + .012), (.13, zf + .05), (.1, zf + .085), (.05, zf + .1), (0, zf + .103)], M['mesh'], (0, ty, 0), Z, 40, **g(), angle=80)
    for q in ((-.66, -.5, 1.82, 2.9), (.5, .66, 1.82, 2.9), (-.5, .5, 2.74, 2.9), (-.5, .5, 1.82, 1.94)): front(*q, zf, zf + .06, 'felt', .01, .008, fine=0)   # 高音四周贴的毛毡
    for x in (-w + b + .06, w - b - .06):
        for y in (.24, 1.55, 2.86): hexes(x, y, zf, .02)
    front(-.2, .2, .14, .24, zf, zf + .008, 'rim', .008, .003); say('ROGERS  LS3/5A', 0, .19, zf + .0088, .042, 'ink'); terminal(.8, -D, .3, .1)

# ---------- 海边：Pro-Ject MaiA S3，KEF LS50 Meta ----------
def pastel():
    node('amp'); hx, f = 1.03, .82   # 206 × 36 × 165 毫米
    plate(-hx, hx, -f, f - .05, .06, .42, M['shell'], .025, .015, 4, (), .004); front(-hx, hx, .06, .42, f - .06, f, 'face', .025, .01, [hole(.74, .24, .05, f - .2, n=32), hole(-.88, .24, .05, f - .2, n=32)], .004)
    ring([(0, 0), (.045, 0), (.045, .02), (.038, .026), (0, .026)], 'steel', -.88, .24, f - .004, n=36); knob(.74, .24, f - .002, .135, .17, 'knob', 'ink', edge=.01)
    for i in range(9): lathe([(0, 0), (.009, 0), (0, .004)], M['led' if i == 4 else 'guide'], (-.42 + i * .09, .27, f - .001), Z, 12, **g())
    for x in (-.6, .5): ring([(0, 0), (.03, 0), (.03, .02), (.024, .026), (0, .026)], 'steel', x, .24, f - .003, n=28)
    say('Pro-Ject', -.7, .365, f + .0008, .05, 'ink', sp=1.0); say('MaiA S3', -.06, .17, f + .0008, .042, 'ink'); feet((-.85, .85), (-.6, .6), .06, .08); rear(-.96, .96, .1, .4, -f - .005, (.35, .5, .68, .83), (-.8, -.6, -.4, -.2), .25)
    node('speaker'); w, H, D = 1.0, 3.02, 1.33   # 302 × 200 × 278 毫米，前障板往外鼓
    cabinet(w, H - .02, -D - .05, D - .28, 'shell', None, (), .02, .05, .03); cy, cx = 1.53, 0; bow = lambda x, y: D + .08 - .2 * (x / w) ** 2 - .2 * ((y - H / 2) / (H / 2)) ** 2
    # 鼓面：中间留个圆洞给单元，方框的点往圆上收
    n = 128; R0 = .66; rows = 14
    def pt(i, j):
        a = i / n * TAU; t = j / rows; cxr, cyr = R0 * cos(a), cy + R0 * sin(a); s = 1 / max(abs(cos(a)) / w, abs(sin(a)) / ((H - .02) / 2)); m_ = 8; k = (abs(cos(a) / w) ** m_ + abs(sin(a) / ((H - .02) / 2)) ** m_) ** (-1 / m_); ex, ey = k * cos(a), .02 + (H - .02) / 2 + k * sin(a); x, y = cxr + (ex - cxr) * t, cyr + (ey - cyr) * t; return x, y, bow(x, y)
    sheet(lambda u, v: pt(round(u * n), round(v * rows)), n, rows, M['baffle'], True, group=state['group'], angle=60)
    sheet(lambda u, v: (lambda q: (q[0], q[1], q[2] + (D - .3 - q[2]) * v))(pt(round(u * n), rows)), n, 2, M['baffle'], True, group=state['group'], angle=60)
    z = D + .075; turned([(.52, z - .1), (.67, z - .1), (.67, z + .012), (.655, z + .022), (.62, z + .012), (.6, z - .02), (.52, z - .02)], M['guide'], (0, cy, 0), Z, 128, .004)
    # 同轴单元：外圈有褶的折环，纸盆，正中是高音和它的九片导向叶
    lathe([(.62, z - .015)] + [(.57 + cos(t) * .035, z - .015 + sin(t) * .02) for t in [i / 8 * math.pi for i in range(9)]] + [(.52, z - .02)], M['rubber'], (0, cy, 0), Z, 128, **g(), angle=60); lathe([(0, z - .35), (.6, z - .35), (.6, z - .33), (0, z - .33)], M['dark'], (0, cy, 0), Z, 48, **g())
    node('cone'); lathe([(.53, z - .018), (.47, z - .05), (.36, z - .105), (.24, z - .155)], M['cone'], (0, cy, 0), Z, 128, **g(), angle=60); node('speaker')
    lathe([(.24, z - .16), (.225, z - .135), (.2, z - .155), (.14, z - .175), (.115, z - .19)], M['cone'], (0, cy, 0), Z, 96, **g(), angle=60); lathe([(.115 * cos(t), z - .19 + .075 * sin(t)) for t in [i / 10 * math.pi / 2 for i in range(11)]], M['dome'], (0, cy, 0), Z, 56, **g(), angle=70)
    for i in range(9): a = i / 9 * TAU; k = len(bag); front(-.007, .007, .07, .215, z - .165, z - .105, 'cone', .004, .002, fine=0); moved(k, Matrix.Translation(P(0, cy, 0)) @ rot('z', math.degrees(a)))
    say('KEF', 0, .3, bow(0, .3) + .002, .07, 'ink', sp=1.2); ring([(.1, -.1), (.15, -.01), (.2, .01), (.21, 0), (.16, 0)][::-1], 'rubber', .4, 2.4, -D - .05, n=48, ax=BK); terminal(.7, -D - .05); feet((-.75, .75), (-1.0, .8), .02, .08)

reset(); FONT['f'] = bpy.data.fonts.load(FONT_FILE); globals()[SET]()
finish(OUT, 'hf-' + SET, RES, SPP, lambda n: 'amp' if n in ('amp', 'knob') else 'speaker')
