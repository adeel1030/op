/* M A Products INDIA -- ROUND 219: watches the face many times a second on the factory TV: where it is (for the zoom) and
   whether the eyes blink (a photo or a screen does not blink). MediaPipe Face Landmarker 0.10.14 (Apache 2.0, see mp/NOTICE).
   Nothing leaves the device from here; it gives no face numbers, the person is still recognised by worker.js. */
var module = { exports:{} }, exports = module.exports; // the library is written for CommonJS
importScripts('mp/vision_bundle.js'); // .js: a worker refuses a script served as another type
const MPV = module.exports;
let fl = null, last = 0;
async function init(){
  const here = self.location.href.replace(/[^/]*$/, '') + 'mp';
  const files = await MPV.FilesetResolver.forVisionTasks(here);
  fl = await MPV.FaceLandmarker.createFromOptions(files, { baseOptions:{ modelAssetPath:here + '/face_landmarker.task', delegate:'CPU' }, runningMode:'VIDEO', numFaces:2, outputFaceBlendshapes:true });
  return { ok:true };
}
// { faces, box (0-1 of the picture, the biggest face), next (second face width / first), blink (0 open - 1 shut, both eyes), ms }
function look(m){
  const t0 = Date.now(), ts = Math.max(last + 1, Math.round(m.ts)); last = ts;
  const r = fl.detectForVideo(new ImageData(new Uint8ClampedArray(m.buf), m.w, m.h), ts), out = { faces:r.faceLandmarks.length };
  if(out.faces){
    const boxes = r.faceLandmarks.map(p=>{ let x0 = 1, y0 = 1, x1 = 0, y1 = 0; p.forEach(q=>{ if(q.x < x0) x0 = q.x; if(q.y < y0) y0 = q.y; if(q.x > x1) x1 = q.x; if(q.y > y1) y1 = q.y; }); return { x:x0, y:y0, w:x1 - x0, h:y1 - y0 }; });
    let k = 0; boxes.forEach((b, i)=>{ if(b.w > boxes[k].w) k = i; });
    out.box = boxes[k]; out.next = boxes.length > 1 ? Math.max(...boxes.filter((b, i)=>i !== k).map(b=>b.w)) / boxes[k].w : 0;
    const bs = r.faceBlendshapes && r.faceBlendshapes[k] ? r.faceBlendshapes[k].categories : [], g = n=>{ const c = bs.find(x=>x.categoryName === n); return c ? c.score : 0; };
    out.blink = (g('eyeBlinkLeft') + g('eyeBlinkRight')) / 2;
  }
  out.ms = Date.now() - t0; return out;
}
self.onmessage = e=>{ const m = e.data; Promise.resolve().then(()=>m.t === 'init' ? init() : look(m)).then(r=>self.postMessage({ id:m.id, r }), er=>self.postMessage({ id:m.id, err:String((er && er.message) || er) })); };
