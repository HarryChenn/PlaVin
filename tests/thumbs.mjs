// 七套场景的预览图，前面写 cd 就是放 CD 机的那一套，存成 cd-*.webp（只重拍几套就写在后面：node tests/thumbs.mjs [cd] brick tatami）：npm run build && node tests/thumbs.mjs（改了唱机或房间的造型后重跑，再 build 一次）
import { createRequire } from 'node:module'; import { execSync } from 'node:child_process'; import { preview } from 'vite';
import { fakeApple, play } from './fake-apple.mjs';
const cd = process.argv[2] === 'cd', only = process.argv.slice(cd ? 3 : 2), at = cd ? '/cd/play/discogs/26647/0' : play(5460); process.env.CD_DATA ??= 'tests/cd';
const pw = createRequire(import.meta.url)(execSync('npm root -g').toString().trim() + '/playwright');
const srv = await preview({ preview: { port: 4390 + cd + (+process.env.PORT || 0) } }), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await b.newPage({ viewport: { width: 640, height: 440 } });
await fakeApple(page.context()); await page.goto(srv.resolvedUrls.local[0] + '?debug#' + at); await page.waitForFunction(() => !!window.stage?.record);
const { writeFileSync } = await import('node:fs'), save = (f, u) => writeFileSync(f, Buffer.from(u.split(',')[1], 'base64'));
// 桌面：封套、唱片收起来，镜头退到看得见整张台子，认得出是什么地方；白天那几套按上午十点半，酒吧那套自己是晚上
await page.clock.setFixedTime(new Date(2026, 5, 1, 10, 30)); await page.goto('about:blank'); await page.goto(srv.resolvedUrls.local[0] + '?debug#' + at); await page.waitForFunction(() => !!window.stage?.record && !!document.querySelector('.deck .go'), null, { timeout: 60000 });
for (const id of only.length ? only : ['oak', 'walnut', 'white', 'night', 'brick', 'tatami', 'pastel']) {
  await page.evaluate(id => { void window.stage.setRoom(id); }, id); await page.waitForFunction(id => { const x = window.stage.state(); return x.room.id === id && !x.arranging; }, id, { timeout: 60000, polling: 200 }); await page.waitForTimeout(1500);
  save(`src/ui/rooms/${cd ? 'cd-' : ''}${id}.webp`, await page.evaluate(() => {
    const s = window.stage; s.warp(3); for (const o of [s.sleeve, s.inner, s.record, s.easel]) if (o) o.visible = false; s.cam.clearViewOffset(); s.cam.fov = 33; s.cam.position.set(-1.6, 3.2, 22.8); s.cam.lookAt(-0.35, -0.5, -1); s.cam.updateProjectionMatrix(); s.cam.updateMatrixWorld(); s.reflect(true); s.stain.follow(undefined, s.light); s.r.shadowMap.needsUpdate = true;
    s.r.setPixelRatio(3); s.cam.aspect = 640 / 440; s.cam.updateProjectionMatrix(); s.r.render(s.scene, s.cam); const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 640; c.height = 440; g.imageSmoothingQuality = 'high'; g.drawImage(s.r.domElement, 0, 0, 640, 440); s.r.setPixelRatio(1); return c.toDataURL('image/webp', 0.86);
  }));
}
await b.close(); await srv.close();
