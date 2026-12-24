// Round 156: production plan -- 30-day sales (pieces AND orders, one big order capped), fast / normal / slow, bulk batches
// for low stock with no order, crew A one line at a time, Automatic / Pneumatic one machine a day (max N days a week), changeover
const { openOms } = require('./harness.js');
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,700):''));} };
const SETUP = (extra)=>`(()=>{
  const n = Date.now(), D = 864e5; let k = 0;
  const O = (key, qty, ago, st, more)=>Object.assign({ id:'s'+(k++), orderNumber:'S'+k, customerName:'Party '+k, status:st||'processed', stockDeducted:true, createdAt:n - ago*D, items:[{ key, name:findItem(key).name, size:findItem(key).size, qty }] }, more||{});
  const L = [];
  for(let i=0;i<6;i++) L.push(O('Castor Oil__100ml', 200, 2+i*4));                          // 6 orders x 200 = 1200: fast
  L.push(O('Almond Oil__50ml', 3000, 5));                                                     // ONE order of 3000: slow (one big order)
  L.push(O('Castor Oil__200ml', 20, 3), O('Castor Oil__200ml', 20, 9), O('Castor Oil__200ml', 2000, 12)); // 3 orders, one huge: counted 100
  for(let i=0;i<5;i++) L.push(O('Mustard Oil__1L', 50, 1+i*5));                              // 5 x 50 on Pneumatic
  L.push(O('Olife__1L', 999, 40));                                                            // older than 30 days: not counted
  L.push(O('Olife__500ml', 100, 1, 'processing'));                                            // open order: filled to the need only
  S.orders = L;
  S.readyStock = { 'Castor Oil__100ml':0, 'Almond Oil__50ml':0, 'Castor Oil__200ml':0, 'Mustard Oil__1L':0, 'Olife__500ml':-100, 'Olife__1L':500 };
  S.filledStock = {}; S.rawMaterial = { 'Castor Oil':1e8, 'Almond Oil':1e8, 'Mustard Oil':1e8, 'Olive Oil':1e8 };
  S.lowStock = { raw:{}, filled:{}, ready:{ 'Castor Oil__100ml':100, 'Almond Oil__50ml':50, 'Castor Oil__200ml':40, 'Mustard Oil__1L':24, 'Olife__500ml':20 } };
  S.activityLog = [];
  const ms = machineCfg().list.map(m=>({ id:m.id, name:m.name, sizes:m.sizes, names:m.names, shared:m.shared, perDay: m.id==='pneu' ? { '1l':800, '500ml':800 } : m.id==='auto' ? { '200ml':800 } : {}, svcDays:0, svcPcs:0 }));
  S.attendanceSettings = Object.assign({}, S.attendanceSettings, { machines: ms, machineDown:{},
    planRates:{ '100ml':{ f:50, p:200 }, '50ml':{ f:100, p:300 }, '200ml':{ f:40, p:200 }, '1l':{ f:30, p:100 }, '500ml':{ f:40, p:100 } },
    planBulk:true, planIdleFast:false, planCrewOne:true, planMachWeek:2, planChangeMin:15, planChgSize:15, planChgOil:15, planFastOrders:4 }, ${extra || '{}'});
  _ppMemo = { key:null }; _ppRateMemo = { key:null, val:null }; _ppSalesMemo = { key:null, val:null };
})()`;
const PLAN = `(()=>{ const nx = ppNextWorkingDay(localDateKey(Date.now())); const p = buildProductionPlan(nx);
  const rows = (l, lane)=>l.map(r=>({ k:r.key, q:r.qty, v:r.via || '', h:Math.round(r.hours*1000)/1000, bulk:!!r.bulk, b:r.batch||0, cls:r.cls||'', from:r.slot ? new Date(r.slot.from).getHours() + new Date(r.slot.from).getMinutes()/60 : null, to:r.slot ? new Date(r.slot.to).getHours() + new Date(r.slot.to).getMinutes()/60 : null }));
  return { dm:p.dayMach, wd:p.workDays, bw:p.bWeek, f0:rows(p.days[0].fill), f1:rows(p.days[1].fill), fl:rows(p.days[2].fill), p0:rows(p.days[0].pack), p1:rows(p.days[1].pack), pl:rows(p.days[2].pack), dayH:p.dayHours }; })()`;
(async()=>{ const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1 }); const ev=o.ev;
  await ev(`localStorage.setItem('oms:planSet', JSON.stringify({ planSwitchHour:0, planShiftStart:9, planShiftEnd:18, planBreakMin:60, planLunchAt:13, planRestMin:0, planRegOrders:0 }))`); // R187: every item gets stock work, as before
  await o.login('a1'); await o.page.waitForTimeout(400);
  const R = await ev(`planRules()`);
  ok('new rules with their defaults (bulk on, fast 1 day + 4 orders, slow 0.25 day / 1 order, batch 1 / 0.5 day, 60 days cover, one crew, 2 days a week, 15 min)',
    R.planBulk===true && R.planFastDays===1 && R.planFastOrders===4 && R.planSlowDays===0.25 && R.planSlowOrders===1 && R.planBulkFast===1 && R.planBulkNormal===0.5 && R.planCoverDays===60 && R.planCrewOne===true && R.planMachWeek===2 && R.planChangeMin===15, R);
  await ev(SETUP());
  // 30-day sales
  const SA = await ev(`ppSales30()`);
  ok('30-day sales: pieces and number of orders per item', SA['Castor Oil__100ml'].qty===1200 && SA['Castor Oil__100ml'].n===6 && SA['Mustard Oil__1L'].n===5, SA);
  ok('an order older than 30 days is not counted', !SA['Olife__1L'], SA['Olife__1L']);
  ok('one order of 3000: counted as half (1500)', SA['Almond Oil__50ml'].n===1 && SA['Almond Oil__50ml'].eff===1500, SA['Almond Oil__50ml']);
  ok('one huge order among small ones counts at most 3x the usual order (20+20+60 = 100)', SA['Castor Oil__200ml'].qty===2040 && SA['Castor Oil__200ml'].eff===100, SA['Castor Oil__200ml']);
  const CL = await ev(`(()=>{ const o={}; ppSalesList().forEach(x=>{ o[x.key]=[x.cls, Math.round(x.monthDays*100)/100]; }); return o; })()`);
  ok('classes: Castor 100 ml fast (3 days of work, 6 orders)', CL['Castor Oil__100ml'][0]==='fast', CL);
  ok('Almond 50 ml slow: lots of pieces but only one order', CL['Almond Oil__50ml'][0]==='slow', CL);
  ok('Castor 200 ml normal (its huge order does not make it fast)', CL['Castor Oil__200ml'][0]==='normal', CL);
  ok('fast first in the 30-day list', (await ev(`ppSalesList()[0].key`))==='Castor Oil__100ml');
  // the plan
  const P = await ev(PLAN);
  const all = [...P.f0.map(r=>Object.assign({ d:0 }, r)), ...P.f1.map(r=>Object.assign({ d:1 }, r)), ...P.fl.map(r=>Object.assign({ d:2 }, r))];
  const c100 = all.find(r=>r.k==='Castor Oil__100ml'), alm = all.find(r=>r.k==='Almond Oil__50ml'), c200 = all.find(r=>r.k==='Castor Oil__200ml'), mus = all.find(r=>r.k==='Mustard Oil__1L'), ol5 = all.filter(r=>r.k==='Olife__500ml');
  ok('fast seller: one full-day batch, 7 h 45 min at 50/h = 387 (not just the 100 short)', c100 && c100.bulk && c100.b===1 && c100.q===387 && c100.cls==='fast', c100);
  ok('slow seller: half-day batch = 375 (3 h 45 min at 100/h)', alm && alm.bulk && alm.b===0.5 && alm.q===375 && alm.cls==='slow', alm);
  ok('normal seller: half day, but never more than 60 days of its sales (100 a month -> 150 fits)', c200 && c200.bulk && c200.q===150 && c200.cls==='normal', c200);
  ok('a batch is one run on one day (not split)', all.filter(r=>r.k==='Castor Oil__100ml').length===1 && all.filter(r=>r.k==='Almond Oil__50ml').length===1, all);
  ok('fast before slow (Castor 100 ml on an earlier or the same day as Almond)', c100.d <= alm.d, { c100, alm });
  ok('an item an open order needs is filled only to the need (100 order + 20 low = 120), no batch', ol5.length && ol5.reduce((s,r)=>s+r.q,0)===120 && !ol5.some(r=>r.bulk), ol5);
  const packC0 = [...P.p0, ...P.p1, ...P.pl].filter(r=>r.k==='Castor Oil__100ml').reduce((s,r)=>s+r.q,0);
  const PF = await ev(`(()=>{ const keep = S.filledStock; S.filledStock = Object.assign({}, keep, { 'Castor Oil__100ml':387 }); try{ return ${PLAN}; } finally { S.filledStock = keep; } })()`);
  const packC = [...PF.p0, ...PF.p1, ...PF.pl].filter(r=>r.k==='Castor Oil__100ml').reduce((s,r)=>s+r.q,0);
  ok('only what the shelf needs is packed (100) once the batch is filled; nothing before it is filled (R158)', packC0===0 && packC===100, { packC0, packC });
  ok('packing of a batch starts once its pieces are filled (not after the whole batch), inside the shift', P.p0.filter(r=>r.k==='Castor Oil__100ml').every(r=>r.to <= 18.001 && r.from < 12), P.p0);
  ok('changeover: the batch line takes 387/50 h + 15 min', Math.abs(c100.h - (387/50 + 0.25)) < 0.01, c100);
  const teamH = P.f0.filter(r=>!r.v || r.v==='manual' || r.v==='m:new' || r.v==='m:old').reduce((s,r)=>s+r.h,0);
  ok('crew A (Manual / New / Old) never more than one day of hours (8 h)', teamH <= 8.001 && teamH > 0, { teamH, f0:P.f0 });
  ok('Mustard 1 L batch goes on Pneumatic (its own people)', mus && mus.v==='m:pneu' && mus.bulk, mus);
  ok('Olife 500 ml order goes on Pneumatic the same day', ol5.every(r=>r.v==='m:pneu'), ol5);
  ok('Pneumatic runs the first plan day, Automatic does not (nothing for it)', P.dm[0]==='pneu' && !P.dm.includes('auto'), P.dm);
  ok('Pneumatic line starts at 9 (its own time line)', P.f0.filter(r=>r.v==='m:pneu').some(r=>r.from===9), P.f0);
  // a lot of Pneumatic work: never two machines a day, never more than 2 days a week each
  await ev(SETUP());
  await ev(`(()=>{ S.orders.push({ id:'big', orderNumber:'BIG', customerName:'Big Party', status:'processing', stockDeducted:true, createdAt:Date.now()-864e5, items:[{ key:'Mustard Oil__1L', name:'Mustard Oil', size:'1L', qty:9000 }] }); S.readyStock['Mustard Oil__1L'] = -9000; _ppMemo={key:null}; _ppSalesMemo={key:null,val:null}; })()`);
  const P2 = await ev(PLAN);
  const wk = dk=>{ const d = new Date(dk + 'T00:00:00'); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.toDateString(); };
  const per = {}; P2.dm.forEach((m, i)=>{ if(m){ const w = wk(P2.wd[i]) + m; per[w] = (per[w] || 0) + 1; } });
  ok('one machine a day (Automatic / Pneumatic never both)', P2.dm.every(x=>x===null || typeof x==='string'), P2.dm);
  ok('each machine at most 2 days a week', Object.values(per).every(c=>c<=2) && Object.keys(per).length >= 2, per);
  // with today's Pneumatic entries it keeps running today, and today counts in the week
  await ev(`(()=>{ S.activityLog = [{ id:'x1', kind:'filling', key:'Mustard Oil__1L', qty:50, at:Date.now()-60e3, method:'m:pneu' }]; _ppMemo={key:null}; _ppRateMemo={key:null,val:null}; })()`);
  const P3 = await ev(`(()=>{ const p = buildProductionPlan(localDateKey(Date.now())); return { dm:p.dayMach, bw:p.bWeek }; })()`);
  const today = await ev(`isWorkingDay(localDateKey(Date.now())) && ppHoursLeftToday() >= 0.25`);
  ok('a machine already running today stays today; the week count includes today', !today || (P3.dm[0]==='pneu' && P3.bw.find(x=>x.id==='pneu').used>=1), P3);
  // limit 1 a week -> fewer runs
  await ev(SETUP(`{ planMachWeek:1 }`));
  await ev(`(()=>{ S.orders.push({ id:'big', orderNumber:'BIG', customerName:'Big Party', status:'processing', stockDeducted:true, createdAt:Date.now()-864e5, items:[{ key:'Mustard Oil__1L', name:'Mustard Oil', size:'1L', qty:9000 }] }); S.readyStock['Mustard Oil__1L'] = -9000; _ppMemo={key:null}; })()`);
  const P4 = await ev(PLAN); const per4 = {}; P4.dm.forEach((m, i)=>{ if(m){ const w = wk(P4.wd[i]) + m; per4[w] = (per4[w] || 0) + 1; } });
  ok('setting 1 day a week: each machine once a week', Object.values(per4).every(c=>c<=1), per4);
  // changeover 0 -> the full 8 h batch, bulk off -> only the shortage
  await ev(SETUP(`{ planChangeMin:0, planChgSize:0, planChgOil:0 }`)); const P5 = await ev(PLAN);
  ok('changeover 0: the full-day batch is 400', [...P5.f0, ...P5.f1, ...P5.fl].some(r=>r.k==='Castor Oil__100ml' && r.q===400), P5.f0);
  await ev(SETUP(`{ planBulk:false }`)); const P6 = await ev(PLAN);
  ok('bulk off: back to filling only the shortage (100)', [...P6.f0, ...P6.f1, ...P6.fl].filter(r=>r.k==='Castor Oil__100ml').reduce((s,r)=>s+r.q,0)===100 && ![...P6.f0, ...P6.f1, ...P6.fl].some(r=>r.bulk), P6.f0);
  await ev(SETUP(`{ planCrewOne:false }`)); const P7 = await ev(PLAN);
  ok('one crew off: plan still builds', P7.f0.length > 0, P7.f0);
  // screen
  await ev(SETUP());
  await ev(`(()=>{ S.view='plan'; S.ppDay=0; render(); })()`); await o.page.waitForTimeout(300);
  const scr = await ev(`(()=>{ const b = document.querySelector('.prp-bday'); return { bday: b && b.innerText, bulk:[...document.querySelectorAll('.prp-tag.prp-bulk')].map(x=>x.textContent), cls:[...document.querySelectorAll('[class*="prp-cls-"]')].map(x=>x.textContent) }; })()`);
  ok('plan shows which machine runs that day and the week count', scr.bday && /Pneumatic Machine/.test(scr.bday) && /whole day/.test(scr.bday) && /This week/.test(scr.bday), scr);
  ok('batch rows tagged "Bulk batch · full day" and "Fast seller"', scr.bulk.some(x=>/Bulk batch · full day/.test(x)) && scr.cls.some(x=>/Fast seller/.test(x)), scr);
  if(SHOT){ await o.page.evaluate(()=>window.scrollTo(0, 0)); await o.page.screenshot({ path: SHOT + '/plan156_day0.png', fullPage:true }); }
  await ev(`(()=>{ S.ppDay=1; render(); })()`); await o.page.waitForTimeout(200);
  if(SHOT){ await o.page.screenshot({ path: SHOT + '/plan156_day1.png', fullPage:true }); }
  // rules card
  await ev(`(()=>{ S.ppDay=0; render(); openPlanTool('rules'); })()`); await o.page.waitForTimeout(400);
  const has = await ev(`['prBulk','prBulkFast','prBulkNormal','prFastDays','prFastOrders','prSlowDays','prSlowOrders','prCover','prCrewOne','prMachWeek','prChgSize','prChgOil','prEffMode','prEffFix'].filter(id=>!document.getElementById(id))`);
  ok('Planning rules has every new setting', has.length===0, has);
  ok('30-day sales list in the rules (pieces, orders, class)', await ev(`(()=>{ const r=[...document.querySelectorAll('.prp-st-r')]; return r.length===5 && /Castor Oil/.test(r[0].textContent) && /Fast seller/.test(r[0].textContent) && [...document.querySelectorAll('.prp-st-r')].some(x=>/≈100/.test(x.textContent)); })()`), await ev(`[...document.querySelectorAll('.prp-st-r')].map(x=>x.textContent)`));
  if(SHOT){ await ev(`(()=>{ const d=document.querySelector('.prp-sales'); if(d) d.open=true; const b=document.querySelector('.prp-rcap.prp-bulk'); if(b) b.scrollIntoView(); })()`); await o.page.waitForTimeout(200); await o.page.screenshot({ path: SHOT + '/rules156.png' }); await ev(`document.querySelector('.prp-sales').scrollIntoView()`); await o.page.waitForTimeout(200); await o.page.screenshot({ path: SHOT + '/rules156b.png' }); }
  await ev(`(()=>{ document.getElementById('prMachWeek').value='3'; document.getElementById('prChgSize').value='5'; document.getElementById('prChgOil').value='45'; document.getElementById('prFastOrders').value='6'; document.getElementById('prSave').click(); })()`); await o.page.waitForTimeout(600);
  const sv = await ev(`(()=>{ const d=__db.get('attendanceSettings').get('current'); return { w:d.planMachWeek, c:d.planChgSize, co:d.planChgOil, f:d.planFastOrders, b:d.planBulk, one:d.planCrewOne }; })()`);
  ok('saved to attendanceSettings/current (no new reads)', sv.w===3 && sv.c===5 && sv.co===45 && sv.f===6 && sv.b===true && sv.one===true, sv);
  ok('fast needs 6 orders now: Castor 100 ml (6) still fast', await ev(`ppSalesList().find(x=>x.key==='Castor Oil__100ml').cls==='fast'`));
  // languages
  const tr = await ev(`(()=>{ const o={}; ['hi','ur'].forEach(l=>{ S.language=l; o[l]=['Bulk batch','Fast seller','Slow seller','Normal seller','whole day','not running','This week','Changeover between items','Sales of the last 30 days','Machines and crews','days a week','Low stock: bulk batches'].filter(k=>t(k)===k); }); S.language='en'; return o; })()`);
  ok('Hindi + Urdu for every new text', !tr.hi.length && !tr.ur.length, tr);
  ok('What\'s new has preview181 with 3 lines', await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build==='preview181'); return !!e && e.items.length===3 && document.querySelector('meta[name=app-build]').content===APP_BUILD; })()`));
  ok('no page errors', o.errs.length===0, o.errs.slice(0,3));
  console.log(`\nRESULT ${pass} passed, ${fail} failed`); await o.b.close(); process.exit(fail?1:0); })();
