import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import pkg from './package.json' with { type: 'json' };

// @ts-expect-error 纯 JS，和正式服务共用
import { discogsImage } from './server/discogs-img.mjs';
const image = (req: { url?: string }, res: unknown) => discogsImage(req.url ?? '', res);
type Srv = { middlewares: { use(p: string, f: typeof image): unknown } };
const hook = (s: Srv) => { s.middlewares.use('/discogs-img', image); };
/** 用到的字体、程序库和拼音数据的许可文件，合成一份 licenses.txt 随网站发布 */
const licenses = () => [...Object.keys(pkg.dependencies).map(n => [n, `node_modules/${n}/LICENSE`]), ...readdirSync('tools/licenses').map(f => [f.replace('.txt', ''), `tools/licenses/${f}`])].map(([n, f]) => `${n}\n${'='.repeat(n.length)}\n${readFileSync(f, 'utf8').trim()}\n`).join('\n\n');
/** 几份大名单压好再发布，网页自己解开（src/again.ts 的 packed） */
const PACKED = ['top', 'rest', 'more', 'old'], squeeze = (dir: string) => { for (const n of PACKED) { const f = `${dir}/catalog/${n}`; writeFileSync(f + '.z', gzipSync(readFileSync(f + '.json'), { level: 9 })); rmSync(f + '.json'); } }; let out = 'dist';
// artifact 模式给 claude.ai 试玩页用：文件数有限，中文字体改从 Google Fonts 取
export default defineConfig(({ mode }) => ({ base: './', resolve: { alias: mode === 'artifact' ? { './ui/sc.css': '/src/ui/empty.css' } : {} }, plugins: [react(), { name: 'licenses', generateBundle(this: { emitFile(f: { type: 'asset'; fileName: string; source: string }): unknown }) { this.emitFile({ type: 'asset', fileName: 'licenses.txt', source: licenses() }); } } as never, { name: 'gf', transformIndexHtml: (h: string) => mode === 'artifact' ? h.replace(/<link rel="(manifest|apple-touch-icon)"[^>]*>/g, '').replace('</head>', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400..900&display=swap"></head>') : h }, { name: 'packed', apply: 'build', configResolved: (c: { build: { outDir: string } }) => { out = c.build.outDir; }, closeBundle: () => squeeze(out) } as never, { name: 'discogs-img', configureServer: hook as never, configurePreviewServer: hook as never }], build: { chunkSizeWarningLimit: 900 }, test: { include: ['tests/**/*.test.ts'] } }));
