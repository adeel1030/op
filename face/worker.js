/* M A Products INDIA -- ROUND 209: finds a face in a picture and turns it into 128 numbers, in a worker, so the screen
   never waits. Loaded only when a camera is used (factory TV in the attendance time, admin saving a face).
   Library: @vladmandic/face-api 1.7.15 (MIT), TensorFlow.js WASM 4.22. Nothing leaves the device from here.
   ROUND 219: says how long each look took (ms), for the TV's own speed. */
/* global faceapi */
importScripts('face-api.js');
function None(){}
async function init(m){
  const C = self.OffscreenCanvas || None;
  faceapi.env.setEnv({ Canvas:C, CanvasRenderingContext2D:self.OffscreenCanvasRenderingContext2D || None, Image:None, ImageData:self.ImageData || None, Video:None,
    createCanvasElement:()=>new C(1, 1), createImageElement:()=>new None(), createVideoElement:()=>new None(), fetch:self.fetch.bind(self), readFile:()=>Promise.reject(new Error('no files')) });
  const tf = faceapi.tf, here = self.location.href.replace(/[^/]*$/, '');
  if(m.nosimd) tf.env().set('WASM_HAS_SIMD_SUPPORT', false);
  tf.setWasmPaths({ 'tfjs-backend-wasm.wasm':here + 'tfjs-backend-wasm.wasm', 'tfjs-backend-wasm-simd.wasm':here + 'tfjs-backend-wasm-simd.wasm', 'tfjs-backend-wasm-threaded-simd.wasm':here + 'tfjs-backend-wasm-simd.wasm' });
  await tf.setBackend('wasm'); await tf.ready();
  const n = faceapi.nets, dir = here.replace(/\/$/, '');
  await Promise.all([n.tinyFaceDetector.loadFromUri(dir), n.faceLandmark68Net.loadFromUri(dir), n.faceRecognitionNet.loadFromUri(dir)]);
  return { ok:true, backend:tf.getBackend() };
}
// Where the tip of the nose lies, measured along the line of the eyes (turn) and from the eyes down to the mouth (nod). A flat
// photo keeps both, however it is tilted, turned or carried; a real head changes them as soon as it moves to any side (ROUND 211).
function pose(p){
  const e = p[36], ux = p[45].x - e.x, uy = p[45].y - e.y, vx = (p[48].x + p[54].x) / 2 - e.x, vy = (p[48].y + p[54].y) / 2 - e.y, nx = p[30].x - e.x, ny = p[30].y - e.y, k = ux * vy - uy * vx;
  if(Math.abs(k) < 1) return { turn:9, nod:9, roll:90 }; // not readable
  const a = (nx * vy - ny * vx) / k, b = (ux * ny - uy * nx) / k;
  return { turn:a + b / 2 - .5, nod:b, roll:Math.atan2(uy, ux) * 180 / Math.PI };
}
// { faces, w (width of the biggest face, 0-1 of the picture), box, turn (0 = looks straight, - / + = to a side), nod (up / down), roll (degrees), d (128 numbers) }
async function look(m){
  const t0 = Date.now(), tf = faceapi.tf, px = new Uint8ClampedArray(m.buf), n = m.w * m.h, rgb = new Int32Array(n * 3);
  for(let i = 0, j = 0; i < n; i++){ rgb[j++] = px[i * 4]; rgb[j++] = px[i * 4 + 1]; rgb[j++] = px[i * 4 + 2]; }
  const img = tf.tensor3d(rgb, [m.h, m.w, 3], 'int32'), out = { faces:0 };
  try{
    const ds = await faceapi.detectAllFaces(img, new faceapi.TinyFaceDetectorOptions({ inputSize:224, scoreThreshold:.5 }));
    out.faces = ds.length;
    if(ds.length){
      ds.sort((a, b)=>b.box.area - a.box.area);
      const b = ds[0].box; out.box = { x:b.x / m.w, y:b.y / m.h, w:b.width / m.w, h:b.height / m.h }; out.w = out.box.w;
      out.next = ds[1] ? ds[1].box.width / b.width : 0; // a second face nearly as big = two people in front
      if(out.w >= (m.min || .12)){
        const crop = await faceapi.extractFaceTensors(img, [b]), lm = await faceapi.nets.faceLandmark68Net.detectLandmarks(crop[0]); crop.forEach(c=>c.dispose());
        const L = (Array.isArray(lm) ? lm[0] : lm).shiftBy(b.x, b.y), p = L.positions;
        Object.assign(out, pose(p));
        const al = await faceapi.extractFaceTensors(img, [L.align()]), d = await faceapi.nets.faceRecognitionNet.computeFaceDescriptor(al[0]); al.forEach(c=>c.dispose());
        out.d = Array.from(d.length === 128 ? d : d[0]);
      }
    }
  } finally { img.dispose(); }
  out.ms = Date.now() - t0;
  return out;
}
self.onmessage = e=>{ const m = e.data; (m.t === 'init' ? init(m) : look(m)).then(r=>self.postMessage({ id:m.id, r }), er=>self.postMessage({ id:m.id, err:String((er && er.message) || er) })); };
