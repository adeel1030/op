// Round 172: "same day ki planning me 1 hi item 2 bar" -- one item sits on ONE line on a day (whole quantity on one line,
// every order of it together); waiting for the machine's next day still works; a batch still goes on one line
const { openOms } = require('./harness.js');
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,900):''));} };
const SETUP = (orders, extra)=>`(()=>{
  const n = Date.now(), D = 864e5, nx = ppNextWorkingDay(localDateKey(n)); let k = 0;
  const dayAfter = d=>{ let x = nx; for(let i=0;i<d;i++) x = ppNextWorkingDay(x); return x; };
  const O = (key, qty, on, ago)=>({ id:'q'+(k++), orderNumber:'Q'+k, customerName:'Party '+k, status:'processing', stockDeducted:true, createdAt:n - (ago||1)*D + k, dispatchOn:dayAfter(on), items:[{ key, name:findItem(key).name, size:findItem(key).size, qty }] });
  S.orders = ${orders};
  S.readyStock = {}; S.orders.forEach(o=>o.items.forEach(i=>{ S.readyStock[i.key] = (S.readyStock[i.key]||0) - i.qty; }));
  S.filledStock = {}; S.rawMaterial = { 'Castor Oil':1e8, 'Almond Oil':1e8, 'Mustard Oil':1e8, 'Olive Oil':1e8 };
  S.lowStock = { raw:{}, filled:{}, ready:{} }; S.activityLog = [];
  const ms = machineCfg().list.map(m=>({ id:m.id, name:m.name, sizes:m.sizes, names:m.names, shared:m.shared, perDay: m.id==='pneu' ? { '1l':400, '500ml':800 } : {}, svcDays:0, svcPcs:0 }));
  S.attendanceSettings = Object.assign({}, S.attendanceSettings, { machines: ms, machineDown:{}, planPins:[],
    planRates:{ '1l':{ f:200, p:100 }, '500ml':{ f:100, p:100 }, '100ml':{ f:50, p:200 } },
    planBulk:true, planCrewOne:true, planMachWeek:5, planChgSize:10, planChgOil:30, planEffMode:'off', planStaffAdj:false }, ${extra || '{}'});
  _ppMemo = { key:null }; _ppRateMemo = { key:null, val:null }; _ppSalesMemo = { key:null, val:null };
  return nx;
})()`;
const PLAN = `(()=>{ const nx = ppNextWorkingDay(localDateKey(Date.now())); const p = buildProductionPlan(nx);
  const rows = l=>l.map(r=>({ k:r.key, q:r.qty, v:r.via || '', h:Math.round(r.hours*100)/100 }));
  return { dm:p.dayMach, f0:rows(p.days[0].fill), f1:rows(p.days[1].fill), fl:rows(p.days[2].fill), late:(p.cut && p.cut.miss) || [] }; })()`;
const dupes = rows=>{ const c = {}; rows.forEach(r=>{ c[r.k] = (c[r.k]||0) + 1; }); return Object.keys(c).filter(k=>c[k] > 1); };
const sum = (rows, k)=>rows.filter(r=>r.k===k).reduce((s,r)=>s+r.q,0);
(async()=>{ const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1 }); const ev=o.ev;
  await ev(`localStorage.setItem('oms:planSet', JSON.stringify({ planSwitchHour:0, planShiftStart:9, planShiftEnd:18, planBreakMin:60, planLunchAt:13, planRestMin:0 }))`);
  await o.login('a1'); await o.page.waitForTimeout(400);
  // 1) the owner's case: the machine's day is nearly full, then an order due that day for a 1 L the machine can fill
  await ev(SETUP(`[O('Olife__500ml', 600, 0, 3), O('Olife__1L', 120, 0, 1)]`));
  let P = await ev(PLAN);
  ok('case 1: Pneumatic runs that day', P.dm[0] === 'pneu', P.dm);
  ok('case 1: no item twice on the day (was: Olife 1L on Pneumatic AND by the team)', dupes(P.f0).length === 0, P.f0);
  ok('case 1: all 120 of Olife 1L on that day, on one line', sum(P.f0, 'Olife__1L') === 120 && P.f0.filter(r=>r.k==='Olife__1L').length === 1, P.f0);
  ok('case 1: Olife 500 ml all 600 on Pneumatic', sum(P.f0, 'Olife__500ml') === 600, P.f0);
  console.log('    case 1 rows:', JSON.stringify(P.f0));
  // 2) two orders of the same item, both due that day: together, on one line
  await ev(SETUP(`[O('Olife__500ml', 600, 0, 4), O('Mustard Oil__1L', 60, 0, 3), O('Mustard Oil__1L', 100, 0, 2)]`));
  P = await ev(PLAN);
  ok('case 2: two orders of Mustard 1L due the same day -> one row (one line)', P.f0.filter(r=>r.k==='Mustard Oil__1L').length === 1 && sum(P.f0, 'Mustard Oil__1L') === 160, P.f0);
  ok('case 2: no item twice', dupes(P.f0).length === 0, P.f0);
  // 3) not urgent: a machine item that does not fit today waits for the machine (never the team on the same day)
  await ev(SETUP(`[O('Olife__500ml', 700, 0, 4), O('Olife__1L', 300, 3, 1)]`));
  P = await ev(PLAN);
  ok('case 3: no item twice on day 1 or day 2', dupes(P.f0).length === 0 && dupes(P.f1).length === 0, { f0:P.f0, f1:P.f1 });
  ok('case 3: all 300 of Olife 1L planned', sum(P.f0, 'Olife__1L') + sum(P.f1, 'Olife__1L') + sum(P.fl, 'Olife__1L') === 300, P);
  // 4) a big order due that day that fits no line whole: what fits goes on one line today, never split on the same day
  await ev(SETUP(`[O('Olife__500ml', 700, 0, 4), O('Olife__1L', 2000, 0, 1)]`));
  P = await ev(PLAN);
  ok('case 4: no item twice on the day', dupes(P.f0).length === 0, P.f0);
  console.log('    case 4 rows:', JSON.stringify({ f0:P.f0, f1:P.f1 }));
  ok('case 4: nothing lost (2000 planned in all)', sum(P.f0, 'Olife__1L') + sum(P.f1, 'Olife__1L') + sum(P.fl, 'Olife__1L') === 2000, P);
  // 5) the owner's real case: an APPROVED day (kept rows) whose machine is full with an order + a low-stock batch, then a new
  //    order due that day for an item the machine can fill
  await ev(SETUP(`[O('Olife__500ml', 300, 0, 4)]`));
  await ev(`(()=>{ const nx = ppNextWorkingDay(localDateKey(Date.now())); const pins = [{ day:nx, rows:[{ k:'Olife__500ml', q:300, v:'m:pneu', b:0, t:0 }, { k:'Olife__500ml', q:450, v:'m:pneu', b:1, t:0 }], off:[], ok:{ at:Date.now() - 1000, by:'a1', auto:true } }];
    S.attendanceSettings = Object.assign({}, S.attendanceSettings, { planPins: pins }); _ppMemo = { key:null }; })()`);
  await ev(`(()=>{ const n = Date.now(), nx = ppNextWorkingDay(localDateKey(n)); S.orders.push({ id:'new1', orderNumber:'N1', customerName:'Gee Emm', status:'processing', stockDeducted:true, createdAt:n, dispatchOn:nx, items:[{ key:'Olife__1L', name:findItem('Olife__1L').name, size:findItem('Olife__1L').size, qty:120 }] }); S.readyStock['Olife__1L'] = -120; _ppMemo = { key:null }; })()`);
  P = await ev(PLAN);
  ok('case 5 (approved day): no item twice', dupes(P.f0).length === 0, P.f0);
  ok('case 5: the new order is on the day, all 120 on one line', sum(P.f0, 'Olife__1L') === 120 && P.f0.filter(r=>r.k==='Olife__1L').length === 1, P.f0);
  console.log('    case 5 rows:', JSON.stringify(P.f0));
  // 6) the "Later" list (day 3 on) shows an item once too
  await ev(SETUP(`[O('Olife__500ml', 2400, 1, 4), O('Olife__1L', 900, 6, 1)]`));
  P = await ev(PLAN);
  ok('case 6: Later list has each item once', dupes(P.fl).length === 0, P.fl);
  // 7) time to spare, slow machine: it takes its part only when the rest can still be done by the deadline (nothing pushed late)
  await ev(SETUP(`[O('Olife__1L', 3000, 3, 2)]`));
  P = await ev(PLAN);
  ok('case 7: no item twice on days 0-2', !dupes(P.f0).length && !dupes(P.f1).length && !dupes(P.fl).length, P);
  ok('case 7: all 3000 filled by its last day (day 2), none pushed late', sum(P.f0, 'Olife__1L') + sum(P.f1, 'Olife__1L') + sum(P.fl, 'Olife__1L') === 3000, P);
  console.log('    case 7 rows:', JSON.stringify({ f0:P.f0, f1:P.f1, f2:P.fl }));
  // 8) the machine of the day takes an item's work due today when it fits (its crew is free hands), the team is not used for it
  await ev(SETUP(`[O('Olife__1L', 150, 0, 2), O('Olife__1L', 100, 4, 1)]`));
  P = await ev(PLAN);
  ok('case 8: Olife 1L due today on the machine of the day, one row', P.dm[0] === 'pneu' && P.f0.filter(r=>r.k==='Olife__1L').length === 1 && P.f0.find(r=>r.k==='Olife__1L').v === 'm:pneu' && sum(P.f0, 'Olife__1L') >= 150, P);
  const errs = o.errs.filter(e=>!/not-found/.test(e));
  ok('no page errors', errs.length === 0, errs);
  console.log(`RESULT ${fail ? 'FAIL' : 'PASS'} ${pass}/${pass+fail}`); await o.b.close(); process.exit(fail ? 1 : 0);
})();
