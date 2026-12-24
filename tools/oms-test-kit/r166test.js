// Round 166: transport time (today's dispatch packed by it, else next working day), "May be late" list with reasons
// (plan card, admin home, TV strip, Nigrani, toast once a day), a new order's real dispatch day if accepted now
const { openOms } = require('./harness.js');
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,700):''));} };
const SEED = (extra)=>`(()=>{
  const n = Date.now(), today = localDateKey(n), wd = [today]; while(wd.length < 6) wd.push(ppNextWorkingDay(wd[wd.length - 1]));
  const yest = (()=>{ const d = new Date(); d.setDate(d.getDate() - 1); return localDateKey(d.getTime()); })();
  const O = (id, key, qty, st, dOn, ago, more)=>{ const it = findItem(key); return Object.assign({ id, orderNumber:id.toUpperCase(), customerName:'Party ' + id.toUpperCase(), status:st, stockDeducted: st !== 'pending', createdAt:n - (ago || 1) * 3600e3, dispatchOn:dOn || null, items:[{ key, name:it.name, size:it.size, qty }] }, more || {}); };
  S.orders = [
    O('o1', 'Castor Oil__100ml', 150, 'processing', today, 5),      // today: fill + pack
    O('o3', 'Castor Oil__200ml', 40, 'processing', yest, 30),       // planned yesterday, not made yet
    O('o4', 'Olife__500ml', 24, 'packed', yest, 30),                // ready to dispatch since yesterday
    O('o5', 'Almond Oil__50ml', 300, 'processing', today, 4),       // today, but no almond oil in the tank
  ];
  S.readyStock = { 'Castor Oil__100ml':-150, 'Castor Oil__200ml':-40, 'Almond Oil__50ml':-300, 'Olife__500ml':0, 'Olife__1L':100, 'Mustard Oil__1L':100 };
  S.filledStock = {}; S.rawMaterial = { 'Castor Oil':1e8, 'Almond Oil':0, 'Mustard Oil':1e8, 'Olive Oil':1e8 };
  S.lowStock = { raw:{}, filled:{}, ready:{} }; S.activityLog = [];
  S.attendanceSettings = Object.assign({}, S.attendanceSettings, { machineDown:{}, planPins:[], planDayLog:[], planBulk:false, planLowStock:false, planPending:true,
    planRates:{ '100ml':{ f:50, p:300 }, '50ml':{ f:100, p:300 }, '200ml':{ f:40, p:200 }, '1l':{ f:30, p:100 }, '500ml':{ f:40, p:100 } }, planChgSize:0, planChgOil:0, planDispatchCut:23.5 }, ${extra || '{}'});
  _ppMemo = { key:null }; _ppRateMemo = { key:null, val:null }; _ppAccMemo = { key:null, at:0, map:new Map() };
  return { today, wd, yest };
})()`;
(async()=>{ const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1 }); const ev=o.ev;
  await ev(`localStorage.setItem('oms:planSet', JSON.stringify({ planSwitchHour:24, planSameDayHour:24, planShiftStart:0, planShiftEnd:23.5, planBreakMin:0, planLunchAt:12, planRestMin:0 }))`);
  await o.login('a1'); await o.page.waitForTimeout(400);
  const D = await ev(SEED()); await ev(`saveMachineSettings(Object.assign({}, S.attendanceSettings))`); await o.page.waitForTimeout(300);
  if(!await ev(`isWorkingDay(localDateKey(Date.now()))`)) console.log('  (today is a holiday here: some checks may not apply)');
  ok('build is preview191 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 191 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  ok('transport time: 7 PM by default', await ev(`PLAN_DEFAULTS.planDispatchCut === 19 && planRules().planDispatchCut === 23.5`));
  ok('the plan is for today', await ev(`buildProductionPlan().day0 === localDateKey(Date.now())`));
  // ---- transport time late enough: nothing misses it
  const C1 = await ev(`(()=>{ const p = buildProductionPlan(); return { cut:p.cut, o1:orderDispatchEstimate(S.orders.find(x=>x.id==='o1')) }; })()`);
  ok('transport 11:30 PM: today\'s packing is done before it, o1 goes today', C1.cut.at > 0 && C1.cut.last > 0 && C1.cut.miss.length === 0 && C1.o1.day === D.today && !C1.o1.late, C1);
  // ---- transport in 30 min: o1 (6 h of filling + packing) misses it
  await ev(`(()=>{ const n = new Date(), h = Math.ceil((n.getHours() + n.getMinutes() / 60 + 0.5) * 2) / 2; S.attendanceSettings.planDispatchCut = Math.min(23.5, h); _ppMemo = { key:null }; })()`);
  const C2 = await ev(`(()=>{ const p = buildProductionPlan(); _ppMemo = { key:null }; return { cut:p.cut, o1:orderDispatchEstimate(S.orders.find(x=>x.id==='o1')) }; })()`);
  ok('transport in 30 min: o1 misses it and goes the next working day (late)', C2.cut.miss.includes('o1') && C2.o1.day === D.wd[1] && C2.o1.late, C2);
  // ---- the late list
  const LL = await ev(`(()=>{ _ppMemo = { key:null }; return ppLateList().map(x=>({ id:x.o.id, why:x.why, past:x.past, txt:ppLateWhyText(x), line:ppLateLineText(x) })); })()`);
  const by = id=>LL.find(x=>x.id === id) || {};
  ok('May be late: o1 (packing after the transport time)', by('o1').why === 'cut' && /transport/.test(by('o1').txt), LL);
  ok('...o3 (planned yesterday, already late)', by('o3').past === true && ['cut', 'time'].includes(by('o3').why), LL);
  ok('...o4 (ready, not dispatched yet)', by('o4').why === 'notsent', LL);
  ok('...o5 (waiting for Almond oil)', by('o5').why === 'oil' && /Almond Oil/.test(by('o5').txt), LL);
  ok('line text: planned Today → now DD/MM/YYYY (Ddd)', /^planned (Today|\d\d\/\d\d\/\d{4} \(\w{3}\)) → now \d\d\/\d\d\/\d{4} \(\w{3}\)$/.test(by('o1').line), by('o1'));
  // screens
  await ev(`(()=>{ S.view='plan'; S.ppDay=0; lastRenderedHtml = null; render(); })()`); await o.page.waitForTimeout(300);
  const card = await ev(`(()=>{ const c = document.querySelector('.prp-late'); return c ? c.innerText : null; })()`);
  ok('plan page: "May be late" card with each order and reason', card && /May be late/.test(card) && /Party O1/.test(card) && /Party O5/.test(card), card);
  const cn = await ev(`(()=>{ const c = document.querySelector('.prp-cutnote'); return c ? { t:c.innerText, bad:c.classList.contains('bad') } : null; })()`);
  ok('pack lane: "Transport h:mm PM — N orders miss it, go the next working day"', cn && cn.bad && /Transport/.test(cn.t) && /miss/.test(cn.t) && /next working day/.test(cn.t), cn);
  if(SHOT){ await ev(`document.querySelector('.prp-late').scrollIntoView()`); await o.page.waitForTimeout(150); await o.page.screenshot({ path: SHOT + '/r166_late.png' }); }
  ok('admin home card: "N orders may be late"', await ev(`/orders may be late/.test(planHomeCardHtml())`));
  ok('Nigrani lists them (once a day per order)', await ev(`(()=>{ const f = watchFindings().filter(x=>x.type==='late'); return f.length === 4 && f.every(x=>/_\\d{4}-\\d\\d-\\d\\d$/.test(x.id) && x.sev === 'bad'); })()`));
  await ev(`localStorage.removeItem('oms:lateSeen'); window.__toasts.length = 0;`);
  const a1 = await ev(`syncLateAlerts()`), a2 = await ev(`syncLateAlerts()`), toasts = await ev(`window.__toasts.slice()`);
  ok('a toast once (not again the same day), no writes', a1 === 4 && a2 === 0 && toasts.length === 1 && /Order may be late/.test(toasts[0]) && /\(\+3\)/.test(toasts[0]), { a1, a2, toasts });
  // TV strip
  await ev(`(()=>{ S.view='plan'; openTvPreview(); })()`); await o.page.waitForTimeout(900);
  ok('TV strip: "4 orders may be late"', await ev(`(()=>{ const s = document.querySelector('.tv-pshort'); return !!s && /4 orders/.test(s.innerText) && /may be late/.test(s.innerText); })()`), await ev(`(document.querySelector('.tv-pshort') || {}).innerText || null`));
  await ev(`(()=>{ try{ closeTvPreview(); }catch(e){} _tvPreview = false; S.view = 'plan'; render(); })()`); await o.page.waitForTimeout(300);

  // ---- a new order: its real day if accepted now, and who it would make late
  const D2 = await ev(SEED(`{ planDispatchCut:23.5 }`));
  await ev(`(()=>{ const n = Date.now(), wd = ${JSON.stringify(D2.wd)};
    const it = findItem('Castor Oil__100ml');
    S.orders = [
      { id:'p1', orderNumber:'P1', customerName:'New Party', status:'pending', stockDeducted:false, createdAt:n - 48 * 3600e3, dispatchOn:wd[1], items:[{ key:it.key, name:it.name, size:it.size, qty:2800 }] },
      { id:'k1', orderNumber:'K1', customerName:'Kept Party', status:'processing', stockDeducted:true, createdAt:n - 3600e3, dispatchOn:wd[2], items:[{ key:'Castor Oil__200ml', name:'Castor Oil', size:'200ml', qty:200 }] },
    ];
    S.readyStock = { 'Castor Oil__100ml':0, 'Castor Oil__200ml':-200 }; _ppMemo = { key:null }; _ppAccMemo = { key:null, at:0, map:new Map() }; })()`);
  const A = await ev(`(()=>{ const o = S.orders.find(x=>x.id==='p1'); const a = ppIfAccepted(o), e = orderDispatchEstimate(o); return { a:{ day:a.day, beyond:a.beyond, hurt:a.hurt.map(x=>x.id) }, e, k1:orderDispatchEstimate(S.orders.find(x=>x.id==='k1')) }; })()`);
  ok('new order: a real dispatch day if accepted now', A.a && A.a.day && !A.a.beyond && D2.wd.includes(A.a.day), A);
  ok('...and it says which accepted order it would push past its day', A.a.hurt.includes('k1') && !A.k1.late, A);
  await ev(`(()=>{ S.view='orders'; lastRenderedHtml = null; render(); })()`); await o.page.waitForTimeout(500);
  const pc = await ev(`(()=>{ const c = document.querySelector('.ot-eta-acc'); return c ? c.innerText : null; })()`);
  ok('order card: "If accepted now, dispatch: DD/MM/YYYY (Ddd)" + "1 other order would be late: Kept Party"', pc && /If accepted now, dispatch/.test(pc) && /\d\d\/\d\d\/\d{4}/.test(pc) && /other order would be late/.test(pc) && /Kept Party/.test(pc), pc);
  if(SHOT){ await ev(`document.querySelector('.ot-eta-acc').scrollIntoView({ block:'center' })`); await o.page.waitForTimeout(150); await o.page.screenshot({ path: SHOT + '/r166_acc.png' }); }
  ok('memo: the same order is not planned twice in 30 s', await ev(`(()=>{ const o = S.orders.find(x=>x.id==='p1'); const t0 = performance.now(); ppIfAccepted(o); return performance.now() - t0 < 5; })()`));
  // ---- rules
  await ev(`(()=>{ S.view='plan'; render(); openPlanTool('rules'); })()`); await o.page.waitForTimeout(400);
  ok('Planning rules: "Transport picks up at"', await ev(`!!document.getElementById('prCut')`));
  await ev(`(()=>{ document.getElementById('prCut').value = '17'; document.getElementById('prSave').click(); })()`); await o.page.waitForTimeout(600);
  ok('saved to attendanceSettings/current', await ev(`__db.get('attendanceSettings').get('current').planDispatchCut === 17`));
  // ---- words + What's new
  ok('new words in Hindi and Urdu', await ev(`['If accepted now, dispatch','other order would be late','other orders would be late','order misses it, goes the next working day','orders miss it, go the next working day',"today's dispatch packed by",'order may be late','orders may be late','may be late','Order may be late','Transport picks up at','May be late','already late','Ready, not dispatched yet','Packing ends after the transport time','No time in the next 3 weeks','Waiting for oil','Waits for the day of','the machine','Not enough time before its day'].every(k=>I18N.hi[k] && I18N.ur[k])`));
  ok("What's new has preview191 with hi / ur", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview191'); return !!e && e.items.length >= 2 && e.items.every(i=>I18N.hi[i.t] && I18N.ur[i.t]); })()`));
  ok('no page errors', !o.errs.length, o.errs);
  console.log(`RESULT ${pass} passed, ${fail} failed`); await o.b.close(); process.exit(fail ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(2); });
