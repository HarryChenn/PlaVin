"""房间和唱机用的贴图，全部用噪声算出来，不用现成图片。用法：python textures.py 输出目录"""
import sys, os, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter, map_coordinates

out = sys.argv[1]; os.makedirs(out, exist_ok=True)
rs = lambda s: np.random.default_rng(s)

def noise(h, w, sy, sx, seed):
    """四边能接上的平滑噪声，均值 0、标准差 1；sy、sx 是起伏的大小（像素）"""
    n = rs(seed).standard_normal((h, w))
    # 起伏大的在频域里算，直接卷积太慢
    if max(sy, sx) > 40: f = np.fft.rfft2(n); n = np.fft.irfft2(f * np.exp(-2 * (np.pi * sy * np.fft.fftfreq(h))[:, None] ** 2) * np.exp(-2 * (np.pi * sx * np.fft.rfftfreq(w)) ** 2), (h, w))
    else: n = gaussian_filter(n, (sy, sx), mode='wrap')
    return (n - n.mean()) / n.std()

def mix(a, b, k): return a + (b - a) * k[..., None]
hexc = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)], float) / 255
smooth = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def save(name, a, q=86):
    a = np.clip(a, 0, 1); im = Image.fromarray((a * 255 + 0.5).astype(np.uint8)); im.save(f'{out}/{name}.webp', quality=q, method=6); print(name, im.size, os.path.getsize(f'{out}/{name}.webp') // 1024, 'KB', '均色', [round(float(x), 3) for x in np.atleast_1d(a.reshape(-1, a.shape[-1] if a.ndim == 3 else 1).mean(0))])

def board(h, w, seed, light, mid, dark, rings=16, arch=0.0, pores=1.0, bend=1.0, core=.16):
    """一条直纹木板。arch 大于 0 时中间有细长的山形纹，core 越小拉得越长、越不会成圈。左右能接上，上下是板边"""
    y, x = np.mgrid[0:h, 0:w]; v = y / h; R = rs(seed); N = lambda sy, sx, k: noise(h * 3, w, sy, sx, seed + k)[h:h * 2]
    sway = noise(1, w, .01, w * .2, seed + 1)[0][None] * .05 + N(h * .7, w * .13, 2) * .035 + N(h * .22, w * .045, 3) * .008
    q = v + sway * bend
    if arch: c = .5 + .25 * (R.random() - .5); d = core + arch * (.5 + .5 * np.cos(2 * np.pi * (x / w + R.random()))) + noise(1, w, .01, w * .05, seed + 4)[0][None] * .075 * core; q = np.sqrt((q - c) ** 2 + d ** 2)
    r = q * rings; r = r + .35 * np.sin(r * .9 + R.random() * 6) + N(.8, w * .05, 5) * .06; f = r % 1.0; k = np.floor(r).astype(int) % 500; vary = R.random(500)[k]
    early = np.exp(-((f - .10) / .09) ** 2) * (.45 + .75 * vary); late = smooth(f, .45, .97) * (.4 + .6 * vary)
    fine = N(.5, 60, 6) * .55 + N(.9, 170, 7) * .55; p = N(.42, 4.2, 8); lines = smooth(N(.45, 20, 9), 1.4, 2.5)
    pore = np.maximum(smooth(p, .95, 1.9) * np.clip(early * 1.4 + .16, 0, 1) * .85, lines * .5 * np.clip(early + .25, 0, 1)) * pores
    tone = N(h * .5, w * .22, 10)
    a = mix(np.broadcast_to(hexc(light), (h, w, 3)), hexc(mid), np.clip(.36 + .20 * early + .26 * late + .22 * (vary - .5) + .16 * fine + .10 * tone, 0, 1))
    a = mix(a, hexc(dark), np.clip(.07 * early + .05 * late + .58 * pore + .035 * fine, 0, 1))
    # 髓线：直纹板上横着的浅色小斑，侧着光才明显
    ray = smooth(N(.9, 9, 11), 1.6, 2.8) * (.02 if arch else .045); return a * (1 + ray[..., None])

def staves(h, w, seed, cols, widths, archs, rings, pores=1.0, gap=.72, bend=1.0, core=.16):
    """几条板拼成一张，板与板之间一条细缝，每条深浅略有不同"""
    R = rs(seed); e = np.round(np.cumsum([0] + widths) / sum(widths) * h).astype(int); a = np.zeros((h, w, 3))
    for i, (y0, y1) in enumerate(zip(e, e[1:])):
        b = board(y1 - y0, w, seed + 40 * (i + 1), *cols, rings=rings * widths[i], arch=archs[i], pores=pores, bend=bend, core=core); b = np.roll(b, int(R.random() * w), 1); b = b * (.95 + .10 * R.random()) * (1 + (R.random() - .5) * np.array([.02, 0, -.05])); b[0] *= gap; b[-1] *= (1 + gap) / 2; a[y0:y1] = b
    return a

which = sys.argv[2:] or ['spines', 'outside', 'oak', 'floor', 'walnut', 'tiger', 'cloth', 'wool', 'felt', 'rug', 'leaf', 'art', 'halves', 'plaster', 'concrete', 'brush', 'brick', 'tatami', 'terrazzo', 'hammer', 'enso', 'sea', 'garden']
if 'oak' in which: save('oak', staves(1024, 2048, 11, ('#dccbb0', '#cbb594', '#957757'), [13, 17, 12], [0, .26, 0], 1.5, pores=.62, gap=.86), 88)
if 'walnut' in which: save('walnut', staves(1024, 2048, 47, ('#8d6246', '#5f3d29', '#2a1912'), [1], [.085], 50, pores=.8, gap=1, bend=.3, core=.03), 88)
if 'tiger' in which:
    # 四开橡木：深色导管细线，上面斜着爬过一片片发亮的髓斑，老留声机都用它
    H, W = 768, 1536; a = np.concatenate([board(H // 2, W, 300 + i * 9, '#b9854a', '#8f5c2b', '#33190a', rings=15 + i * 3, pores=1.25, bend=.35) * (1 - .05 * i) for i in range(2)])
    y, x = np.mgrid[0:H, 0:W]; sway = noise(H, W, 34, 60, 310) * 9; pick = lambda m, k: map_coordinates(m, [(y + k * x * H / W + sway) % H, x], order=1, mode='grid-wrap')
    f = smooth(pick(noise(H, W, 2.6, 19, 311), 1), .75, 1.5) * smooth(noise(H, W, 40, 70, 312), -.7, .5); f = np.maximum(f, .7 * smooth(pick(noise(H, W, 1.6, 11, 313), 1), 1.35, 2.1)); edge = np.clip(gaussian_filter(f, 2.2, mode='wrap') - f, 0, 1)
    a = mix(a, hexc('#d9a865'), .62 * f) * (1 - .30 * edge[..., None]); save('tiger', a, 86)
if 'floor' in which:
    N, K = 2048, 8; a = np.zeros((N, N, 3)); ph = N // K; g = np.ones((N, N)); R = rs(5)
    for i in range(K):
        plank = lambda k: board(ph, N, 200 + i * 20 + k, '#d8c2a0', '#bb9d78', '#7a5b3e', rings=11 + R.random() * 6, arch=R.choice([0, 0, .16, .3]), pores=.9, bend=.7)
        b = plank(0); cut = int(R.random() * N)
        b2 = plank(10); cut2 = (cut + N // 2 + int((R.random() - .5) * N * .3)) % N; lo, hi = sorted((cut, cut2)); xs = np.arange(N); m = (xs >= lo) & (xs < hi)
        b = b * (.93 + R.random() * .12); b2 = b2 * (.93 + R.random() * .12); b[:, m] = b2[:, m]; a[i * ph:(i + 1) * ph] = b
        for c in (lo, hi): g[i * ph:(i + 1) * ph, [(c + k) % N for k in (-1, 0, 1)]] *= np.array([.75, .35, .8])
        for k, q in ((-1, .82), (0, .38), (1, .85)): g[(i * ph + k) % N] *= q
    save('floor', a * g[..., None], 84)
if 'cloth' in which:
    # 平纹亚麻：经纬交错，粗细不匀
    N = 512; y, x = np.mgrid[0:N, 0:N]; n = 64; tx = x / N * n + noise(N, N, 60, 3, 3) * .10; ty = y / N * n + noise(N, N, 3, 60, 4) * .10
    ov = ((np.floor(tx) + np.floor(ty)) % 2) == 0; fx, fy = tx % 1 - .5, ty % 1 - .5
    warp = np.sqrt(np.clip(1 - (fx * 1.9) ** 2, 0, 1)) * (.72 + .28 * np.cos(fy * np.pi)); weft = np.sqrt(np.clip(1 - (fy * 1.9) ** 2, 0, 1)) * (.72 + .28 * np.cos(fx * np.pi))
    t = np.where(ov, warp, weft); slub = noise(N, N, 1.2, 30, 5) * ~ov + noise(N, N, 30, 1.2, 6) * ov; v = .60 + .36 * t + .045 * slub + .03 * noise(N, N, .7, .7, 7); save('cloth', np.repeat(v[..., None], 3, 2), 82)
if 'wool' in which:
    # 细颗粒：给手提箱的皮面做凹凸
    N = 512; R = rs(9); im = np.zeros((N, N)); y, x = np.mgrid[-9:10, -9:10]
    for j in range(43):
        for i in range(36):
            cx = (i + .5 * (j % 2)) * N / 36 + R.normal(0, 1.5); cy = j * N / 43 + R.normal(0, 1.1); s = 6.2 + R.normal(0, .5); h = R.uniform(.72, 1); d = (x / s / 1.15) ** 2 + (y / s) ** 2; b = h * np.sqrt(np.clip(1 - d, 0, 1)); yy = (np.arange(-9, 10) + int(cy)) % N; xx = (np.arange(-9, 10) + int(cx)) % N; im[np.ix_(yy, xx)] = np.maximum(im[np.ix_(yy, xx)], b)
    v = .62 + .32 * im + .05 * noise(N, N, .6, 2.2, 10) * im + .02 * noise(N, N, 40, 40, 12); save('wool', np.repeat(v[..., None], 3, 2) * np.array([1, .985, .955]), 80)
def strands(N, n, long, thick, seed, turn=None):
    """一层乱铺的短纤维，四边接得上。long 是长短的范围（像素），turn 给定时大致顺着这个方向；返回约 -1..1 的明暗"""
    R = rs(seed); K = int(long[1]); im = np.zeros((N, N)); L = R.uniform(*long, n); a = R.uniform(0, 2 * np.pi, n) if turn is None else R.normal(turn, .5, n); c = R.normal(0, 1.6, n) / long[1]; x = R.uniform(0, N, n); y = R.uniform(0, N, n); g = R.normal(0, 1, n)
    for k in range(K):
        on = k < L; fade = np.sin(np.pi * np.clip((k + .5) / L, 0, 1)) ** .5; x = x + np.cos(a); y = y + np.sin(a); a = a + c
        ix, iy = np.floor(x).astype(int), np.floor(y).astype(int); fx, fy = x - ix, y - iy
        for dx, dy, w in ((0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)), (0, 1, (1 - fx) * fy), (1, 1, fx * fy)): np.add.at(im, ((iy + dy)[on] % N, (ix + dx)[on] % N), (g * w * fade)[on])
    im = gaussian_filter(im, thick, mode='wrap'); return np.clip(im / im.std() / 2.2, -1.6, 1.6)
if 'felt' in which:
    # 毛毡：压实的短羊毛，近看是乱的细丝，远看几乎是一片纯色
    N = 512; v = .80 + .085 * strands(N, 6500, (18, 60), .55, 31) + .045 * strands(N, 2250, (30, 90), 1.3, 32) + .018 * noise(N, N, 9, 9, 33) + .02 * noise(N, N, .6, .6, 34); save('felt', np.repeat(v[..., None], 3, 2) * np.array([1, .995, .98]), 72)
if 'rug' in which:
    # 羊毛地毯：一行行的毛线圈，纱线是拧过的，隔行错开半个
    N, rows, per = 1024, 18, 10; H, W = N / rows, N / per; R = rs(41); y, x = np.mgrid[0:N, 0:N]; im = np.zeros((N, N)); tone = np.ones((N, N)); ply = np.zeros((N, N)); sag = noise(1, N, .01, 60, 42)[0] * 2.2
    for j in range(rows):
        for i in range(-1, per + 1):
            q = rs(1000 + j * 64 + i % per); cx = (i + .5 * (j % 2) + .5) * W + q.normal(0, 4); cy = (j + .5) * H + q.normal(0, 2.2); w = W * q.uniform(.55, .62); h = H * q.uniform(.56, .64); b = q.uniform(.86, 1.04); lean = q.normal(.10, .05)
            ys = np.arange(int(cy - h) - 4, int(cy + h) + 5); xs = np.arange(max(0, int(cx - w) - 2), min(N, int(cx + w) + 3)); 
            if not len(xs): continue
            X = (xs[None] - cx); Y = (ys[:, None] - cy) + sag[xs][None] + lean * X; d = np.abs(X / w) ** 2.4 + np.abs(Y / h) ** 2; z = np.sqrt(np.clip(1 - d, 0, 1)) * (.9 + .1 * b); g = np.ix_(ys % N, xs); up = z > im[g]
            t = np.sin((X * .55 + Y * 1.05) / 4.6 + q.uniform(0, 6)); im[g] = np.where(up, z, im[g]); tone[g] = np.where(up, b, tone[g]); ply[g] = np.where(up, t, ply[g])
    v = (.40 + .47 * im ** .75) * (.35 + .65 * tone) / .95 + (.035 * ply + .055 * strands(N, 15000, (14, 46), .5, 43, .35)) * (.3 + .7 * im) + .02 * noise(N, N, .7, .7, 44); save('rug', np.array(Image.fromarray((np.clip(np.repeat(v[..., None], 3, 2) * np.array([1, .985, .955]), 0, 1) * 255 + .5).astype(np.uint8)).resize((768, 768), Image.LANCZOS)) / 255, 74)
if 'leaf' in which:
    # 橡皮树叶：左边是叶柄、右边是叶尖，中间一条浅色主脉，侧脉细而密、快到边时连成一条
    H, W, K = 256, 512, 3; y, x = np.mgrid[0:H * K, 0:W * K]; u = x / (W * K); q = y / (H * K) * 2 - 1; a = np.abs(q)
    along = u - .20 * a ** .85 - .05 * a ** 3 + .004 * noise(H * K, W * K, 40, 60, 61); f = (along * 30 + (q > 0) * .45) % 1; near = np.minimum(f, 1 - f); side = np.exp(-(near / .085) ** 2) * smooth(a, .015, .10) * (1 - smooth(a, .80, .90)); weak = np.exp(-(np.abs(f - .5) / .07) ** 2) * smooth(a, .02, .2) * (1 - smooth(a, .7, .88))
    rib = np.exp(-(a / (.040 * (1 - .72 * u) + .004)) ** 2); hem = np.exp(-((a - .885) / .012) ** 2); edge = smooth(a, .955, 1)
    body = .70 + .05 * noise(H * K, W * K, 26, 40, 62) * .6 + .022 * noise(H * K, W * K, 5, 5, 63) + .05 * np.exp(-(a / .22) ** 2) - .03 * smooth(a, .5, 1)
    v = body + .075 * side + .03 * weak + .03 * hem; c = v[..., None] * np.array([.96, 1, .92]); c = mix(c, np.array([.98, 1.0, .74]), np.clip(rib * .92, 0, 1)); c = mix(c, np.array([.90, .92, .62]), edge * .45)
    save('leaf', c.reshape(H, K, W, K, 3).mean((1, 3)), 84)
if 'brush' in which:
    # 拉丝：一条条细线，给金属的粗糙度用
    v = .5 + .045 * noise(512, 512, .5, 200, 21) + .02 * noise(512, 512, .5, 40, 22) + .03 * noise(512, 512, 2.5, 300, 23); save('brush', np.repeat(v[..., None], 3, 2), 78)
if 'art' in which:
    # 墙上的画，原创：几块圆和半圆，像唱片压在一起
    S = 4; W, H = 1024 * S, 720 * S; im = Image.new('RGB', (W, H), '#efe8da'); d = ImageDraw.Draw(im); s = lambda *a: [v * S for v in a]
    d.ellipse(s(110, 130, 570, 590), fill='#1f2426'); d.pieslice(s(396, 130, 856, 590), -90, 90, fill='#c8823c'); d.pieslice(s(396, 130, 856, 590), 90, 270, fill='#8f9a86'); d.ellipse(s(300, 320, 380, 400), fill='#efe8da')
    for r in range(70, 226, 12): d.ellipse(s(340 - r, 360 - r, 340 + r, 360 + r), outline='#34393b', width=S)
    d.rectangle(s(110, 618, 856, 624), fill='#1f2426'); d.ellipse(s(812, 84, 924, 196), fill='#b9502f')
    im = im.resize((1024, 720), Image.LANCZOS); a = np.asarray(im, float) / 255; a = a * (1 + .018 * noise(720, 1024, .8, .8, 31) + .015 * noise(720, 1024, 5, 5, 32))[..., None]; save('art', a, 84)

if 'halves' in which:
    # 另一张画，原创：一张唱片横着切开，上下两半错开
    S = 4; W, H = 1024 * S, 720 * S; im = Image.new('RGB', (W, H), '#e6dbc6'); d = ImageDraw.Draw(im); s = lambda *a: [v * S for v in a]
    d.pieslice(s(150, 110, 650, 610), 180, 360, fill='#24352d'); d.pieslice(s(374, 110, 874, 610), 0, 180, fill='#b8692f')
    for r in range(96, 240, 13): d.arc(s(400 - r, 360 - r, 400 + r, 360 + r), 180, 360, fill='#33483e', width=S); d.arc(s(624 - r, 360 - r, 624 + r, 360 + r), 0, 180, fill='#c67a40', width=S)
    d.pieslice(s(340, 300, 460, 420), 180, 360, fill='#e6dbc6'); d.pieslice(s(564, 300, 684, 420), 0, 180, fill='#e6dbc6')
    a = np.asarray(im.resize((1024, 720), Image.LANCZOS), float) / 255; a = a * (1 + .02 * noise(720, 1024, .8, .8, 35) + .016 * noise(720, 1024, 5, 5, 36))[..., None]; save('halves', a, 84)
if 'plaster' in which:
    # 抹灰墙：刮板留下的很淡的云纹。只管深浅，颜色由材质给
    N = 1024; v = .955 + .011 * noise(N, N, 70, 110, 51) + .008 * noise(N, N, 16, 40, 52) + .006 * noise(N, N, 3, 7, 53) + .006 * noise(N, N, .7, .7, 54); save('plaster', np.repeat(v[..., None], 3, 2), 70)
if 'concrete' in which:
    # 磨平的水泥：大块云纹、细砂、零星小气孔
    N = 1024; c = noise(N, N, 60, 80, 55) * .6 + noise(N, N, 18, 24, 56) * .4; v = .88 + .035 * c + .012 * noise(N, N, 5, 5, 57) + .016 * noise(N, N, .7, .7, 58); v = v - .22 * smooth(noise(N, N, 1.6, 1.6, 59), 3.1, 3.7); save('concrete', np.repeat(v[..., None], 3, 2) * np.array([1, .995, .985]), 76)
if 'brick' in which:
    # 清水红砖墙：一顺一错，灰缝凹下去。每块砖的深浅、缺角、烧花都不一样；光从左上来，砖沿有一丝亮、一丝影
    W, H, NX, NY = 1792, 1280, 8, 16; bw, bh = W / NX, H / NY; y, x = np.mgrid[0:H, 0:W].astype(float); R = rs(91); wob = noise(H, W, 5, 7, 92) * .9 + noise(H, W, 1.4, 1.6, 93) * .55
    row = np.floor(y / bh).astype(int); xx = (x + (row % 2) * bw / 2) % W; col = np.floor(xx / bw).astype(int); id_ = row * NX + col; n = NX * NY; pick = lambda a: a[id_]
    fx, fy = xx % bw, y % bh; jx, jy = R.normal(0, 1.1, n), R.normal(0, 1.0, n); ex = np.minimum(fx - 5.2 - pick(jx), bw - 5.2 + pick(jx) - fx); ey = np.minimum(fy - 5.0 - pick(jy), bh - 5.0 + pick(jy) - fy)
    q = 5.5; d = np.where((ex < q) & (ey < q), q - np.hypot(np.clip(q - ex, 0, None), np.clip(q - ey, 0, None)), np.minimum(ex, ey)) + wob * 1.5; on = smooth(d, -.6, 1.6)
    base = np.array([hexc(c) for c in ('#a4583f', '#9a4f39', '#b0664a', '#8c4736', '#a65f49', '#7c4034', '#b57355', '#94503f')]); c = base[R.integers(0, len(base), n)] * R.uniform(.88, 1.10, n)[:, None]; brick = c[id_]
    cloud = noise(H, W, 14, 26, 94) * .055 + noise(H, W, 3, 4, 95) * .05 + noise(H, W, .8, .8, 96) * .045; brick = brick * (1 + cloud[..., None]); burnt = smooth(noise(H, W, 20, 40, 97) + R.normal(0, .7, n)[id_], 1.5, 2.6); brick = mix(brick, hexc('#4e322b'), burnt * .55); lime = smooth(noise(H, W, 9, 13, 98), 1.7, 2.9); brick = mix(brick, hexc('#d9c4b2'), lime * .34); pit = smooth(noise(H, W, 1.1, 1.3, 99), 2.3, 3.1); brick = brick * (1 - .42 * pit[..., None])
    mortar = hexc('#b7aa9a') * (1 + (noise(H, W, 1, 1, 100) * .06 + noise(H, W, 10, 14, 101) * .05))[..., None]; a = mix(mortar * .82, brick, on); hgt = gaussian_filter(on, 1.6, mode='wrap'); gy, gx = np.gradient(hgt); a = a * (1 + np.clip((gy * 1.5 + gx * .8), -.34, .22))[..., None]; shade = gaussian_filter(np.roll(on, 3, 0), 2.4, mode='wrap') * (1 - on); a = a * (1 - .22 * shade[..., None]); g = a.mean(-1, keepdims=True); save('brick', (g + (a - g) * .68) * np.array([.96, .98, 1.0]), 70)
if 'tatami' in which:
    # 灯心草席：草茎顺着长边走，棉线每隔一指宽压一道，压着的地方一鼓一凹
    H, W = 768, 768; y, x = np.mgrid[0:H, 0:W].astype(float); n, m = 96, 18; R = rs(111); f = y / H * n; k = np.floor(f).astype(int) % n; r = f % 1 - .5; g = x / W * m; t = (g + .5 * (k % 2)) % 1
    body = np.sqrt(np.clip(1 - (r * 1.95) ** 2, 0, 1)); puff = .80 + .20 * np.sin(np.pi * t) ** .6; tone = R.normal(0, .045, n)[k] + noise(H, W, .7, 90, 112) * .035 + noise(H, W, 60, 80, 113) * .02 + noise(H, W, .8, 5, 114) * .02
    v = (.60 + .40 * body) * puff * (1 + tone); hue = np.clip(.5 + R.normal(0, .5, n)[k] * .5 + noise(H, W, 30, 60, 115) * .16, 0, 1); save('tatami', mix(np.broadcast_to(hexc('#d9cf9c'), (H, W, 3)), hexc('#cdb985'), hue) * v[..., None] * 1.06, 72)
if 'terrazzo' in which:
    # 水磨石：白水泥里大大小小的石子，磨平了，边是碎的
    from scipy.spatial import cKDTree
    N = 1280; R = rs(121); y, x = np.mgrid[0:N, 0:N].astype(float); w = np.stack([noise(N, N, 6, 6, 122) * 3.2 + noise(N, N, 1.6, 1.6, 123) * .9, noise(N, N, 6, 6, 124) * 3.2 + noise(N, N, 1.6, 1.6, 125) * .9], -1); a = np.broadcast_to(hexc('#efe8de'), (N, N, 3)) * (1 + (noise(N, N, 40, 50, 126) * .012 + noise(N, N, .8, .8, 127) * .018))[..., None]
    chips = [hexc(c) for c in ('#d98f72', '#8fa58d', '#e0b565', '#5d6b6a', '#c9b9a6', '#b8604a', '#fbf7ef', '#a7b7b9')]
    for i, (cnt, lo, hi, share) in enumerate(((190, .30, .47, .62), (900, .26, .46, .50), (4200, .24, .44, .42))):
        p = R.uniform(0, N, (cnt, 2)); T = cKDTree(p, boxsize=N); q = (np.stack([y, x], -1) + w * (1 if i < 2 else .5)) % N; d, k = T.query(q.reshape(-1, 2), k=2, workers=-1); d = d.reshape(N, N, 2); k = k[:, 0].reshape(N, N); gap = d[..., 1] - d[..., 0]; keep = R.random(cnt) < share; cell = N / math.sqrt(cnt); inn = smooth(gap - R.uniform(lo, hi, cnt)[k] * cell * .55, -.6, 1.4) * keep[k]; col = np.array([chips[j] for j in R.choice(len(chips), cnt, p=[.17, .16, .13, .10, .16, .09, .10, .09])]) * R.uniform(.9, 1.08, cnt)[:, None]
        c = col[k] * (1 + noise(N, N, 3, 9, 130 + i) * .045 + noise(N, N, .8, .8, 133 + i) * .02)[..., None]; a = mix(a, c, inn); a = a * (1 - .10 * (np.exp(-((gap - R.uniform(lo, hi, cnt)[k] * cell * .55) / 1.4) ** 2) * keep[k])[..., None])
    g = a.mean(-1, keepdims=True); save('terrazzo', g + (a - g) * .80, 76)
if 'hammer' in which:
    # 锤纹漆：漆面收缩成一粒粒圆鼓包，中间高、边上一圈细沟。只当凹凸用
    from scipy.spatial import cKDTree
    N, K = 512, 30; R = rs(141); g_ = np.stack(np.meshgrid(np.arange(K), np.arange(K), indexing='ij'), -1).reshape(-1, 2) + .5; p = ((g_ + R.normal(0, .27, g_.shape)) * N / K) % N; y, x = np.mgrid[0:N, 0:N].astype(float); d, _ = cKDTree(p, boxsize=N).query(np.stack([y, x], -1).reshape(-1, 2), k=2); d = d.reshape(N, N, 2); v = smooth(d[..., 1] - d[..., 0], 0, 9.5); v = gaussian_filter(v, 1.1, mode='wrap') * .8 + .1; save('hammer', np.repeat(v[..., None], 3, 2), 72)
if 'enso' in which:
    # 墙上的画，原创：一笔墨圈，唱片一样转一圈，收笔处飞白
    W, H = 1024, 720; y, x = np.mgrid[0:H, 0:W].astype(float); cx, cy, r0 = 512, 366, 214; ang = np.arctan2(y - cy, x - cx); rad = np.hypot(x - cx, y - cy); start = 2.15; t = ((ang - start) % (2 * np.pi)) / (2 * np.pi); R = rs(151)
    rr = r0 + 13 * np.sin(t * 5.3 + .4) - 24 * t; half = 40 * np.clip(t / .03, 0, 1) ** .45 * (1 - .46 * t) * (1 - .22 * np.sin(t * 9)) ; u = (rad - rr) / half; hair = np.interp((u + 1) * 60, np.arange(122), gaussian_filter(R.standard_normal(122), .8)) ; dry = smooth(t, .42, .97); streak = smooth(hair + noise(H, W, 9, 9, 152) * .35, -1.25 + 2.5 * dry, -.75 + 2.7 * dry); edge = 1 - smooth(np.abs(u) + noise(H, W, 2.2, 2.2, 153) * .025, .93, 1.02); ink = edge * streak * (1 - smooth(t, .975, .995)) * (.90 + .06 * noise(H, W, 16, 16, 154))
    paper = np.broadcast_to(hexc('#ece3d0'), (H, W, 3)) * (1 + noise(H, W, .8, .8, 155) * .014 + noise(H, W, 1, 14, 156) * .013 + noise(H, W, 40, 60, 157) * .012)[..., None]; a = mix(paper, hexc('#1d1b1a'), np.clip(ink, 0, 1)); d = (np.abs(x - 760) < 19) & (np.abs(y - 566) < 19); d2 = (np.hypot(x - 760, y - 566) < 9.5); a[d & ~d2] = hexc('#a63a28') * .98; save('enso', a, 82)
if 'spines' in which:
    # 唱片柜里的书脊：64 条，名字都是编的
    from PIL import ImageFont
    R = rs(77); W, H, K = 1024, 512, 64; im = Image.new('RGB', (H * 2, W * 2)); d = ImageDraw.Draw(im); w = W * 2 // K
    pal = ['#e9e4d8', '#f3efe6', '#ddd3c0', '#1d2022', '#26292b', '#15181c', '#2f3b46', '#6d2f25', '#9b3a2a', '#c58a3f', '#5b6b52', '#8b9a86', '#3d5566', '#7c8fa0', '#b7a78e', '#4a3a30', '#d8c6a0', '#ece9e2', '#343434', '#a35d3a']
    A = 'LATE NORTH BLUE QUIET PAPER GLASS SUNDAY HARBOUR ELECTRIC SLOW MORNING HIDDEN SILVER DISTANT GOLDEN MIDNIGHT OPEN SECOND'.split(); B = 'ROOMS TIDE GARDEN SIGNALS LETTERS STATION WEATHER COLOURS STAIRS AVENUE THEORY WINDOWS MOTION DREAMS STREETS ORCHARD'.split(); C = 'THE ARCADES;MARLOW & SONS;IDA FENN;OSLO TRIO;PALE HORIZON;J. WINTER;THE LOW SUNS;VERA LANE;KITE CLUB;NILS ARNO;TWO RIVERS;ANNA MOORE QUARTET'.split(';')
    for i in range(K):
        bg = pal[R.integers(len(pal))]; dark = hexc(bg).mean() < .5; y = i * w; d.rectangle([0, y, H * 2, y + w], fill=bg); ink = ['#efe9dc', '#e0b563', '#d9d9d6'][R.integers(3)] if dark else ['#1b1c1d', '#8a2f22', '#27425a'][R.integers(3)]
        f = ImageFont.load_default(int(R.integers(17, 23))); x = 40 + int(R.integers(0, 60)); t = f'{A[R.integers(len(A))]} {B[R.integers(len(B))]}'; c = C[R.integers(len(C))]
        if R.random() < .3: d.rectangle([H * 2 - 90, y, H * 2, y + w], fill=pal[R.integers(len(pal))])
        d.text((x, y + w / 2), c if R.random() < .5 else t, fill=ink, font=f, anchor='lm'); d.text((x + 420, y + w / 2), t, fill=ink, font=ImageFont.load_default(16), anchor='lm'); d.text((H * 2 - 30, y + w / 2), f'{A[R.integers(18)][:2]} {R.integers(100, 9999)}', fill=ink, font=ImageFont.load_default(14), anchor='rm')
    a = np.asarray(im.rotate(90, expand=True).resize((W, H), Image.LANCZOS), float) / 255; e = np.abs((np.arange(W) % (W // K) + .5) / (W // K) - .5) * 2; save('spines', a * (1 - .45 * smooth(e, .6, 1))[None, :, None], 84)
if 'outside' in which:
    # 窗外：站在三楼往街对面看，20 米外的楼和行道树，20 像素一米，左右能接上。上面三分之二是白天，下面三分之一是夜里哪些窗亮着
    K, W, H = 2, 1024, 512; R = rs(77); hor = 330; Y, X = np.mgrid[0:H * K, 0:W * K] / K
    a = mix(np.broadcast_to(hexc('#c9d8e6'), (H * K, W * K, 3)), hexc('#f3efe6'), smooth(Y, 0, hor)); cl = noise(H * K, W * K, 26, 120, 5) * .7 + noise(H * K, W * K, 9, 34, 6) * .4; a = mix(a, hexc('#ffffff'), smooth(cl, .2, 1.7) * .55 * smooth(Y, 330, 120))
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)); d = ImageDraw.Draw(im); lit = Image.new('L', im.size); dl = ImageDraw.Draw(lit)
    def rect(x0, y0, x1, y1, c, dr=d):
        for o in (-W, 0, W): dr.rectangle([(x0 + o) * K, y0 * K, (x1 + o) * K, y1 * K], fill=c)
    tone = lambda c, k: tuple(int(max(0, min(255, v * 255 * k))) for v in hexc(c))
    # 远处的屋顶，雾蒙蒙的
    x = 0
    while x < W: w = R.integers(26, 90); h = R.integers(20, 74); rect(x, hor - h, x + w, H, tone('#cfd0cc', .96 + .06 * R.random())); x += w
    # 街对面三栋楼：墙、檐口、一层层的窗
    for x0, w, fl, wall, ww, gap in ((40, 268, 6, '#d8c8b0', 23, 21), (330, 206, 5, '#b98d74', 22, 19), (560, 300, 6, '#d5d3cb', 27, 22), (884, 150, 4, '#c7ad8c', 22, 20)):
        top = hor + 178 - fl * 58; rect(x0, top, x0 + w, H, tone(wall, 1)); rect(x0 - 5, top - 7, x0 + w + 5, top, tone(wall, .9)); rect(x0 - 3, top, x0 + w + 3, top + 3, tone(wall, .72)); n = int((w - gap) // (ww + gap)); m = (w - n * ww - (n - 1) * gap) / 2
        rect(x0 + w - 5, top, x0 + w, H, tone(wall, .86))
        for f in range(fl + 1):
            y = top + 17 + f * 58; rect(x0, y + 46, x0 + w, y + 48, tone(wall, .92))
            for i in range(n):
                xx = x0 + m + i * (ww + gap); rect(xx - 2, y - 2, xx + ww + 2, y + 37, tone(wall, 1.12)); rect(xx, y, xx + ww, y + 34, tone('#6f7d86', .8 + .5 * R.random())); rect(xx - 3, y + 36, xx + ww + 3, y + 39, tone(wall, .8))
                if R.random() < .6: rect(xx, y, xx + ww * (.2 + .25 * R.random()), y + 34, tone('#e9e4d8', .85))
                rect(xx + ww / 2 - .8, y, xx + ww / 2 + .8, y + 34, tone('#efebe2', 1)); rect(xx, y + 11, xx + ww, y + 12.4, tone('#efebe2', 1))
                if R.random() < .3: rect(xx, y, xx + ww, y + 34, int(110 + 145 * R.random()), dl); rect(xx + ww / 2 - .8, y, xx + ww / 2 + .8, y + 34, 0, dl)
    a = np.asarray(im, float) / 255; L = np.asarray(lit, float) / 255
    # 行道树：一团团叶子叠出来的树冠，左上受光
    puff = noise(H * K, W * K, 5 * K, 6 * K, 61) * .6 + noise(H * K, W * K, 2 * K, 2.4 * K, 62) * .45; big = noise(H * K, W * K, 13 * K, 15 * K, 63)
    for cx, cy, r, g in ((20, 372, 74, .92), (182, 398, 82, 1.06), (330, 352, 88, .96), (500, 404, 78, 1.1), (640, 380, 86, .9), (800, 410, 80, 1.04), (930, 358, 80, 1)):
        dx = (X - cx + W / 2) % W - W / 2; dy = Y - cy; q = np.hypot(dx, dy * np.where(dy < 0, .92, .7)) / r + big * .075 + puff * .05; m = smooth(-q, -1.03, -.95); m *= 1 - smooth(puff, 1.0, 1.7) * smooth(q, .6, .95) * .85
        lum = np.clip(.52 - dx / r * .16 - dy / r * .30 + puff * .17 + big * .10, 0, 1); c = mix(np.broadcast_to(hexc('#3f5136'), a.shape), hexc('#7d8f58'), smooth(lum, .12, .62)); c = mix(c, hexc('#c3c98c'), smooth(lum, .6, 1.0) * .8); a = mix(a, c * g, m); L = L * (1 - m)
    small = lambda z, h: np.asarray(Image.fromarray((np.clip(z, 0, 1) * 255).astype(np.uint8)).resize((W, h), Image.LANCZOS), float) / 255
    # 眼睛对着唱机，窗外略虚
    soft = lambda z, s: gaussian_filter(z, (s, s, 0)[:z.ndim], mode=('nearest', 'wrap', 'nearest')[:z.ndim]); day = small(soft(a, 2.6 * K), H); on = small(soft(L, 2.2 * K), H // 2)
    save('outside', np.vstack([day, np.repeat(on[..., None], 3, 2)]), 84)
# 另外两种窗外，排法和 outside 一样：上面三分之二白天、下面三分之一夜里的亮光，第 330 行是和眼睛一样高的地方，左右能接上
if 'sea' in which:
    W, H, hor = 1024, 512, 330; Y, X = np.mgrid[0:H, 0:W].astype(float); a = mix(np.broadcast_to(hexc('#7fb2d8'), (H, W, 3)), hexc('#dcebf0'), smooth(Y, 60, hor)); a = mix(a, hexc('#fbeede'), smooth(Y, hor - 70, hor) * .55)
    cl = noise(H, W, 7, 60, 5) * .6 + noise(H, W, 3, 22, 6) * .35 + noise(H, W, 18, 130, 7) * .5; a = mix(a, hexc('#ffffff'), smooth(cl, .3, 2.3) * .7 * smooth(Y, 60, 150) * smooth(Y, hor - 6, hor - 60))
    far = noise(1, W, .01, 40, 8)[0] * 5 + noise(1, W, .01, 11, 9)[0] * 1.6; isl = np.clip(far + 1.5 - np.abs((X[0] - 700 + W / 2) % W - W / 2) * .045 + 5, 0, None); a = mix(a, hexc('#9fb7c4'), smooth(Y, 0, 1) * (Y > hor - isl[None]) * (Y <= hor) * .8)   # 远处一座淡淡的岛
    d = np.clip((Y - hor) / (H - hor), 0, 1); sea = mix(mix(np.broadcast_to(hexc('#5f9fbd'), a.shape), hexc('#2f86a3'), smooth(d, 0, .35)), hexc('#48aeb4'), smooth(d, .45, 1)); wav = np.zeros((H, W))
    for y0, y1, sy, sx, sd in ((0, .08, .5, 5, 11), (.08, .25, .9, 10, 12), (.25, .55, 1.6, 18, 13), (.55, 1.01, 2.6, 30, 14)): m = smooth(d, y0 - .03, y0 + .03) * (1 - smooth(d, y1 - .03, y1 + .03)); wav += noise(H, W, sy, sx, sd) * m
    sea = sea * (1 + .10 * wav[..., None]); glit = np.exp(-(((X - 330 + W / 2) % W - W / 2) / (46 + 190 * d)) ** 2); sea = mix(sea, hexc('#fff6e2'), smooth(wav, .7, 1.8) * (glit * .95 + .10)); foam = smooth(noise(H, W, 1.2, 26, 15) + noise(H, W, 4, 60, 16) * .5, 1.5, 2.4) * smooth(d, .3, .9); sea = mix(sea, hexc('#f4fbfa'), foam * .75)
    a = np.where((Y > hor)[..., None], sea, a); a = gaussian_filter(a, (1.1, 1.5, 0), mode=('nearest', 'wrap', 'nearest'))
    n = np.zeros((H // 2, W)); y2, x2 = np.mgrid[0:H // 2, 0:W].astype(float); h2 = hor / 2; w2 = noise(H // 2, W, .8, 9, 21); q = np.clip((y2 - h2) / (H / 2 - h2), 0, 1); n += smooth(w2, .5, 1.8) * np.exp(-(((x2 - 330 + W / 2) % W - W / 2) / (20 + 120 * q)) ** 2) * (y2 > h2) * .30 + .035 * (y2 <= h2) + .02
    for x, b in ((560, .9), (612, .6), (700, .5), (712, .7), (735, .55), (120, .8)): n += b * np.exp(-(((x2 - x) / 1.3) ** 2 + ((y2 - h2 + 1.5) / 1.1) ** 2)); n += b * .3 * np.exp(-((x2 - x) / 1.6) ** 2) * smooth(y2, h2, h2 + 1) * np.exp(-(y2 - h2) / 14)
    save('sea', np.vstack([a, np.repeat(np.clip(n, 0, 1)[..., None], 3, 2)]), 82)
if 'garden' in which:
    # 院子：一层层的竹子，越远越淡；底下是青苔和一盏石灯笼的光
    W, H, hor = 1024, 512, 330; R = rs(91); Y, X = np.mgrid[0:H, 0:W].astype(float); a = mix(np.broadcast_to(hexc('#eef2dc'), (H, W, 3)), hexc('#bccf9d'), smooth(Y, 0, 420)); a = mix(a, hexc('#9db77e'), smooth(noise(H, W, 22, 26, 3), -.4, 1.8) * .7); L = np.zeros((H, W))
    glow = np.exp(-((((X - 520 + W / 2) % W - W / 2) / 95) ** 2 + ((Y - 372) / 60) ** 2)) * .8 + np.exp(-((((X - 60 + W / 2) % W - W / 2) / 80) ** 2 + ((Y - 380) / 55) ** 2)) * .55; L += glow
    for lay, (n, w0, w1, blur, c0, c1, fog) in enumerate(((58, 3, 5, 4.2, '#a3b38c', '#8a9d74', .62), (34, 5, 8, 2.8, '#8ea26b', '#687f4e', .34), (13, 9, 14, 1.9, '#83975a', '#475c36', .06))):
        im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); dr = ImageDraw.Draw(im); seg = 46 + lay * 16
        for i in range(n):
            x = (i + R.uniform(-.3, .3)) * W / n; w = R.uniform(w0, w1); lean = R.uniform(-.03, .03); k = R.uniform(.86, 1.12); off = R.uniform(0, seg)
            for o in (-W, 0, W):
                for j in range(int(w) + 1):   # 圆的竹竿：左边亮右边暗
                    t = j / max(1, int(w)); c = hexc(c0) * (1 - t) + hexc(c1) * t; c = np.clip(c * k * (1 + .22 * math.exp(-((t - .28) / .16) ** 2)), 0, 1); xx = x + o + j - w / 2; dr.line([(xx - lean * 260, 0), (xx + lean * 250, H)], fill=(*(int(v * 255) for v in c), 255), width=1)
                y = off
                while y < H: xx = x + o + lean * (y - 260); dr.line([(xx - w / 2 - .8, y), (xx + w / 2 + .8, y)], fill=(*(int(v * 255) for v in np.clip(hexc('#c3cca4') * k, 0, 1)), 150), width=1); dr.line([(xx - w / 2, y + 2), (xx + w / 2, y + 2)], fill=(*(int(v * 200) for v in hexc(c1)), 190), width=1); y += seg * R.uniform(.92, 1.08)
        # 竹叶：一簇簇细长的叶子往下垂
        for i in range((620, 560, 330)[lay]):
            x, y = R.uniform(0, W), R.uniform(-10, (330, 300, 230)[lay]) * R.uniform(.2, 1); L_ = R.uniform(9, 17) * (1 + lay * .55); a0 = math.pi / 2 + R.uniform(-.9, .9)
            for q in range(5):
                b = a0 + (q - 2) * .32; v = np.array([math.cos(b), math.sin(b)]); p = np.array([-v[1], v[0]]) * (1.0 + lay * .6); g = np.clip(hexc(('#b3c096', '#8ea368', '#5f7a41')[lay]) * R.uniform(.72, 1.3), 0, 1)
                for o in (-W, 0, W): c = np.array([x + o, y]); dr.polygon([tuple(c), tuple(c + v * L_ * .4 + p), tuple(c + v * L_), tuple(c + v * L_ * .4 - p)], fill=(*(int(z * 255) for z in g), 240))
        z = np.asarray(im, float) / 255; al = gaussian_filter(z[..., 3], blur, mode=('nearest', 'wrap')); rgb = gaussian_filter(z[..., :3] * z[..., 3:], (blur, blur, 0), mode=('nearest', 'wrap', 'nearest')) / np.maximum(al, 1e-4)[..., None]; rgb = rgb * (1 - fog) + hexc('#dbe6c4') * fog; a = a * (1 - al[..., None]) + rgb * al[..., None]; L *= 1 - al * (.35, .55, .8)[lay]
    mo = smooth(Y + noise(1, W, .01, 34, 33) * 7, 388, 420); mc = mix(np.broadcast_to(hexc('#566b3c'), a.shape), hexc('#8a9b5c'), smooth(noise(H, W, 5, 14, 31) * .6 + noise(H, W, 1.6, 3, 32) * .4, -.6, 1.6)); a = mix(a, mc * (1.02 - .25 * smooth(Y, 400, 512))[..., None], mo); L = L * (1 - mo * .5)
    sun = smooth(noise(H, W, 40, 60, 41), .2, 1.9) * smooth(Y, 420, 40); a = mix(a, hexc('#fbf9e4'), sun * .55); a = gaussian_filter(a, (1.5, 1.5, 0), mode=('nearest', 'wrap', 'nearest')); on = np.asarray(Image.fromarray((np.clip(L * .55, 0, 1) * 255).astype(np.uint8)).resize((W, H // 2), Image.LANCZOS), float) / 255; save('garden', np.vstack([a, np.repeat(on[..., None], 3, 2)]), 82)
