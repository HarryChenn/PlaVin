"""把界面用到的中文字抽成三个小字体：src/ui/sc-*.woff2 和 src/ui/sc.css（都不手改）。home 是首页的字，ui 是其余界面，data 是胶色、国家这些资料里的字。
原来的字体按字频切成一百块，界面只用几百个字，却散在二十块里，首屏要下半兆多。别的字（唱片名、歌名）照旧按需取原来那些块。
用法：pip install fonttools brotli；python3 tools/font.py。界面文案添了不少新字以后重跑一次，tests/font.test.ts 会提醒。"""
import glob, json, os, re
from fontTools.ttLib import TTFont

DIR = 'node_modules/@fontsource-variable/noto-sans-sc/'
HAN = re.compile('[\u2014\u2018-\u201d\u2026\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]')
strip = lambda s: re.sub(r'(?m)(^|\s)//.*$', '', re.sub(r'/\*[\s\S]*?\*/', '', s))
SKIP = ('words.ts', 'sound.ts', 'nick.ts')  # 里面是整张的字表、几百个人名，不是文案
files = sorted(f for f in glob.glob('src/**/*.ts*', recursive=True) if not f.endswith(SKIP))
HOME = ('Browse.tsx', 'bits.tsx', 'App.tsx')
group = lambda f: 'home' if f.endswith(HOME) else 'ui' if f.startswith(('src/ui/', 'src/scene/')) else 'data'
# 国家名由浏览器按语言给出，源码里没有，这里列出版多的
LANDS = '美国 英国 日本 德国 法国 意大利 荷兰 西班牙 加拿大 澳大利亚 希腊 葡萄牙 瑞典 挪威 丹麦 芬兰 比利时 奥地利 瑞士 爱尔兰 冰岛 波兰 捷克 斯洛伐克 匈牙利 罗马尼亚 保加利亚 俄罗斯 苏联 乌克兰 南斯拉夫 塞尔维亚 克罗地亚 斯洛文尼亚 立陶宛 拉脱维亚 爱沙尼亚 土耳其 以色列 黎巴嫩 埃及 伊朗 南非 尼日利亚 津巴布韦 肯尼亚 巴西 阿根廷 智利 秘鲁 哥伦比亚 委内瑞拉 乌拉圭 厄瓜多尔 玻利维亚 墨西哥 牙买加 古巴 新西兰 中国台湾 香港 新加坡 马来西亚 印度尼西亚 菲律宾 泰国 韩国 印度 巴基斯坦 欧洲 全球 卢森堡 东德'
sets, seen = {}, set()
for g in ('home', 'ui', 'data'):
    s = set().union(*(HAN.findall(strip(open(f, encoding='utf8').read())) for f in files if group(f) == g))
    if g == 'home': s |= set('摇滚流行电子爵士灵魂乐嘻哈古典民谣拉丁雷鬼蓝调影视华语日本全部精选整首')
    if g == 'home': s |= set().union(*(HAN.findall(a['title'] + a['artist']) for a in json.load(open('src/catalog/picks.json', encoding='utf8'))))
    if g == 'data': s |= set(LANDS) - {' '}
    sets[g] = sorted(s - seen); seen |= s

def ranges(s):
    for p in s.split(','):
        a, _, b = p.strip()[2:].partition('-')
        yield int(a, 16), int(b or a, 16)

css = open(DIR + 'index.css', encoding='utf8').read().replace('\n', ' ')
faces = [(n, list(ranges(r))) for n, r in re.findall(r'files/([\w-]+\.woff2).*?unicode-range: ([^;]+);', css)]
def build(name, chars):
    where = {}
    for c in chars:
        for n, r in faces:
            if any(a <= ord(c) <= b for a, b in r): where.setdefault(n, []).append(c); break

    out = None
    for n, cs in where.items():
        f = TTFont(DIR + 'files/' + n); names = f.getBestCmap()
        if out is None:
            # 拿第一块当底子：只留空字形，排版特性用不上
            out = f; keep = ['.notdef']; glyf, gvar, hmtx, cmap = f['glyf'].glyphs, f['gvar'].variations, f['hmtx'].metrics, {}
            [glyf[g].expand(f['glyf']) for g in list(glyf)]; base = (dict(glyf), dict(gvar), dict(hmtx))
            new = ({'.notdef': base[0]['.notdef']}, {'.notdef': base[1]['.notdef']}, {'.notdef': base[2]['.notdef']}); src = (f['glyf'], base[1], base[2]); take = lambda g: base[0][g]
        else:
            src = (f['glyf'], f['gvar'].variations, f['hmtx'].metrics); take = lambda g: f['glyf'][g]
        for c in cs:
            g = names.get(ord(c))
            if not g: print('没有这个字', c); continue
            k = f'u{ord(c):04X}'; gl = take(g); gl.expand(src[0]); assert not gl.isComposite()
            new[0][k], new[1][k], new[2][k] = gl, src[1][g], src[2][g]; keep.append(k); cmap[ord(c)] = k

    for t in ('HVAR', 'GSUB', 'GPOS', 'GDEF', 'BASE', 'vhea', 'vmtx'):
        if t in out: del out[t]
    out.setGlyphOrder(keep); out['glyf'].glyphs, out['gvar'].variations, out['hmtx'].metrics = new; out['glyf'].glyphOrder = keep; out['glyf']._reverseGlyphOrder = {}
    out['maxp'].numGlyphs = len(keep); out['post'].formatType = 3.0
    for t in out['cmap'].tables: t.cmap = {k: v for k, v in cmap.items() if k < 0x10000 or t.format == 12}
    out.flavor = 'woff2'; out.save(f'src/ui/sc-{name}.woff2')

    got, runs = sorted(cmap), []
    for c in got:
        if runs and runs[-1][1] == c - 1: runs[-1][1] = c
        else: runs.append([c, c])
    span = ','.join(f'U+{a:x}' if a == b else f'U+{a:x}-{b:x}' for a, b in runs)
    return f"@font-face{{font-family:'Noto Sans SC Variable';font-style:normal;font-display:swap;font-weight:100 900;src:url(./sc-{name}.woff2) format('woff2-variations');unicode-range:{span}}}\n", len(got)

sheet = ''
for name, chars in sets.items():
    face, n = build(name, chars); sheet += face; print(name, n, '个字', os.path.getsize(f'src/ui/sc-{name}.woff2') // 1024, 'KB')
# 原来那些块照样按需取，但要把上面已经有的字剔掉：小字体还没到时，浏览器会把写着同一个字的旧块也下来。
# 英文也剔掉：Geist 还没到时，浏览器会拿中文字体里的英文顶上，四块近 200 KB，下来就用不上了。改成指向 Geist
GEIST = '@fontsource-variable/geist/'
latin = [r for m in re.findall(r'unicode-range: ([^;]+);', open('node_modules/' + GEIST + 'index.css', encoding='utf8').read().replace('\n', ' ')) for r in ranges(m)]
gone = {ord(c) for s in sets.values() for c in s} | {c for a, b in latin for c in range(a, b + 1)}
def span_of(codes):
    runs = []
    for c in sorted(codes):
        if runs and runs[-1][1] == c - 1: runs[-1][1] = c
        else: runs.append([c, c])
    return ','.join(f'U+{a:x}' if a == b else f'U+{a:x}-{b:x}' for a, b in runs)
FACE = "@font-face{font-family:'Noto Sans SC Variable';font-style:normal;font-display:swap;font-weight:100 900;src:url(%s) format('woff2-variations');unicode-range:%s}\n"
old = ''
for n, r in faces:
    left = {c for a, b in r for c in range(a, b + 1)} - gone
    if left: old += FACE % ('@fontsource-variable/noto-sans-sc/files/' + n, span_of(left))
one = re.search(r'geist-latin-wght-normal\.woff2.*?unicode-range: ([^;]+);', open('node_modules/' + GEIST + 'index.css', encoding='utf8').read().replace('\n', ' ')).group(1)
sheet = '/* tools/font.py 生成，不手改：代替 @fontsource-variable/noto-sans-sc/index.css。界面的字在 sc-*.woff2 里，其余按需取 */\n' + old + sheet + FACE % (GEIST + 'files/geist-latin-wght-normal.woff2', one.replace(' ', ''))
open('src/ui/sc.css', 'w', encoding='utf8').write(sheet)
