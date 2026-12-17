// Round 149: Home "Open the plan" (report ready / machine alert) opens the right window
const { openOms } = require('./harness.js'); const fs = require('fs');
const SCEN = fs.readFileSync(__dirname + '/r129test.js', 'utf8').match(/const SCEN = (`[\s\S]*?`);/)[1];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,400):''));} };
(async()=>{ const o = await openOms(process.argv[2], { mobile:true }); const ev=o.ev;
  await ev(`localStorage.setItem('oms:planSet', JSON.stringify({ planShiftStart:0, planShiftEnd:1, planBreakMin:0 }))`);
  await ev(eval(SCEN)); await o.login('a1'); await o.page.waitForTimeout(400);
  await ev(`syncPlanSnap()`); await o.page.waitForTimeout(300);
  await ev(`(()=>{ S.view='home'; lastRenderedHtml=null; render(); })()`); await o.page.waitForTimeout(300);
  ok('Home shows report is ready', await ev(`/report is ready/.test((document.querySelector('.ops-home')||{}).innerText||'')`));
  await o.page.tap('#opsOpen'); await o.page.waitForTimeout(600);
  ok('Open the plan: goes to the plan and opens the report', await ev(`S.view==='plan' && !!document.querySelector('#modalOverlay .pp-dlg[data-tool="report"]')`));
  await ev(`closeModal(true)`);
  await ev(`(()=>{ localStorage.setItem('oms:planSet', JSON.stringify({ planShiftStart:0, planShiftEnd:24, planBreakMin:0 })); S.attendanceSettings = Object.assign({}, S.attendanceSettings, { planShiftEnd:24 }); setMachineDown('pneu', true, 'x'); })()`); await o.page.waitForTimeout(400);
  await ev(`(()=>{ S.view='home'; lastRenderedHtml=null; render(); })()`); await o.page.waitForTimeout(300);
  await o.page.tap('#opsOpen'); await o.page.waitForTimeout(600);
  ok('machine down alert: Open the plan opens Machines', await ev(`S.view==='plan' && !!document.querySelector('#modalOverlay .pp-dlg[data-tool="mach"]')`));
  ok('no page errors', o.errs.length===0, o.errs.slice(0,3));
  console.log(`\nRESULT ${pass} passed, ${fail} failed`); await o.b.close(); process.exit(fail?1:0); })();
