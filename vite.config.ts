import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import pkg from './package.json' with { type: 'json' };

/** 用到的字体、程序库和拼音数据的许可文件，合成一份 licenses.txt 随网站发布 */
const licenses = () => [...Object.keys(pkg.dependencies).map(n => [n, `node_modules/${n}/LICENSE`]), ...readdirSync('tools/licenses').map(f => [f.replace('.txt', ''), `tools/licenses/${f}`])].map(([n, f]) => `${n}\n${'='.repeat(n.length)}\n${readFileSync(f, 'utf8').trim()}\n`).join('\n\n');
/** 几份大名单压好再发布，网页自己解开（src/again.ts 的 packed） */
const PACKED = ['top', 'rest', 'more', 'old'], squeeze = (dir: string) => { for (const n of PACKED) { const f = `${dir}/catalog/${n}`; writeFileSync(f + '.z', gzipSync(readFileSync(f + '.json'), { level: 9 })); rmSync(f + '.json'); } }; let out = 'dist';
/** 分享卡片里要写全的网址：仓库叫什么，GitHub Pages 的地址就是什么 */
const [owner, repo] = (process.env.GITHUB_REPOSITORY ?? 'HarryChenn/PlaVin').split('/'), SITE = `https://${owner.toLowerCase()}.github.io/${repo}/`;
// artifact 模式给 claude.ai 试玩页用：文件数有限，中文字体改从 Google Fonts 取
export default defineConfig(({ mode }) => ({ base: './', resolve: { alias: mode === 'artifact' ? { './ui/sc.css': '/src/ui/empty.css' } : {} }, plugins: [react(), { name: 'site', transformIndexHtml: (h: string) => h.replaceAll('%SITE%', SITE) }, { name: 'licenses', generateBundle(this: { emitFile(f: { type: 'asset'; fileName: string; source: string }): unknown }) { this.emitFile({ type: 'asset', fileName: 'licenses.txt', source: licenses() }); } } as never, { name: 'gf', transformIndexHtml: (h: string) => mode === 'artifact' ? h.replace(/<link rel="(manifest|apple-touch-icon)"[^>]*>/g, '').replace('</head>', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400..900&display=swap"></head>') : h }, { name: 'packed', apply: 'build', configResolved: (c: { build: { outDir: string } }) => { out = c.build.outDir; }, closeBundle: () => squeeze(out) } as never], build: { chunkSizeWarningLimit: 900 }, test: { include: ['tests/**/*.test.ts'] } }));
