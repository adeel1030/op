// ROUND 220 -- the owner: "TV me updates der se arhe h". The two face engines kept their memory (about 300 MB more than preview243,
// 2 GB factory PC) after the camera went off. Now both close a minute after the camera is off; a stuck eye engine no longer keeps the
// camera on or the face engine resting. node r220test.js FILE
const fs = require('fs'), path = require('path'); const { openOms } = require('./harness.js'), demo = require('./demo200.js');
const F = path.resolve(process.argv[2] || '../../index.html');
const src = fs.readFileSync(__dirname + '/r209test.js', 'utf8'); const CAM = eval(src.match(/const CAM = (`[\s\S]*?`);\n/)[1]), CLEAR = eval(src.match(/const CLEAR = (`[\s\S]*?`);/)[1]);
const s219 = fs.readFileSync(__dirname + '/r219test.js', 'utf8'); const EYE = eval(s219.match(/const EYE = (`[\s\S]*?`);\n/)[1]);
let pass = 0, fail = 0; const ok = (m, c, i)=>{ if(c){ pass++; console.log('ok  ', m); } else { fail++; console.log('FAIL', m, i === undefined ? '' : '-- ' + JSON.stringify(i).slice(0, 700)); } };
const until = async(o, x, ms)=>{ const t0 = Date.now(); while(Date.now() - t0 < (ms || 7000)){ if(await o.ev(x)) return true; await o.page.waitForTimeout(100); } return false; };
const TV = async()=>{ const o = await openOms(F, { viewport:{ width:1366, height:768 } }); await o.ev(`window.__fm0 = faceMode`); await o.ev(CAM); await o.ev(EYE); await o.ev(demo(true)); await o.ev(CLEAR);
  await o.ev(`saveMachineSettings({ faceOn:true, camLive:false, selfMarkStart:'10:00', selfMarkEnd:'12:30', faceUsers:{ f1:{ at:1 }, p1:{ at:1 } }, tvPrefs:{ tv1:{ look:'classic', theme:'light', lang:'en', size:'n', at:1 } } })`); await o.login('tv1');
  await until(o, `_fa.on && !!_fv.stream && /Stand in front/.test((_fa.msg || {}).big)`); return o; };

(async()=>{
  const html = fs.readFileSync(F, 'utf8'), b = (html.match(/const APP_BUILD = "([^"]+)"/) || [])[1], n = +((b || '').match(/preview(\d+)/) || [])[1];
  ok('build preview245 or later, meta the same', n >= 245 && html.indexOf(`<meta name="app-build" content="${b}">`) >= 0, b);
  ok('WHATS_NEW preview245 (en / hi / ur)', /build:'preview245'/.test(html) && (html.match(/The factory TV is quicker again after the attendance time/g) || []).length === 3);

  let o = await TV(), ev = o.ev;
  // A -- the engines are closed a minute after the camera is off, never while it is on
  await ev(`window.__tm = [0, 0]; window.__fw = { terminate(){ __tm[0]++; } }; window.__yw = { terminate(){ __tm[1]++; } }; _fcW = __fw; _fy.w = __yw; _fa.offAt = Date.now() - 120000`);
  await o.page.waitForTimeout(2300);
  ok('camera on: the engines stay (however long ago it was off before)', await ev(`_fcW === __fw && _fy.w === __yw && __tm[0] + __tm[1] === 0 && !_fa.offAt`), await ev(`({ tm:__tm, off:_fa.offAt })`));
  // B -- the eye engine gets stuck after the first person: the second is still marked, the blink watch ends, the camera goes off
  await ev(`__eye = { b:.05 }; __see = { i:0 }`);
  ok('first person marked (Quick)', await until(o, `__marks.filter(m=>m.a === 'mark').length === 1`, 4000));
  await ev(`eyeLook = ()=>new Promise(()=>{}); window.__stuckAt = Date.now()`); // the worker never answers again
  await ev(`__see = null`); await o.page.waitForTimeout(800); await ev(`__see = { i:1 }`);
  ok('the eye engine stuck: the next person is still marked (the face engine does not rest on an old box)', await until(o, `__marks.filter(m=>m.a === 'mark').length === 2`, 9000), await ev(`({ m:__marks, eye:_fa.eye && { t0:_fa.eye.t0, box:!!_fa.eye.box }, done:_fa.done && _fa.done.t })`));
  ok('…the blink watch still ends (live ok:false for both)', await until(o, `__live.length >= 2`, 9000) && await ev(`__live.every(x=>x.ok === false)`), await ev(`({ live:__live, lw:_fa.lw })`));
  ok('everybody present: the camera goes off although the eye engine is stuck', await until(o, `!_fa.on`, 12000), await ev(`({ on:_fa.on, endAt:_fa.endAt, lw:!!_fa.lw })`));
  // C -- off: after a minute both engines are closed and their memory goes
  await ev(`__tm = [0, 0]; __fw = { terminate(){ __tm[0]++; } }; __yw = { terminate(){ __tm[1]++; } }; _fcW = __fw; _fcReady = Promise.resolve(1); _fy.w = __yw; _fy.ready = Promise.resolve(1); _fcCv = document.createElement('canvas'); _fa.offAt = 0`);
  await o.page.waitForTimeout(1500);
  ok('camera off: not closed at once', await ev(`__tm[0] + __tm[1] === 0 && _fa.offAt > 0`), await ev(`({ tm:__tm, off:_fa.offAt })`));
  await ev(`_fa.offAt = Date.now() - FACE_FREE_MS + 500`); await o.page.waitForTimeout(2200);
  ok('a minute later: both workers closed, canvases dropped', await ev(`__tm[0] === 1 && __tm[1] === 1 && !_fcW && !_fcReady && !_fy.w && !_fy.ready && !_fcCv && !_fy.cv`), await ev(`({ tm:__tm, fc:!!_fcW, fy:!!_fy.w })`));
  await o.page.waitForTimeout(1500); ok('…and not again', await ev(`__tm[0] === 1 && __tm[1] === 1 && !_fa.offAt`));
  ok('no page errors', !o.errs.length, o.errs); await o.b.close();

  // B2 -- stuck while the camera stays on (nobody marked): 3 looks without an answer = the eye engine rests 30 min, its worker closed
  o = await TV(); ev = o.ev; await ev(`window.__yw = { terminate(){ window.__yt = 1; } }; _fy.w = __yw; eyeLook = ()=>new Promise(()=>{})`);
  ok('3 looks without an answer: the eye engine rests (30 min), its worker closed', await until(o, `eyeBroken() && !_fy.w && !_fy.ready && window.__yt === 1`, 22000), await ev(`({ bad:_fy.bad, slow:_fy.slow, w:!!_fy.w })`));
  ok('…the camera stays on for the people (face engine alone)', await ev(`_fa.on && faceMode() === 'quick'`)); await o.b.close();

  // D -- the next camera loads the engine again (a real worker over file:// cannot start here: faceEngine() makes a new one)
  o = await openOms(F, { viewport:{ width:800, height:600 } });
  ok('after closing, faceEngine() starts a new worker', await o.ev(`(()=>{ faceEngine().catch(()=>{}); const a = _fcW; faceFree(); faceEngine().catch(()=>{}); return !!a && !!_fcW && a !== _fcW; })()`));
  ok('phones: nothing runs (no workers)', await o.ev(`(()=>{ faceFree(); _fa.offAt = 0; faceFreeTick(); return !_fcW && !_fy.w && !_fa.offAt; })()`));
  await o.b.close();
  console.log(`RESULT ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
