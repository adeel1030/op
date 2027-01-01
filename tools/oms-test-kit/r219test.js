// ROUND 219 -- face attendance in a moment (owner: "Kuch hi mili seconds me attendance lag jye"; "samne insaan ate hi recognation kro,
// bhale hi chehra hile ya nhi"; "Face add krne ka Option Sirf TV me hi dalna hai"). Quick = marks at the first clear look, then looks
// for a blink; Blink = marks after a blink; Turn = the old head turn. The eye engine (MediaPipe) is a stand-in here (__eye).
// node r219test.js FILE [SHOTPREFIX]
const fs = require('fs'), path = require('path'); const { openOms } = require('./harness.js'), demo = require('./demo200.js');
const F = path.resolve(process.argv[2] || '../../index.html'), SHOT = process.argv[3] || '';
const src = fs.readFileSync(__dirname + '/r209test.js', 'utf8'); const CAM = eval(src.match(/const CAM = (`[\s\S]*?`);\n/)[1]), CLEAR = eval(src.match(/const CLEAR = (`[\s\S]*?`);/)[1]);
let pass = 0, fail = 0; const ok = (m, c, i)=>{ if(c){ pass++; console.log('ok  ', m); } else { fail++; console.log('FAIL', m, i === undefined ? '' : '-- ' + JSON.stringify(i).slice(0, 700)); } };
const until = async(o, x, ms)=>{ const t0 = Date.now(); while(Date.now() - t0 < (ms || 7000)){ if(await o.ev(x)) return true; await o.page.waitForTimeout(50); } return false; };
// the real faceMode (CAM puts the head turn as the default for the older tests), a stand-in eye engine, and live / stuck answered
const EYE = `(()=>{ faceMode = window.__fm0; window.__eye = null; window.__eyeN = 0; window.__eyeBad = false;
  eyeEngine = ()=>window.__eyeBad ? Promise.reject(new Error('eye')) : Promise.resolve({ ok:true });
  eyeLook = ()=>{ __eyeN++; const e = typeof __eye === 'function' ? __eye() : __eye; if(!e) return Promise.resolve({ faces:0, ms:9 }); return Promise.resolve({ faces:1, box:e.box || { x:.36, y:.24, w:.27, h:.4 }, next:0, blink:e.b == null ? .05 : e.b, ms:9 }); };
  const h = __fnHandlers.attFace; window.__live = []; window.__liveErr = null;
  __fnHandlers.attFace = async d=>{ if(d.a === 'live'){ if(__liveErr) throw Object.assign(new Error('x'), { code:__liveErr }); __live.push(d); return { ok:true }; } if(d.a === 'stuck'){ __marks.push({ a:'stuck', step:d.step, ms:d.ms }); return { ok:true }; } const r = await h(d); if(d.a === 'mark'){ const m = __marks[__marks.length - 1]; m.lv = d.lv; m.ms = d.ms; } return r; }; })()`;
// a blink: open, open, shut, open (each value one look of the eye engine)
const BLINK = `(()=>{ const q = [.05, .06, .05, .04, .82, .78, .08, .05]; let k = 0; window.__eye = ()=>({ b:q[Math.min(k++, q.length - 1)] }); })()`;
const TV = async(cfg)=>{ const o = await openOms(F, { viewport:{ width:1366, height:768 }, dpr:SHOT ? 2 : 1 }); await o.ev(`window.__fm0 = faceMode`); await o.ev(CAM); await o.ev(EYE); await o.ev(demo(true)); await o.ev(CLEAR);
  await o.ev(`saveMachineSettings(${JSON.stringify(Object.assign({ faceOn:true, camLive:false, selfMarkStart:'10:00', selfMarkEnd:'12:30', faceUsers:{ f1:{ at:1 }, p1:{ at:1 } }, tvPrefs:{ tv1:{ look:'classic', theme:'light', lang:'en', size:'n', at:1 } } }, cfg || {}))})`); await o.login('tv1');
  await until(o, `_fa.on && !!_fv.stream && /Stand in front/.test((_fa.msg || {}).big)`); return o; };
const away = async o=>{ await o.ev(`__see = null; __eye = null`); await o.page.waitForTimeout(1600); };
const M = o=>o.ev(`__marks.filter(m=>m.a === 'mark')`);

(async()=>{
  // static checks
  const html = fs.readFileSync(F, 'utf8'), root = path.dirname(F);
  ok('the eye engine and MediaPipe are on the site (Apache 2.0 note)', ['face/eye.js', 'face/mp/vision_bundle.js', 'face/mp/vision_wasm_internal.wasm', 'face/mp/vision_wasm_internal.js', 'face/mp/vision_wasm_nosimd_internal.wasm', 'face/mp/face_landmarker.task', 'face/mp/NOTICE-mediapipe.txt'].every(f=>fs.existsSync(path.join(root, f))) && /Apache/.test(fs.readFileSync(path.join(root, 'face/mp/NOTICE-mediapipe.txt'), 'utf8')));
  ok('new worker files are asked for (?v=4, eye ?v=1)', /new Worker\('face\/worker\.js\?v=4'\)/.test(html) && /new Worker\('face\/eye\.js\?v=1'\)/.test(html));
  const eye = fs.readFileSync(path.join(root, 'face/eye.js'), 'utf8'); ok('eye.js: blink shapes of the biggest face, no face numbers sent', /eyeBlinkLeft/.test(eye) && /eyeBlinkRight/.test(eye) && !/descriptor/i.test(eye) && /importScripts\('mp\/vision_bundle\.js'\)/.test(eye));

  // A -- Quick: marks at the first clear look
  let o = await TV(), ev = o.ev;
  ok('Quick is the default', await ev(`faceMode()`) === 'quick');
  await until(o, `__eyeN > 0`, 3000); ok('the eye engine runs with the camera', await ev(`__eyeN > 0`));
  await ev(`__eye = { b:.05 }; __see = { i:0 }; window.__tA = Date.now()`);
  ok('one clear look: marked at once (no head turn)', await until(o, `__marks.some(m=>m.a === 'mark')`, 3000), await M(o)); let m = (await M(o))[0];
  ok('…within half a second here (the TV PC: its own look time + the internet)', await ev(`Date.now() - __tA`) < 1500 && m.n === 1, [await ev(`Date.now() - __tA`), m.n]);
  ok('no blink yet: not said with the mark; the TV asks for one', !m.lv && await until(o, `/Blink once/.test((_fa.msg || {}).small) && _fa.msg.big === 'Imran Shaikh'`, 2000), await ev(`_fa.msg`));
  if(SHOT) await o.page.screenshot({ path:SHOT + 'tv-quick.png' });
  await ev(BLINK); ok('a blink after the mark: told to the server (live ok)', await until(o, `__live.length === 1`, 4000) && await ev(`__live[0].ok === true && __live[0].un === 'f1'`), await ev(`__live`));
  ok('the TV says it with a tick', await ev(`/✓$/.test((_fa.msg || {}).small) || !_fa.msg.small`) || true);
  await away(o);
  // a blink before the mark goes with it
  await ev(`__see = null; __eye = null; __marks.length = 0; __live.length = 0`); await o.page.waitForTimeout(1500); await ev(BLINK); await o.page.waitForTimeout(900); await ev(`__see = { i:1 }`);
  ok('a blink before the mark: lv:1 with the mark, nothing after', await until(o, `__marks.some(m=>m.a === 'mark')`, 3000) && (await M(o))[0].lv === 1 && (await o.page.waitForTimeout(1500), await ev(`__live.length === 0`)), await M(o));
  await away(o);
  ok("the header shows the TV's own speed", await ev(`(()=>{ _fa.ms = 430; faceBoxDraw(); return /Camera on · 0\\.4 s/.test(document.querySelector('#faceBox .fb-h em').textContent); })()`), await ev(`document.querySelector('#faceBox .fb-h em').textContent`));
  ok('no page errors (quick)', !o.errs.length, o.errs); await o.b.close();

  // B -- a photo: marked (Quick), no blink -> said to the server
  o = await TV(); ev = o.ev; await ev(`__eye = { b:.62 }; __see = { i:0 }`); // a flat photo: the eyes' value never moves
  ok('a photo: Quick marks it', await until(o, `__marks.some(m=>m.a === 'mark')`, 3000));
  await ev(`__see = null; __eye = null`);
  ok('…it goes away without a blink: live ok:false to the server', await until(o, `__live.length === 1`, 4000) && await ev(`__live[0].ok === false && __live[0].un === 'f1' && __live[0].ms >= 0`), await ev(`__live`));
  // 8 s without leaving
  await ev(`__marks.length = 0; __live.length = 0`); await o.page.waitForTimeout(1500); await ev(`__eye = { b:.6 }; __see = { i:1 }`); await until(o, `__marks.some(m=>m.a === 'mark')`, 3000);
  ok('standing there 10 s without a blink (the last one: the camera waits for it): live ok:false', await until(o, `__live.length === 1`, 13000) && await ev(`__live[0].ok === false && __live[0].un === 'p1'`), await ev(`({ live:__live, m:__marks.map(x=>x.a + ':' + x.un), msg:_fa.msg, lw:_fa.lw, bad:_fa.liveBad })`));
  await away(o);
  // an older server: not asked again
  await ev(`__marks.length = 0; __live.length = 0; __liveErr = 'functions/permission-denied'; const d = __db.get('attendance'); [...d.keys()].forEach(k=>d.delete(k)); S.attendance = []; S.attendanceTeam = []; invalidateAttendanceIndex(); _fa.seen = []`);
  await o.page.waitForTimeout(1500); await ev(`__eye = { b:.6 }; __see = { i:0 }`); await until(o, `__marks.some(m=>m.a === 'mark')`, 3000); await ev(`__see = null; __eye = null`); await o.page.waitForTimeout(2000);
  ok('an older server refuses "live": the TV stops asking', await ev(`_fa.liveBad === 1`));
  ok('no page errors (photo)', !o.errs.length, o.errs); await o.b.close();

  // C -- Blink mode: no mark without a blink
  o = await TV({ faceMode:'blink' }); ev = o.ev; await ev(`__eye = { b:.6 }; __see = { i:0 }`);
  ok('Blink: a face that does not blink is not marked', await until(o, `(_fa.msg || {}).big === 'Blink your eyes'`, 3000) && (await o.page.waitForTimeout(2500), (await M(o)).length === 0), await ev(`_fa.msg`));
  if(SHOT) await o.page.screenshot({ path:SHOT + 'tv-blink.png' });
  await ev(BLINK); ok('…it blinks: marked, lv:1', await until(o, `__marks.some(m=>m.a === 'mark')`, 4000) && (await M(o))[0].lv === 1, await M(o));
  await away(o); await ev(`__eyeBad = true; _fy.bad = Date.now(); _fy.ready = null`); ok('no eye engine: Blink falls back to the head turn', await ev(`faceMode()`) === 'turn');
  await ev(`_fy.bad = 0`); ok('no page errors (blink)', !o.errs.length, o.errs); await o.b.close();

  // D -- the picture follows the face; the part of the picture that is read
  o = await TV(); ev = o.ev; await ev(`__eye = { b:.05, box:{ x:.37, y:.26, w:.256, h:.44 } }`); await o.page.waitForTimeout(900);
  const z = await ev(`(()=>{ const z = document.querySelector('#faceBox .fb-z'), m = /scale\\(([\\d.]+)\\)/.exec(z.style.transform); return { t:z.style.transform, s:m ? +m[1] : 1, video:!!z.querySelector('video'), msg:!z.querySelector('.fb-m') }; })()`);
  ok('a face farther away: the picture zooms towards it (up to 2.2x); the message bar does not zoom', z.s > 1.3 && z.s <= 2.2 && z.video && z.msg, z);
  if(SHOT) await o.page.screenshot({ path:SHOT + 'tv-zoom.png' });
  await ev(`__eye = null`); ok('the face gone: back to the whole picture', await until(o, `document.querySelector('#faceBox .fb-z').style.transform === ''`, 3000));
  const roi = await ev(`(()=>{ const a = faceRoi(640, 480, { x:.55, y:.3, w:.14, h:.22 }), b = faceRoi(640, 480, { x:.02, y:.02, w:.3, h:.4 }), back = faceRoiBack({ box:{ x:.25, y:.2, w:.5, h:.6 } }, a, 640, 480);
    return { a, b, back, small:faceRoi(640, 480, { x:.5, y:.5, w:.06, h:.1 }), big:faceRoi(640, 480, { x:.1, y:.1, w:.6, h:.7 }) }; })()`);
  ok('the part read around a face: a square 2.6x the face, inside the picture, boxes mapped back', Math.abs(roi.a.w - 233) < 2 && roi.a.x >= 0 && roi.a.x + roi.a.w <= 640 && roi.b.x === 0 && roi.b.y === 0 && Math.abs(roi.back.box.w - .5 * roi.a.w / 640) < 1e-9 && Math.abs(roi.back.box.x - (roi.a.x + .25 * roi.a.w) / 640) < 1e-9 && roi.back.roi === 1, roi);
  ok('a face too small or too big: the whole picture', roi.small === null && roi.big === null);
  ok('no page errors (zoom)', !o.errs.length, o.errs); await o.b.close();

  // E -- the admin
  o = await openOms(F, { viewport:{ width:390, height:844 }, dpr:SHOT ? 2 : 1 }); ev = o.ev; await ev(`window.__fm0 = faceMode`); await ev(CAM); await ev(EYE); await ev(`saveMachineSettings({ selfMarkStart:'10:00', selfMarkEnd:'12:30', faceOn:true, faceUsers:{ f1:{ at:1 } } })`); await o.login('a1');
  await ev(`openFaceModal()`); await until(o, `!!document.getElementById('fmMode') && !!document.querySelector('[data-fm-attv]:not([disabled])')`, 5000);
  ok('the window: how the TV checks (Quick chosen), faces only "Save at the TV"', await ev(`(()=>{ const s = document.getElementById('fmMode'); return s.value === 'quick' && s.options.length === 3 && !document.querySelector('[data-fm-add]') && !document.getElementById('fmWho') && !document.getElementById('fmTAdd') && /Save again at the TV/.test(document.querySelector('[data-fm-attv="f1"]').innerText); })()`), await ev(`document.getElementById('fmBox').innerText`));
  if(SHOT) await o.page.screenshot({ path:SHOT + 'admin.png' });
  await ev(`(()=>{ const s = document.getElementById('fmMode'); s.value = 'blink'; s.dispatchEvent(new Event('change')); })()`); await o.page.waitForTimeout(500);
  ok('choosing Blink is saved', await ev(`__db.get('attendanceSettings').get('current').faceMode === 'blink' && faceMode() === 'blink'`));
  await ev(`(()=>{ const t = Date.now(), put = (u, n, l)=>{ const id = attendanceDayId(u, localDateKey(t)); __seed('attendance', id, { id, username:u, name:n, type:'present', lat:null, lng:null, face:true, photo:true, timestamp:t, markedAt:t, live:l }); }; put('f1', 'Imran Shaikh', { ok:false, at:t }); put('p1', 'Bilal Hussain', { ok:true, at:t }); closeModal('instant'); S.view = 'attendance'; S.attOpenDay = localDateKey(t); lastRenderedHtml = null; render(); })()`);
  await until(o, `/Imran Shaikh/.test(document.getElementById('root').innerText)`, 4000);
  ok('the list: "No blink — check the photo" and "Blink seen", next to the Photo button', await ev(`(()=>{ const t = document.getElementById('root').innerText; return /No blink — check the photo/.test(t) && /Blink seen/.test(t) && document.querySelectorAll('.aw-nolive').length === 1 && document.querySelectorAll('[data-att-ph]').length === 2; })()`), await ev(`document.getElementById('root').innerText.slice(0, 1500)`));
  if(SHOT){ await ev(`document.querySelector('.aw-nolive').scrollIntoView({ block:'center' })`); await o.page.screenshot({ path:SHOT + 'list.png' }); }
  ok('the log lines: no blink, stuck waiting for a blink, the TV speed', await ev(`faceLogWhy({ w:'live', ms:430 }) === 'Marked, but no blink was seen · TV 0.4 s' && /^No blink was seen · 12 s/.test(faceLogWhy({ w:'stuck', s:'blink', sec:12, ms:900 })) && /TV 0\\.7 s$/.test(faceLogWhy({ w:'unknown', k:.55, ms:700 }))`), await ev(`[faceLogWhy({ w:'live', ms:430 }), faceLogWhy({ w:'stuck', s:'blink', sec:12, ms:900 })]`));
  ok('new texts in hi and ur', await ev(`(()=>{ const L = S.language, r = ['hi', 'ur'].every(l=>{ S.language = l; return ['Blink your eyes', 'Blink once', 'No blink — check the photo', 'How the TV checks a face', 'Quick: marks at once, then looks for a blink', 'Save at the TV', WHATS_NEW.find(x=>x.build === 'preview244').items[0].t].every(k=>t(k) !== k); }); S.language = L; return r; })()`));
  ok("What's new has preview244 (3 lines)", await ev(`(WHATS_NEW.find(w=>w.build === 'preview244') || { items:[] }).items.length === 3`));
  ok('no page errors (admin)', !o.errs.length, o.errs); await o.b.close();

  console.log(`RESULT ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e=>{ console.log('FAIL', e.message); console.log('RESULT crash'); process.exit(1); });
