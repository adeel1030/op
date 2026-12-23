// Round 129: Production plan -- priorities, filled-first, 7-day capacity split, oil, lanes per team, home card, share.
const { openOms } = require('./harness.js');
const FILE = process.argv[2]; const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,700):''));} };
const SCEN = `(()=>{
  const n = Date.now();
  const day0 = ppPlanDay(), day1 = ppNextWorkingDay(day0), past = (()=>{ const d=new Date(); d.setDate(d.getDate()-3); return localDateKey(d.getTime()); })();
  window.__d = { day0, day1 };
  // stock after accepted orders were taken out of ready (negative = short)
  __seed('stock','current',{ readyStock:{ 'Castor Oil__100ml':-216, 'Olife__1L':-30, 'Olife__500ml':10, 'Almond Oil__50ml':0, 'Mustard Oil__1L':5 },
    filledStock:{ 'Castor Oil__100ml':72, 'Olife__1L':0, 'Mustard Oil__1L':0 },
    rawMaterial:{ 'Castor Oil':5000, 'Olive Oil':100000, 'Almond Oil':2000, 'Mustard Oil':0 },
    lowStock:{ raw:{}, filled:{}, ready:{ 'Mustard Oil__1L':24 } }, watchStock:{ raw:{}, filled:{}, ready:{} } });
  const O=(id,st,extra)=>__seed('orders',id,Object.assign({ id, orderNumber:'1214-'+id, customerId:'c1', customerName:'Party '+id.toUpperCase(), customerCity:'Agra', status:st, createdAt:n-2*864e5, stockDeducted:st!=='pending', items:[] }, extra||{}));
  // late order (planned 3 days ago), today's, tomorrow's, unplanned
  O('late','processing',{ dispatchOn:past, createdAt:n-5*864e5, customerName:'Sharma Traders', items:[{key:'Castor Oil__100ml',name:'Castor Oil',size:'100ml',qty:72}] });
  O('now','processing',{ dispatchOn:day0, createdAt:n-4*864e5, customerName:'Gupta Stores', items:[{key:'Castor Oil__100ml',name:'Castor Oil',size:'100ml',qty:144},{key:'Olife__1L',name:'Olife',size:'1L',qty:12}] });
  O('next','processing',{ dispatchOn:day1, createdAt:n-3*864e5, customerName:'Verma & Sons', items:[{key:'Olife__1L',name:'Olife',size:'1L',qty:18}] });
  O('pend','pending',{ createdAt:n-3600e3, customerName:'Khan Medical', items:[{key:'Olife__500ml',name:'Olife',size:'500ml',qty:58},{key:'Almond Oil__50ml',name:'Almond Oil',size:'50ml',qty:168}] });
  O('gone','processed',{ dispatchOn:past, items:[{key:'Castor Oil__100ml',name:'Castor Oil',size:'100ml',qty:500}] });
  // last week's work: filling ~150 pc/day, packing ~200 pc/day
  for(let i=1;i<=4;i++){ const at = ppAt(localDateKey(n - i*864e5), 10); __seed('activityLog','af'+i,{ id:'af'+i, kind:'filling', key:'Castor Oil__100ml', qty:150, at, byUsername:'f1' }); __seed('activityLog','ap'+i,{ id:'ap'+i, kind:'packaging', key:'Castor Oil__100ml', qty:200, at, byUsername:'p1' }); }
})()`;
(async()=>{
  const o = await openOms(FILE, { dpr: SHOT ? 2 : 1 }); const ev = o.ev;
  await ev(`localStorage.setItem('oms:planSet', JSON.stringify({ planSwitchHour:0, planShiftStart:9, planShiftEnd:10, planBreakMin:0, planChgSize:15, planChgOil:15, planRegOrders:0 }))`); // R187: planRegOrders 0 = every item gets stock work, as before (this scenario has few orders) // R138: a 1-hour day = the old 150 / 200 pieces a day
  await ev(SCEN); await o.login('a1'); await o.page.waitForTimeout(400);
  const P = await ev(`(()=>{ const p = buildProductionPlan(); const sh = l=>l.map(r=>[r.key, r.qty, r.prio, r.parties.join('|'), r.pending, r.low, r.afterFill, r.late]); return { capF:p.capF, capP:p.capP, d0f: sh(p.days[0].fill), d0p: sh(p.days[0].pack), d1f: sh(p.days[1].fill), d1p: sh(p.days[1].pack), lf: sh(p.days[2].fill), lp: sh(p.days[2].pack), oil: p.oil.map(x=>[x.cat, x.total, x.shortAll, x.shortDay0, x.stock, x.shortFull]), totals:p.totals }; })()`);
  ok('speed from the last 7 days: filling 150, packing 200 pc/hour', P.capF === 150 && P.capP === 200, P);
  // Castor 100ml short 216 (late 72, now 144); filled 72 goes to the late order first -> pack 72 now; fill 144 for "now"
  const c0p = P.d0p.find(r=>r[0]==='Castor Oil__100ml'), c0f = P.d0f.find(r=>r[0]==='Castor Oil__100ml');
  ok('late order first: its 72 pc packed from filled stock on day 1, tagged Late', c0p && c0p[7] === true && /Sharma Traders/.test(c0p[3]), P.d0p);
  ok('R141 oil: only 5 L of castor in the tank -> 50 x 100 ml filled today, the other 94 wait for oil', c0f && c0f[1] === 50 && P.totals[0].fill <= 150 && [...P.d1f, ...P.lf].some(r=>r[0]==='Castor Oil__100ml' && r[1]===94), { d0f:P.d0f, d1f:P.d1f });
  ok('Olife 1L (no filled stock): the time castor cannot use goes to Olife 1L (30 today, less the 15 min changeovers of ROUND 156)', P.totals[0].fill <= 150 && P.d0f.some(r=>r[0]==='Olife__1L' && r[1] >= 20 && r[1] <= 30), P.d0f);
  ok('packing never before filling: day-1 packing within 200, and nothing is timed before it is filled (R158)', P.totals[0].pack <= 200 && !P.d0p.some(r=>r[6] > 0), P.d0p);
  ok('tomorrow\'s order (Verma) is planned too (after today\'s in the queue)', [...P.d0f, ...P.d1f, ...P.lf].some(r=>r[0]==='Olife__1L' && /Verma/.test(r[3])), { d0f:P.d0f, d1f:P.d1f, lf:P.lf });
  ok('new order not accepted: Olife 500ml 58 - 10 on shelf = 48, Almond 168, tagged "if accepted"', [...P.d0f,...P.d1f,...P.lf].some(r=>r[0]==='Olife__500ml' && r[4]) && [...P.d0f,...P.d1f,...P.lf].filter(r=>r[0]==='Olife__500ml').reduce((a,r)=>a+r[1],0) === 48 && [...P.d0f,...P.d1f,...P.lf].filter(r=>r[0]==='Almond Oil__50ml').reduce((a,r)=>a+r[1],0) === 168, { d1f:P.d1f, lf:P.lf });
  ok('low stock refill last: Mustard 1L up to 24 (5 on shelf -> 19)', [...P.d0f,...P.d1f,...P.lf].filter(r=>r[0]==='Mustard Oil__1L' && r[5]).reduce((a,r)=>a+r[1],0) === 19, P.lf);
  ok('dispatched order ignored', !JSON.stringify(P).includes('Party GONE'));
  const mustard = P.oil.find(x=>x[0]==='Mustard Oil'), castor = P.oil.find(x=>x[0]==='Castor Oil');
  ok('oil: Mustard (0 in tank, low stock only) shown apart -- not in Buy for orders, but short for all of it (ROUND 164); Castor 144 x 100 ml = 14.4 L needed vs 5 L -> short even on day 1', mustard && mustard[2] === 0 && mustard[4] > 0 && mustard[5] > 0 && castor && castor[1] === 14400 && castor[3] > 0, P.oil);
  // screens
  await ev(`(()=>{ S.view='home'; render(); })()`); await o.page.waitForTimeout(300);
  ok('admin Home: Production plan card with fill / pack / oil short', await ev(`(()=>{ const c=document.querySelector('#root .prp-home'); return !!c && /Fill/.test(c.textContent) && /Pack/.test(c.textContent) && /short/.test(c.textContent); })()`));
  if(SHOT) await o.page.screenshot({ path: SHOT + '/plan_home_admin.png' });
  await ev(`document.querySelector('#root .prp-home').click()`); await o.page.waitForTimeout(400);
  ok('tap opens the Plan screen: day tabs, Fill, Pack, Oil', await ev(`S.view==='plan' && document.querySelectorAll('.prp-day').length===3 && document.querySelectorAll('.prp-lane').length===3`));
  if(SHOT) await o.page.screenshot({ path: SHOT + '/plan_admin.png', fullPage:true });
  await ev(`document.querySelectorAll('.prp-day')[1].click()`); await o.page.waitForTimeout(300);
  ok('day tabs switch', await ev(`S.ppDay===1 && document.querySelectorAll('.prp-day')[1].classList.contains('on')`));
  await ev(`(()=>{ window.__opened=[]; window.open=u=>{ __opened.push(u); }; document.getElementById('ppShare').click(); })()`);
  const txt = decodeURIComponent((await ev(`__opened[0]||''`)).replace(/^.*text=/, ''));
  ok('WhatsApp text: plan day, Fill, Pack, oil to buy', /Production plan/.test(txt) && /\*Fill\*/.test(txt) && /\*Pack\*/.test(txt) && /Oil to buy/.test(txt), txt.slice(0, 300));
  ok('no sideways scroll on the plan (phone)', await ev(`document.documentElement.scrollWidth <= innerWidth + 1`));
  ok('Plan is a tab for admin', await ev(`roleDef('admin').tabs.includes('plan')`));
  // filling team: only its lane; tab fits the bar
  await o.login('f1');
  ok('filling team: Plan tab, bottom bar still fits (no More)', await ev(`roleDef('filling').tabs.includes('plan') && navSplit(roleDef('filling').tabs).overflow.length===0`), await ev(`roleDef('filling').tabs`));
  ok('filling Home card: only Fill', await ev(`(()=>{ const c=document.querySelector('#root .prp-home'); return !!c && /Fill/.test(c.textContent) && !/Pack/.test(c.textContent); })()`));
  if(SHOT) await o.page.screenshot({ path: SHOT + '/plan_home_filling.png' });
  await ev(`(()=>{ S.view='plan'; S.ppDay=0; render(); })()`); await o.page.waitForTimeout(300);
  ok('filling Plan: only the Fill list, no oil buying', await ev(`document.querySelectorAll('.prp-lane').length===1 && /Fill/.test(document.querySelector('.prp-lane h3').textContent)`));
  if(SHOT) await o.page.screenshot({ path: SHOT + '/plan_filling.png', fullPage:true });
  await o.login('p1');
  await ev(`(()=>{ S.view='plan'; render(); })()`); await o.page.waitForTimeout(300);
  ok('packing Plan: only the Pack list', await ev(`S.view==='plan' && document.querySelectorAll('.prp-lane').length===1 && /Pack/.test(document.querySelector('.prp-lane h3').textContent)`));
  await o.login('s1');
  ok('sales: no Plan tab, no card', await ev(`!roleDef('sales').tabs.includes('plan') && !document.querySelector('#root .prp-home')`));
  // Hindi
  await o.login('a1'); await ev(`(()=>{ S.language='hi'; applyDocumentPrefAttrs(); S.view='plan'; render(); })()`); await o.page.waitForTimeout(300);
  ok('Hindi: प्रोडक्शन प्लान', /प्रोडक्शन प्लान/.test(await ev(`document.body.innerText`)));
  ok('no page errors', o.errs.length===0, o.errs.slice(0,3));
  console.log(`\nRESULT ${pass} passed, ${fail} failed`); await o.b.close(); process.exit(fail?1:0);
})();
