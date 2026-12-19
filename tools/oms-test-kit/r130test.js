// Round 130: dispatch estimate, factory TV screen, Nigrani.
const { openOms } = require('./harness.js'); const fs = require('fs');
const FILE = process.argv[2]; const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,700):''));} };
const SCEN = fs.readFileSync(__dirname + '/r129test.js', 'utf8').match(/const SCEN = (`[\s\S]*?`);/)[1];
(async()=>{
  const o = await openOms(FILE, { dpr: 1 }); const ev = o.ev;
  await ev(`localStorage.setItem('oms:planSet', JSON.stringify({ planSwitchHour:0, planShiftStart:9, planShiftEnd:10, planBreakMin:0, planChgSize:15, planChgOil:15 }))`); // R138: a 1-hour day, as the old 150 / 200 a day
  await ev(eval(SCEN)); await o.login('a1'); await o.page.waitForTimeout(300);
  // ---- (1) estimate ----
  const E = await ev(`(()=>{ const r={}; ['late','now','next','pend','gone'].forEach(id=>{ const o=S.orders.find(x=>x.id===id); r[id]=orderDispatchEstimate(o); }); return { r, d:__d, wd: productionPlanCached().workDays.slice(0,4) }; })()`);
  ok('late order: goods ready on plan day 1 -> estimate = plan day, flagged behind the plan', E.r.late && E.r.late.day === E.d.day0 && E.r.late.late === true, E);
  ok('today\'s order: Castor needs 144 filled + packed, Olife 12 -> ready on day 2 -> behind its plan', E.r.now && E.r.now.day === E.wd[1] && E.r.now.late === true, E.r.now);
  ok('pending order: estimate marked "once accepted"', E.r.pend && E.r.pend.pending === true && !!E.r.pend.day, E.r.pend);
  ok('dispatched order: no estimate', E.r.gone === null);
  await ev(`(()=>{ S.view='orders'; render(); })()`); await o.page.waitForTimeout(300);
  ok('order tile shows "Estimated dispatch"', await ev(`!!document.querySelector('.order-tile[data-order-id="next"] .ot-eta') && /Estimated dispatch/.test(document.querySelector('.order-tile[data-order-id="next"] .ot-eta').textContent)`));
  if(SHOT){ await ev(`document.querySelector('.order-tile[data-order-id="now"]').scrollIntoView({block:'center'})`); await o.page.screenshot({ path: SHOT + '/eta_tile.png' }); }
  const n = await ev(`syncOrderEtas()`);
  await o.page.waitForTimeout(200);
  const saved = await ev(`(()=>{ const m=__db.get('orders'); return ['late','now','next','pend','gone'].map(id=>[id, m.get(id).etaDay||null]); })()`);
  ok('admin phone saves etaDay on open orders only (for the tracking page)', n === 4 && saved.find(x=>x[0]==='now')[1] === E.r.now.day && saved.find(x=>x[0]==='gone')[1] === null, saved);
  ok('second pass writes nothing (no change)', (await ev(`syncOrderEtas()`)) === 0);
  // ---- (8) Nigrani ----
  await ev(`(()=>{ const n=Date.now(), y=new Date(); y.setDate(y.getDate()-1); y.setHours(23,10,0,0);
    __seed('stockMovementLog','s1',{ id:'s1', key:'Castor Oil__100ml', itemLabel:'Castor Oil 100ml', kind:'adjust', delta:-250, unit:'pc', pool:'ready', note:'Manually adjusted', by:'Rafiq', byUsername:'m1', at:n-3*3600e3 });
    __seed('stockMovementLog','s2',{ id:'s2', key:'Olive Oil', itemLabel:'Olive Oil', kind:'adjust', delta:-5000, unit:'mL', pool:'raw', note:'small', by:'Rafiq', byUsername:'m1', at:n-2*3600e3 });
    __seed('stockMovementLog','s3',{ id:'s3', key:'Olife__1L', itemLabel:'Olife 1L', kind:'order', delta:12, unit:'pc', pool:'ready', note:'Order deleted — Gupta Stores', by:'Rafiq', byUsername:'m1', at:n-5*3600e3 });
    __seed('stockMovementLog','s3b',{ id:'s3b', key:'Olife__500ml', itemLabel:'Olife 500ml', kind:'order', delta:6, unit:'pc', pool:'ready', note:'Order deleted — Gupta Stores', by:'Rafiq', byUsername:'m1', at:n-5*3600e3+200 });
    __seed('stockMovementLog','s4',{ id:'s4', key:'Castor Oil__100ml', itemLabel:'Castor Oil 100ml', kind:'filling', delta:-72, unit:'pc', pool:'filled', note:'Filling — Castor Oil 100ml — entry deleted', by:'Imran', byUsername:'f1', at:n-6*3600e3 });
    __seed('stockMovementLog','s5',{ id:'s5', key:'Mustard Oil__1L', itemLabel:'Mustard Oil 1L', kind:'adjust', delta:999, unit:'pc', pool:'ready', note:'mine', by:'Adeel', byUsername:'a1', at:n-1*3600e3 });
    __seed('activityLog','odd1',{ id:'odd1', kind:'filling', key:'Castor Oil__100ml', qty:24, at:y.getTime(), byUsername:'f1' });
    __seed('expenses','e1',{ id:'e1', type:'expense', amount:12000, description:'Diesel for generator', byUsername:'m1', byName:'Rafiq', enteredByUsername:'m1', at:n-4*3600e3 });
    __seed('expenses','e2',{ id:'e2', type:'expense', amount:300, description:'Tea', byUsername:'m1', enteredByUsername:'m1', at:n-4*3600e3 });
    const dk=localDateKey(n); __seed('attendance','p1__'+dk,{ id:'p1__'+dk, username:'p1', name:'Bilal', type:'present', timestamp:n-3600e3, markedAt:n-3600e3, lat:28.70, lng:77.30 });
    __seed('attendance','f1__'+dk,{ id:'f1__'+dk, username:'f1', name:'Imran', type:'present', timestamp:n-3600e3, markedAt:n-3600e3, lat:28.6562, lng:77.2410 });
  })()`);
  await ev(`saveWatchSettings({ factoryLat:28.6562, factoryLng:77.2410 })`); await o.page.waitForTimeout(300);
  await ev(`(()=>{ S.view='watch'; render(); })()`); await o.page.waitForTimeout(1200); await ev(`render()`); await o.page.waitForTimeout(300);
  const W = await ev(`watchFindings().map(f=>[f.type, f.who, f.text])`);
  const has = (ty, re)=>W.some(f=>f[0]===ty && (!re || re.test(f[2]+' '+f[1])));
  ok('big manual stock change (250 pc by manager) listed; 5 L oil change under the 20 L limit not', has('stock', /Castor.*250/) && !has('stock', /Olive/), W);
  ok('order deleted: one finding for the whole order (two log rows)', W.filter(f=>f[0]==='order_del').length === 1 && has('order_del', /Gupta/), W);
  ok('work entry deleted listed', has('entry_del', /Filling — Castor/));
  ok('entry at 23:10 listed as outside working hours', has('odd', /Imran/));
  ok('big expense ₹12,000 listed, ₹300 not', has('expense', /12,000/) && !has('expense', /300 —/));
  ok('attendance ~6 km from the factory listed; the one at the factory not', has('far', /Bilal/) && !has('far', /Imran/), W);
  ok('admin\'s own change (Mustard +999) not listed', !W.some(f=>/Mustard/.test(f[2])));
  ok('Nigrani screen lists them with New tags', await ev(`document.querySelectorAll('.wt-row').length >= 6 && document.querySelectorAll('.wt-new').length >= 6`));
  if(SHOT) await o.page.screenshot({ path: SHOT + '/nigrani.png', fullPage:true });
  await ev(`(()=>{ localStorage.removeItem('oms:watchSeen'); S.view='home'; render(); })()`); await o.page.waitForTimeout(300);
  ok('admin Home: Nigrani card with the count', await ev(`!!document.querySelector('#root .wt-home') && /new things/.test(document.querySelector('#root .wt-home').textContent)`));
  if(SHOT) await o.page.screenshot({ path: SHOT + '/nigrani_home.png' });
  await ev(`document.querySelector('#root .wt-home').click()`); await o.page.waitForTimeout(300);
  await ev(`document.getElementById('wtSeenAll').click()`); await o.page.waitForTimeout(200); await ev(`(()=>{ S.view='home'; render(); })()`); await o.page.waitForTimeout(200);
  ok('after "Mark all as seen" the Home card goes away', await ev(`!document.querySelector('#root .wt-home')`));
  ok('Nigrani tab only for admin', await ev(`roleDef('admin').tabs.includes('watch') && !roleDef('manager').tabs.includes('watch')`));
  // ---- (7) TV ----
  await ev(`(()=>{ S.view='plan'; render(); })()`); await o.page.waitForTimeout(200);
  await o.page.setViewportSize({ width:1920, height:1080 });
  await ev(`document.getElementById('ppTv').click()`); await o.page.waitForTimeout(500);
  const tv = await ev(`({ on: !!document.querySelector('.tv'), kpis: document.querySelectorAll('.tv-kpi').length, rows: document.querySelectorAll('.tv-col').length, txt: document.querySelector('.tv') && document.querySelector('.tv').innerText.slice(0,400), sw: document.documentElement.scrollWidth, ih: document.querySelector('.tv').scrollHeight })`);
  ok('admin preview: TV screen with KPIs, dispatch and plan panels', tv.on && tv.kpis >= 4 && tv.rows === 3 && /Late/.test(tv.txt), tv);
  ok('TV fits the screen (no scroll)', tv.sw <= 1921 && tv.ih <= 1081, tv);
  if(SHOT) await o.page.screenshot({ path: SHOT + '/tv_1080.png' });
  await ev(`document.getElementById('tvExit').click()`); await o.page.waitForTimeout(300);
  ok('Exit TV returns to the app', await ev(`!document.querySelector('.tv') && !!document.querySelector('#root .content') && !document.documentElement.classList.contains('tv-mode')`));
  // TV login
  await ev(`__seed('users','tv1',{ id:'tv1', username:'tv1', name:'Factory TV', role:'factory_tv' })`); await o.page.waitForTimeout(300);
  ok('TV login is not on the attendance roster', await ev(`!attendanceRosterUsers(localDateKey(Date.now())).some(u=>u.username==='tv1')`));
  await o.login('tv1'); await o.page.waitForTimeout(400); await ev(`render()`); await o.page.waitForTimeout(300);
  ok('TV login: opens straight into the TV screen, no attendance lock, no exit button', await ev(`!!document.querySelector('.tv') && !document.getElementById('tvExit') && attendanceGate().locked === false`));
  await o.page.setViewportSize({ width:1280, height:720 }).catch(()=>{}); await ev(`lastRenderedHtml=null; render()`); await o.page.waitForTimeout(300);
  ok('720p TV also fits', await ev(`document.querySelector('.tv').scrollHeight <= 721 && document.documentElement.scrollWidth <= 1281`));
  if(SHOT) await o.page.screenshot({ path: SHOT + '/tv_720.png' });
  ok('no page errors', o.errs.length===0, o.errs.slice(0,3));
  console.log(`\nRESULT ${pass} passed, ${fail} failed`); await o.b.close(); process.exit(fail?1:0);
})();
