// ROUND 223 -- the camera goes to the top of the window while scanning. node shot223cam.js FILE OUTPREFIX
const { openOms } = require('./harness.js'); const [FILE, OUT] = process.argv.slice(2);
(async()=>{
  const o = await openOms(FILE, { dpr:2, args:['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'], viewport:{ width:390, height:844 } });
  const ev = o.ev, W = ms=>o.page.waitForTimeout(ms);
  await o.login('a1'); await W(600);
  const K = await ev(`(CATALOG_FLAT.find(x=>Number(x.caseSize) >= 6) || {}).key`);
  await ev(`(()=>{ delete window.BarcodeDetector; fsDb.collection('attendanceSettings').doc('current').set({ ctnOn:true, ctnOnAt:Date.now() - 864e5 }, { merge:true });
    const n = Date.now(); for(let i = 1; i <= 14; i++){ const c = 'MAP0020' + String(i).padStart(2, '0'); __seed('cartons', c, { code:c, st:'stock', itemKey:'${K}', itemLabel:'x', pcs:12, batch:'045 / Dec 2026', packedAt:n, packedByName:'Imran', scannedAt:n }); } })()`); await W(400);
  await ev(`openGodownCheckModal('${K}')`); await W(1200);
  await o.page.screenshot({ path: OUT + 'before.png' });
  await ev(`document.getElementById('gcScanCam').click()`); await W(1500);
  const r = await ev(`(()=>{ const m = document.querySelector('.modal'), v = document.getElementById('gcScanVideo'); return { first: m.firstElementChild === v, sticky: getComputedStyle(v).position, top: Math.round(v.getBoundingClientRect().top), mtop: Math.round(m.getBoundingClientRect().top) }; })()`);
  console.log('camera at top:', JSON.stringify(r));
  await o.page.screenshot({ path: OUT + 'after.png' });
  await ev(`(()=>{ const m = document.querySelector('.modal'); m.scrollTop = 400; })()`); await W(400);
  const r2 = await ev(`(()=>{ const m = document.querySelector('.modal'), v = document.getElementById('gcScanVideo'); return Math.round(v.getBoundingClientRect().top - m.getBoundingClientRect().top); })()`);
  console.log('after scrolling the window, camera offset from the window top:', r2);
  await o.page.screenshot({ path: OUT + 'scrolled.png' });
  await ev(`stopCameraScan()`); await W(300);
  const r3 = await ev(`(()=>{ const v = document.getElementById('gcScanVideo'), c = document.getElementById('gcScanCam'); return { back: !!v && v.previousElementSibling === c, hidden: v.hidden, n: document.querySelectorAll('#gcScanVideo').length }; })()`);
  console.log('stopped: back in place:', JSON.stringify(r3));
  console.log('errors', JSON.stringify(o.errs));
  await o.b.close();
})();
