// Round 138: speed per size (pc/hour) from entries or set by admin; plan in hours; time slots; hours left today
const { openOms } = require('./harness.js'); const fs = require('fs');
const SCEN = fs.readFileSync(__dirname + '/r129test.js', 'utf8').match(/const SCEN = (`[\s\S]*?`);/)[1];
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,700):''));} };
(async()=>{ const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1 }); const ev=o.ev;
  await ev(`localStorage.setItem('oms:planSet', JSON.stringify({ planChgSize:15, planChgOil:15 }))`); // ROUND 165 -- the old 15 min changeover
  await ev(eval(SCEN)); await o.login('a1'); await o.page.waitForTimeout(400);
  // yesterday: 100 ml filled 300 in the first hour (9-10), 1 L 60 in the next two (10-12); packing 400 / 100 an hour
  await ev(`(()=>{ const y = (()=>{ let d = localDateKey(Date.now() - 864e5); return d; })(); const L=[];
    L.push({ id:'f1', kind:'filling', key:'Castor Oil__100ml', qty:300, at:ppAt(y,10), byUsername:'f1' });
    L.push({ id:'f2', kind:'filling', key:'Olife__1L', qty:60, at:ppAt(y,12), byUsername:'f1' });
    L.push({ id:'p1', kind:'packaging', key:'Castor Oil__100ml', qty:400, at:ppAt(y,10), byUsername:'p1' });
    L.push({ id:'p2', kind:'packaging', key:'Olife__1L', qty:100, at:ppAt(y,11), byUsername:'p1' });
    S.activityLog = L; _ppRateMemo = { key:null, val:null }; _ppMemo = { key:null }; })()`);
  const A = await ev(`ppAutoRates()`);
  ok('auto speed per size: 100 ml fills 300/h, 1 L 60/h, packing 400/h and 100/h', A.filling.bySize['100ml']===300 && A.filling.bySize['1l']===30 && A.packaging.bySize['100ml']===400 && A.packaging.bySize['1l']===100, A);
  ok('a size with no entries uses the team overall speed', await ev(`(()=>{ const r = ppRateFor('fill', findItem('Almond Oil__50ml')); return r.src==='all' && r.rate === ppAutoRates().filling.all; })()`));
  // plan for the next working day (full day): 9-6 with 1 h break = 8 h
  const P = await ev(`(()=>{ const nx = ppNextWorkingDay(localDateKey(Date.now())); const p = buildProductionPlan(nx); const f = p.days[0].fill.map(r=>({ k:r.key, q:r.qty, h:r.hours, from:r.slot && new Date(r.slot.from).getHours()+new Date(r.slot.from).getMinutes()/60, to:r.slot && new Date(r.slot.to).getHours()+new Date(r.slot.to).getMinutes()/60 })); return { f, fillH:p.totals[0].fillH, avail:p.hoursAvail, dayH:p.dayHours }; })()`);
  ok('a full day = 8 working hours (9-6, 1 h break)', P.dayH === 8 && P.avail[0] === 8, P);
  ok('day 1 filling fits in 8 h', P.fillH <= 8.0001 && P.fillH > 0, P);
  const c = P.f.find(r=>r.k==='Castor Oil__100ml');
  ok('hours of a line = pieces / its size\'s speed (Castor 100 ml at 300/h) + 15 min changeover (ROUND 156)', c && Math.abs(c.h - (c.q / 300 + 0.25)) < 1e-6, c);
  ok('first line starts at 9:00, lines follow one after another', P.f[0].from === 9 && P.f.every((r,i)=>i===0 || Math.abs(r.from - P.f[i-1].to) < 0.02 || (P.f[i-1].to <= 13 && r.from >= 13)), P.f);
  ok('the 1 pm break is skipped', !P.f.some(r=>r.from > 13 - 1e-6 && r.from < 14 - 1e-6), P.f);
  // admin sets 100 ml to 600/h -> half the time
  await ev(`(()=>{ S.attendanceSettings = Object.assign({}, S.attendanceSettings, { planRates:{ '100ml':{ f:600, p:0 } } }); _ppMemo={key:null}; _ppRateMemo={key:null,val:null}; })()`);
  const c2 = await ev(`(()=>{ const nx = ppNextWorkingDay(localDateKey(Date.now())); const r = buildProductionPlan(nx).days[0].fill.find(r=>r.key==='Castor Oil__100ml'); return r && { q:r.qty, h:r.hours }; })()`);
  ok('admin speed 600/h halves the time for 100 ml', c2 && Math.abs(c2.h - (c2.q / 600 + 0.25)) < 1e-6, c2);
  // hours left today
  ok('hours left today follow the clock', await ev(`(()=>{ const n=new Date(), h=n.getHours()+n.getMinutes()/60; const pr=Object.assign(planRules(), { planShiftStart:0, planShiftEnd:24, planBreakMin:0 }); return Math.abs(ppHoursLeftToday(pr) - (24 - h)) < 0.05; })()`));
  ok('after the shift: 0 hours left today', await ev(`(()=>{ const n=new Date(); const pr=Object.assign(planRules(), { planShiftStart:0, planShiftEnd:Math.max(1, n.getHours()), planBreakMin:0 }); return n.getHours() < 1 || ppHoursLeftToday(pr) === 0; })()`));
  // screens
  await ev(`(()=>{ S.view='plan'; S.ppDay=0; render(); openPlanTool('rules'); })()`); await o.page.waitForTimeout(300);
  ok('plan lines show the time slot and pieces an hour', await ev(`(()=>{ const x=document.querySelector('.prp-time'); return !!x && /–/.test(x.textContent) && /pc\\/h/.test(x.textContent); })()`));
  ok('lane header shows hours used / hours in the day', await ev(`/\\/ [0-9.]+ h/.test(document.querySelector('.prp-lane .prp-sum').textContent)`), await ev(`document.querySelector('.prp-lane .prp-sum').textContent`));
  ok('header says factory hours and speed by size', await ev(`/Factory/.test(document.querySelector('.prp-cap').textContent) && /speed by size/.test(document.querySelector('.prp-cap').textContent)`), await ev(`document.querySelector('.prp-cap').textContent`));
  ok('rules: one row per size, grey auto numbers, admin number filled in', await ev(`(()=>{ const rows=document.querySelectorAll('.prp-rt-r'); const i=document.querySelector('input[data-rate="100ml"][data-lane=f]'); const j=document.querySelector('input[data-rate="1l"][data-lane=f]'); return rows.length === ppSizes().length && i.value==='600' && j.placeholder==='30'; })()`));
  if(SHOT){ await o.page.evaluate(()=>document.querySelector('.prp-lane').scrollIntoView()); await o.page.screenshot({ path: SHOT + '/plan_hours.png' }); await o.page.evaluate(()=>document.querySelector('.prp-rt').scrollIntoView({ block:'center' })); await o.page.screenshot({ path: SHOT + '/rules_speed.png' }); }
  await ev(`(()=>{ document.querySelector('input[data-rate="100ml"][data-lane=f]').value=''; document.querySelector('input[data-rate="1l"][data-lane=p]').value='150'; document.getElementById('prStart').value='8'; document.getElementById('prEnd').value='17'; document.getElementById('prBreak').value='30'; document.getElementById('prBreak').dispatchEvent(new Event('change')); })()`);
  ok('work hours update as you pick (8-5, 30 min = 8.5 h)', /8\.5 h/.test(await ev(`document.getElementById('prWork').textContent`)));
  await ev(`document.getElementById('prSave').click()`); await o.page.waitForTimeout(500);
  const sv = await ev(`(()=>{ const d = __db.get('attendanceSettings').get('current'); return { r:d.planRates, s:d.planShiftStart, e:d.planShiftEnd, b:d.planBreakMin, rules: planRules() }; })()`);
  ok('saved: cleared 100 ml goes back to automatic, 1 L packing 150, 8-5 with 30 min', sv.r['100ml'].f===0 && sv.r['1l'].p===150 && sv.s===8 && sv.e===17 && sv.b===30 && !sv.rules.planRates['100ml'] && sv.rules.planRates['1l'].p===150, sv);
  // TV shows the slots
  await ev(`(()=>{ S.attendanceSettings = Object.assign({}, S.attendanceSettings, { planShiftStart:0, planShiftEnd:24, planBreakMin:0 }); _ppMemo={key:null}; _tvPlanMemo={key:null}; openTvPreview(); })()`); await o.page.waitForTimeout(600);
  ok('TV plan rows show the time slot', await ev(`!!document.querySelector('.tv-side .tv-slot')`), await ev(`document.querySelector('.tv-side').innerText.slice(0,300)`));
  await ev(`exitTvPreview()`);
  ok('no page errors', o.errs.length===0, o.errs.slice(0,3));
  console.log(`\nRESULT ${pass} passed, ${fail} failed`); await o.b.close(); process.exit(fail?1:0); })();
