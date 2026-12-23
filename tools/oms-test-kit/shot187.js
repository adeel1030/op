// ROUND 187 screenshots: node shot187.js FILE OUT.png [tv|phone]
// An approved day (saved yesterday 7 PM) has Castor Oil 100ml 300 pc; it was filled yesterday at 8 PM. preview211 still shows it
// ("kept from the approved plan"); preview212 does not.
const { openOms } = require('./harness.js'); const fs = require('fs');
const SETUP = eval('(' + fs.readFileSync(__dirname + '/r156test.js', 'utf8').match(/const SETUP = (\(extra\)=>`[\s\S]*?`);/)[1] + ')');
(async()=>{ const mode = process.argv[4] || 'tv';
  const o = await openOms(process.argv[2], mode === 'tv' ? { viewport:{ width:1366, height:768 }, dpr:2 } : { viewport:{ width:390, height:844 }, dpr:2 }); const ev = o.ev, pg = o.page;
  await ev(`localStorage.setItem('oms:planSet', JSON.stringify({ planSwitchHour:24, planShiftStart:9, planShiftEnd:18, planBreakMin:60, planLunchAt:13, planRestMin:0 }))`);
  await o.login('a1'); await pg.waitForTimeout(400);
  await ev(SETUP(`{ planPins:[], planApproveHour:23.5 }`)); await ev(`saveMachineSettings(Object.assign({}, S.attendanceSettings))`); await pg.waitForTimeout(300);
  await ev(`(()=>{ const n = Date.now(), H = 36e5, td = localDateKey(n);
    const pins = [{ day:td, at:n - 17 * H, ok:{ at:n - 17 * H, by:'Auto', auto:true }, rows:[{ k:'Castor Oil__100ml', q:300, v:'', b:1, t:0 }, { k:'Mustard Oil__1L', q:200, v:'m:pneu', b:0, t:0 }] }];
    S.attendanceSettings = Object.assign({}, S.attendanceSettings, { planPins:pins });
    S.activityLog = [{ id:'y1', kind:'filling', key:'Castor Oil__100ml', qty:300, at:n - 16 * H, method:'manual', by:'f1', byName:'Filling Team' }];
    S.readyStock = Object.assign({}, S.readyStock, { 'Castor Oil__100ml':400 });
    _ppMemo = { key:null }; _tvPlanMemo = { key:null }; return saveMachineSettings({ planPins:pins }); })()`); await pg.waitForTimeout(400);
  if(mode === 'tv'){ await ev(`openTvPreview()`); await pg.waitForTimeout(2500); const el = await pg.$('.tv-side'); await el.screenshot({ path: process.argv[3] }); }
  else { await ev(`(()=>{ S.view='plan'; S.ppDay=0; render(); })()`); await pg.waitForTimeout(500); await ev(`document.querySelector('.prp-lane').scrollIntoView()`); await pg.waitForTimeout(200); await pg.screenshot({ path: process.argv[3] }); }
  if(o.errs.length) console.log('errors', o.errs); await o.b.close();
})();
