"""把数据碎片重压一遍：同样的 gzip，换成压得更狠的 libdeflate，全站小五十多 MB（网站上限 1 GB）。由 tools/get-find.mjs 调用。
用法：python squeeze.py public/find    （先 pip install deflate）"""
import glob, os, sys
from concurrent.futures import ProcessPoolExecutor
from gzip import decompress
from deflate import gzip_compress


def one(f):
    b = open(f, 'rb').read(); raw = decompress(b); z = bytes(gzip_compress(raw, 12))
    if len(z) >= len(b): return len(b), len(b)
    assert decompress(z) == raw, f
    # 写全了再换上，中途断了不留半截
    with open(f + '.new', 'wb') as o: o.write(z)
    os.replace(f + '.new', f); return len(b), len(z)


if __name__ == '__main__':
    l = sorted(glob.glob(f'{sys.argv[1]}/**/*.z', recursive=True))
    with ProcessPoolExecutor() as p: r = list(p.map(one, l, chunksize=64))
    print(f'重压 {len(l)} 个文件：{sum(x[0] for x in r) / 1e6:.0f} → {sum(x[1] for x in r) / 1e6:.0f} MB')
