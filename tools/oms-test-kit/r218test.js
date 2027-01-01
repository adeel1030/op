// ROUND 218: face attendance for the people who stayed at "Look at the camera" / "Turn your head" (owner: "Kuch employees ke Face
// Recognition me Abhi b problem ho rhi h"). Straight up to .15 (somebody a little to the side), a turned head is the same face up to .62
// and never starts it over, a picture without the face keeps the progress, a narrower turned face still counts; saving a face AT the TV;
// the admin's list of today's tries without a mark.
// TZ=Asia/Kolkata OMS_NOW=2026-12-21T11:00:00 node r218test.js ../../index.html   (OLD=file: the same people on an older build, printed only)
const { openOms } = require('./harness.js'); const demo = require('./demo200.js'); const fs = require('fs'); const F = process.argv[2];
let pass = 0, fail = 0; const ok = (n, c, x)=>{ c ? pass++ : fail++; console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : ' -- ' + JSON.stringify(x === undefined ? null : x).slice(0, 500))); };
const src = fs.readFileSync(__dirname + '/r209test.js', 'utf8'); const CAM = eval(src.match(/const CAM = (`[\s\S]*?`);\n/)[1]), CLEAR = eval(src.match(/const CLEAR = (`[\s\S]*?`);/)[1]);
// the server parts that are new in this round
const SRV = `(()=>{ const f = __fnHandlers.attFace; window.__stuck = []; window.__tvE = []; window.__tvAns = null; window.__log = null;
  __fnHandlers.attFace = async d=>{ if(d.a === 'stuck'){ __stuck.push(d); return { ok:true }; }
    if(d.a === 'enrol' && d.tv){ __tvE.push(d); if(__tvAns === 'deny') throw Object.assign(new Error('x'), { code:'functions/permission-denied' }); return __tvAns || { ok:true, name:'Filler Two' }; }
    if(d.a === 'log'){ if(__log === 'old') throw Object.assign(new Error('x'), { code:'functions/invalid-argument' }); return { ok:true, l:__log || [] }; }
    return f(d); }; })()`;
// a person who does what the TV says. o: bx = where "straight" is for them (standing to the side), tr = how far they turn, mix = how far
// the turned face is from the straight one, lose = every how many turned pictures the finder loses the face, tw = face width when turned
const person = (LAT, o)=>`(()=>{ let seed = 11; const rnd = ()=>{ seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, g = ()=>{ let s = 0; for(let i = 0; i < 6; i++) s += rnd(); return (s - 3) / Math.sqrt(.5); };
  const O = ${JSON.stringify(o)}, P = { st:'s', at:0, k:0 }; window.__said = [];
  const tick = ()=>{ const now = performance.now(), m = (_fa.msg || {}).big || ''; if(__said[__said.length - 1] !== m) __said.push(m); if(P.st === 's' && /Turn your head/.test(m) && now > P.at){ P.st = 't'; P.at = now; } else if(P.st === 't'){ const h = /Hold your head/.test(m) ? 3000 : 1200; if(now - P.at > h){ P.st = 's'; P.at = now + 1500; } } };
  const f0 = faceLook;
  faceLook = (v, mn)=>{ tick(); return new Promise(a=>setTimeout(a, ${LAT})).then(()=>{ tick(); const t = P.st === 't';
    window.__see = t && O.lose && ++P.k % O.lose === 0 ? null : { i:0, turn:(O.bx || 0) + (t ? O.tr || .18 : 0) + .015 * g(), nod:.6 + .015 * g(), roll:3 * g(), mix:t && O.mix ? O.mix : 0 };
    return f0(v, mn).then(r=>{ if(r.faces && t && O.tw){ r.w = O.tw; if(r.w < (mn || .16)) delete r.d; } return r; }); }); }; })()`; // the real finder gives no numbers for a face smaller than asked for
const tv = async(file, set, w)=>{ const o = await openOms(file, { viewport:{ width:w || 1366, height:768 } }); await o.ev(CAM); await o.ev(SRV); await o.ev(demo(true)); await o.ev(CLEAR);
  await o.ev(`saveMachineSettings(${JSON.stringify(Object.assign({ faceOn:true, camLive:false, selfMarkStart:'10:00', selfMarkEnd:'12:30', faceUsers:{ f1:{ at:1 }, p1:{ at:1 } } }, set || {}))})`); await o.login('tv1'); return o; };
const until = async(o, js, ms)=>{ const t0 = Date.now(); while(Date.now() - t0 < ms){ if(await o.ev(js)) return true; await o.page.waitForTimeout(150); } return false; };
const walk = async(file, LAT, p, ms)=>{ const o = await tv(file); await o.ev(person(LAT, p)); const t0 = Date.now(); const m = await until(o, `__marks.length > 0`, ms);
  const r = { m:m ? 1 : 0, s:((Date.now() - t0) / 1000).toFixed(1), said:await o.ev(`__said`), errs:o.errs }; await o.b.close(); return r; };
(async()=>{
  const cases = [
    ['standing a little to the side (straight = .12)', { bx:.12, mix:.3 }],
    ['the turned face is .58 from the straight one (often on a real head)', { mix:.58 }],
    ['the finder loses the turned face every 2nd picture', { lose:2, mix:.3 }],
    ['the turned face is narrower (.14 of the picture)', { tw:.14, mix:.3 }],
    ['all of it at once', { bx:-.13, mix:.55, lose:3, tw:.145 }],
  ];
  for(const [n, p] of cases){ const r = await walk(F, 1200, p, 35000); ok(`slow TV PC (1.2 s a picture), ${n}: marked`, r.m === 1, r); if(r.errs.length) ok('no page errors', false, r.errs);
    if(process.env.OLD){ const q = await walk(process.env.OLD, 1200, p, 35000); console.log(`     old build: ${q.m ? 'marked in ' + q.s + ' s' : 'NOT marked in 35 s'} · ${q.said.slice(-3).join(' / ')}`); } }
  // the TV itself, with pictures set by hand
  let o = await tv(F); const ev = o.ev, see = s=>ev(`__see = ${s}`), st = ()=>ev(`({ n:_fa.st.front.length, msg:(_fa.msg || {}).big })`);
  await see(`{ i:0 }`); await until(o, `!!_fa.st && _fa.st.front.length > 1`, 6000);
  await see(`{ i:0, turn:.2, mix:.7 }`); await o.page.waitForTimeout(1500); let s = await st();
  ok('a turned picture far from the straight one: not marked, and not back to "Look at the camera"', s.n >= 2 && await ev(`__marks.length`) === 0, s);
  await see(`{ i:1 }`); await o.page.waitForTimeout(1200); s = await st(); ok('somebody else standing straight: starts again with that person', await ev(`_fa.st.front.length > 0 && _fa.st.front[0].d[1] > .5`), s);
  await see(`{ i:0 }`); await until(o, `_fa.st.front.length > 1 && _fa.st.front[0].d[0] > .5`, 6000); await see(`null`); await o.page.waitForTimeout(1500);
  ok('no face for 3 pictures after the straight ones: the progress stays', (await st()).n >= 2);
  await o.page.waitForTimeout(2500); ok('no face for long: starts over', (await st()).n === 0);
  ok('"Look at the camera" now also says "Stand still for a moment"', /Stand still for a moment/.test(fs.readFileSync(F, 'utf8')));
  // the list of tries: somebody who never turns the head
  await ev(`FACE_STUCK_MS = 3000; _fa.stuckAt = 0`); await see(`{ i:0 }`); await until(o, `__stuck.length > 0`, 9000); await o.page.waitForTimeout(1500);
  let k = await ev(`__stuck`); ok('stood there without turning: told once, with where it stopped and the straight pictures', k.length === 1 && k[0].step === 'turn' && k[0].d.length >= 2 && k[0].sec >= 3 && k[0].dev && k[0].tf === 0, k.map(x=>Object.assign({}, x, { d:x.d.length })));
  await ev(`__stuck.length = 0; _fa.stuckAt = 0; _fa.st = _faNew()`); await see(`{ i:0, w:.1 }`); await until(o, `__stuck.length > 0`, 9000); k = await ev(`__stuck`);
  ok('stood too far: told as "far"', k.length === 1 && k[0].step === 'far', k.map(x=>x.step)); await ev(`FACE_STUCK_MS = 25000`); await see(`null`);
  // saving a face at the TV
  const job = x=>ev(`(()=>{ const now = Date.now(); S.attendanceSettings = Object.assign({}, S.attendanceSettings, { faceEnrol:Object.assign({ at:now, until:now + 180000, by:'a1', id:'u_f2', un:'f2', test:null, name:'Filler Two', done:null, last:null }, ${JSON.stringify(x || {})}) }); return now; })()`);
  await ev(`saveMachineSettings({ faceUsers:{} })`); await ev(`S.attendanceSettings = Object.assign({}, S.attendanceSettings, { faceUsers:{} })`); await o.page.waitForTimeout(2500);
  ok('nobody to wait for: the camera is off', !await ev(`_fa.on`));
  let at = await job(); await until(o, `_fa.on && _fa.job > 0`, 4000); await see(`{ i:3 }`); await o.page.waitForTimeout(1200);
  ok('a job from the admin: the camera is on and says whose face', await ev(`_fa.on && /Saving the face of Filler Two/.test(document.getElementById('faceBox').textContent) && /Saving a face/.test(document.querySelector('#faceBox .fb-h').textContent)`), await ev(`document.getElementById('faceBox') && document.getElementById('faceBox').textContent`));
  await until(o, `__tvE.length > 0`, 8000); let e = await ev(`__tvE`);
  ok('5 straight pictures go to the server with the job, not a name', e.length === 1 && e[0].at === at && e[0].d.length === 5 && e[0].tv === true && !e[0].un && !e[0].id && e[0].dev, e.map(x=>Object.assign({}, x, { d:x.d.length })));
  await o.page.waitForTimeout(600); ok('saved: the TV says so', await ev(`/Filler Two ✓/.test(document.getElementById('faceBox').textContent) && /Face saved/.test(document.getElementById('faceBox').textContent)`));
  await o.page.waitForTimeout(7500); ok('then the camera goes off by itself', !await ev(`_fa.on`) && await ev(`__tvE.length`) === 1);
  await ev(`__tvAns = { ok:false, why:'like', name:'Packer One' }`); await job(); await see(`{ i:3 }`); await until(o, `__tvE.length > 1`, 9000); await o.page.waitForTimeout(500);
  ok('somebody else\'s face: says so, the job goes on', await ev(`/Already saved for somebody else/.test(document.getElementById('faceBox').textContent) && /Packer One/.test(document.getElementById('faceBox').textContent) && _fa.job > 0`));
  await ev(`__tvAns = 'deny'`); await until(o, `__tvE.length > 2`, 9000); await o.page.waitForTimeout(600);
  ok('an older server: says which .bat is missing and stops asking', await ev(`/FACE-TV-DEPLOY/.test(document.getElementById('faceBox').textContent)`)); const n3 = await ev(`__tvE.length`); await o.page.waitForTimeout(4000); ok('…and does not keep asking', await ev(`__tvE.length`) === n3);
  ok('no page errors on the TV', !o.errs.length, o.errs); await o.b.close();
  // the admin's window
  o = await openOms(F, { viewport:{ width:390, height:844 } }); await o.ev(CAM); await o.ev(SRV); await o.login('a1'); await o.ev(`saveMachineSettings({ faceOn:true })`);
  await o.ev(`openFaceModal()`); await until(o, `!!document.querySelector('[data-fm-attv]')`, 5000);
  ok('an allowed TV and the switch on: every person has "At the TV"', await o.ev(`document.querySelectorAll('[data-fm-attv]:not([disabled])').length > 2 && !document.querySelector('[data-fm-add]')`));
  await o.ev(`document.querySelector('[data-fm-attv="f1"]').click()`); await o.page.waitForTimeout(400);
  ok('it asks first (the person agrees)', await o.ev(`/agrees/.test(document.querySelector('.app-alert-overlay').textContent) && /factory TV/.test(document.querySelector('.app-alert-overlay').textContent)`));
  await o.ev(`document.getElementById('appConfirmOkBtn').click()`); await o.page.waitForTimeout(700);
  let j = await o.ev(`__db.get('attendanceSettings').get('current').faceEnrol`);
  ok('the job is saved: who, for 3 minutes, older answers cleared', j && j.un === 'f1' && j.id && j.name && j.until - j.at === 180000 && j.by === 'a1' && j.test === null && j.done === null && j.last === null, j);
  ok('the window says the TV is saving it', await o.ev(`/The TV is saving the face of/.test(document.getElementById('fmBox').textContent) && !!document.getElementById('fmJobStop')`));
  await o.ev(`(()=>{ const j = S.attendanceSettings.faceEnrol; S.attendanceSettings = Object.assign({}, S.attendanceSettings, { faceEnrol:Object.assign({}, j, { last:{ ok:false, why:'like', name:'Packer One', at:Date.now(), j:j.at } }) }); })()`); await o.page.waitForTimeout(2000);
  ok('a refusal from the TV shows in the window by itself', await o.ev(`/Already saved for somebody else/.test(document.getElementById('fmBox').textContent) && /Packer One/.test(document.getElementById('fmBox').textContent)`));
  await o.ev(`(()=>{ const j = S.attendanceSettings.faceEnrol; S.attendanceSettings = Object.assign({}, S.attendanceSettings, { faceEnrol:Object.assign({}, j, { until:0, done:{ ok:true, name:'Filler Two', at:Date.now(), j:j.at } }), faceUsers:Object.assign({}, S.attendanceSettings.faceUsers, { f2:{ at:Date.now() } }) }); })()`); await o.page.waitForTimeout(2000);
  ok('saved at the TV: the window shows it', await o.ev(`/Saved at the TV/.test(document.getElementById('fmBox').textContent) && !document.getElementById('fmJobStop')`));
  await o.ev(`document.getElementById('fmTName').value = 'Admin'; document.getElementById('fmTTv').click()`); await o.page.waitForTimeout(300); await o.ev(`document.getElementById('appConfirmOkBtn').click()`); await o.page.waitForTimeout(700);
  j = await o.ev(`__db.get('attendanceSettings').get('current').faceEnrol`); ok('a test face at the TV: the job has the name and no login', j && j.test === 'Admin' && j.name === 'Admin' && j.un === null && j.id === null && j.done === null, j);
  await o.ev(`document.getElementById('fmJobStop').click()`); await o.page.waitForTimeout(700); ok('Cancel ends the job', (await o.ev(`__db.get('attendanceSettings').get('current').faceEnrol.until`)) === 0);
  await o.ev(`__log = [{ at:Date.now() - 60000, w:'stuck', s:'turn', n:'Filler One', tf:0, nf:2, sec:31 }, { at:Date.now() - 30000, w:'unknown', n:'Packer One', k:.53 }, { at:Date.now(), w:'stuck', s:'front', n:'', near:'', sec:26 }]`);
  await o.ev(`document.getElementById('fmLogGo').click()`); await until(o, `!!document.querySelector('.fm-lg')`, 4000); let tx = await o.ev(`document.getElementById('fmLog').textContent`);
  ok("today's tries: newest first, with who and where it stopped", await o.ev(`document.querySelectorAll('.fm-lg').length`) === 3 && /Unknown face[\s\S]*Packer One[\s\S]*Face not recognised \(0\.53\)[\s\S]*Filler One[\s\S]*The head turn was not seen · 31 s/.test(tx), tx);
  await o.ev(`__log = 'old'`); await o.ev(`document.getElementById('fmLogGo').click()`); await o.page.waitForTimeout(800);
  ok('an older server: says which .bat is missing', /FACE-TV-DEPLOY/.test(await o.ev(`document.getElementById('fmLog').textContent`)));
  await o.ev(`closeModal('instant'); __tvOk = false; openFaceModal()`); await o.page.waitForTimeout(1500); ok('no allowed TV: "Save at the TV" cannot be pressed, says why', await o.ev(`![...document.querySelectorAll('[data-fm-attv]')].some(b=>!b.disabled) && document.getElementById('fmTTv').disabled && !!document.querySelector('.fm-notv')`));
  ok("build + What's new 243 (en, hi, ur)", await o.ev(`Number(/preview(\\d+)$/.exec(APP_BUILD)[1]) >= 243 && document.querySelector('meta[name=app-build]').content === APP_BUILD && (e=>!!e && ['hi', 'ur'].every(l=>{ S.language = l; const ok = e.items.concat(['Stand still for a moment', 'Saving the face of', 'Face saved.', 'At the TV', 'Today: not marked at the camera', 'The head turn was not seen', 'Unknown face', 'Saving at the TV needs FACE-TV-DEPLOY.bat on the office PC first.'].map(t=>({ t }))).every(i=>t(i.t) !== i.t); S.language = 'en'; return ok; }))(WHATS_NEW.find(x=>x.build === 'preview243'))`));
  ok('no page errors in the admin window', !o.errs.length, o.errs); await o.b.close();
  console.log(`RESULT ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); })();
