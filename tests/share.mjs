// 分享链接时的预览图和 README 里的步骤图：npm run build && node tests/share.mjs → public/share.jpg、docs/step-*.jpg、docs/wall.jpg。用虚构的唱片，不放真封面
import { createRequire } from 'node:module'; import { execSync } from 'node:child_process'; import { writeFileSync } from 'node:fs'; import { preview } from 'vite';
import { fakeApple, play } from './fake-apple.mjs';
const pw = createRequire(import.meta.url)(execSync('npm root -g').toString().trim() + '/playwright');
const srv = await preview({ preview: { port: 4391 + process.pid % 300 } }), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 });
await fakeApple(page.context()); await page.goto(srv.resolvedUrls.local[0] + '?debug#' + play(5460)); await page.waitForFunction(() => window.stage?.held === 1 && window.stage?.sleeve && document.querySelector('.deck .go'), null, { timeout: 60000 });
await page.evaluate(async () => {
  const s = window.stage, side = n => ({ name: n, tracks: [240, 200, 260, 230].map((duration, i) => ({ id: n + i, title: ['Morning Light', 'Second Floor', 'Paper Sleeve', 'Run-out'][i], duration })) });
  const look = { style: 'marble', colors: ['#e8662f', '#f7c59a'], opacity: 0.92, text: 'Orange marble' }, p = { id: 'x', year: '2026', country: '', label: 'Static Line', catno: 'SL 001', size: 12, rpm: 33, weight: 180, look, packaging: 'single', inner: 'white', sides: [side('A'), side('B')] };
  await s.setRoom('walnut'); await s.load({ id: 'x', source: 'picks', title: 'Side A', artist: 'Static Line', year: '2026', genre: '', palette: ['#1f3a5f', '#e8662f', '#f3e9d8'], pressings: [p] }, p);
});
await page.addStyleTag({ content: '.player > *:not(.gl){display:none!important}' });
// 墙上挂几张虚构的收藏
await page.evaluate(() => { const l = [['Side A', 'Static Line', '#1f3a5f', '#e8662f', '#f3e9d8'], ['Low Tide', 'The Harbor Four', '#e9dfc9', '#2f5d62', '#d9822b'], ['Night Bus', 'Mika Orlov', '#17181c', '#c8a24a', '#7a3b2e'], ['Paper Moon Hotel', 'June & the Lamps', '#c65b3c', '#f4e3c8', '#23303a'], ['Slow Weather', 'Ada Finch', '#8fa68e', '#f2efe6', '#2b3a33'], ['Second Floor', 'Static Line', '#f0ece3', '#1f3a5f', '#e8662f'], ['Copper', 'North Room Trio', '#7a4a2b', '#e6b980', '#1c1712'], ['Glasshouse', 'Vera Quint', '#dfe6ea', '#3c6e8f', '#d94f3a']]; window.stage.wall.hang(l.map(([title, artist, ...palette], i) => ({ src: 'picks', id: 'x' + i, pid: 'x', title, artist, palette, pressing: { id: 'x', size: 12, rpm: 33, packaging: 'single', sides: [] }, at: 1 }))); });
const drawn = async ms => { await page.waitForTimeout(ms); await page.evaluate(() => new Promise(ok => { let n = 4; const f = () => n-- ? requestAnimationFrame(f) : ok(); f(); })); }; await page.waitForFunction(() => window.stage.shownUp, null, { timeout: 60000 }); await drawn(1500);
// 三步：抽内袋、抽唱片、落针。用平常的机位
await page.setViewportSize({ width: 960, height: 640 }); for (const [i, T] of [0.45, 1.45, 3].entries()) {
  await page.evaluate(T => { const s = window.stage; s.warp(3); s.T = s.Tgoal = T; s.warp(1); if (T === 3) s.cueTrack(1); s.warp(9); }, T); await drawn(1000);
  writeFileSync(`docs/step-${i + 1}.jpg`, await page.screenshot({ type: 'jpeg', quality: 84, scale: 'css' }));
}
await page.evaluate(() => { const s = window.stage; s.setView('room'); s.warp(6); }); await drawn(1000); writeFileSync('docs/wall.jpg', await page.screenshot({ type: 'jpeg', quality: 84, scale: 'css' }));
await page.setViewportSize({ width: 1200, height: 630 }); await page.evaluate(() => {
  const s = window.stage;  s.warp = () => {}; s.camera = () => {}; s.cam.clearViewOffset(); s.cam.fov = 30; s.cam.position.set(-2.5, 4.7, 8.6); s.cam.lookAt(-0.25, 1.35, -0.3); s.cam.updateProjectionMatrix(); s.cam.updateMatrixWorld();
});
await drawn(2000);
const png = await page.screenshot({ type: 'jpeg', quality: 86, scale: 'css' }); writeFileSync('public/share.jpg', png); await b.close(); await srv.close();
