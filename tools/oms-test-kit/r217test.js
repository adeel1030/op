// ROUND 217: test faces with a name (Admin, Test 1 ...): the TV recognises them and saves no attendance; "Test on the TV for 10 minutes"
// keeps the TV's camera on, also outside the marking time. The server (attFace) is a stand-in here; tools/oms-verify-reference/face-test.js checks the real one.
// TZ=Asia/Kolkata OMS_NOW=2026-12-21T11:00:00 node r217test.js ../../index.html [SHOTPREFIX]
const { openOms } = require('./harness.js'); const demo = require('./demo200.js'); const fs = require('fs'); const F = process.argv[2], SHOT = process.argv[3];
let pass = 0, fail = 0; const ok = (n, c, x)=>{ c ? pass++ : fail++; console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : ' -- ' + JSON.stringify(x === undefined ? null : x).slice(0, 500))); };
const src = fs.readFileSync(__dirname + '/r209test.js', 'utf8'); const CAM = eval(src.match(/const CAM = (`[\s\S]*?`);\n/)[1]), CLEAR = eval(src.match(/const CLEAR = (`[\s\S]*?`);/)[1]);
const until = async(o, x, ms)=>{ const t0 = Date.now(); while(Date.now() - t0 < (ms || 7000)){ if(await o.ev(x)) return true; await o.page.waitForTimeout(80); } return false; };
// the stand-in server: person 5 = the test face "Test 1"
const SRV = `(()=>{ const h = __fnHandlers.attFace; __fnHandlers.attFace = async d=>{ if(window.__old && d.a === 'enrol' && d.test) throw Object.assign(new Error('That login was not found.'), { code:'functions/not-found' });
  if(d.a === 'enrol' && d.test){ __marks.push(d); return { ok:true, slug:d.test.toLowerCase().replace(/[^a-z0-9]+/g, '-') }; }
  if(d.a === 'mark' && __see && __see.i === 5){ __marks.push({ a:'mark', test:1 }); return { ok:true, test:true, name:'Test 1' }; }
  if(d.a === 'mark' && window.__shut){ __marks.push({ a:'mark', shut:1 }); return { ok:false, why:'window' }; }
  return h(d); }; })()`;
(async()=>{
  // the admin's window
  let o = await openOms(F, { viewport:{ width:390, height:844 }, dpr:SHOT ? 2 : 1 }), ev = o.ev; await ev(CAM); await ev(SRV); await ev(`saveMachineSettings({ selfMarkStart:'10:00', selfMarkEnd:'12:30', faceOn:true })`); await o.login('a1');
  await ev(`openFaceModal()`); await o.page.waitForTimeout(400);
  ok('Test faces: name box, save button, the 10-minute test', await ev(`!!document.getElementById('fmTName') && !!document.getElementById('fmTAdd') && !!document.getElementById('fmTGo') && /Test faces: 0 \\/ 6/.test(document.getElementById('fmTests').innerText)`), await ev(`(document.getElementById('fmTests') || {}).innerText`));
  await ev(`document.getElementById('fmTAdd').click()`); await o.page.waitForTimeout(200); ok('no name: says so', /Write a name/.test(await ev(`(document.querySelector('.app-alert-message') || {}).innerText`))); await ev(`(document.getElementById('appAlertOkBtn') || document.querySelector('.app-alert-ok') || { click(){} }).click()`); await o.page.waitForTimeout(200);
  await ev(`document.getElementById('fmTName').value = 'Admin'; document.getElementById('fmTAdd').click()`); await o.page.waitForTimeout(300);
  ok('the save window names it, and the person has to agree', await ev(`/Save test face: Admin/.test(document.querySelector('.lc-modal h3').innerText) && document.getElementById('feGo').disabled`));
  if(SHOT) await o.page.screenshot({ path:SHOT + 'save.png' });
  await ev(`__see = { i:5 }; document.getElementById('feOk').click(); document.getElementById('feGo').click()`);
  ok('5 pictures, saved; back in the list with the name', await until(o, `!!document.getElementById('fmTests') && /Admin/.test(document.getElementById('fmTests').innerText)`, 9000), await ev(`(document.getElementById('feS') || {}).innerText`));
  ok('sent: test name, agreed, 5 x 128 numbers, no login', await ev(`(()=>{ const m = __marks.find(x=>x.a === 'enrol'); return !!m && m.test === 'Admin' && m.agreed === true && m.d.length === 5 && !m.id; })()`), await ev(`__marks`));
  await ev(`__see = null; saveMachineSettings({ faceTests:{ admin:{ name:'Admin', at:Date.now() }, 'test-1':{ name:'Test 1', at:Date.now() } } }); faceModalPaint()`); await o.page.waitForTimeout(300);
  await ev(`document.getElementById('fmTGo').click()`); await o.page.waitForTimeout(400);
  ok('10-minute test: saved, the window says until when and offers Stop', await ev(`(()=>{ const v = __db.get('attendanceSettings').get('current').faceTestUntil; return v > Date.now() + 9 * 60000 && v < Date.now() + 11 * 60000 && !!document.getElementById('fmTStop') && /until/.test(document.querySelector('.fm-ton').innerText); })()`));
  if(SHOT) await o.page.screenshot({ path:SHOT + 'admin.png', fullPage:true });
  await ev(`document.getElementById('fmTStop').click()`); await o.page.waitForTimeout(400); ok('Stop: off again', await ev(`!faceTestUntil() && !!document.getElementById('fmTGo')`));
  await ev(`document.querySelector('[data-fm-tdel="test-1"]').click(); document.getElementById('appConfirmOkBtn').click()`); await o.page.waitForTimeout(400);
  ok('a test face can be removed', await ev(`__marks.some(m=>m.a === 'remove' && m.un === 'test:test-1') && !faceTests()['test-1'] && !!faceTests().admin`));
  await ev(`window.__old = true; document.getElementById('fmTName').value = 'Test 2'; document.getElementById('fmTAdd').click()`); await o.page.waitForTimeout(300); await ev(`__see = { i:5 }; document.getElementById('feOk').click(); document.getElementById('feGo').click()`);
  ok('before the deploy: says which file to run', await until(o, `/FACE-TEST-DEPLOY\\.bat/.test((document.getElementById('feS') || {}).innerText)`, 9000), await ev(`(document.getElementById('feS') || {}).innerText`));
  await ev(`saveMachineSettings({ faceOn:false })`); await ev(`closeModal(); openFaceModal()`); await o.page.waitForTimeout(300); ok('face attendance off: no test button, says why', await ev(`!document.getElementById('fmTGo') && /Turn on attendance by face first/.test(document.getElementById('fmTests').innerText)`));
  ok('no page errors (admin)', !o.errs.length, o.errs); await o.b.close();
  // the TV, after the marking time (2 PM)
  o = await openOms(F, { viewport:{ width:1366, height:768 }, dpr:SHOT ? 2 : 1 }); ev = o.ev; await ev(CAM); await ev(SRV); await ev(demo(true)); await ev(CLEAR);
  await ev(`saveMachineSettings({ faceOn:true, camLive:false, selfMarkStart:'09:00', selfMarkEnd:'09:30', faceUsers:{ f1:{ at:1 }, p1:{ at:1 } }, faceTests:{ admin:{ name:'Admin', at:1 } }, tvPrefs:{ tv1:{ look:'classic', theme:'light', lang:'en', size:'n', at:1 } } })`); await o.login('tv1');
  await o.page.waitForTimeout(2500); ok('after the marking time, no test: the camera stays off', await ev(`!_fa.on && !_fv.stream`));
  await ev(`saveMachineSettings({ faceTestUntil:Date.now() + 600000 })`); ok('the test turns the camera on', await until(o, `_fa.on && !!_fv.stream && !!document.getElementById('faceBox')`, 8000));
  ok('the box says "Test until"', await until(o, `/Test until/.test(document.getElementById('faceBox').innerText)`, 4000), await ev(`document.getElementById('faceBox').innerText`));
  const turnIn = async i=>{ await ev(`_fa.st = _faNew(); _fa.seen = []; _fa.hold = 0; __see = { i:${i} }`); await until(o, `!!_fa.st && _fa.st.front.length > 1`, 5000); await ev(`__see = { i:${i}, turn:.2 }`); };
  await turnIn(5); ok('a test face: name ✓, "No attendance saved"', await until(o, `/Test 1 ✓/.test((_fa.msg || {}).big || '') && /No attendance saved/.test(_fa.msg.small) && _fa.msg.kind === 'ok'`, 9000), await ev(`_fa.msg`));
  if(SHOT){ await o.page.waitForTimeout(300); await o.page.screenshot({ path:SHOT + 'tv.png' }); }
  ok('no attendance record', await ev(`__db.get('attendance').size === 0`));
  await ev(`window.__shut = true`); await turnIn(0); ok('a real face in test time, after the marking time: "Not in the marking time", camera stays on', await until(o, `/Not in the marking time/.test((_fa.msg || {}).big || '')`, 9000) && await ev(`_fa.on && !!_fv.stream && __db.get('attendance').size === 0`), await ev(`_fa.msg`));
  await ev(`saveMachineSettings({ faceTestUntil:0 })`); ok('test stopped: the camera goes off', await until(o, `!_fa.on && !_fv.stream`, 8000));
  ok('no page errors (TV)', !o.errs.length, o.errs); await o.b.close();
  o = await openOms(F, { viewport:{ width:390, height:844 } }); await o.login('a1');
  ok("build + What's new 242 + new texts (hi, ur)", await o.ev(`+APP_BUILD.split('preview')[1] >= 242 && document.querySelector('meta[name=app-build]').content === APP_BUILD && (e=>!!e && ['hi', 'ur'].every(l=>{ S.language = l; const r = e.items.map(i=>i.t).concat(['Test faces', 'Name, e.g. Admin or Test 1', 'Save test face', 'Test on the TV for 10 minutes', 'Stop the test', 'Test until', 'Test face: recognised. No attendance saved.', 'Not in the marking time', 'Write a name.', 'Test faces need FACE-TEST-DEPLOY.bat on the office PC first.']).every(x=>t(x) !== x); S.language = 'en'; return r; }))(WHATS_NEW.find(x=>x.build === 'preview242'))`));
  await o.b.close(); console.log(`RESULT ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); })();
