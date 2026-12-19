// Round 163: today's production plan follows attendance -- absent = 0, half day = 0.5, not marked = here; filling / packing
// hours today scale with who is here; a machine whose operators are all away stops for today; tomorrow stays full;
// the admin's phone saves the numbers (planStaffNow) for staff phones; Planning rules switch; note on the plan.
const { openOms } = require('./harness.js');
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,700):''));} };
const SEED_MORE = `(()=>{
  const n = Date.now(), dk = localDateKey(n);
  [{id:'f2',username:'f2',name:'Asif Ali',role:'filling'},{id:'f3',username:'f3',name:'Zaid Khan',role:'filling'},{id:'p2',username:'p2',name:'Salman Raza',role:'packaging'},{id:'f4',username:'f4',name:'Nadeem',role:'filling'}].forEach(u=>__seed('users', u.id, u));
  localStorage.setItem('oms:planSet', JSON.stringify({ planShiftStart:0, planShiftEnd:24, planBreakMin:0, planSwitchHour:24, planSameDayHour:24 }));
})()`;
const SETUP = `(()=>{
  const n = Date.now(), dk = localDateKey(n);
  const O = (id, key, qty, more)=>Object.assign({ id, orderNumber:id, customerName:'Party '+id, status:'processing', stockDeducted:true, createdAt:n - 864e5, dispatchOn:dk, items:[{ key, name:findItem(key).name, size:findItem(key).size, qty }] }, more||{});
  S.orders = [O('o1','Castor Oil__100ml', 20000), O('o2','Olife__500ml', 20000), O('o3','Mustard Oil__1L', 2000)];
  S.readyStock = { 'Castor Oil__100ml':-20000, 'Olife__500ml':-20000, 'Mustard Oil__1L':-2000 };
  S.filledStock = { 'Olife__500ml':20000 }; S.rawMaterial = { 'Castor Oil':1e9, 'Olive Oil':1e9, 'Mustard Oil':1e9 };
  S.lowStock = { raw:{}, filled:{}, ready:{} }; S.activityLog = [];
  const ms = machineCfg().list.map(m=>({ id:m.id, name:m.name, sizes:m.sizes, names:m.names, shared:m.shared, perDay: m.id==='pneu' ? { '1l':800, '500ml':800 } : {}, svcDays:0, svcPcs:0 }));
  const set = { machines: ms, machineDown:{}, planShiftStart:0, planShiftEnd:24, planBreakMin:0, planSwitchHour:24, planSameDayHour:24, planPins:[], planStaffAdj:true, planStaffNow:null,
    planRates:{ '100ml':{ f:50, p:200 }, '500ml':{ f:40, p:100 }, '1l':{ f:30, p:100 } }, planBulk:true, planCrewOne:true, planMachWeek:2, planChangeMin:0, planChgSize:0, planChgOil:0, planLowStock:false,
    staffSkills:{ f1:{ f:true, m:[] }, f2:{ f:true, m:['pneu'] }, f3:{ f:true, m:[] }, f4:{ f:true, m:[] }, p1:{ p:true }, p2:{ p:true } } };
  S.attendanceSettings = Object.assign({}, S.attendanceSettings, set);
  saveMachineSettings(set);
  _ppMemo = { key:null }; _ppRateMemo = { key:null, val:null }; try{ _ppSalesMemo = { key:null, val:null }; }catch(e){}
})()`;
// mark: { user: type } for today (null = remove the record)
const MARK = m=>`(()=>{ const n = Date.now(), dk = localDateKey(n); const M = ${JSON.stringify(m)};
  Object.keys(M).forEach(u=>{ const id = u + '__' + dk; if(M[u] === null){ S.attendanceTeam = (S.attendanceTeam || []).filter(a=>a.username !== u); S.attendance = (S.attendance || []).filter(a=>a.username !== u); return; }
    const rec = { id, username:u, name:u, type:M[u], timestamp:n - 3500e3, markedAt:n };
    S.attendanceTeam = (S.attendanceTeam || []).filter(a=>a.username !== u).concat([rec]); S.attendance = (S.attendance || []).filter(a=>a.username !== u); });
  _ppMemo = { key:null }; })()`;
const PLAN = `(()=>{ const today = localDateKey(Date.now()), p = buildProductionPlan(today);
  const f = p.days[0].fill, pk = p.days[0].pack, sum = (l, fn)=>l.filter(fn || (()=>true)).reduce((a, r)=>a + r.qty, 0), hs = l=>l.reduce((a, r)=>a + (r.hours || 0), 0);
  const team = f.filter(r=>!r.via || !(machineCfg().list.find(m=>'m:' + m.id === r.via) || {}).shared);
  const last = l=>Math.max(0, ...l.filter(r=>r.slot).map(r=>r.slot.to));
  return { day0:p.day0, today, staff:p.staff, h0:p.hoursAvail[0], castor: sum(f, r=>r.key==='Castor Oil__100ml'), teamPcs: sum(team), teamH: hs(team), pack: sum(pk), packH: hs(pk),
    mach: p.dayMach[0], mustardVia: f.filter(r=>r.key==='Mustard Oil__1L').map(r=>r.via || 'manual'), endF: last(team), endP: last(pk), eta: orderDispatchEstimate(S.orders[0]) }; })()`;
(async()=>{
  const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1 }); const ev = o.ev;
  await ev(SEED_MORE);
  await o.login('a1'); await ev(SETUP); await o.page.waitForTimeout(600);
  await ev(MARK({ f1:'present', f2:'present', f3:'present', f4:'present', p1:'present', p2:'present' }));
  const A = await ev(PLAN);
  ok('plan is for today', A.day0 === A.today, A);
  ok('everyone here: no change (staff.on false, full speed)', A.staff && A.staff.on === false && A.staff.fk === 1 && A.staff.pk === 1, A.staff);
  ok('everyone here: Pneumatic runs today for the urgent Mustard order', A.mach === 'pneu', A);
  // f2 absent (the only Pneumatic operator), f3 half day, f4 not marked (= here); p2 absent
  await ev(MARK({ f2:'absent', f3:'halfday', f4:null, p2:'absent' }));
  const B = await ev(PLAN);
  ok('filling 2.5 of 4 here (half day = 0.5, not marked = here) -> 62.5%', B.staff.on && Math.abs(B.staff.fk - 0.625) < 1e-6 && B.staff.fN === 2.5 && B.staff.fA === 4, B.staff);
  ok('packing 1 of 2 here -> 50%', Math.abs(B.staff.pk - 0.5) < 1e-6, B.staff);
  ok('Pneumatic: its only operator is absent -> not running today', B.staff.noOp.includes('pneu') && B.mach !== 'pneu', { noOp:B.staff.noOp, mach:B.mach });
  ok('Mustard 1L goes to the team today (by hand), not the stopped machine', B.mustardVia.every(v=>v !== 'm:pneu'), B.mustardVia);
  ok('team fills fewer pieces today (about 62.5% of the work hours)', B.teamPcs < A.teamPcs * 0.8 && B.teamPcs > 0, { full:A.teamPcs, now:B.teamPcs });
  ok('packing packs about half today', Math.abs(B.pack / A.pack - 0.5) < 0.05, { full:A.pack, now:B.pack });
  ok('rows take longer but still fit the hours left today', B.teamH <= B.h0 + 0.05 && B.packH <= B.h0 + 0.05 && B.teamH > B.h0 * 0.9, { teamH:B.teamH, packH:B.packH, h0:B.h0 });
  ok('the last packing slot still ends within today', B.endP <= new Date(new Date().setHours(24,0,0,0)).getTime() + 60e3, { endP:new Date(B.endP).toString() });
  ok('dispatch estimate moves no earlier when people are away', String(B.eta && B.eta.day) >= String(A.eta && A.eta.day), { a:A.eta, b:B.eta });
  // tomorrow keeps the full team
  const T = await ev(`(()=>{ const nx = ppNextWorkingDay(localDateKey(Date.now())); const p = buildProductionPlan(nx); return { on: p.staff.on, fk:p.staff.fk }; })()`);
  ok('tomorrow\'s plan is not cut (attendance is only known for today)', T.on === false && T.fk === 1, T);
  // admin phone saves the numbers once, only when they change
  const w0 = await ev(`__dbStats.writes`);
  const s1 = await ev(`syncPlanStaff()`), s2 = await ev(`syncPlanStaff()`);
  const SV = await ev(`(()=>{ const d = __db.get('attendanceSettings').get('current'); return d.planStaffNow; })()`);
  ok('admin saves planStaffNow to attendanceSettings/current (once; no repeat write)', s1 === 1 && s2 === 0 && SV && SV.fN === 2.5 && SV.pN === 1 && SV.noOp.includes('pneu'), { s1, s2, SV });
  // a filling phone (no team attendance) uses the saved numbers
  const F = await ev(`(()=>{ const me = S.currentUser, keepT = S.attendanceTeam, keepA = S.attendance; S.currentUser = Object.assign({}, me, { username:'f1', role:'filling' }); S.attendanceTeam = []; S.attendance = [];
    const a = ppStaffToday(); const sv = S.attendanceSettings.planStaffNow; S.attendanceSettings.planStaffNow = Object.assign({}, sv, { day:'2000-01-01' }); const b = ppStaffToday(); S.attendanceSettings.planStaffNow = sv;
    S.currentUser = me; S.attendanceTeam = keepT; S.attendance = keepA; return { a, b }; })()`);
  ok('staff phone: follows the admin\'s saved numbers', F.a.on && Math.abs(F.a.fk - 0.625) < 1e-6 && Math.abs(F.a.pk - 0.5) < 1e-6 && F.a.noOp.includes('pneu'), F.a);
  ok('staff phone: an old day\'s numbers are ignored', F.b.on === false, F.b);
  // the plan screen: note under the header
  await ev(`(()=>{ _ppMemo = { key:null }; S.view = 'plan'; S.ppDay = 0; lastRenderedHtml = null; render(); })()`); await o.page.waitForTimeout(400);
  const N = await ev(`(()=>{ const e = document.querySelector('.prp-staff'); return e ? e.textContent : null; })()`);
  ok('plan shows the note: who is here and the speed', N && /Attendance today/.test(N) && /63%|62%/.test(N) && /50%/.test(N) && /Pneumatic/i.test(N), N);
  if(SHOT){ await o.page.evaluate(()=>{ const e = document.querySelector('.prp-staff'); if(e) e.scrollIntoView({ block:'start' }); window.scrollBy(0, -160); }); await o.page.waitForTimeout(200); await o.page.screenshot({ path: SHOT + '-plan.png' }); }
  // Planning rules switch
  const R = await ev(`(()=>{ S.ppRulesOpen = true; openPlanTool('rules'); const c = document.getElementById('prStaffAdj'); return c ? { checked:c.checked, text:c.parentElement.textContent } : null; })()`);
  ok('Planning rules: switch "Today\'s plan follows attendance", on by default', R && R.checked === true && /attendance/i.test(R.text), R);
  if(SHOT){ await o.page.evaluate(()=>{ const c = document.getElementById('prStaffAdj'); if(c) c.scrollIntoView({ block:'center' }); }); await o.page.waitForTimeout(200); await o.page.screenshot({ path: SHOT + '-rules.png' }); }
  await ev(`(()=>{ document.getElementById('prStaffAdj').checked = false; document.getElementById('prSave').click(); })()`); await o.page.waitForTimeout(700);
  const OFF = await ev(`(()=>{ _ppMemo = { key:null }; const d = __db.get('attendanceSettings').get('current'); return { saved: d.planStaffAdj, on: buildProductionPlan(localDateKey(Date.now())).staff.on, sync: syncPlanStaff() }; })()`);
  ok('switch off: saved, the plan goes back to the full team, nothing more is written', OFF.saved === false && OFF.on === false && OFF.sync === 0, OFF);
  await ev(`(()=>{ closeModal && closeModal(); S.attendanceSettings.planStaffAdj = true; saveMachineSettings({ planStaffAdj:true }); _ppMemo = { key:null }; })()`);
  // nobody marked yet today = no change
  await ev(`(()=>{ S.attendanceTeam = []; S.attendance = []; _ppMemo = { key:null }; })()`);
  const U = await ev(`buildProductionPlan(localDateKey(Date.now())).staff`);
  ok('attendance not marked yet: plan as before (everyone counted)', U.on === false, U);
  // translations + What's new
  const TR = await ev(`(()=>{ const o={}; ['hi','ur'].forEach(l=>{ S.language=l; o[l]=['here','speed','Attendance today','no operator here today',"Today's plan follows attendance: fewer people = slower; a machine with no operator stops for the day"].concat(WHATS_NEW.find(e=>e.build==='preview188').items.map(i=>i.t)).filter(k=>t(k)===k); }); S.language='en'; return o; })()`);
  ok('Hindi + Urdu for the new text', !TR.hi.length && !TR.ur.length, TR);
  ok('What\'s new has preview188', await ev(`WHATS_NEW.some(e=>e.build==='preview188' && e.items.length >= 1)`));
  ok('no page errors', o.errs.length === 0, o.errs);
  console.log('RESULT ' + pass + ' passed, ' + fail + ' failed');
  await o.b.close();
})();
