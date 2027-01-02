// ROUND 221 (part 2) -- the camera scanner with a real (fake-camera) video: time to the first read.
// node scan221.js FILE VIDEO.y4m CODE [nonative|badnative] [ZXING_JS_FILE]
//  FILE is served over http with the site's scan/ folder next to it (zxing-wasm needs http).
//  nonative: no BarcodeDetector (Samsung Internet / iPhone path); badnative: a BarcodeDetector that lists no formats.
const http = require('http'), fs = require('fs'), path = require('path');
const { openOms } = require('./harness.js');
const [FILE, VID, CODE, MODE, ZXJS] = process.argv.slice(2);
const root = path.resolve(__dirname, '../..');
const srv = http.createServer((q, r)=>{
  let u = decodeURIComponent(q.url.split('?')[0]); if(u === '/') u = '/index.html';
  const f = u === '/' + path.basename(FILE) ? path.resolve(FILE) : path.join(root, u);
  fs.readFile(f, (e, b)=>{ if(e){ r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.wasm') ? 'application/wasm' : f.endsWith('.js') ? 'application/javascript' : 'text/html' }); r.end(b); });
});
srv.listen(0, async ()=>{
  const base = 'http://127.0.0.1:' + srv.address().port + '/';
  const o = await openOms(FILE, { base, args:['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-file-for-fake-video-capture=' + path.resolve(VID)], viewport:{ width:390, height:844 } });
  const pg = o.page;
  if(ZXJS) await pg.route('**/@zxing/library@0.21.3/**', r=>r.fulfill({ contentType:'application/javascript', body: fs.readFileSync(ZXJS, 'utf8') }));
  await o.login('p1'); await pg.waitForTimeout(500);
  if(process.env.THROTTLE){ const cdp = await pg.context().newCDPSession(pg); await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.THROTTLE) }); }
  if(MODE === 'nowasm') await pg.route('**/scan/**', r=>r.fulfill({ status:404, body:'' }));
  if(MODE === 'nonative' || MODE === 'nowasm') await o.ev(`delete window.BarcodeDetector`);
  if(MODE === 'badnative') await o.ev(`window.BarcodeDetector = class { static getSupportedFormats(){ return Promise.resolve([]); } detect(){ return Promise.resolve([]); } }`);
  const r = await o.ev(`new Promise(res=>{
    showModal('<div class="scan-video" id="tV" hidden></div>');
    const box = document.getElementById('tV'), t0 = Date.now(), got = [];
    startCameraScan(box, c=>{ got.push(c); if(got.length === 1) setTimeout(()=>{ res({ code:c, ms: Date.now() - t0, reader: box.dataset.reader || 'old', fps: box.dataset.fps || '' }); stopCameraScan(); }, 50); });
    setTimeout(()=>{ res({ code:'', ms: Date.now() - t0, reader: box.dataset.reader || 'old', fps: box.dataset.fps || '', ev: box.dataset.ev || '' }); stopCameraScan(); }, 20000);
  })`);
  console.log(JSON.stringify(Object.assign({ want: CODE, ok: r.code === CODE, mode: MODE || 'default' }, r)));
  await o.b.close(); srv.close();
});
