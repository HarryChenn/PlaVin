/* CD 资料的压缩：一位一位地猜下一个字节，猜得越准占得越少（上下文混合 + 算术编码）。比 gzip 小三分之一，代价是解得慢，一秒约一兆。
 * 编和解是同一份代码：tools/press.mjs 在 Node 里压，src/cd/press.ts 在网页的 Worker 里解，都用它编出来的 src/cd/press.wasm（sh tools/press/build.sh）。
 * 先读一遍公用字典（常见的曲名、词、艺人，由 tools/press.mjs 挑），学到的东西记下来，每一片都从这个状态开始。全是整数运算，哪里算结果都一样。 */
typedef unsigned int U; typedef unsigned char B; typedef int I; typedef unsigned short H; typedef long long L;
#define BITS 15              /* 每种上下文 2^15 个桶，每桶 16 格 */
#define NC 9                 /* 几种上下文 */
#define NI (NC * 2 + 3)      /* 混合器有几路输入 */
#define HB 18                /* 找重复用的表 */
#define ROOM (1u << 19)      /* 字典加一片，最多这么长 */
#define EMPTY 0x80000000u    /* 概率一半，还没见过 */
#define EXPORT(n) __attribute__((export_name(n)))

typedef struct {
  U t[NC][1u << (BITS + 4)]; /* 每格：高 22 位是“下一位是 1”的概率，低 10 位是见过几次；每桶第 0 格放校验 */
  U base[NC], ctx[NC]; B buf[ROOM]; U n, ht[1u << HB], mp, ml; I mm[64];
  I w1[256 * NI], w2[4096 * NI], w3[256 * NI], x[NI], s1, s2, s3, p1, p2, p3; H sse[2][1024 * 33];
  U c0, c4, c8, word, col, line, lp, prevs, up, la, lb, fh, pfh; I bit, pr;
} M;
static M m, keep; static I stt[4096], dt[1024]; static B in[ROOM], out[ROOM];

static void copy(void *d, const void *s, unsigned long n) { __builtin_memcpy(d, s, n); }
static I squash(I d) { static const I t[33] = {1,2,3,6,10,16,27,45,73,120,194,310,488,747,1101,1546,2047,2549,2994,3348,3607,3785,3901,3975,4024,4050,4068,4079,4085,4089,4092,4093,4094}; if (d > 2047) return 4095; if (d < -2047) return 0; I w = d & 127; d = (d >> 7) + 16; return (t[d] * (128 - w) + t[d + 1] * w + 64) >> 7; }
static I cap(I d) { return d > 2047 ? 2047 : d < -2047 ? -2047 : d; }
static U hs(U a, U b) { U h = a * 0x2F0B4C47u ^ b * 0x9E3779B1u; h ^= h >> 15; h *= 0x85EBCA6Bu; return h ^ h >> 13; }

/* 这种上下文的桶在哪里：没有就占掉用得少的那个 */
static void find(int k, U h) { U i = (h >> (32 - BITS)) << 4, c = (h & 0xffffff) | 1, *p = m.t[k] + i, *q = m.t[k] + (i ^ 16); if (p[0] == c) { m.base[k] = i; return; } if (q[0] == c) { m.base[k] = i ^ 16; return; } if ((p[1] & 1023) > (q[1] & 1023)) { p = q; i ^= 16; } p[0] = c; for (int j = 1; j < 16; j++) p[j] = EMPTY; m.base[k] = i; }
/* 看着什么来猜：第几列，前面一到六个字节，正在写的词，上一行同一处，这一行和上一行开头到这里 */
static void look(void) {
  U *c = m.ctx; c[0] = hs(1, m.col); c[1] = hs(2, (m.c4 & 0xff) | m.col << 8); c[2] = hs(3, m.c4 & 0xffff); c[3] = hs(4, m.c4 & 0xffffff); c[4] = hs(5, m.c4); c[5] = hs(hs(6, m.c4), m.c8 & 0xffff);
  c[6] = hs(hs(7, m.word), m.col); c[7] = hs(hs(8, m.up), (m.c4 & 0xff) | m.col << 8); c[8] = hs(hs(hs(9, m.fh), m.pfh), m.col); for (int k = 0; k < NC; k++) find(k, c[k]);
}
static int spot(void) { return m.bit < 4 ? m.c0 : (m.c0 & ((1 << (m.bit - 4)) - 1)) | 1 << (m.bit - 4); }

static void predict(void) {
  int s = spot(), j = 0, known = 0; I *x = m.x;
  for (int k = 0; k < NC; k++) { U v = m.t[k][m.base[k] + s], n = v & 1023; I p = v >> 20; if (!n) x[j] = x[j + 1] = 0; else { known += k > 1 && k < 6; x[j] = stt[p]; x[j + 1] = (p - 2048) * (n > 30 ? 3 : n > 3 ? 2 : 1) >> 1; } j += 2; }
  m.lp = 0; x[j] = x[j + 1] = 0;
  if (m.ml) { U e = (m.buf[m.mp] | 256) >> (8 - m.bit); if (e == m.c0) { int b = m.buf[m.mp] >> (7 - m.bit) & 1, l = m.ml > 31 ? 31 : m.ml; I p = m.mm[l * 2] >> 4, a = stt[p], q = p - 2048; x[j] = b ? a : -a; x[j + 1] = b ? q : -q; m.lp = 1 + b; } else m.ml = 0; }
  j += 2; x[j] = 256; int len = m.ml ? (m.ml > 15 ? 3 : m.ml > 7 ? 2 : 1) : 0;
  m.s1 = (m.col * 20 + known * 4 + len) % 256 * NI; m.s2 = (m.c0 | (m.col & 15) << 8) * NI; m.s3 = (m.c4 & 0xff) * NI;
  L a = 0, b = 0, c = 0; I *w1 = m.w1 + m.s1, *w2 = m.w2 + m.s2, *w3 = m.w3 + m.s3; for (int i = 0; i < NI; i++) { a += (L)x[i] * w1[i]; b += (L)x[i] * w2[i]; c += (L)x[i] * w3[i]; }
  I d1 = cap(a >> 16), d2 = cap(b >> 16), d3 = cap(c >> 16), d = (d1 + d2 + d3) / 3, p = squash(d); m.p1 = squash(d1); m.p2 = squash(d2); m.p3 = squash(d3);
  /* 末了按以往猜得准不准再校一遍 */
  U h0 = m.c0 | (m.ml ? 256 : 0) | (m.lp == 2 ? 512 : 0), h1 = hs(m.c4 & 0xffff, m.c0) >> 22; I z = d + 2048, lo = z >> 7, wt = z & 127; if (lo > 31) { lo = 31; wt = 127; } m.la = h0 * 33 + lo + (wt > 63); m.lb = h1 * 33 + lo + (wt > 63);
  I e0 = (m.sse[0][h0 * 33 + lo] * (128 - wt) + m.sse[0][h0 * 33 + lo + 1] * wt) >> 11, e1 = (m.sse[1][h1 * 33 + lo] * (128 - wt) + m.sse[1][h1 * 33 + lo + 1] * wt) >> 11; p = (p * 2 + e0 + e1 + 2) >> 2; m.pr = p < 1 ? 1 : p > 4094 ? 4094 : p;
}
static void update(int y) {
  int s = spot(); for (int k = 0; k < NC; k++) { U *v = &m.t[k][m.base[k] + s], n = *v & 1023; I p = *v >> 10; p += ((I)((y << 22) - p) >> 3) * (L)dt[n] >> 13; p = p < 0 ? 0 : p > 4194303 ? 4194303 : p; *v = (U)p << 10 | (n < 250 ? n + 1 : n); }
  I t = y << 12, e1 = (t - m.p1) * 3, e2 = (t - m.p2) * 3, e3 = (t - m.p3) * 3, *x = m.x, *w1 = m.w1 + m.s1, *w2 = m.w2 + m.s2, *w3 = m.w3 + m.s3; for (int i = 0; i < NI; i++) { w1[i] += (x[i] * e1 + 0x2000) >> 14; w2[i] += (x[i] * e2 + 0x2000) >> 14; w3[i] += (x[i] * e3 + 0x2000) >> 14; }
  if (m.lp) { int l = m.ml > 31 ? 31 : m.ml, hit = (int)m.lp - 1 == y; I *q = &m.mm[l * 2]; *q += ((hit << 16) - *q) >> 6; if (!hit) m.ml = 0; }
  I g = y ? 65535 : 0; m.sse[0][m.la] += (g - (I)m.sse[0][m.la]) >> 6; m.sse[1][m.lb] += (g - (I)m.sse[1][m.lb]) >> 6;
  m.c0 = m.c0 << 1 | y; m.bit++; if (m.bit == 4) for (int k = 0; k < NC; k++) find(k, hs(m.ctx[k], m.c0 + 77)); if (m.bit < 8) return;
  U c = m.c0 & 255; m.buf[m.n++] = c; m.c8 = m.c8 << 8 | m.c4 >> 24; m.c4 = m.c4 << 8 | c; m.c0 = 1; m.bit = 0;
  if (c == 2) { m.col++; m.fh = m.pfh = 0; }
  if (c == 10 || c == 2) { m.pfh = m.fh; m.fh = 0; m.prevs = m.line; m.line = m.n; m.word = 0; } else { m.fh = hs(m.fh + 1, c); U lc = c >= 65 && c <= 90 ? c + 32 : c; m.word = (lc >= 97 && lc <= 122) || c >= 128 || (c >= 48 && c <= 57) ? hs(m.word + 1, lc) : 0; }
  U a = m.prevs + (m.n - m.line); m.up = a < m.line ? m.buf[a] : 0; if (a + 1 < m.line) m.up |= m.buf[a + 1] << 8;
  if (m.ml) { m.mp++; if (m.ml < 65535) m.ml++; }
  if (m.n >= 5) { U h = hs(m.c4, m.c8 & 0xff) >> (32 - HB); if (!m.ml) { m.mp = m.ht[h]; if (m.mp) { U l = 0; while (l < 32 && l < m.mp && m.buf[m.mp - 1 - l] == m.buf[m.n - 1 - l]) l++; m.ml = l; } } m.ht[h] = m.n; }
  look();
}

EXPORT("input") B *input(void) { return in; }
EXPORT("output") B *output(void) { return out; }
EXPORT("room") U room(void) { return ROOM; }
/* 读字典：放在 input 里，n 个字节 */
EXPORT("learn") void learn(U n) {
  I pi = 0; for (I x = -2047; x <= 2047; x++) { I v = squash(x); for (I i = pi; i <= v; i++) stt[i] = x; pi = v + 1; } for (I i = pi; i < 4096; i++) stt[i] = 2047; for (int i = 0; i < 1024; i++) dt[i] = 655360 / (i * 10 + 16);
  __builtin_memset(&m, 0, sizeof m); m.c0 = 1; for (int k = 0; k < NC; k++) for (U i = 0; i < 1u << (BITS + 4); i++) m.t[k][i] = EMPTY;
  for (int i = 0; i < 256 * NI; i++) m.w1[i] = m.w3[i] = 1 << 14; for (int i = 0; i < 4096 * NI; i++) m.w2[i] = 1 << 14; for (int i = 0; i < 64; i++) m.mm[i] = 2048 << 4; for (int j = 0; j < 1024; j++) for (int i = 0; i < 33; i++) m.sse[0][j * 33 + i] = m.sse[1][j * 33 + i] = squash((i - 16) * 128) * 16;
  look(); for (U i = 0; i < n; i++) for (int b = 7; b >= 0; b--) { predict(); update(in[i] >> b & 1); } m.col = 0; copy(&keep, &m, sizeof m);
}
/* 压 input 里的 n 个字节，写到 output，返回多长 */
EXPORT("pack") U pack(U n) {
  copy(&m, &keep, sizeof m); U x1 = 0, x2 = ~0u, o = 0; for (int i = 0; i < 3; i++) out[o++] = n >> (i * 8);
  for (U i = 0; i < n; i++) for (int b = 7; b >= 0; b--) { predict(); int y = in[i] >> b & 1; U xm = x1 + (x2 - x1 >> 12) * m.pr; if (y) x2 = xm; else x1 = xm + 1; update(y); while (((x1 ^ x2) & 0xff000000) == 0) { out[o++] = x2 >> 24; x1 <<= 8; x2 = x2 << 8 | 255; } }
  for (int i = 0; i < 4; i++) { out[o++] = x1 >> 24; x1 <<= 8; } return o;
}
/* 解 input 里的，写到 output，返回多长；长得放不下就是坏的，返回 0 */
EXPORT("unpack") U unpack(U size) {
  copy(&m, &keep, sizeof m); U n = in[0] | in[1] << 8 | in[2] << 16, x1 = 0, x2 = ~0u, x = 0, o = 3; if (n > ROOM - m.n) return 0; for (int i = 0; i < 4; i++) x = x << 8 | (o < size ? in[o] : 0), o++;
  for (U i = 0; i < n; i++) { for (int b = 0; b < 8; b++) { predict(); U xm = x1 + (x2 - x1 >> 12) * m.pr; int y = x <= xm; if (y) x2 = xm; else x1 = xm + 1; update(y); while (((x1 ^ x2) & 0xff000000) == 0) { x1 <<= 8; x2 = x2 << 8 | 255; x = x << 8 | (o < size ? in[o] : 0); o++; } } out[i] = m.buf[m.n - 1]; } return n;
}
