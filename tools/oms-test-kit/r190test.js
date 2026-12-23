// Round 190: production plan -- orders first (planOrderFirst): accepted orders take a stock batch's time, a machine item does not wait
// while the team would make stock, stock rows run after the orders of the day, stock leaves the oil orders need.
// node r190test.js FILE [SHOTDIR]
const { openOms } = require('./harness.js'); const fs = require('fs');
const SETUP = eval('(' + fs.readFileSync(__dirname + '/r156test.js', 'utf8').match(/const SETUP = (\(extra\)=>`[\s\S]*?`);/)[1] + ')');
const SHOT = process.argv[3], N = Number(process.env.R190_N) || 200;
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,900):''));} };
(async()=>{ const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1, viewport: SHOT ? { width:390, height:844 } : undefined }); const ev=o.ev, pg=o.page;
  await ev(`localStorage.setItem('oms:planSet', JSON.stringify({ planSwitchHour:0, planShiftStart:9, planShiftEnd:18, planBreakMin:60, planLunchAt:13, planRestMin:0, planRegOrders:0 }))`);
  await o.login('a1'); await pg.waitForTimeout(300);
  await ev(SETUP(`{ planPins:[], planEffMode:'off', planOrderFirst:true }`));
  ok('build is preview215 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 215 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  ok('setting planOrderFirst: on by default', await ev(`PLAN_DEFAULTS.planOrderFirst === true && planRules().planOrderFirst === true`));
  await ev(`(()=>{ const W = [ppNextWorkingDay(localDateKey(Date.now()))]; while(W.length < 10) W.push(ppNextWorkingDay(W[W.length - 1])); const base = S.orders.filter(x=>x.status === 'processed');
    window.T = { W,
      reset(){ S.orders = base.slice(); S.lowStock = { raw:{}, filled:{}, ready:{} }; S.readyStock = {}; S.filledStock = {}; S.activityLog = []; S.attendanceSettings.planPins = []; S.rawMaterial = { 'Castor Oil':1e8, 'Almond Oil':1e8, 'Mustard Oil':1e8, 'Olive Oil':1e8 }; },
      O(k, q, d, x){ const n = S.orders.length; const od = Object.assign({ id:'n' + n, orderNumber:'N' + n, customerName:'Party N' + n, status:'processing', stockDeducted:true, createdAt:Date.now() - 36e5 + n, dispatchOn:W[d], items:[{ key:k, name:findItem(k).name, size:findItem(k).size, qty:q }] }, x || {}); if(od.stockDeducted) S.readyStock[k] = (S.readyStock[k] || 0) - q; S.orders.push(od); return od.id; },
      LOW(k, n){ S.lowStock.ready[k] = n; if(!S.readyStock[k]) S.readyStock[k] = 0; },
      PIN(rows, okd){ S.attendanceSettings.planPins.push({ day:W[0], at:Date.now() - 72e5, ok: okd === false ? undefined : { at:Date.now() - 72e5, by:'Adeel' }, rows }); },
      run(of){ S.attendanceSettings.planOrderFirst = of; _ppMemo = { key:null }; _ppSalesMemo = { key:null, val:null }; const p = buildProductionPlan(W[0]);
        const f = l=>l.map(r=>({ k:r.key, q:r.qty, v:r.via || '', o:!!r.oids, h:r.hours, a:r.slot ? r.slot.from : 0, b:r.slot ? r.slot.to : 0 }));
        return { d0:f(p.days[0].fill), d1:f(p.days[1].fill), l:f(p.days[2].fill), m:p.dayMach.slice(0, 8), r:Object.fromEntries(p.readyIdx), cuts:p.cuts[0], oil:p.oil }; } }; })()`);
  const two = js=>ev(`(()=>{ T.reset(); ${js}; const a = T.run(false), b = T.run(true); return { a, b }; })()`);
  // 1. a new order against an approved stock batch
  const A = await two(`T.LOW('Castor Oil__100ml', 100); T.PIN([{ k:'Castor Oil__100ml', q:380, v:'', b:1, t:0 }]); window.id1 = T.O('Almond Oil__50ml', 500, 4);`);
  ok('approved day full with a stock batch, order for 4 days later: off = next day, on = the same day', Object.values(A.a.r)[0] === 1 && Object.values(A.b.r)[0] === 0, A);
  ok('the batch keeps the time that is left and the cut is shown', A.b.d0.some(r=>r.k === 'Castor Oil__100ml' && r.q > 0 && r.q < 380) && A.b.cuts.length === 1 && A.b.cuts[0].q > 0, A.b);
  ok('the order runs first, the stock after it', A.b.d0[0].o && !A.b.d0[1].o && A.b.d0[1].a >= A.b.d0[0].b - 1000, A.b.d0);
  const H = await two(`T.PIN([{ k:'Castor Oil__100ml', q:380, v:'', b:1, m:1, t:0 }]); T.O('Almond Oil__50ml', 500, 4);`);
  ok('a row the admin added by hand is not cut (order not urgent)', H.b.d0.some(r=>r.k === 'Castor Oil__100ml' && r.q === 380), H.b);
  const P = await two(`T.LOW('Castor Oil__100ml', 100); T.PIN([{ k:'Castor Oil__100ml', q:380, v:'', b:1, t:0 }]); T.O('Almond Oil__50ml', 500, 6, { status:'pending', stockDeducted:false });`);
  ok('an order not accepted yet does not cut an approved batch', P.b.cuts.length === 0 && P.b.d0.some(r=>r.k === 'Castor Oil__100ml' && r.q === 380), P.b);
  // 2. a machine item
  const C = await two(`T.O('Mustard Oil__1L', 60, 5); T.O('Castor Oil__200ml', 60, 5); T.LOW('Castor Oil__100ml', 100); T.PIN([{ k:'Jasmine Hair Oil__200ml', q:100, v:'m:auto', b:1 }], false);`);
  ok('machine item: off = waits for its machine (day 5) while the team makes stock; on = the team fills it now', Math.max(...Object.values(C.a.r)) === 4 && Math.max(...Object.values(C.b.r)) === 0, C);
  ok('the machine day nobody needs any more is not shown', C.a.m.includes('pneu') && !C.b.m.includes('pneu'), [C.a.m, C.b.m]);
  const C2 = await two(`T.O('Mustard Oil__1L', 60, 5); T.O('Castor Oil__200ml', 280, 2); T.PIN([{ k:'Jasmine Hair Oil__200ml', q:100, v:'m:auto', b:1 }], false);`);
  ok('it still leaves the team to the other orders when they fill the day', C2.b.d0.some(r=>r.k === 'Castor Oil__200ml' && r.q === 280) && !C2.b.d0.some(r=>r.k === 'Mustard Oil__1L' && !r.v), C2.b);
  // 3. order of the day
  const S3 = await two(`T.O('Castor Oil__200ml', 60, 1); T.LOW('Castor Oil__100ml', 100); S.attendanceSettings.planBulk = false; T.O('Almond Oil__50ml', 200, 5);`);
  await ev(`S.attendanceSettings.planBulk = true`);
  const seq = d=>d.map(r=>r.o ? 'o' : 's').join('');
  ok('same day: off = stock of the same oil goes before a later order; on = every order first', seq(S3.a.d0) === 'oso' && seq(S3.b.d0) === 'oos', [seq(S3.a.d0), seq(S3.b.d0), S3.b.d0]);
  // 4. oil
  const O4 = await two(`S.rawMaterial['Castor Oil'] = 40000; T.O('Almond Oil__50ml', 780, 1); T.O('Castor Oil__200ml', 180, 4); T.LOW('Castor Oil__100ml', 60); T.PIN([], false);`);
  ok('oil for a later order is not used up by stock today', !O4.b.d0.some(r=>r.k === 'Castor Oil__100ml' && !r.o && r.q * 100 > 40000 - 180 * 200), O4.b);
  // 5. many random days: no order gets later, no day runs longer than before
  const R = await ev(`(()=>{ let sd = 7; const rnd = ()=>(sd = (sd * 48271) % 2147483647) / 2147483647, ri = (a, b)=>a + Math.floor(rnd() * (b - a + 1)), K = ['Castor Oil__100ml','Almond Oil__50ml','Castor Oil__200ml','Mustard Oil__1L','Olife__500ml','Olife__1L'], pick = ()=>K[ri(0, K.length - 1)];
    const res = { n:0, later:[], sooner:0, over:[], days:[0, 0], tooLate:[0, 0], stockFirst:0 };
    for(let t = 0; t < ${N}; t++){ T.reset(); const no = ri(1, 6); for(let i = 0; i < no; i++) T.O(pick(), ri(1, 12) * 24, ri(0, 7)); const nl = ri(1, 4); for(let i = 0; i < nl; i++) T.LOW(pick(), ri(1, 5) * 24); if(rnd() < .5) T.PIN([{ k:pick(), q:ri(4, 16) * 24, v:'', b:1, t:0 }], rnd() < .7);
      const a = T.run(false), b = T.run(true); res.n++;
      Object.keys(b.r).forEach(id=>{ const x = a.r[id], y = b.r[id], od = S.orders.find(z=>z.id === id), due = T.W.indexOf(od.dispatchOn); res.days[0] += x; res.days[1] += y; if(x > due) res.tooLate[0]++; if(y > due) res.tooLate[1]++; if(y > x) res.later.push([t, id, x, y, due]); if(y < x) res.sooner++; });
      [b.d0, b.d1].forEach((d, i)=>{ const team = d.filter(r=>!['m:auto', 'm:pneu'].includes(r.v)), h = team.reduce((s, r)=>s + r.h, 0), h0 = [a.d0, a.d1][i].filter(r=>!['m:auto', 'm:pneu'].includes(r.v)).reduce((s, r)=>s + r.h, 0); if(h > Math.max(8, h0) + 1e-6) res.over.push([t, i, Math.round(h * 100) / 100, Math.round(h0 * 100) / 100]); let s = 0; team.forEach(r=>{ if(!r.o) s = 1; else if(s) res.stockFirst++; }); }); }
    return res; })()`);
  console.log('   ', JSON.stringify({ n:R.n, sooner:R.sooner, later:R.later.length, days:R.days, tooLate:R.tooLate, over:R.over.length }));
  ok(R.n + ' random plans: no order goes past its dispatch day because of it', !R.later.some(x=>x[3] > x[4]) && R.tooLate[1] <= R.tooLate[0], R.later.slice(0, 12));
  ok('orders are ready sooner overall, and later ones are rare', R.days[1] < R.days[0] && R.sooner > 10 * R.later.length, { l:R.later.slice(0, 12), s:R.sooner });
  ok('no shift runs longer than before', R.over.length === 0, R.over.slice(0, 10));
  ok('never a stock row before an order row of the team', R.stockFirst === 0, R.stockFirst);
  // 6. screens
  await ev(`(()=>{ T.reset(); T.LOW('Castor Oil__100ml', 100); T.PIN([{ k:'Castor Oil__100ml', q:380, v:'', b:1, t:0 }]); T.O('Almond Oil__50ml', 500, 4); T.run(true); S.attendanceSettings.planOrderFirst = true; _ppMemo = { key:null }; S.view = 'plan'; S.ppDay = 0; render(); })()`); await pg.waitForTimeout(400);
  const tx = await ev(`(()=>{ const e = document.querySelector('.prp-ofirst'), a = document.querySelector('.prp-appr'); return { e:e && e.innerText, a:a && a.innerText }; })()`);
  ok('Fill card says "Orders first" and until when', tx.e && /Orders first/.test(tx.e) && /\d{1,2}:\d\d [AP]M/.test(tx.e), tx);
  ok('approval card says a stock batch was cut', tx.a && /stock batch cut/.test(tx.a) && /Castor Oil 100ml/.test(tx.a), tx);
  if(SHOT){ await ev(`document.querySelector('.prp-appr').scrollIntoView({ block:'start' }); window.scrollBy(0, -70)`); await pg.waitForTimeout(200); await pg.screenshot({ path: SHOT + '/r190_plan.png' }); }
  await ev(`openPlanTool('rules')`); await pg.waitForTimeout(400);
  ok('Planning rules has the switch, ticked', await ev(`!!document.getElementById('prOrderFirst') && document.getElementById('prOrderFirst').checked`));
  if(SHOT){ await ev(`document.getElementById('prOrderFirst').scrollIntoView({ block:'center' })`); await pg.waitForTimeout(200); await pg.screenshot({ path: SHOT + '/r190_rules.png' }); }
  await ev(`(()=>{ document.getElementById('prOrderFirst').checked = false; document.getElementById('prSave').click(); })()`); await pg.waitForTimeout(500);
  ok('switching it off saves and the plan goes back to the old way', await ev(`planRules().planOrderFirst === false && (__db.get('attendanceSettings').get('current') || {}).planOrderFirst === false && !document.querySelector('.prp-ofirst')`));
  ok("What's new + Hindi / Urdu", await ev(`(()=>{ const w = WHATS_NEW.find(x=>x.build === 'preview215'); return !!w && w.items.concat([{ t:'Orders first' }, { t:'Orders first — stock batch cut' }]).every(i=>I18N.hi[i.t] && I18N.ur[i.t]); })()`));
  ok('no page errors', o.errs.length === 0, o.errs);
  console.log(`RESULT pass=${pass} fail=${fail}`); await o.b.close(); process.exit(fail ? 1 : 0);
})();
