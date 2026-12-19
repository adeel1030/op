// Round 141: smarter planning -- speeds per item / machine learned and remembered, oil-aware filling, packing waits for its filling
const { openOms } = require('./harness.js'); const fs = require('fs');
const SCEN = fs.readFileSync(__dirname + '/r129test.js', 'utf8').match(/const SCEN = (`[\s\S]*?`);/)[1];
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,600):''));} };
(async()=>{ const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1 }); const ev=o.ev;
  await ev(eval(SCEN)); await o.login('a1'); await o.page.waitForTimeout(400);
  await ev(`(()=>{ const y = localDateKey(Date.now() - 864e5); const L=[];
    L.push({ id:'f1', kind:'filling', key:'Castor Oil__100ml', qty:300, at:ppAt(y,10), method:'manual' });   // team 300/h for this item
    L.push({ id:'f2', kind:'filling', key:'Castor Oil__200ml', qty:100, at:ppAt(y,12), method:'manual' });   // 50/h for 200 ml
    L.push({ id:'m1', kind:'filling', key:'Olife__1L', qty:240, at:ppAt(y,11), method:'m:pneu' });            // machine 120/h (9-11)
    L.push({ id:'p1', kind:'packaging', key:'Castor Oil__100ml', qty:400, at:ppAt(y,10) });
    // ROUND 164 -- an item's own speed needs entries on 2+ days: the same day once more, 2 days back
    const y2 = localDateKey(Date.now() - 2 * 864e5); L.slice().forEach(e=>L.push(Object.assign({}, e, { id:e.id + 'b', at: e.at - 864e5 })));
    S.activityLog = L; _ppRateMemo = { key:null, val:null }; _ppMemo = { key:null }; })()`);
  const A = await ev(`ppAutoRates()`);
  ok('team speed per item (Castor 100 ml 300/h) and per size', A.filling.byItem['Castor Oil__100ml'] === 300 && A.filling.bySize['200ml'] === 50, A.filling);
  ok('machine speed from its own entries (Pneumatic, Olife 1 L: 120/h), kept apart from the team', A.mach.pneu && A.mach.pneu.byItem['Olife__1L'] === 120 && !A.filling.byItem['Olife__1L'], A.mach);
  ok('machine used in the plan without typing a number (learned)', await ev(`(()=>{ const m = machineCfg().list.find(x=>x.id==='pneu'); return Math.round(machineRateFor(m, findItem('Olife__1L'))) === 120; })()`));
  // remember
  ok('admin phone saves the learned speeds', await ev(`syncPlanLearned()`) === true);
  const L = await ev(`(()=>{ const d = __db.get('attendanceSettings').get('current'); return d.planLearned; })()`);
  ok('saved: item / size / machine speeds', L.fill.i['Castor Oil__100ml'] === 300 && L.m.pneu.i['Olife__1L'] === 120 && L.pack.s['100ml'] === 400, L);
  ok('nothing new -> no second write', await ev(`syncPlanLearned()`) === false);
  // a week later: no entries at all -> still plans at the saved speeds
  await ev(`(()=>{ S.activityLog = []; _ppRateMemo = { key:null, val:null }; _ppMemo = { key:null }; })()`);
  const R = await ev(`({ c: ppRateFor('fill', findItem('Castor Oil__100ml')), m: Math.round(machineRateFor(machineCfg().list.find(x=>x.id==='pneu'), findItem('Olife__1L'))) })`);
  ok('item not filled for 7 days: last saved speed used (team 300/h, machine 120/h)', R.c.rate === 300 && R.c.src === 'saved' && R.m === 120, R);
  // oil-aware filling + packing waits for filling
  const P = await ev(`(()=>{ const nx = ppNextWorkingDay(localDateKey(Date.now())); const p = buildProductionPlan(nx); const hh=ms=>{ const d=new Date(ms); return d.getHours()+d.getMinutes()/60; };
    return { f0: p.days[0].fill.map(r=>({ k:r.key, q:r.qty, oil:!!r.oilWait, via:r.via, a: r.slot && hh(r.slot.from), b: r.slot && hh(r.slot.to) })), f1: p.days[1].fill.map(r=>({ k:r.key, q:r.qty, oil:!!r.oilWait })),
      p0: p.days[0].pack.map(r=>({ k:r.key, af:r.afterFill, q:r.qty, w:r.waitFill || 0, a: r.slot && hh(r.slot.from) })), pw: p.days[0].packWait, oil: p.oil.map(x=>[x.cat, x.shortDay0]) }; })()`);
  ok('today fills only what the castor tank holds (5 L = 50 x 100 ml); the rest waits for oil, tagged', P.f0.some(r=>r.k==='Castor Oil__100ml' && r.q===50) && P.f1.some(r=>r.k==='Castor Oil__100ml' && r.oil), P);
  ok('"short even for today" still warns for castor oil', P.oil.some(([c, sd])=>c==='Castor Oil' && sd > 0), P.oil);
  const fillEnd = {}; P.f0.forEach(r=>{ if(r.b != null) fillEnd[r.k] = Math.max(fillEnd[r.k] || 0, r.b); });
  ok('R158: packing that needs today\'s filling is not timed before it is filled (waiting, or comes in after filling)', !P.p0.some(r=>r.af > 0) && P.p0.filter(r=>r.w >= r.q).every(r=>r.a == null) && (P.p0.some(r=>r.w > 0) || (P.pw && P.pw.n > 0)), { p0:P.p0, pw:P.pw, fillEnd });
  ok('lists read in time order', P.f0.filter(r=>!r.via).every((r,i,a)=>i===0 || r.a >= a[i-1].a - 1e-6), P.f0);
  await ev(`(()=>{ S.activityLog = [{ id:'t1', kind:'filling', key:'Olife__1L', qty:24, at:Date.now()-600e3, method:'manual' }]; _ppMemo={key:null}; S.view='plan'; render(); })()`); await o.page.waitForTimeout(300);
  ok('plan header: today so far', await ev(`/Today so far: filled 24/.test(document.querySelector('.prp-done').textContent)`));
  ok('the oil tag shows on the plan', await ev(`(()=>{ S.ppDay=1; render(); return [...document.querySelectorAll('.prp-tag')].some(x=>/after oil is bought/.test(x.textContent)); })()`) || await ev(`(()=>{ S.ppDay=2; render(); return [...document.querySelectorAll('.prp-tag')].some(x=>/after oil is bought/.test(x.textContent)); })()`));
  if(SHOT){ await ev(`(()=>{ S.ppDay=0; render(); })()`); await o.page.waitForTimeout(200); await o.page.screenshot({ path: SHOT + '/plan141.png' }); }
  ok('no page errors', o.errs.length===0, o.errs.slice(0,3));
  console.log(`\nRESULT ${pass} passed, ${fail} failed`); await o.b.close(); process.exit(fail?1:0); })();
