// ROUND 216: face marking on a slow TV PC (owner: "face nhi pehchan pa raha"). The TV PC takes 1-2 s a picture; the move had to show in
// two pictures one after the other, and nobody held the head that long. Now the TV says "Hold your head there" after the first one and
// looks again at once. worker.js?v=3 (ROUND 211 changed the worker without a new ?v=).
// TZ=Asia/Kolkata OMS_NOW=2026-12-21T11:00:00 node r216test.js ../../index.html
const { openOms } = require('./harness.js'); const demo = require('./demo200.js'); const fs = require('fs'); const F = process.argv[2];
let pass = 0, fail = 0; const ok = (n, c, x)=>{ c ? pass++ : fail++; console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : ' -- ' + JSON.stringify(x === undefined ? null : x).slice(0, 500))); };
const src = fs.readFileSync(__dirname + '/r209test.js', 'utf8'); const CAM = eval(src.match(/const CAM = (`[\s\S]*?`);\n/)[1]), CLEAR = eval(src.match(/const CLEAR = (`[\s\S]*?`);/)[1]);
// a person who does what the TV says, after one picture; LAT = ms a picture takes; HOLD = how long the head stays turned when not asked to hold
const person = (LAT, HOLD, script)=>`(()=>{ let seed = 7; const rnd = ()=>{ seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, g = ()=>{ let s = 0; for(let i = 0; i < 6; i++) s += rnd(); return (s - 3) / Math.sqrt(.5); };
  const P = { st:'s', at:0 }; window.__said = [];
  const tick = ()=>{ const now = performance.now(), m = (_fa.msg || {}).big || ''; if(__said[__said.length - 1] !== m) __said.push(m); if(P.st === 's' && /Turn your head/.test(m) && now > P.at){ P.st = 't'; P.at = now; } else if(P.st === 't'){ const h = /Hold your head/.test(m) ? Math.max(${HOLD}, 3000) : ${HOLD}; if(now - P.at > h){ P.st = 's'; P.at = now + 1500; } } };
  const f0 = faceLook, seq = ${JSON.stringify(script || null)}; let k = 0;
  faceLook = (v, mn)=>{ tick(); return new Promise(a=>setTimeout(a, ${LAT})).then(()=>{ tick(); const tr = seq ? seq[Math.min(k++, seq.length - 1)] : (P.st === 't' ? .18 : 0); window.__see = { i:0, turn:tr + .015 * g(), nod:.6 + .015 * g(), roll:3 * g() }; return f0(v, mn); }); }; })()`;
const run = async(LAT, HOLD, script, ms)=>{ const o = await openOms(F, { viewport:{ width:1366, height:768 } }); await o.ev(CAM); await o.ev(demo(true)); await o.ev(CLEAR);
  await o.ev(`saveMachineSettings({ faceOn:true, camLive:false, selfMarkStart:'10:00', selfMarkEnd:'12:30', faceUsers:{ f1:{ at:1 }, p1:{ at:1 } } })`); await o.login('tv1'); await o.ev(person(LAT, HOLD, script));
  const t0 = Date.now(); let m = 0; while(Date.now() - t0 < ms){ m = await o.ev(`__marks.length`); if(m) break; await o.page.waitForTimeout(150); }
  const r = { m, s:((Date.now() - t0) / 1000).toFixed(1), said:await o.ev(`__said`), errs:o.errs }; await o.b.close(); return r; };
(async()=>{
  const html = fs.readFileSync(F, 'utf8');
  ok('the worker is asked for as a new file (?v=3 or later)', /new Worker\('face\/worker\.js\?v=[3-9]'\)/.test(html) && !/worker\.js\?v=2/.test(html));
  ok('the worker gives turn, nod and roll (ROUND 211)', /nod:b, roll:/.test(fs.readFileSync(__dirname + '/../../face/worker.js', 'utf8')));
  let r = await run(1500, 1000, null, 30000); ok('slow TV PC (1.5 s a picture), the head turned for a second: marked', r.m === 1, r); ok('it said "Hold your head there"', r.said.includes('Hold your head there'), r.said);
  r = await run(2500, 600, null, 40000); ok('very slow TV PC (2.5 s a picture), a quick turn: marked', r.m === 1, r);
  r = await run(400, 1000, null, 20000); ok('a quick PC: marked', r.m === 1, r);
  r = await run(300, 1000, [0, 0, 0, .2, 0, 0, 0, 0, 0, 0, 0, 0], 6000); ok('one turned picture only (a waved photo now and then): not marked', r.m === 0, r);
  r = await run(300, 1000, [0, 0, 0, .2, 0, .2, 0, .2, 0, .2, 0, 0], 6000); ok('turned pictures never two in a row: not marked', r.m === 0, r);
  r = await run(300, 1000, [0, 0, 0, .2, -.2, 0, 0, 0], 5000); ok('two in a row to opposite sides: not marked', r.m === 0, r); ok('no page errors', !r.errs.length, r.errs);
  const o = await openOms(F, { viewport:{ width:390, height:844 } }); await o.login('a1');
  ok("build + What's new 241 (en, hi, ur)", await o.ev(`Number(/preview(\\d+)$/.exec(APP_BUILD)[1]) >= 241 && document.querySelector('meta[name=app-build]').content === APP_BUILD && (e=>!!e && ['hi', 'ur'].every(l=>{ S.language = l; const ok = e.items.concat([{ t:'Hold your head there' }, { t:'Checking the move…' }]).every(i=>t(i.t) !== i.t); S.language = 'en'; return ok; }))(WHATS_NEW.find(x=>x.build === 'preview241'))`));
  await o.b.close(); console.log(`RESULT ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); })();
