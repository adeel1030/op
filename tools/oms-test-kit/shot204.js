// ROUND 204 screenshots: node shot204.js FILE OUTPREFIX -> Home (open, closed) and the batch dropdown at packing
const { openOms } = require('./harness.js'); const fs = require('fs');
const SETUP = eval('(' + fs.readFileSync(__dirname + '/r156test.js', 'utf8').match(/const SETUP = (\(extra\)=>`[\s\S]*?`);/)[1] + ')');
(async()=>{ const [,, F, out] = process.argv, o = await openOms(F, { dpr:2, viewport:{ width:390, height:844 } }), ev = o.ev, pg = o.page, w = ms=>pg.waitForTimeout(ms);
  await ev(`localStorage.setItem('oms:planSet', JSON.stringify({ planSwitchHour:23, planShiftStart:9, planShiftEnd:18 }))`); await o.login('a1'); await w(300);
  await ev(SETUP(`{ planPins:[], planApproveHour:20 }`)); await ev(`saveMachineSettings(Object.assign({}, S.attendanceSettings))`); await w(200);
  await ev(`wlSave(localDateKey(Date.now()), { f:[{ k:'Castor Oil__100ml', q:600, a:Date.now() }, { k:'Almond Oil__50ml', q:400, a:Date.now() }], p:[{ k:'Castor Oil__100ml', q:166, a:Date.now() }] })`);
  await ev(`S.view = 'home'; lastRenderedHtml = null; render(); scrollTo(0, 0)`); await w(500); await pg.screenshot({ path:out + '_home.png' });
  if(await pg.$('#root .fold-h')){ await pg.click('#root .fold-h'); await w(400); await pg.screenshot({ path:out + '_closed.png' }); }
  await o.b.close(); })();
