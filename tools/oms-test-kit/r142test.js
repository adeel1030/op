// Round 142: machine down, the day's report (plan vs done), today's work by person, who can do what
const { openOms } = require('./harness.js'); const fs = require('fs');
const SCEN = fs.readFileSync(__dirname + '/r129test.js', 'utf8').match(/const SCEN = (`[\s\S]*?`);/)[1];
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,600):''));} };
(async()=>{ const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1 }); const ev=o.ev;
  await ev(`localStorage.setItem('oms:planSet', JSON.stringify({ planShiftStart:0, planShiftEnd:24, planBreakMin:0, planSwitchHour:24 }))`);
  await ev(eval(SCEN));
  await ev(`(()=>{ __seed('users','f2',{ id:'f2', username:'f2', name:'Zaid Filler', role:'filling' }); __seed('users','tv1',{ id:'tv1', username:'tv1', name:'TV SCREEN', role:'factory_tv' });
    const dk=localDateKey(Date.now()); __seed('attendance','f2__'+dk,{ id:'f2__'+dk, username:'f2', type:'present', timestamp:Date.now()-3600e3 }); })()`);
  await o.login('a1'); await o.page.waitForTimeout(500);
  // machines: give Pneumatic a speed for Olife 1L
  await ev(`saveMachineSettings({ machines:[{ id:'pneu', name:'Pneumatic Machine', sizes:['500ml','1l'], names:['Olife'], shared:true, perDay:{ '1l':480 } }] })`); await o.page.waitForTimeout(400); await ev(`(()=>{ _ppMemo={key:null}; _tvPlanMemo={key:null}; })()`);
  // ---- report snapshot
  ok('admin phone saves today\'s plan once (snapshot)', await ev(`syncPlanSnap()`) === true && await ev(`syncPlanSnap()`) === false);
  const snap = await ev(`__db.get('attendanceSettings').get('current').planSnap`);
  ok('snapshot has fill / pack / orders to go', snap && snap.day && Object.keys(snap.f).length > 0 && Array.isArray(snap.go) && snap.go.length > 0, snap);
  await ev(`__seed('activityLog','w1',{ id:'w1', kind:'filling', key:'Castor Oil__100ml', qty:20, at:Date.now(), method:'manual', byUsername:'f1' })`); await o.page.waitForTimeout(300);
  const R = await ev(`(()=>{ const r = planReport(); const c = r.fill.rows.find(x=>x.key==='Castor Oil__100ml'); return { c, fill:{ t:r.fill.target, d:r.fill.done }, go:r.go.length, gone:r.gone.length }; })()`);
  ok('report: Castor 100 ml done 20 of its planned 50', R.c && R.c.done === 20 && R.c.target === 50, R);
  ok('report text for WhatsApp', /Today's report/.test(await ev(`planReportText(planReport())`)) && /Filling/.test(await ev(`planReportText(planReport())`)));
  await ev(`(()=>{ S.view='plan'; S.ppDay=0; render(); openPlanTool('report'); })()`); await o.page.waitForTimeout(300);
  ok('report card on the plan (admin)', await ev(`!!document.querySelector('#ppReport .rp-lane') && /20 \\/ 50/.test(document.getElementById('ppReport').innerText)`), await ev(`document.getElementById('ppReport') && document.getElementById('ppReport').innerText.slice(0,300)`));
  // ---- work by person
  const A = await ev(`(()=>{ const a = assignWork(tvPlanToday()); return { people:a.people.map(x=>({ u:x.u.username, tasks:x.tasks.map(t=>t.k+':'+(t.r ? t.r.key : t.o.id)) })), un:a.unassigned.map(u=>u.k+':'+(u.r ? u.r.key : u.o.id)+':'+u.why) }; })()`);
  const by = Object.fromEntries(A.people.map(x=>[x.u, x.tasks]));
  ok('admin / TV are not staff; sales has no plan work', !by.a1 && !by.tv1 && by.s1 && by.s1.length === 0, A);
  ok('filling team (2 people) shares the filling; packing goes to the packer', (by.f1.length + by.f2.length) > 0 && by.f1.concat(by.f2).every(x=>/^(fill|mach)/.test(x)) && by.p1.length > 0 && by.p1.every(x=>/^pack/.test(x)), by);
  ok('the machine gets one operator', by.f1.concat(by.f2).some(x=>/^mach/.test(x)) && !(by.f1.some(x=>/^mach/.test(x)) && by.f2.some(x=>/^mach/.test(x))), by);
  await ev(`(()=>{ S.view='plan'; render(); openPlanTool('work'); })()`); await o.page.waitForTimeout(300);
  ok('card "Today\'s work by person" with each person\'s tasks and times', await ev(`(()=>{ const c=document.getElementById('ppWork'); return !!c && c.querySelectorAll('.wp-p').length >= 4 && /AM|PM/.test(c.querySelector('.wp-t em') ? c.querySelector('.wp-t em').textContent : ''); })()`));
  if(SHOT){ await o.page.evaluate(()=>document.getElementById('ppWork').scrollIntoView()); await o.page.screenshot({ path: SHOT + '/work_people.png' }); }
  // ---- skills: Zaid fills only Castor, Imran no filling
  await ev(`(()=>{ render(); openPlanTool('skills'); })()`); await o.page.waitForTimeout(200);
  await ev(`(()=>{ const row=u=>document.querySelector('.sk-row[data-skuser="'+u+'"]'); const f1=row('f1').querySelector('input[data-k=f]'); f1.checked=false; f1.dispatchEvent(new Event('change'));
    row('f2').querySelectorAll('input[data-k=fp]').forEach(c=>{ c.checked = c.value==='Castor Oil'; }); row('s1').querySelector('input[data-k=d]').checked=true; document.getElementById('skSave').click(); })()`); await o.page.waitForTimeout(500);
  const SK = await ev(`__db.get('attendanceSettings').get('current').staffSkills`);
  ok('skills saved (attendanceSettings/current)', SK && SK.f1.f === false && JSON.stringify(SK.f2.fp) === '["Castor Oil"]' && SK.s1.d === true, SK);
  const A2 = await ev(`(()=>{ const a = assignWork(tvPlanToday()); const g=u=>(a.people.find(x=>x.u.username===u)||{tasks:[]}).tasks.map(t=>t.k+':'+(t.r ? t.r.key : t.o.id)); return { f1:g('f1'), f2:g('f2'), s1:g('s1'), un:a.unassigned.map(u=>u.k+':'+(u.r ? u.r.key : '')+':'+u.why) }; })()`);
  ok('Zaid gets only Castor filling; other products left "nobody here fills this"', A2.f2.filter(x=>/^fill/.test(x)).every(x=>/Castor Oil/.test(x)) && A2.un.some(x=>/nobody here fills this/.test(x)), A2);
  ok('Imran (no filling now) gets no filling', !A2.f1.some(x=>/^fill/.test(x)), A2);
  ok('WhatsApp text per person', /Zaid Filler/.test(await ev(`workByPersonText()`)));
  if(SHOT){ await ev(`openPlanTool('skills')`); await o.page.waitForTimeout(300); await o.page.evaluate(()=>document.getElementById('ppSkills').scrollIntoView()); await o.page.screenshot({ path: SHOT + '/skills.png' }); }
  // ---- machine down
  ok('Pneumatic has work before it goes down', await ev(`buildProductionPlan(localDateKey(Date.now())).days[0].fill.some(r=>r.via==='m:pneu')`));
  await ev(`(()=>{ render(); openPlanTool('mach'); })()`); await o.page.waitForTimeout(200);
  await ev(`(()=>{ document.querySelector('[data-down-note=pneu]').value='Air leak'; document.querySelector('[data-mach-down=pneu]').click(); })()`); await o.page.waitForTimeout(300);
  await ev(`(()=>{ const b=[...document.querySelectorAll('#appAlertOverlay button')].find(x=>/Yes/.test(x.textContent)); b && b.click(); })()`); await o.page.waitForTimeout(500);
  ok('down saved with the reason', await ev(`(()=>{ const d=__db.get('attendanceSettings').get('current').machineDown; return d && d.pneu && d.pneu.note==='Air leak'; })()`));
  ok('plan moves its work to the team at once', await ev(`(()=>{ _ppMemo={key:null}; return !buildProductionPlan(localDateKey(Date.now())).days[0].fill.some(r=>r.via==='m:pneu'); })()`));
  ok('plan header says the machine is down', await ev(`(()=>{ render(); return !!document.querySelector('.prp-mdown'); })()`));
  await ev(`(()=>{ S.view='home'; render(); })()`); await o.page.waitForTimeout(200);
  ok('admin Home shows the down machine', await ev(`/down since/.test((document.querySelector('.ops-home')||{}).innerText || '')`));
  ok('filling entry: a down machine cannot be picked', await ev(`(()=>{ openFillingModal('Olife__1L', 12); const d = document.querySelector('#fillForm input[value="m:pneu"]').disabled; closeModal(); return d; })()`));
  await ev(`(()=>{ S.view='plan'; render(); openPlanTool('mach'); document.querySelector('[data-mach-up=pneu]').click(); })()`); await o.page.waitForTimeout(500);
  ok('working again: machine back in the plan', await ev(`(()=>{ _ppMemo={key:null}; return buildProductionPlan(localDateKey(Date.now())).days[0].fill.some(r=>r.via==='m:pneu'); })()`));
  ok('no page errors', o.errs.length===0, o.errs.slice(0,3));
  console.log(`\nRESULT ${pass} passed, ${fail} failed`); await o.b.close(); process.exit(fail?1:0); })();
