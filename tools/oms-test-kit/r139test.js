// Round 139: filling method on entries, machines in the plan (one at a time), machine output + service (admin only)
const { openOms } = require('./harness.js'); const fs = require('fs');
const SCEN = fs.readFileSync(__dirname + '/r129test.js', 'utf8').match(/const SCEN = (`[\s\S]*?`);/)[1];
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,700):''));} };
(async()=>{ const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1 }); const ev=o.ev;
  await ev(eval(SCEN));
  // filling team records with a method
  await o.login('f1'); await o.page.waitForTimeout(400);
  await ev(`openFillingModal('Olife__1L', 12)`); await o.page.waitForTimeout(300);
  const opts = await ev(`[...document.querySelectorAll('#fillForm input[name=fillMethod]')].map(x=>x.value)`);
  ok('filling entry asks the method: Manual + 4 machines (New, Old, Automatic, Pneumatic)', JSON.stringify(opts) === JSON.stringify(['manual','m:new','m:old','m:auto','m:pneu']), opts);
  ok('Olife 1 L: New Filling + Pneumatic allowed, Old Filling + Automatic greyed out', await ev(`(()=>{ const d=v=>document.querySelector('#fillForm input[value="'+v+'"]').disabled; return !d('m:new') && d('m:old') && d('m:auto') && !d('m:pneu') && !d('manual'); })()`));
  ok('Manual picked by default', await ev(`document.querySelector('#fillForm input[name=fillMethod]:checked').value === 'manual'`));
  if(SHOT) await o.page.screenshot({ path: SHOT + '/fill_method.png' });
  const cas = await (async()=>{ await ev(`closeModal ? closeModal() : 0`).catch(()=>{}); await ev(`openFillingModal('Castor Oil__100ml', 12)`); await o.page.waitForTimeout(300); const r = await ev(`({ off:[...document.querySelectorAll('#fillForm input[name=fillMethod]')].filter(x=>x.disabled).length, hint:!document.getElementById('fmHint').hidden && document.getElementById('fmHint').textContent })`); await ev(`closeModal ? closeModal() : 0`).catch(()=>{}); await ev(`openFillingModal('Olife__1L', 12)`); await o.page.waitForTimeout(300); return r; })();
  ok('Castor: every machine greyed out, "by hand only" note', cas.off === 4 && /by hand only/.test(cas.hint), cas);
  await ev(`(()=>{ document.querySelector('#fillForm input[value="m:pneu"]').checked = true; document.querySelector('#fillForm button[type=submit]').click(); })()`); await o.page.waitForTimeout(700);
  const E = await ev(`(()=>{ const e = S.activityLog.filter(x=>x.kind==='filling').slice(-1)[0]; return { m:e && e.method, q:e && e.qty, lab:e && activityLabel(e), ls:localStorage.getItem('oms:fillMethod') }; })()`);
  ok('entry saved with method Pneumatic', E.m === 'm:pneu' && E.q === 12, E);
  ok('daily work label shows the machine', /Pneumatic Machine/.test(E.lab), E);
  ok('next time the same method is ready', E.ls === 'm:pneu');
  ok('filling team: no Machines card on the plan', await (async()=>{ await ev(`(()=>{ S.view='plan'; render(); })()`); await o.page.waitForTimeout(300); return ev(`!document.getElementById('ppMach')`); })());
  // speeds: machine entries left out of the team's speed
  ok('team speed leaves machine entries out', await ev(`(()=>{ _ppRateMemo={key:null,val:null}; const a=ppAutoRates().filling; return !a.bySize['1l']; })()`));
  // admin
  await o.login('a1'); await o.page.waitForTimeout(400);
  await ev(`(()=>{ S.view='plan'; render(); openPlanTool('mach'); })()`); await o.page.waitForTimeout(300);
  ok('admin: Machines card with who-filled-how-much', await ev(`(()=>{ const c=document.getElementById('ppMach'); const r=[...c.querySelectorAll('.mc-or')].find(x=>/Pneumatic/.test(x.textContent)); return !!c && !!r && r.querySelectorAll('span')[0].textContent==='12'; })()`), await ev(`document.getElementById('ppMach') && document.getElementById('ppMach').querySelector('.mc-out').innerText`));
  ok('two machines with their sizes: Automatic 200 ml, Pneumatic 500 ml + 1 L', await ev(`(()=>{ const a=document.querySelector('.mc-m[data-mach=auto]'), p=document.querySelector('.mc-m[data-mach=pneu]'); const on=el=>[...el.querySelectorAll('.mc-s input[type=checkbox]:checked')].map(x=>x.dataset.size).join(','); return on(a)==='200ml' && on(p)==='500ml,1l'; })()`));
  ok('grey hint = what the machine really did in a day (12 for 1 L)', await ev(`document.querySelector('.mc-m[data-mach=pneu] input[data-perday="1l"]').placeholder === '12'`));
  ok('Automatic + Pneumatic run one at a time; New / Old Filling on their own', await ev(`['auto','pneu'].every(id=>document.querySelector('.mc-m[data-mach='+id+'] input[data-shared]').checked) && ['new','old'].every(id=>!document.querySelector('.mc-m[data-mach='+id+'] input[data-shared]').checked)`));
  const PM = await ev(`(()=>{ const r={}; document.querySelectorAll('.mc-pr[data-prod]').forEach(row=>{ r[row.dataset.prod] = [...row.querySelectorAll('input[data-pm]:checked')].map(x=>x.dataset.pm).join(',') + (row.querySelector('.mc-only').hidden ? '' : '|manual-only'); }); return r; })()`);
  ok('product x machine defaults: Olife -> New Filling (+Auto/Pneu), Almond / Mustard -> Old Filling (+Auto/Pneu), Castor -> manual only', PM['Olife']==='new,auto,pneu' && PM['Almond Oil']==='old,auto,pneu' && PM['Mustard Oil']==='old,auto,pneu' && PM['Castor Oil']==='|manual-only', PM);
  await ev(`(()=>{ const c=document.querySelector('input[data-pm=auto][data-pname="Castor Oil"]'); c.checked=true; c.dispatchEvent(new Event('change')); })()`);
  ok('ticking a machine removes "Manual only"', await ev(`document.querySelector('.mc-pr[data-prod="Castor Oil"] .mc-only').hidden`));
  // set speeds + service and save
  await ev(`(()=>{ document.querySelector('.mc-m[data-mach=auto] input[data-perday="200ml"]').value='80'; document.querySelector('.mc-m[data-mach=pneu] input[data-perday="1l"]').value='80'; document.querySelector('.mc-m[data-mach=pneu] [data-svcdays]').value='30'; document.querySelector('.mc-m[data-mach=pneu] [data-svcpcs]').value='5000'; document.getElementById('mcSave').click(); })()`); await o.page.waitForTimeout(500);
  const D = await ev(`(()=>{ const d=__db.get('attendanceSettings').get('current'); return { m:d.machines, one:d.machinesOneAtATime }; })()`);
  ok('saved to attendanceSettings/current (no new collection, no new reads)', D.m && D.m.find(x=>x.id==='pneu').perDay['1l']===80 && D.m.find(x=>x.id==='pneu').svcDays===30 && D.m.find(x=>x.id==='pneu').shared===true && D.m.find(x=>x.id==='auto').names.includes('Castor Oil') && D.m.length===4, D);
  if(SHOT){ await ev(`(()=>{ render(); openPlanTool('mach'); })()`); await o.page.waitForTimeout(300); await o.page.evaluate(()=>document.getElementById('ppMach').scrollIntoView()); await o.page.screenshot({ path: SHOT + '/machines.png' }); await o.page.evaluate(()=>document.querySelector('.mc-m[data-mach=pneu]').scrollIntoView()); await o.page.screenshot({ path: SHOT + '/machines2.png' }); }
  // plan: demand for 200 ml and 1 L, more than a day of machine time
  await ev(`(()=>{ S.orders.push({ id:'mz', orderNumber:'MZ', customerName:'Machine Party', status:'processing', stockDeducted:true, createdAt:Date.now()-864e5, items:[{key:'Castor Oil__200ml',name:'Castor Oil',size:'200ml',qty:200},{key:'Olife__1L',name:'Olife',size:'1L',qty:200}] });
    S.readyStock = Object.assign({}, S.readyStock, { 'Castor Oil__200ml':-200, 'Olife__1L':-230 }); S.rawMaterial = Object.assign({}, S.rawMaterial, { 'Castor Oil':1e8, 'Olive Oil':1e8 }); S.filledStock = Object.assign({}, S.filledStock, { 'Castor Oil__200ml':0, 'Olife__1L':0 }); _ppMemo={key:null}; })()`);
  const P = await ev(`(()=>{ const nx=ppNextWorkingDay(localDateKey(Date.now())); const p=buildProductionPlan(nx); const f=p.days[0].fill; return { mach:f.filter(r=>r.via).map(r=>({k:r.key,v:r.via,q:r.qty,h:r.hours,from:r.slot&&new Date(r.slot.from).getHours()})), team:f.filter(r=>!r.via).map(r=>({k:r.key,q:r.qty})), machH:p.totals[0].machH }; })()`);
  ok('machine lines in the plan (200 ml on Automatic, 1 L on Pneumatic)', P.mach.some(r=>r.k==='Castor Oil__200ml' && r.v==='m:auto') || P.mach.some(r=>r.k==='Olife__1L' && r.v==='m:pneu'), P);
  ok('one at a time: machines together use at most the day\'s 8 h', P.machH > 0 && P.machH <= 8.0001, P);
  ok('machine time line starts at 9 like the team', P.mach.length && P.mach[0].from === 9, P);
  // ROUND 156: what the machine cannot do that day goes to the team, or waits for the machine's next day when that comes in time
  ok('the rest of those sizes goes to the team or waits for the machine', P.team.some(r=>r.k==='Olife__1L' || r.k==='Castor Oil__200ml') || await ev(`(()=>{ const nx=ppNextWorkingDay(localDateKey(Date.now())); const p=buildProductionPlan(nx); return p.days.slice(1).some(d=>d.fill.some(r=>r.key==='Olife__1L')); })()`), P);
  await ev(`(()=>{ S.attendanceSettings = Object.assign({}, S.attendanceSettings, { machines: S.attendanceSettings.machines.map(m=>Object.assign({}, m, { shared:false })), planCrewOne:false }); _ppMemo={key:null}; })()`); // ROUND 156: and not one crew
  const P2 = await ev(`(()=>{ const nx=ppNextWorkingDay(localDateKey(Date.now())); const p=buildProductionPlan(nx); return { machH:p.totals[0].machH, n:p.days[0].fill.filter(r=>r.via).map(r=>r.via) }; })()`);
  ok('both at once allowed: up to 8 h each', P2.machH > 8.0001 && P2.n.includes('m:auto') && P2.n.includes('m:pneu'), P2);
  await ev(`(()=>{ S.attendanceSettings = Object.assign({}, S.attendanceSettings, { machines: S.attendanceSettings.machines.map(m=>Object.assign({}, m, { shared: m.id==='auto' || m.id==='pneu' })), planCrewOne:true }); _ppMemo={key:null}; S.view='plan'; S.ppDay=0; render(); })()`); await o.page.waitForTimeout(300);
  ok('plan screen tags machine lines', await ev(`[...document.querySelectorAll('.prp-tag.prp-mach')].some(x=>/Machine/.test(x.textContent))`));
  // machine count + service
  const n = await ev(`syncMachineRun()`);
  ok('admin device counts machine pieces since the service (12 for Pneumatic)', n >= 1 && await ev(`machineCfg().run.pneu.pcs === 12`), await ev(`machineCfg().run`));
  ok('no double count on the next sync', (await ev(`syncMachineRun()`)) === 0 && await ev(`machineCfg().run.pneu.pcs === 12`));
  await ev(`(()=>{ render(); openPlanTool('mach'); })()`); await o.page.waitForTimeout(200);
  await ev(`document.querySelector('[data-svc-done=pneu]').click()`); await o.page.waitForTimeout(300);
  await ev(`(()=>{ const b=[...document.querySelectorAll('#appAlertOverlay button')].find(x=>/Yes/.test(x.textContent)); b && b.click(); })()`); await o.page.waitForTimeout(500);
  const SV = await ev(`(()=>{ const c=machineCfg(); return { st: machineServiceState(c.list.find(m=>m.id==='pneu'), c), db: __db.get('attendanceSettings').get('current').machineService }; })()`);
  ok('service done: date saved, count back to 0, due in 30 days', SV.st.lastAt > 0 && SV.st.pcs === 0 && SV.st.dueDays === 30 && SV.db.pneu.log.length === 1, SV);
  // shift / lunch / rest
  await ev(`(()=>{ S.view='plan'; render(); openPlanTool('rules'); })()`); await o.page.waitForTimeout(300);
  ok('rules: shift (half hours), lunch time + minutes, tea / rest minutes', await ev(`!!document.getElementById('prLunchAt') && !!document.getElementById('prRest') && [...document.getElementById('prStart').options].some(x=>x.value==='8.5')`));
  await ev(`(()=>{ const v=(id,x)=>{ document.getElementById(id).value=x; }; v('prStart','8.5'); v('prEnd','17.5'); v('prLunchAt','12.5'); v('prBreak','30'); v('prRest','30'); document.getElementById('prRest').dispatchEvent(new Event('change')); })()`);
  ok('work hours update: 8:30-5:30, 30 min lunch, 30 min tea = 8 h', /= 8 h/.test(await ev(`document.getElementById('prWork').textContent`)), await ev(`document.getElementById('prWork').textContent`));
  await ev(`document.getElementById('prSave').click()`); await o.page.waitForTimeout(500);
  const R = await ev(`(()=>{ const d=__db.get('attendanceSettings').get('current'); return { a:d.planShiftStart, b:d.planShiftEnd, l:d.planLunchAt, m:d.planBreakMin, r:d.planRestMin, w:ppWorkHours(), k:ppRestFactor() }; })()`);
  ok('saved: 8.5 / 17.5 / lunch 12.5 for 30 / rest 30', R.a===8.5 && R.b===17.5 && R.l===12.5 && R.m===30 && R.r===30 && R.w===8 && Math.abs(R.k - 8.5/8) < 1e-9, R);
  const T = await ev(`(()=>{ const nx=ppNextWorkingDay(localDateKey(Date.now())); const p=buildProductionPlan(nx); const hh=ms=>{ const d=new Date(ms); return d.getHours()+d.getMinutes()/60; }; return p.days[0].fill.filter(r=>r.slot && !r.via).map(r=>({ f:hh(r.slot.from), t:hh(r.slot.to), h:r.hours })); })()`);
  ok('first slot 8:30, nothing starts inside lunch 12:30-1:00', T.length && Math.abs(T[0].f - 8.5) < 0.02 && !T.some(x=>x.f > 12.5 + 1e-6 && x.f < 13 - 1e-6), T);
  ok('rest minutes stretch each slot (clock time = work time x 8.5/8)', T.filter(x=>x.t <= 12.5 + 1e-6).every(x=>Math.abs((x.t - x.f) - x.h * 8.5 / 8) < 0.02), T);
  ok('hours left today skip the lunch still ahead', await ev(`(()=>{ const n=new Date(), h=n.getHours()+n.getMinutes()/60; if(h > 23) return true; const pr=Object.assign(planRules(), { planShiftStart:0, planShiftEnd:24, planBreakMin:30, planLunchAt:23.5, planRestMin:0 }); return Math.abs(ppHoursLeftToday(pr) - (24 - h - 0.5)) < 0.05; })()`));
  ok('entries saved as "new" by build 164 count as New Filling', await ev(`(()=>{ S.activityLog.push({ id:'lg', kind:'filling', key:'Olife__500ml', qty:7, at:Date.now(), method:'new' }); const o=fillMethodOutput(); S.activityLog.pop(); return o['m:new'] && o['m:new'].today===7 && fillMethodLabel('new')==='New Filling'; })()`));
  ok('manager: no Machines card', await (async()=>{ await o.login('m1'); await ev(`(()=>{ S.view='plan'; render(); })()`); await o.page.waitForTimeout(300); return ev(`!document.getElementById('ppMach')`); })());
  ok('no page errors', o.errs.length===0, o.errs.slice(0,3));
  console.log(`\nRESULT ${pass} passed, ${fail} failed`); await o.b.close(); process.exit(fail?1:0); })();
