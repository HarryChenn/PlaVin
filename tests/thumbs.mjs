// 唱机和桌面的预览图：npm run build && node tests/thumbs.mjs（改了唱机或房间的造型后重跑，再 build 一次；加 rooms 只拍桌面）
import { createRequire } from 'node:module'; import { execSync } from 'node:child_process'; import { preview } from 'vite';
import { fakeApple, play } from './fake-apple.mjs';
const pw = createRequire(import.meta.url)(execSync('npm root -g').toString().trim() + '/playwright');
const srv = await preview({ preview: { port: 4390 } }), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await b.newPage({ viewport: { width: 640, height: 440 } });
await fakeApple(page.context()); await page.goto(srv.resolvedUrls.local[0] + '?debug#' + play(5460)); await page.waitForFunction(() => !!window.stage?.record);
const only = process.argv[2], { writeFileSync } = await import('node:fs'), save = (f, u) => writeFileSync(f, Buffer.from(u.split(',')[1], 'base64'));
if (only !== 'rooms') for (const id of ['direct', 'walnut', 'glass', 'case', 'auto', 'horn']) {
  const u = await page.evaluate(async id => {
    const s = window.stage; cancelAnimationFrame(s.raf); s.raf = 0; await s.setTurntable(id); await s.rig.ready; s.scene.background = null; s.r.setClearColor('#f5f5f3', 1); for (const o of s.scene.children) if (o.isMesh || o === s.sleeve || o === s.inner || o === s.record || o === s.hifi?.root || o === s.space.root || s.blobs.includes(o)) o.visible = false;
    s.rig.root.getObjectByName('cables').visible = false; s.rig.update(s.deck, true, false, 0, 1); const tall = id === 'horn' || id === 'case'; s.cam.fov = 24; s.cam.updateProjectionMatrix(); s.cam.position.set(-2.6, tall ? 7.2 : 7.4, 11.5); s.cam.lookAt(0.5, id === 'horn' ? 1.75 : id === 'case' ? 1.55 : 0.6, 0); if (tall) { s.cam.fov = id === 'horn' ? 32 : 30; s.cam.updateProjectionMatrix(); }
    s.stain.follow(undefined, { ...s.light, pane: 0 }); s.r.shadowMap.needsUpdate = true; // 软件渲染器会在窄三角形之间漏采样点，白色机身上看得见：放大三倍画，再缩回来
    s.r.setPixelRatio(3); s.r.render(s.scene, s.cam); const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 640; c.height = 440; g.imageSmoothingQuality = 'high'; g.drawImage(s.r.domElement, 0, 0, 640, 440); return c.toDataURL('image/webp', 0.86);
  }, id);
  save(`src/ui/tt/${id}.webp`, u);
}
// 桌面：封套、唱片收起来，从正前方看整张桌子；白天三套按上午十点半，深夜那套自己是晚上
await page.clock.setFixedTime(new Date(2026, 5, 1, 10, 30)); await page.goto('about:blank'); await page.goto(srv.resolvedUrls.local[0] + '?debug#' + play(5460)); await page.waitForFunction(() => !!window.stage?.record && !!document.querySelector('.deck .go'), null, { timeout: 60000 });
for (const id of ['oak', 'walnut', 'white', 'night']) {
  await page.evaluate(id => { void window.stage.setRoom(id); }, id); await page.waitForFunction(id => { const x = window.stage.state(); return x.room.id === id && !x.arranging; }, id, { timeout: 60000, polling: 200 }); await page.waitForTimeout(1500);
  save(`src/ui/rooms/${id}.webp`, await page.evaluate(() => {
    const s = window.stage; s.warp(3); for (const o of [s.sleeve, s.inner, s.record]) o.visible = false; s.cam.clearViewOffset(); s.cam.fov = 32; s.cam.position.set(-2.2, 3.4, 20.5); s.cam.lookAt(0.4, 0.1, -1); s.cam.updateProjectionMatrix(); s.cam.updateMatrixWorld(); s.reflect(true); s.stain.follow(undefined, s.light); s.r.shadowMap.needsUpdate = true;
    s.r.setPixelRatio(3); s.cam.aspect = 640 / 440; s.cam.updateProjectionMatrix(); s.r.render(s.scene, s.cam); const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 640; c.height = 440; g.imageSmoothingQuality = 'high'; g.drawImage(s.r.domElement, 0, 0, 640, 440); s.r.setPixelRatio(1); return c.toDataURL('image/webp', 0.86);
  }));
}
await b.close(); await srv.close();
