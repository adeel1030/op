// Round 144: planning tools as buttons on top, each opens its own window, save closes it; phone taps do not blank the page
const { openOms } = require('./harness.js'); const fs = require('fs');
const SCEN = fs.readFileSync(__dirname + '/r129test.js', 'utf8').match(/const SCEN = (`[\s\S]*?`);/)[1];
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,500):''));} };
(async()=>{ const o = await openOms(process.argv[2], { mobile:true, dpr: SHOT ? 2 : 1 }); const ev=o.ev;
  await ev(eval(SCEN)); await o.login('a1'); await o.page.waitForTimeout(400);
  await ev(`(()=>{ S.view='plan'; S.ppDay=0; render(); })()`); await o.page.waitForTimeout(400);
  const T = await ev(`[...document.querySelectorAll('#root .pp-tools [data-pp-tool]')].map(b=>b.dataset.ppTool)`);
  ok('tool buttons at the top (before the day tabs): the six + Min stock + Weekly scorecard (ROUND 167)', JSON.stringify(T.slice(0, 6)) === JSON.stringify(['work','report','msg','skills','rules','mach']) && await ev(`(()=>{ const a=document.querySelector('.pp-tools'), b=document.querySelector('.prp-days'); return !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING); })()`), T);
  ok('nothing of them left at the bottom of the page', await ev(`!document.querySelector('#root #ppRules, #root #ppMach, #root #ppWork, #root #ppReport, #root #ppTvMsg')`));
  if(SHOT) await o.page.screenshot({ path: SHOT + '/tools_bar.png' });
  for(const k of ['work','report','msg','skills','rules','mach']){
    await o.page.tap(`#root [data-pp-tool="${k}"]`); await o.page.waitForTimeout(450);
    const r = await ev(`({ open: !!document.querySelector('#modalOverlay .pp-dlg[data-tool="${k}"]'), h: (document.querySelector('#modalOverlay .pp-dlg h3')||{}).textContent })`);
    ok(`"${k}" opens its own window (${r.h})`, r.open, r);
    if(SHOT && (k === 'work' || k === 'skills' || k === 'mach')) await o.page.screenshot({ path: SHOT + '/tool_' + k + '.png' });
    await ev(`closeModal(true)`); await o.page.waitForTimeout(150);
  }
  // phone: change a person's work by tapping chips, then save
  await o.page.tap('#root [data-pp-tool="skills"]'); await o.page.waitForTimeout(450);
  const before = await ev(`document.querySelector('#modalOverlay .modal').scrollTop`);
  await o.page.tap('.sk-row[data-skuser="p1"] .sk-sub[data-for="p"] .sk-chip span'); await o.page.waitForTimeout(250);
  await o.page.tap('.sk-row[data-skuser="f1"] .sk-tg span'); await o.page.waitForTimeout(250);
  const st = await ev(`({ y: scrollY, modalTop: document.querySelector('#modalOverlay .modal').scrollTop, vis: document.querySelector('#modalOverlay .modal').getBoundingClientRect().height > 100, rootH: document.getElementById('root').getBoundingClientRect().height })`);
  ok('tapping chips keeps the window in place (no jump, no blank page)', st.vis && st.y === 0 && st.rootH > 300, { before, st });
  await o.page.tap('#skSave'); await o.page.waitForTimeout(700);
  ok('Save closes the window; the plan page is there', await ev(`!document.getElementById('modalOverlay') && !!document.querySelector('#root .prp-head') && document.getElementById('root').innerText.length > 200`));
  ok('the change was saved', await ev(`(()=>{ const k=__db.get('attendanceSettings').get('current').staffSkills; return k && k.f1 && k.f1.f === false; })()`));
  // rules save closes too
  await o.page.tap('#root [data-pp-tool="rules"]'); await o.page.waitForTimeout(400);
  await ev(`(()=>{ document.getElementById('prSwitch').value='15'; document.getElementById('prSave').click(); })()`); await o.page.waitForTimeout(600);
  ok('Planning rules: Save closes the window', await ev(`!document.getElementById('modalOverlay') && planRules().planSwitchHour === 15`));
  ok('manager: no tool buttons', await (async()=>{ await o.login('m1'); await ev(`(()=>{ S.view='plan'; render(); })()`); await o.page.waitForTimeout(300); return ev(`!document.querySelector('#root .pp-tools')`); })());
  ok('no page errors', o.errs.length===0, o.errs.slice(0,3));
  console.log(`\nRESULT ${pass} passed, ${fail} failed`); await o.b.close(); process.exit(fail?1:0); })();
