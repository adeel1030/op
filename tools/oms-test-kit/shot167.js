// ROUND 167 screenshots: node shot167.js FILE OUTPREFIX  (plan tools + rows with "Why?", the Why? windows, Min stock, Weekly scorecard)
// Works on older builds too (old vs new): missing parts are just not there.
const { openOms } = require('./harness.js'); const fs = require('fs');
const SEED = eval(fs.readFileSync(__dirname + '/r167test.js', 'utf8').match(/const SEED = (`[\s\S]*?`);\n\(async/)[1]);
(async()=>{ const F = process.argv[2], OUT = process.argv[3]; const o = await openOms(F, { dpr:2, viewport:{ width:390, height:844 } }); const ev = o.ev;
  await ev(`localStorage.setItem('oms:planSet', JSON.stringify({ planSwitchHour:24, planSameDayHour:24, planShiftStart:9, planShiftEnd:18, planBreakMin:60, planLunchAt:13, planRestMin:0 }))`);
  await o.login('a1'); await o.page.waitForTimeout(400);
  await ev(SEED); await ev(`saveMachineSettings(Object.assign({}, S.attendanceSettings))`); await o.page.waitForTimeout(300);
  await ev(`(()=>{ S.lowStock.ready['Castor Oil__100ml'] = 144; _ppMemo = { key:null }; S.view='plan'; S.ppDay=0; lastRenderedHtml = null; render(); })()`); await o.page.waitForTimeout(500);
  const shot = async (sel, name)=>{ const h = await o.page.$(sel); if(!h){ console.log('missing', sel); return; } await h.scrollIntoViewIfNeeded(); await o.page.waitForTimeout(150); await h.screenshot({ path: OUT + '_' + name + '.png' }); };
  await shot('.pp-tools', 'tools');
  await ev(`(()=>{ const c = [...document.querySelectorAll('.prp-lane')]; c.forEach((x,i)=>x.setAttribute('data-sh', i)); })()`);
  await shot('.prp-lane[data-sh="0"]', 'fill');
  const open = async (sel, name)=>{ const ok = await ev(`(()=>{ const b = ${sel}; if(!b) return false; b.click(); return true; })()`); if(!ok){ console.log('missing', name); return; } await o.page.waitForTimeout(400); await shot('.modal', name); await ev(`closeModal()`); await o.page.waitForTimeout(200); };
  await open(`[...document.querySelectorAll('[data-pp-why^="fill:"]')].find(b=>/200ml/.test(b.closest('.prp-row').innerText))`, 'why_fill');
  await ev(`(()=>{ S.ppDay = 1; lastRenderedHtml = null; render(); })()`); await o.page.waitForTimeout(300);
  await open(`[...document.querySelectorAll('[data-pp-why^="fill:"]')].find(b=>/100ml/.test(b.closest('.prp-row').innerText))`, 'why_low');
  await ev(`(()=>{ S.ppDay = 0; S.lowStock.ready['Castor Oil__100ml'] = 0; delete S.lowStock.ready['Castor Oil__100ml']; _ppMemo = { key:null }; lastRenderedHtml = null; render(); })()`); await o.page.waitForTimeout(300);
  if(await ev(`typeof ppMinHtml === 'function'`)){ await ev(`openPlanTool('mins')`); await o.page.waitForTimeout(400); await shot('.modal', 'mins'); await ev(`closeModal()`);
    await ev(`openPlanTool('week')`); await o.page.waitForTimeout(400); await shot('.modal', 'week'); await ev(`closeModal()`); }
  console.log('errs', o.errs); await o.b.close();
})();
