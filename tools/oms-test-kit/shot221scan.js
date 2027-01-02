// ROUND 221 -- screenshot of the camera scanner with light / zoom buttons. node shot221scan.js FILE VIDEO.y4m OUT.png
const http = require('http'), fs = require('fs'), path = require('path');
const { openOms } = require('./harness.js');
const [FILE, VID, OUT] = process.argv.slice(2), root = path.resolve(__dirname, '../..');
const srv = http.createServer((q, r)=>{ let u = decodeURIComponent(q.url.split('?')[0]); const f = u === '/' + path.basename(FILE) ? path.resolve(FILE) : path.join(root, u);
  fs.readFile(f, (e, b)=>{ if(e){ r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.wasm') ? 'application/wasm' : f.endsWith('.js') ? 'application/javascript' : 'text/html' }); r.end(b); }); });
srv.listen(0, async ()=>{
  const base = 'http://127.0.0.1:' + srv.address().port + '/';
  const o = await openOms(FILE, { base, dpr:2, args:['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-file-for-fake-video-capture=' + path.resolve(VID)], viewport:{ width:390, height:844 } });
  await o.login('a1'); await o.page.waitForTimeout(500);
  await o.ev(`(()=>{ delete window.BarcodeDetector; MediaStreamTrack.prototype.getCapabilities = function(){ return { zoom:{ min:1, max:5, step:0.1 }, torch:true, focusMode:['continuous','single-shot'], exposureCompensation:{ min:-2, max:2, step:0.33 } }; };
    MediaStreamTrack.prototype.applyConstraints = function(){ return Promise.resolve(); }; })()`);
  await o.ev(`openCartonLookupModal()`); await o.page.waitForTimeout(400);
  await o.ev(`document.getElementById('cartonLookupCam').click()`); await o.page.waitForTimeout(350);
  await o.page.screenshot({ path: OUT });
  await o.b.close(); srv.close();
});
